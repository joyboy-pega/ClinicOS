import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError } from "@/lib/tenant-access";
import { isSameOrigin } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";

const leaveInput = z.object({
  branchId: z.string().min(1),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  reason: z.string().trim().min(3).max(1000),
});
type RouteContext = { params: Promise<{ organizationId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;
  const branchId = new URL(request.url).searchParams.get("branchId");
  if (!branchId) return NextResponse.json({ error: "Branch is required." }, { status: 400 });

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "leave:request",
      branchId,
    });
    const isReviewer = ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER"].includes(access.role);
    const requests = await prisma.leaveRequest.findMany({
      where: {
        organizationId,
        branchId,
        ...(!isReviewer ? { staff: { userId } } : {}),
      },
      include: { staff: { select: { id: true, name: true, roleName: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ requests });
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
    return NextResponse.json({ error: "Invalid leave request." }, { status: 400 });
  }
  const parsed = leaveInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid leave request." }, { status: 400 });
  const startsAt = new Date(parsed.data.startsAt);
  const endsAt = new Date(parsed.data.endsAt);
  if (startsAt >= endsAt || endsAt.getTime() - startsAt.getTime() > 31 * 24 * 60 * 60 * 1000) {
    return NextResponse.json({ error: "Leave date range is invalid." }, { status: 400 });
  }

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "leave:request",
      branchId: parsed.data.branchId,
    });
    const staff = await prisma.staffProfile.findFirst({
      where: {
        userId,
        organizationId,
        branchId: parsed.data.branchId,
        employmentStatus: "ACTIVE",
      },
      select: { id: true },
    });
    if (!staff) return NextResponse.json({ error: "An active staff profile is required." }, { status: 404 });
    const leave = await prisma.$transaction(async (transaction) => {
      const created = await transaction.leaveRequest.create({
        data: {
          organizationId,
          branchId: parsed.data.branchId,
          staffId: staff.id,
          startsAt,
          endsAt,
          reason: parsed.data.reason,
        },
      });
      await transaction.auditLog.create({
        data: {
          organizationId,
          actorId: userId,
          action: "leave.requested",
          entityType: "leave",
          entityId: created.id,
          metadata: { branchId: parsed.data.branchId },
        },
      });
      return created;
    });
    return NextResponse.json({ request: leave }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Leave request creation failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to submit the leave request." }, { status: 500 });
  }
}
