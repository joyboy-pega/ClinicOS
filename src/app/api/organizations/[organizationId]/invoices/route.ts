import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";
import { fromMinorUnits, outstandingMinorUnits, toMinorUnits } from "@/modules/billing/money";

const invoiceInput = z.object({
  branchId: z.string().min(1),
  patientId: z.string().min(1),
  discount: z.number().min(0).max(1_000_000).default(0),
  taxRate: z.number().min(0).max(100).default(0),
  items: z.array(
    z.object({
      description: z.string().trim().min(1).max(240),
      quantity: z.number().int().min(1).max(1000),
      unitPrice: z.number().positive().max(1_000_000),
    }),
  ).min(1).max(50),
});
type RouteContext = { params: Promise<{ organizationId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;
  const url = new URL(request.url);
  const branchId = url.searchParams.get("branchId") ?? undefined;
  const status = url.searchParams.get("status") ?? undefined;

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "invoice:read",
      branchId,
    });
    const invoices = await prisma.invoice.findMany({
      where: {
        organizationId,
        ...(branchId ? { branchId } : {}),
        ...(!["OWNER", "ORG_ADMIN"].includes(access.role)
          ? { branchId: { in: access.assignedBranchIds } }
          : {}),
        ...(status ? { status } : {}),
      },
      include: {
        patient: { select: { id: true, patientNumber: true, fullName: true } },
        branch: { select: { id: true, name: true } },
        items: true,
        payments: true,
        refunds: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const result = invoices.map((invoice) => {
      const paid = invoice.payments
        .filter((payment) => payment.status === "COMPLETED")
        .reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
      const refunded = invoice.refunds
        .filter((refund) => refund.status === "REFUNDED")
        .reduce((sum, refund) => sum.plus(refund.amount), new Prisma.Decimal(0));
      return {
        ...invoice,
        paid: paid.toFixed(2),
        refunded: refunded.toFixed(2),
        outstanding: fromMinorUnits(
          outstandingMinorUnits(
            toMinorUnits(invoice.total.toNumber()),
            toMinorUnits(paid.toNumber()),
            toMinorUnits(refunded.toNumber()),
          ),
        ),
      };
    });
    return NextResponse.json({ invoices: result });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid invoice details." }, { status: 400 });
  }
  const parsed = invoiceInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid invoice details." }, { status: 400 });
  const input = parsed.data;

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "invoice:create",
      branchId: input.branchId,
    });
    const patient = await prisma.patient.findFirst({
      where: {
        id: input.patientId,
        organizationId,
        branchAccess: { some: { branchId: input.branchId } },
      },
      select: { id: true },
    });
    if (!patient) return NextResponse.json({ error: "Patient not found." }, { status: 404 });

    let subtotalPaise: number;
    let discountPaise: number;
    let taxPaise: number;
    try {
      subtotalPaise = input.items.reduce(
        (sum, item) => sum + toMinorUnits(item.unitPrice) * item.quantity,
        0,
      );
      discountPaise = toMinorUnits(input.discount);
      taxPaise = Math.round((subtotalPaise - discountPaise) * input.taxRate / 100);
    } catch {
      return NextResponse.json({ error: "Invoice amounts must use two decimal places or fewer." }, { status: 400 });
    }
    if (discountPaise > subtotalPaise) {
      return NextResponse.json({ error: "Discount cannot exceed the invoice subtotal." }, { status: 400 });
    }
    const totalPaise = subtotalPaise - discountPaise + taxPaise;
    if (totalPaise > 999_999_999_999) {
      return NextResponse.json({ error: "Invoice total exceeds the supported amount." }, { status: 400 });
    }
    const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 8).toUpperCase()}`;

    const invoice = await prisma.$transaction(async (transaction) => {
      const created = await transaction.invoice.create({
        data: {
          organizationId,
          branchId: input.branchId,
          patientId: patient.id,
          invoiceNumber,
          subtotal: fromMinorUnits(subtotalPaise),
          discount: fromMinorUnits(discountPaise),
          tax: fromMinorUnits(taxPaise),
          total: fromMinorUnits(totalPaise),
          items: {
            create: input.items.map((item) => {
              const linePaise = toMinorUnits(item.unitPrice) * item.quantity;
              return {
                description: item.description,
                quantity: item.quantity,
                unitPrice: fromMinorUnits(toMinorUnits(item.unitPrice)),
                amount: fromMinorUnits(linePaise),
              };
            }),
          },
        },
        include: { items: true },
      });
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "invoice.created",
        entityType: "invoice",
        entityId: created.id,
        metadata: { branchId: input.branchId, total: created.total.toFixed(2) },
      });
      return created;
    });
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Invoice creation failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to create the invoice." }, { status: 500 });
  }
}
