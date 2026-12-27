import { NextResponse } from "next/server";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";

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
      permission: "appointment:read",
      branchId,
    });
    const doctors = await prisma.doctorProfile.findMany({
      where: {
        organizationId,
        branchId,
        active: true,
        ...(access.role === "DOCTOR" ? { userId } : {}),
      },
      select: { id: true, name: true, specialization: true },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ doctors });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
