import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { isSameOrigin } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";

const memberInput = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(["ORG_ADMIN", "BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST", "ACCOUNTANT", "CUSTOM"]),
  customRoleId: z.string().optional(),
  branchIds: z.array(z.string().min(1)).max(100),
});

type RouteContext = { params: Promise<{ organizationId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "staff:manage",
    });
    const members = await prisma.membership.findMany({
      where: {
        organizationId,
        ...(access.role === "OWNER" || access.role === "ORG_ADMIN"
          ? {}
          : { branchAccess: { some: { branchId: { in: access.assignedBranchIds } } } }),
      },
      include: {
        user: { select: { id: true, name: true, email: true, emailVerified: true } },
        customRole: { select: { id: true, name: true } },
        branchAccess: { include: { branch: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ members });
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
    return NextResponse.json({ error: "Invalid membership details." }, { status: 400 });
  }
  const parsed = memberInput.safeParse(body);
  if (
    !parsed.success ||
    (parsed.data.role === "CUSTOM" && !parsed.data.customRoleId) ||
    (parsed.data.role !== "ORG_ADMIN" && parsed.data.branchIds.length === 0)
  ) {
    return NextResponse.json({ error: "Invalid membership details." }, { status: 400 });
  }

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "staff:manage",
    });
    const { email, role, customRoleId, branchIds } = parsed.data;
    if (role === "ORG_ADMIN" && access.role !== "OWNER") {
      return NextResponse.json({ error: "Only an owner can assign organization admin access." }, { status: 403 });
    }

    const [user, branches, customRole] = await Promise.all([
      prisma.user.findUnique({
        where: { email: email.toLowerCase() },
        select: { id: true, emailVerified: true },
      }),
      prisma.branch.findMany({
        where: {
          organizationId,
          id: { in: [...new Set(branchIds)] },
        },
        select: { id: true },
      }),
      customRoleId
        ? prisma.role.findFirst({ where: { id: customRoleId, organizationId }, select: { id: true } })
        : Promise.resolve(null),
    ]);

    if (!user || !user.emailVerified) {
      return NextResponse.json(
        { error: "The user must create and verify their ClinicOS account before being added." },
        { status: 404 },
      );
    }
    if (branches.length !== new Set(branchIds).size) {
      return NextResponse.json({ error: "One or more branches do not belong to this organization." }, { status: 400 });
    }
    if (role === "CUSTOM" && !customRole) {
      return NextResponse.json({ error: "Custom role not found in this organization." }, { status: 400 });
    }
    if (
      access.role !== "OWNER" &&
      access.role !== "ORG_ADMIN" &&
      branches.some((branch) => !access.assignedBranchIds.includes(branch.id))
    ) {
      return NextResponse.json({ error: "You cannot assign access outside your branches." }, { status: 403 });
    }

    const member = await prisma.$transaction(async (transaction) => {
      const created = await transaction.membership.create({
        data: {
          userId: user.id,
          organizationId,
          role,
          roleId: customRole?.id,
          branchAccess: {
            create: branches.map(({ id }) => ({ branchId: id })),
          },
        },
      });
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "membership.created",
        entityType: "membership",
        entityId: created.id,
        metadata: { role, branchIds: branches.map(({ id }) => id) },
      });
      return created;
    });

    return NextResponse.json({ membershipId: member.id }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "This user is already a member of the organization." }, { status: 409 });
    }
    console.error("Membership creation failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to add the organization member." }, { status: 500 });
  }
}
