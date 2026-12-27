import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";

const windowInput = z.object({
  weekday: z.number().int().min(0).max(6),
  startsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
const scheduleInput = z.object({
  branchId: z.string().min(1),
  windows: z.array(windowInput).max(30),
});
type RouteContext = { params: Promise<{ organizationId: string; doctorId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, doctorId } = await context.params;
  const branchId = new URL(request.url).searchParams.get("branchId");
  if (!branchId) return NextResponse.json({ error: "Branch is required." }, { status: 400 });

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "appointment:read",
      branchId,
    });
    const doctor = await prisma.doctorProfile.findFirst({
      where: { id: doctorId, organizationId, branchId },
      select: { id: true },
    });
    if (!doctor) return NextResponse.json({ error: "Doctor not found." }, { status: 404 });
    const windows = await prisma.availability.findMany({
      where: { doctorId, branchId, active: true },
      orderBy: [{ weekday: "asc" }, { startsAt: "asc" }],
    });
    return NextResponse.json({ windows });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function PUT(request: Request, context: RouteContext) {
  if (!isSameOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, doctorId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid availability schedule." }, { status: 400 });
  }
  const parsed = scheduleInput.safeParse(body);
  if (
    !parsed.success ||
    parsed.data.windows.some((window) => window.startsAt >= window.endsAt) ||
    new Set(parsed.data.windows.map((window) => `${window.weekday}:${window.startsAt}:${window.endsAt}`)).size !==
      parsed.data.windows.length
  ) {
    return NextResponse.json({ error: "Invalid availability schedule." }, { status: 400 });
  }
  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "staff:manage",
      branchId: parsed.data.branchId,
    });
    const doctor = await prisma.doctorProfile.findFirst({
      where: { id: doctorId, organizationId, branchId: parsed.data.branchId },
      select: { id: true },
    });
    if (!doctor) return NextResponse.json({ error: "Doctor not found." }, { status: 404 });

    const windows = await prisma.$transaction(async (transaction) => {
      await transaction.availability.deleteMany({ where: { doctorId, branchId: parsed.data.branchId } });
      const created = await Promise.all(
        parsed.data.windows.map((window) =>
          transaction.availability.create({
            data: { ...window, doctorId, branchId: parsed.data.branchId },
          }),
        ),
      );
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "doctor.availability.updated",
        entityType: "doctor",
        entityId: doctorId,
        metadata: { branchId: parsed.data.branchId, windows: created.length },
      });
      return created;
    });
    return NextResponse.json({ windows });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Availability update failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to update availability." }, { status: 500 });
  }
}
