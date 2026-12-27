import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";
import { fromMinorUnits, outstandingMinorUnits, toMinorUnits } from "@/modules/billing/money";
import { enqueuePaymentReceipt } from "@/modules/notifications/queue";

const paymentInput = z.object({
  amount: z.number().positive().max(1_000_000),
  method: z.enum(["CASH", "UPI", "CARD", "BANK_TRANSFER"]),
  reference: z.string().trim().max(120).optional(),
  idempotencyKey: z.uuid(),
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
    return NextResponse.json({ error: "Invalid payment details." }, { status: 400 });
  }
  const parsed = paymentInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payment details." }, { status: 400 });

  let amountPaise: number;
  try {
    amountPaise = toMinorUnits(parsed.data.amount);
    if (amountPaise < 1) throw new RangeError("Payment must be at least one paise.");
  } catch {
    return NextResponse.json({ error: "Payment amount must be positive with at most two decimal places." }, { status: 400 });
  }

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

    const alreadyRecorded = await prisma.payment.findUnique({
      where: { idempotencyKey: parsed.data.idempotencyKey },
    });
    if (alreadyRecorded) {
      if (alreadyRecorded.invoiceId !== invoice.id) {
        return NextResponse.json({ error: "Idempotency key was used for another invoice." }, { status: 409 });
      }
      return NextResponse.json({ payment: alreadyRecorded, duplicate: true });
    }

    const result = await prisma.$transaction(
      async (transaction) => {
        const current = await transaction.invoice.findFirst({
          where: { id: invoice.id, organizationId },
          include: {
            patient: {
              select: {
                email: true,
                mobile: true,
                allowEmailNotifications: true,
                allowSmsNotifications: true,
                allowWhatsAppNotifications: true,
              },
            },
          },
        });
        if (!current || ["CANCELLED", "REFUNDED"].includes(current.status)) {
          throw new RangeError("This invoice cannot accept payment.");
        }
        const [paymentTotal, completedRefunds] = await Promise.all([
          transaction.payment.aggregate({
            where: { invoiceId: invoice.id, status: "COMPLETED" },
            _sum: { amount: true },
          }),
          transaction.refund.aggregate({
            where: { invoiceId: invoice.id, status: "REFUNDED" },
            _sum: { amount: true },
          }),
        ]);
        const activeCheckout = await transaction.paymentTransaction.findFirst({
          where: { invoiceId: invoice.id, status: { in: ["CREATING", "CREATED"] } },
          select: { id: true },
        });
        if (activeCheckout) {
          throw new RangeError("An online checkout is pending. Complete it before recording an offline payment.");
        }
        const paidPaise = toMinorUnits(paymentTotal._sum.amount?.toNumber() ?? 0);
        const refundedPaise = toMinorUnits(completedRefunds._sum.amount?.toNumber() ?? 0);
        const outstandingPaise = outstandingMinorUnits(
          toMinorUnits(current.total.toNumber()),
          paidPaise,
          refundedPaise,
        );
        if (amountPaise > outstandingPaise) {
          throw new RangeError("Payment exceeds the invoice's outstanding balance.");
        }
        const payment = await transaction.payment.create({
          data: {
            invoiceId: invoice.id,
            amount: fromMinorUnits(amountPaise),
            method: parsed.data.method,
            reference: parsed.data.reference || null,
            idempotencyKey: parsed.data.idempotencyKey,
            status: "COMPLETED",
            recordedById: userId,
          },
        });
        const totalPaid = paidPaise + amountPaise;
        const nextStatus = totalPaid >= toMinorUnits(current.total.toNumber()) ? "PAID" : "PARTIALLY_PAID";
        await transaction.invoice.update({
          where: { id: invoice.id },
          data: { status: nextStatus },
        });
        await writeAuditLog(transaction, {
          organizationId,
          actorId: userId,
          action: "payment.recorded",
          entityType: "payment",
          entityId: payment.id,
          metadata: { invoiceId: invoice.id, method: parsed.data.method, amount: payment.amount.toFixed(2) },
        });
        await enqueuePaymentReceipt(transaction, {
          organizationId,
          patient: current.patient,
          invoiceNumber: current.invoiceNumber,
          amount: payment.amount.toFixed(2),
        });
        return payment;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ payment: result }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof RangeError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Payment was already recorded." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Invoice changed while recording payment. Please retry." }, { status: 409 });
    }
    console.error("Payment recording failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to record payment." }, { status: 500 });
  }
}
