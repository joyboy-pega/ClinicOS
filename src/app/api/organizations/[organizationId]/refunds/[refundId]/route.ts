import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";
import { toMinorUnits } from "@/modules/billing/money";
import { createRazorpayRefund, PaymentProviderError } from "@/modules/payments/razorpay";

const reviewInput = z.object({ decision: z.enum(["APPROVE", "REJECT"]) });
type RouteContext = { params: Promise<{ organizationId: string; refundId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, refundId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid refund decision." }, { status: 400 });
  }
  const parsed = reviewInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid refund decision." }, { status: 400 });

  try {
    const refund = await prisma.refund.findFirst({
      where: { id: refundId, invoice: { organizationId } },
      include: {
        invoice: { select: { id: true, branchId: true } },
        payment: { select: { id: true, method: true, reference: true } },
      },
    });
    if (!refund) return NextResponse.json({ error: "Refund not found." }, { status: 404 });
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "payment:refund:approve",
      branchId: refund.invoice.branchId,
    });
    if (refund.requestedById === userId) {
      return NextResponse.json({ error: "Refunds must be approved by a different authorized user." }, { status: 403 });
    }
    if (refund.status !== "PENDING") {
      return NextResponse.json({ error: "This refund has already been reviewed." }, { status: 409 });
    }

    if (parsed.data.decision === "REJECT") {
      const rejected = await prisma.$transaction(async (transaction) => {
        const changed = await transaction.refund.updateMany({
          where: { id: refund.id, status: "PENDING" },
          data: { status: "REJECTED", approvedById: userId },
        });
        if (changed.count !== 1) throw new RangeError("Refund was concurrently reviewed.");
        await writeAuditLog(transaction, {
          organizationId,
          actorId: userId,
          action: "refund.rejected",
          entityType: "refund",
          entityId: refund.id,
        });
        return transaction.refund.findUniqueOrThrow({ where: { id: refund.id } });
      });
      return NextResponse.json({ refund: rejected });
    }

    if (!refund.payment) {
      return NextResponse.json({ error: "Refund is not linked to a payment." }, { status: 409 });
    }
    const processing = await prisma.refund.updateMany({
      where: { id: refund.id, status: "PENDING" },
      data: { status: "PROCESSING", approvedById: userId },
    });
    if (processing.count !== 1) {
      return NextResponse.json({ error: "Refund was concurrently reviewed." }, { status: 409 });
    }

    let status = "REFUNDED";
    let providerRefundId: string | undefined;
    if (refund.payment.method === "ONLINE") {
      if (!refund.payment.reference) {
        await prisma.refund.update({ where: { id: refund.id }, data: { status: "PENDING" } });
        return NextResponse.json({ error: "Online payment reference is missing." }, { status: 409 });
      }
      try {
        const providerResult = await createRazorpayRefund(
          refund.payment.reference,
          toMinorUnits(refund.amount.toNumber()),
          refund.id,
        );
        providerRefundId = providerResult.id;
        status = providerResult.status === "processed" ? "REFUNDED" : "REFUNDING";
      } catch (error) {
        await prisma.refund.update({ where: { id: refund.id }, data: { status: "PENDING" } });
        if (error instanceof PaymentProviderError) {
          return NextResponse.json({ error: error.message }, { status: 502 });
        }
        throw error;
      }
    }

    const completed = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.refund.update({
        where: { id: refund.id },
        data: { status, providerRefundId },
      });
      if (status === "REFUNDED") {
        const refunded = await transaction.refund.aggregate({
          where: { invoiceId: refund.invoice.id, status: "REFUNDED" },
          _sum: { amount: true },
        });
        const invoice = await transaction.invoice.findUniqueOrThrow({ where: { id: refund.invoice.id } });
        const totalRefunded = toMinorUnits(refunded._sum.amount?.toNumber() ?? 0);
        const totalPaid = await transaction.payment.aggregate({
          where: { invoiceId: refund.invoice.id, status: "COMPLETED" },
          _sum: { amount: true },
        });
        const paidPaise = toMinorUnits(totalPaid._sum.amount?.toNumber() ?? 0);
        const invoiceStatus = totalRefunded >= paidPaise ? "REFUNDED" : "PARTIALLY_REFUNDED";
        await transaction.invoice.update({ where: { id: invoice.id }, data: { status: invoiceStatus } });
      }
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: status === "REFUNDED" ? "refund.approved" : "refund.processing",
        entityType: "refund",
        entityId: refund.id,
        metadata: { status, providerRefundId: providerRefundId ?? null },
      });
      return updated;
    });
    return NextResponse.json({ refund: completed });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Please retry reviewing the refund." }, { status: 409 });
    }
    if (error instanceof RangeError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Refund decision failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to process the refund." }, { status: 500 });
  }
}
