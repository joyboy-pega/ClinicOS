import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { isSameOrigin } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";

const updateInput = z.object({
  action: z.enum(["save", "finalize", "amend"]),
  reason: z.string().trim().min(5).max(500).optional(),
  symptoms: z.string().max(5000).optional(),
  diagnosis: z.string().max(5000).optional(),
  vitals: z.record(z.string(), z.union([z.string().max(100), z.number()])).optional(),
  notes: z.string().max(20000).optional(),
  treatmentPlan: z.string().max(10000).optional(),
  followUpAt: z.iso.datetime().nullable().optional(),
});

type RouteContext = { params: Promise<{ organizationId: string; consultationId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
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
    return NextResponse.json({ error: "Invalid consultation update." }, { status: 400 });
  }
  const parsed = updateInput.safeParse(body);
  if (!parsed.success || (parsed.data.action === "amend" && !parsed.data.reason)) {
    return NextResponse.json({ error: "Invalid consultation update." }, { status: 400 });
  }

  try {
    const consultation = await prisma.consultation.findFirst({
      where: {
        id: consultationId,
        organizationId,
      },
      select: {
        id: true,
        branchId: true,
        doctorId: true,
        appointmentId: true,
        status: true,
        symptoms: true,
        diagnosis: true,
        vitals: true,
        notes: true,
        treatmentPlan: true,
        followUpAt: true,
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
      return NextResponse.json({ error: "You can only edit your own consultations." }, { status: 403 });
    }
    if (consultation.status === "FINALIZED" && parsed.data.action !== "amend") {
      return NextResponse.json(
        { error: "Finalized consultations require an audited amendment." },
        { status: 409 },
      );
    }
    if (consultation.status !== "FINALIZED" && parsed.data.action === "amend") {
      return NextResponse.json({ error: "Only finalized consultations can be amended." }, { status: 409 });
    }

    const updated = await prisma.$transaction(async (transaction) => {
      if (parsed.data.action === "amend") {
        await transaction.consultationAmendment.create({
          data: {
            consultationId,
            actorId: userId,
            reason: parsed.data.reason ?? "Correction",
            previousData: {
              symptoms: consultation.symptoms,
              diagnosis: consultation.diagnosis,
              vitals: consultation.vitals ?? null,
              notes: consultation.notes,
              treatmentPlan: consultation.treatmentPlan,
              followUpAt: consultation.followUpAt?.toISOString() ?? null,
            },
          },
        });
      }
      const saved = await transaction.consultation.update({
        where: { id: consultationId },
        data: {
          symptoms: parsed.data.symptoms,
          diagnosis: parsed.data.diagnosis,
          vitals: parsed.data.vitals,
          notes: parsed.data.notes,
          treatmentPlan: parsed.data.treatmentPlan,
          followUpAt:
            parsed.data.followUpAt === undefined
              ? undefined
              : parsed.data.followUpAt
                ? new Date(parsed.data.followUpAt)
                : null,
          ...(parsed.data.action === "finalize"
            ? { status: "FINALIZED", finalizedAt: new Date() }
            : {}),
        },
      });
      if (parsed.data.action === "finalize" && consultation.appointmentId) {
        const appointment = await transaction.appointment.findFirst({
          where: { id: consultation.appointmentId, status: "IN_CONSULTATION" },
          select: { id: true },
        });
        if (appointment) {
          await transaction.appointment.update({
            where: { id: appointment.id },
            data: {
              status: "COMPLETED",
              history: {
                create: {
                  actorId: userId,
                  fromStatus: "IN_CONSULTATION",
                  toStatus: "COMPLETED",
                },
              },
            },
          });
        }
      }
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: parsed.data.action === "amend" ? "consultation.amended" : `consultation.${parsed.data.action}d`,
        entityType: "consultation",
        entityId: consultationId,
        metadata: parsed.data.action === "amend" ? { reason: parsed.data.reason ?? "Correction" } : {},
      });
      return saved;
    });
    return NextResponse.json({ consultation: updated });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Consultation update failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to update the consultation." }, { status: 500 });
  }
}
