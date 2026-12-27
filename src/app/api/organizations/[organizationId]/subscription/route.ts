import { NextResponse } from "next/server";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ organizationId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "subscription:manage",
    });
    const [subscription, branches, doctors, staff] = await Promise.all([
      prisma.organizationSubscription.findUnique({
        where: { organizationId },
        include: {
          plan: true,
          invoices: {
            include: { payments: true },
            orderBy: { createdAt: "desc" },
            take: 50,
          },
        },
      }),
      prisma.branch.count({ where: { organizationId } }),
      prisma.doctorProfile.count({ where: { organizationId, active: true } }),
      prisma.staffProfile.count({ where: { organizationId, employmentStatus: "ACTIVE" } }),
    ]);
    if (!subscription) return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
    return NextResponse.json({
      subscription,
      usage: { branches, doctors, staff },
    });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
