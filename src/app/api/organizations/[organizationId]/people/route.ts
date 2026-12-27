import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { isSameOrigin } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";
import { assertCanCreateWithClient, EntitlementLimitError } from "@/lib/entitlements";

const personInput = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("doctor"),
    branchId: z.string().min(1),
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional(),
    specialization: z.string().trim().max(120).optional(),
    registrationNo: z.string().trim().max(80).optional(),
    userId: z.string().optional(),
  }),
  z.object({
    type: z.literal("staff"),
    branchId: z.string().min(1),
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional(),
    department: z.string().trim().max(80).optional(),
    roleName: z.enum(["BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST", "ACCOUNTANT"]),
  }),
]);

type RouteContext = { params: Promise<{ organizationId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;
  const branchId = new URL(request.url).searchParams.get("branchId") ?? undefined;

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "staff:manage",
      branchId,
    });
    const branchIds =
      access.role === "OWNER" || access.role === "ORG_ADMIN"
        ? branchId
          ? [branchId]
          : undefined
        : branchId
          ? [branchId]
          : access.assignedBranchIds;
    const [doctors, staff] = await Promise.all([
      prisma.doctorProfile.findMany({
        where: { organizationId, active: true, ...(branchIds ? { branchId: { in: branchIds } } : {}) },
        orderBy: { name: "asc" },
      }),
      prisma.staffProfile.findMany({
        where: {
          organizationId,
          employmentStatus: "ACTIVE",
          roleName: { not: "DOCTOR" },
          ...(branchIds ? { branchId: { in: branchIds } } : {}),
        },
        orderBy: { name: "asc" },
      }),
    ]);
    return NextResponse.json({ doctors, staff });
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
    return NextResponse.json({ error: "Invalid staff or doctor details." }, { status: 400 });
  }
  const parsed = personInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid staff or doctor details." }, { status: 400 });

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "staff:manage",
      branchId: parsed.data.branchId,
    });
    const branch = await prisma.branch.findFirst({
      where: { id: parsed.data.branchId, organizationId },
      select: { id: true },
    });
    if (!branch) return NextResponse.json({ error: "Branch not found." }, { status: 404 });

    const requestedUserId = parsed.data.type === "doctor" ? parsed.data.userId : undefined;
    const account = requestedUserId
      ? await prisma.user.findUnique({ where: { id: requestedUserId }, select: { id: true } })
      : parsed.data.email
        ? await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() }, select: { id: true } })
        : null;
    if (requestedUserId && !account) {
      return NextResponse.json({ error: "The linked account was not found." }, { status: 404 });
    }
    if (account) {
      const linkedMembership = await prisma.membership.findFirst({
        where: {
          userId: account.id,
          organizationId,
          role: parsed.data.type === "doctor" ? "DOCTOR" : parsed.data.roleName,
          branchAccess: { some: { branchId: parsed.data.branchId } },
        },
        select: { id: true },
      });
      if (!linkedMembership) {
        return NextResponse.json(
          { error: "Add the verified account to this branch with the matching role before linking its profile." },
          { status: 400 },
        );
      }
    }

    const created = await prisma.$transaction(async (transaction) => {
      await assertCanCreateWithClient(
        transaction,
        organizationId,
        parsed.data.type === "doctor" ? "doctors" : "staff",
      );
      if (parsed.data.type === "doctor") {
        const doctor = await transaction.doctorProfile.create({
          data: {
            organizationId,
            branchId: parsed.data.branchId,
            name: parsed.data.name,
            email: parsed.data.email || null,
            phone: parsed.data.phone || null,
            userId: account?.id,
            specialization: parsed.data.specialization || null,
            registrationNo: parsed.data.registrationNo || null,
            assignments: { create: { branchId: parsed.data.branchId } },
          },
        });
        if (account) {
          await assertCanCreateWithClient(transaction, organizationId, "staff");
          await transaction.staffProfile.create({
            data: {
              organizationId,
              branchId: parsed.data.branchId,
              userId: account.id,
              name: parsed.data.name,
              email: parsed.data.email || null,
              phone: parsed.data.phone || null,
              roleName: "DOCTOR",
            },
          });
        }
        await writeAuditLog(transaction, {
          organizationId,
          actorId: userId,
          action: "doctor.created",
          entityType: "doctor",
          entityId: doctor.id,
          metadata: { branchId: doctor.branchId },
        });
        return { type: "doctor" as const, person: doctor };
      }

      const staffMember = await transaction.staffProfile.create({
        data: {
          organizationId,
          branchId: parsed.data.branchId,
          userId: account?.id,
          name: parsed.data.name,
          email: parsed.data.email || null,
          phone: parsed.data.phone || null,
          department: parsed.data.department || null,
          roleName: parsed.data.roleName,
        },
      });
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "staff.created",
        entityType: "staff",
        entityId: staffMember.id,
        metadata: { branchId: staffMember.branchId, roleName: staffMember.roleName },
      });
      return { type: "staff" as const, person: staffMember };
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof EntitlementLimitError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Staff or doctor creation failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to create the profile." }, { status: 500 });
  }
}
