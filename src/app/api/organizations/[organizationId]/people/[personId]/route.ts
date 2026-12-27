import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";

const updateInput = z.object({
  type: z.enum(["doctor", "staff"]),
  branchId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  active: z.boolean().optional(),
  specialization: z.string().trim().max(120).optional(),
  registrationNo: z.string().trim().max(80).optional(),
  department: z.string().trim().max(80).optional(),
  roleName: z.enum(["BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST", "ACCOUNTANT"]).optional(),
});

type RouteContext = { params: Promise<{ organizationId: string; personId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, personId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
  }
  const parsed = updateInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
  const input = parsed.data;

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "staff:manage",
      branchId: input.branchId,
    });
    const branch = await prisma.branch.findFirst({
      where: { id: input.branchId, organizationId },
      select: { id: true },
    });
    if (!branch) return NextResponse.json({ error: "Branch not found." }, { status: 404 });

    const result = await prisma.$transaction(async (transaction) => {
      if (input.type === "doctor") {
        const doctor = await transaction.doctorProfile.findFirst({
          where: { id: personId, organizationId },
          select: { id: true, branchId: true },
        });
        if (!doctor) return null;
        if (doctor.branchId !== input.branchId) {
          await transaction.doctorBranchAssignment.updateMany({
            where: { doctorId: doctor.id, endedAt: null },
            data: { endedAt: new Date() },
          });
          await transaction.doctorBranchAssignment.create({
            data: { doctorId: doctor.id, branchId: input.branchId },
          });
        }
        const updated = await transaction.doctorProfile.update({
          where: { id: doctor.id },
          data: {
            branchId: input.branchId,
            name: input.name,
            email: input.email || null,
            phone: input.phone || null,
            active: input.active ?? true,
            specialization: input.specialization || null,
            registrationNo: input.registrationNo || null,
          },
        });
        await writeAuditLog(transaction, {
          organizationId,
          actorId: userId,
          action: doctor.branchId === input.branchId ? "doctor.updated" : "doctor.transferred",
          entityType: "doctor",
          entityId: doctor.id,
          metadata: { previousBranchId: doctor.branchId, branchId: input.branchId },
        });
        return updated;
      }

      const staff = await transaction.staffProfile.findFirst({
        where: { id: personId, organizationId },
        select: { id: true, branchId: true },
      });
      if (!staff) return null;
      const updated = await transaction.staffProfile.update({
        where: { id: staff.id },
        data: {
          branchId: input.branchId,
          name: input.name,
          email: input.email || null,
          phone: input.phone || null,
          department: input.department || null,
          roleName: input.roleName ?? undefined,
          employmentStatus: input.active === false ? "INACTIVE" : "ACTIVE",
        },
      });
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "staff.updated",
        entityType: "staff",
        entityId: staff.id,
        metadata: { previousBranchId: staff.branchId, branchId: input.branchId },
      });
      return updated;
    });
    if (!result) return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    return NextResponse.json({ person: result });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Profile update failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to update the profile." }, { status: 500 });
  }
}
