import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { isSameOrigin } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";

const prescriptionInput = z.object({
  instructions: z.string().trim().max(3000).optional(),
  items: z.array(
    z.object({
      medicineName: z.string().trim().min(1).max(160),
      dosage: z.string().trim().max(100).optional(),
      frequency: z.string().trim().max(100).optional(),
      duration: z.string().trim().max(100).optional(),
      route: z.string().trim().max(100).optional(),
      instructions: z.string().trim().max(500).optional(),
    }),
  ).min(1).max(50),
});
type RouteContext = { params: Promise<{ organizationId: string; consultationId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, consultationId } = await context.params;

  try {
    const consultation = await prisma.consultation.findFirst({
      where: { id: consultationId, organizationId },
      select: { branchId: true, doctor: { select: { userId: true } } },
    });
    if (!consultation) return NextResponse.json({ error: "Consultation not found." }, { status: 404 });
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "clinical:read",
      branchId: consultation.branchId,
    });
    if (access.role === "DOCTOR" && consultation.doctor.userId !== userId) {
      return NextResponse.json({ error: "You can only access your own consultations." }, { status: 403 });
    }
    const prescription = await prisma.prescription.findUnique({
      where: { consultationId },
      include: { items: true },
    });
    return NextResponse.json({ prescription });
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
  const { organizationId, consultationId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid prescription." }, { status: 400 });
  }
  const parsed = prescriptionInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid prescription." }, { status: 400 });

  try {
    const consultation = await prisma.consultation.findFirst({
      where: { id: consultationId, organizationId },
      select: {
        id: true,
        branchId: true,
        status: true,
        doctor: { select: { userId: true } },
      },
    });
    if (!consultation) return NextResponse.json({ error: "Consultation not found." }, { status: 404 });
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "clinical:write",
      branchId: consultation.branchId,
    });
    if (access.role === "DOCTOR" && consultation.doctor.userId !== userId) {
      return NextResponse.json({ error: "You can only prescribe in your own consultations." }, { status: 403 });
    }
    if (consultation.status !== "DRAFT") {
      return NextResponse.json({ error: "Prescriptions can only be added to draft consultations." }, { status: 409 });
    }

    const prescription = await prisma.$transaction(async (transaction) => {
      const created = await transaction.prescription.create({
        data: {
          consultationId,
          instructions: parsed.data.instructions || null,
          items: { create: parsed.data.items },
        },
        include: { items: true },
      });
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "prescription.created",
        entityType: "prescription",
        entityId: created.id,
        metadata: { consultationId, itemCount: created.items.length },
      });
      return created;
    });
    return NextResponse.json({ prescription }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "A prescription already exists for this consultation." }, { status: 409 });
    }
    console.error("Prescription creation failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to create the prescription." }, { status: 500 });
  }
}
