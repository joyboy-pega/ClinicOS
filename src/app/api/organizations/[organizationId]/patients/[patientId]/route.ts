import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";

const updateInput = z.object({
  branchId: z.string().min(1),
  fullName: z.string().trim().min(2).max(120).optional(),
  mobile: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional(),
  emergencyContact: z.string().trim().max(100).optional(),
  allowEmailNotifications: z.boolean().optional(),
  allowSmsNotifications: z.boolean().optional(),
  allowWhatsAppNotifications: z.boolean().optional(),
}).refine((data) =>
  Object.entries(data).some(([key, value]) => key !== "branchId" && value !== undefined),
);

type RouteContext = { params: Promise<{ organizationId: string; patientId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, patientId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid patient details." }, { status: 400 });
  }
  const parsed = updateInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid patient details." }, { status: 400 });

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "patient:update",
      branchId: parsed.data.branchId,
    });
    const patient = await prisma.patient.findFirst({
      where: {
        id: patientId,
        organizationId,
        branchAccess: { some: { branchId: parsed.data.branchId } },
      },
      select: { id: true },
    });
    if (!patient) return NextResponse.json({ error: "Patient not found." }, { status: 404 });

    const updated = await prisma.$transaction(async (transaction) => {
      const current = await transaction.patient.findUniqueOrThrow({
        where: { id: patient.id },
        select: {
          allowEmailNotifications: true,
          allowSmsNotifications: true,
          allowWhatsAppNotifications: true,
          notificationConsentAt: true,
        },
      });
      const nextConsent = {
        allowEmailNotifications:
          parsed.data.allowEmailNotifications ?? current.allowEmailNotifications,
        allowSmsNotifications:
          parsed.data.allowSmsNotifications ?? current.allowSmsNotifications,
        allowWhatsAppNotifications:
          parsed.data.allowWhatsAppNotifications ?? current.allowWhatsAppNotifications,
      };
      const consentChanged =
        parsed.data.allowEmailNotifications !== undefined ||
        parsed.data.allowSmsNotifications !== undefined ||
        parsed.data.allowWhatsAppNotifications !== undefined;
      const newlyConsented =
        (!current.allowEmailNotifications && nextConsent.allowEmailNotifications) ||
        (!current.allowSmsNotifications && nextConsent.allowSmsNotifications) ||
        (!current.allowWhatsAppNotifications && nextConsent.allowWhatsAppNotifications);
      const hasConsent = Object.values(nextConsent).some(Boolean);
      const result = await transaction.patient.update({
        where: { id: patient.id },
        data: {
          fullName: parsed.data.fullName,
          mobile: parsed.data.mobile === undefined ? undefined : parsed.data.mobile.replace(/\s+/g, "") || null,
          email: parsed.data.email === undefined ? undefined : parsed.data.email || null,
          address: parsed.data.address === undefined ? undefined : parsed.data.address || null,
          emergencyContact: parsed.data.emergencyContact === undefined ? undefined : parsed.data.emergencyContact || null,
          ...nextConsent,
          ...(consentChanged
            ? { notificationConsentAt: hasConsent ? (newlyConsented ? new Date() : current.notificationConsentAt) : null }
            : {}),
        },
        select: { id: true, patientNumber: true, fullName: true },
      });
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "patient.updated",
        entityType: "patient",
        entityId: patient.id,
        metadata: { branchId: parsed.data.branchId, consentChanged },
      });
      return result;
    });
    return NextResponse.json({ patient: updated });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Patient update failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Patient update failed." }, { status: 500 });
  }
}
