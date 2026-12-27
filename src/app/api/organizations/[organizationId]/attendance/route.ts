import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError } from "@/lib/tenant-access";
import { isSameOrigin } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";
import {
  AttendanceConflictError,
  recordAttendance,
  workDateForTimezone,
} from "@/modules/attendance/workflow";

const inputSchema = z.object({
  branchId: z.string().min(1),
  action: z.enum(["CHECK_IN", "CHECK_OUT"]),
  staffId: z.string().optional(),
  eventId: z.uuid().optional(),
  occurredAt: z.iso.datetime().optional(),
  correctionNote: z.string().trim().min(5).max(500).optional(),
});
type RouteContext = { params: Promise<{ organizationId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;
  const url = new URL(request.url);
  const branchId = url.searchParams.get("branchId");
  const day = url.searchParams.get("date");
  if (!branchId) return NextResponse.json({ error: "Branch is required." }, { status: 400 });
  const parsedDay = day ? z.iso.date().safeParse(day) : null;
  if (day && !parsedDay?.success) return NextResponse.json({ error: "Invalid date." }, { status: 400 });

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "attendance:record",
      branchId,
    });
    const selfOnly = !["OWNER", "ORG_ADMIN", "BRANCH_MANAGER"].includes(access.role);
    const records = await prisma.attendanceRecord.findMany({
      where: {
        organizationId,
        branchId,
        ...(parsedDay?.success ? { workDate: new Date(`${parsedDay.data}T00:00:00.000Z`) } : {}),
        ...(selfOnly ? { staff: { userId } } : {}),
      },
      include: { staff: { select: { id: true, name: true, roleName: true } } },
      orderBy: [{ workDate: "desc" }, { checkInAt: "desc" }],
      take: 200,
    });
    return NextResponse.json({ records });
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
    return NextResponse.json({ error: "Invalid attendance event." }, { status: 400 });
  }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid attendance event." }, { status: 400 });
  const input = parsed.data;
  const isCorrection = Boolean(input.staffId);

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: isCorrection ? "attendance:correct" : "attendance:record",
      branchId: input.branchId,
    });
    if (isCorrection && !input.correctionNote) {
      return NextResponse.json({ error: "Manual corrections require a reason." }, { status: 400 });
    }
    const [branch, staff] = await Promise.all([
      prisma.branch.findFirst({
        where: { id: input.branchId, organizationId },
        select: { id: true, timezone: true },
      }),
      prisma.staffProfile.findFirst({
        where: {
          organizationId,
          branchId: input.branchId,
          employmentStatus: "ACTIVE",
          ...(input.staffId ? { id: input.staffId } : { userId }),
        },
        select: { id: true },
      }),
    ]);
    if (!branch || !staff) return NextResponse.json({ error: "Staff member or branch not found." }, { status: 404 });
    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
    if (Math.abs(Date.now() - occurredAt.getTime()) > 5 * 60 * 1000 && !isCorrection) {
      return NextResponse.json({ error: "Attendance timestamp is outside the allowed time window." }, { status: 400 });
    }
    const workDate = workDateForTimezone(occurredAt, branch.timezone);
    const result = await prisma.$transaction(
      (transaction) =>
        recordAttendance(transaction, {
          organizationId,
          branchId: branch.id,
          staffId: staff.id,
          workDate,
          action: input.action,
          occurredAt,
          actorId: userId,
          eventId: input.eventId,
          source: isCorrection ? "MANUAL_CORRECTION" : "DASHBOARD",
          correctionNote: input.correctionNote,
        }),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ attendance: result.record, duplicate: result.duplicate }, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (
      error instanceof AttendanceConflictError ||
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
    ) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Attendance update failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to record attendance." }, { status: 500 });
  }
}
