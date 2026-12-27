import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";
import { fromMinorUnits, outstandingMinorUnits, toMinorUnits } from "@/modules/billing/money";
import { createRazorpayOrder, PaymentProviderError } from "@/modules/payments/razorpay";

const checkoutInput = z.object({
  idempotencyKey: z.uuid(),
  amount: z.number().positive().max(1_000_000).optional(),
});
type RouteContext = { params: Promise<{ organizationId: string; invoiceId: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, invoiceId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid checkout details." }, { status: 400 });
  }
  const parsed = checkoutInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid checkout details." }, { status: 400 });

  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, organizationId },
      select: { id: true, branchId: true },
    });
    if (!invoice) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "payment:record",
      branchId: invoice.branchId,
    });

    const checkout = await prisma.$transaction(
      async (transaction) => {
        const current = await transaction.invoice.findFirst({
          where: { id: invoice.id, organizationId },
          select: { id: true, total: true, status: true },
        });
        if (!current || ["CANCELLED", "REFUNDED"].includes(current.status)) {
          throw new RangeError("This invoice cannot accept online payment.");
        }
        const existing = await transaction.paymentTransaction.findUnique({
          where: { idempotencyKey: parsed.data.idempotencyKey },
        });
        if (existing) {
          if (existing.invoiceId !== invoice.id) {
            throw new RangeError("Idempotency key was used for another invoice.");
          }
          const storedAmount = toMinorUnits(existing.amount.toNumber());
          if (parsed.data.amount !== undefined && toMinorUnits(parsed.data.amount) !== storedAmount) {
            throw new RangeError("Idempotency key was used with another amount.");
          }
          if (existing.status === "PAID") throw new RangeError("This checkout has already been paid.");
          if (existing.status === "CREATED" && existing.orderId) {
            return { transaction: existing, shouldCreateOrder: false };
          }
          const retried = await transaction.paymentTransaction.update({
            where: { id: existing.id },
            data: { status: "CREATING" },
          });
          return { transaction: retried, shouldCreateOrder: true };
        }
        const pendingOrder = await transaction.paymentTransaction.findFirst({
          where: { invoiceId: invoice.id, status: { in: ["CREATING", "CREATED"] } },
          orderBy: { createdAt: "desc" },
        });
        if (pendingOrder) {
          if (pendingOrder.status === "CREATED" && pendingOrder.orderId) {
            return { transaction: pendingOrder, shouldCreateOrder: false };
          }
          const retried = await transaction.paymentTransaction.update({
            where: { id: pendingOrder.id },
            data: { status: "CREATING" },
          });
          return { transaction: retried, shouldCreateOrder: true };
        }
        const [paymentTotal, refundTotal] = await Promise.all([
          transaction.payment.aggregate({
            where: { invoiceId: invoice.id, status: "COMPLETED" },
            _sum: { amount: true },
          }),
          transaction.refund.aggregate({
            where: { invoiceId: invoice.id, status: "REFUNDED" },
            _sum: { amount: true },
          }),
        ]);
        const outstandingPaise = outstandingMinorUnits(
          toMinorUnits(current.total.toNumber()),
          toMinorUnits(paymentTotal._sum.amount?.toNumber() ?? 0),
          toMinorUnits(refundTotal._sum.amount?.toNumber() ?? 0),
        );
        const amountPaise =
          parsed.data.amount === undefined ? outstandingPaise : toMinorUnits(parsed.data.amount);
        if (amountPaise < 1 || amountPaise > outstandingPaise) {
          throw new RangeError("Checkout amount exceeds the invoice's outstanding balance.");
        }
        const created = await transaction.paymentTransaction.create({
          data: {
            invoiceId: invoice.id,
            provider: "RAZORPAY",
            idempotencyKey: parsed.data.idempotencyKey,
            amount: fromMinorUnits(amountPaise),
          },
        });
        return { transaction: created, shouldCreateOrder: true };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (!checkout.shouldCreateOrder && checkout.transaction.orderId) {
      return NextResponse.json({
        orderId: checkout.transaction.orderId,
        amountPaise: toMinorUnits(checkout.transaction.amount.toNumber()),
        currency: "INR",
        keyId: process.env.RAZORPAY_KEY_ID,
        idempotencyKey: checkout.transaction.idempotencyKey,
      });
    }

    try {
      const order = await createRazorpayOrder({
        receipt: checkout.transaction.id,
        amountPaise: toMinorUnits(checkout.transaction.amount.toNumber()),
        idempotencyKey: checkout.transaction.idempotencyKey,
      });
      const updated = await prisma.paymentTransaction.update({
        where: { id: checkout.transaction.id },
        data: { orderId: order.id, status: "CREATED" },
      });
      return NextResponse.json({
        orderId: updated.orderId,
        amountPaise: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        idempotencyKey: updated.idempotencyKey,
      });
    } catch (error) {
      await prisma.paymentTransaction.update({
        where: { id: checkout.transaction.id },
        data: { status: "FAILED" },
      });
      if (error instanceof PaymentProviderError) {
        const status = error.message.includes("not configured") ? 503 : 502;
        return NextResponse.json({ error: error.message }, { status });
      }
      throw error;
    }
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof RangeError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Invoice changed during checkout. Please retry." }, { status: 409 });
    }
    console.error("Payment checkout failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to start checkout." }, { status: 500 });
  }
}
