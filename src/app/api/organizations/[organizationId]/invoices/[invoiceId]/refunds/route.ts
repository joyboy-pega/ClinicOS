import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";
import { toMinorUnits } from "@/modules/billing/money";

const refundInput = z.object({
  paymentId: z.string().min(1),
  amount: z.number().positive().max(1_000_000),
  reason: z.string().trim().min(5).max(500),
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
    return NextResponse.json({ error: "Invalid refund details." }, { status: 400 });
  }
  const parsed = refundInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid refund details." }, { status: 400 });
  let amountPaise: number;
  try {
    amountPaise = toMinorUnits(parsed.data.amount);
  } catch {
    return NextResponse.json({ error: "Refund amount must use at most two decimal places." }, { status: 400 });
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
      permission: "payment:refund",
      branchId: invoice.branchId,
    });
    const refund = await prisma.$transaction(
      async (transaction) => {
        const payment = await transaction.payment.findFirst({
          where: {
            id: parsed.data.paymentId,
            invoiceId: invoice.id,
            status: "COMPLETED",
          },
          select: { id: true, amount: true },
        });
        if (!payment) throw new RangeError("Completed payment not found.");
        const priorRefunds = await transaction.refund.aggregate({
          where: { paymentId: payment.id, status: { in: ["PENDING", "PROCESSING", "REFUNDING", "REFUNDED"] } },
          _sum: { amount: true },
        });
        const alreadyRefunded = toMinorUnits(priorRefunds._sum.amount?.toNumber() ?? 0);
        if (amountPaise + alreadyRefunded > toMinorUnits(payment.amount.toNumber())) {
          throw new RangeError("Refund exceeds the remaining refundable payment balance.");
        }
        const created = await transaction.refund.create({
          data: {
            invoiceId: invoice.id,
            paymentId: payment.id,
            amount: parsed.data.amount.toFixed(2),
            reason: parsed.data.reason,
            requestedById: userId,
          },
        });
        await writeAuditLog(transaction, {
          organizationId,
          actorId: userId,
          action: "refund.requested",
          entityType: "refund",
          entityId: created.id,
          metadata: { invoiceId: invoice.id, paymentId: payment.id, amount: created.amount.toFixed(2) },
        });
        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ refund }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof RangeError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Payment changed while requesting the refund. Please retry." }, { status: 409 });
    }
    console.error("Refund request failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to request the refund." }, { status: 500 });
  }
}
