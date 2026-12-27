import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanCreateWithClient, EntitlementLimitError } from "@/lib/entitlements";
import { isSameOrigin } from "@/lib/http-security";
import {
  getAuthenticatedUserId,
  requireClinicAccess,
  TenantAuthorizationError,
  writeAuditLog,
} from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";

const branchInput = z.object({
  name: z.string().trim().min(2).max(120),
  timezone: z.string().trim().min(1).max(100).default("Asia/Kolkata"),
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
      permission: "branch:manage",
    });
    const branches = await prisma.branch.findMany({
      where: {
        organizationId,
        ...(!["OWNER", "ORG_ADMIN"].includes(access.role)
          ? { id: { in: access.assignedBranchIds } }
          : {}),
      },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ branches });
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
    return NextResponse.json({ error: "Invalid branch details." }, { status: 400 });
  }
  const parsed = branchInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid branch details." }, { status: 400 });
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: parsed.data.timezone });
  } catch {
    return NextResponse.json({ error: "Invalid branch time zone." }, { status: 400 });
  }

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "branch:manage",
    });
    if (!["OWNER", "ORG_ADMIN"].includes(access.role)) {
      return NextResponse.json({ error: "Only organization admins can add branches." }, { status: 403 });
    }
    const branch = await prisma.$transaction(
      async (transaction) => {
        await assertCanCreateWithClient(transaction, organizationId, "branches");
        const created = await transaction.branch.create({
          data: {
            organizationId,
            name: parsed.data.name,
            timezone: parsed.data.timezone,
          },
        });
        await writeAuditLog(transaction, {
          organizationId,
          actorId: userId,
          action: "branch.created",
          entityType: "branch",
          entityId: created.id,
        });
        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof EntitlementLimitError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "A branch with this name already exists." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Please retry creating the branch." }, { status: 409 });
    }
    console.error("Branch creation failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to create the branch." }, { status: 500 });
  }
}
