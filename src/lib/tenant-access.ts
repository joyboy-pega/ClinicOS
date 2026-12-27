import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, canAccessBranch, type Permission } from "@/lib/rbac";

export class TenantAuthorizationError extends Error {
  readonly status = 403;

  constructor() {
    super("You are not authorized to perform this action.");
    this.name = "TenantAuthorizationError";
  }
}

export async function requireClinicAccess(input: {
  userId: string;
  organizationId: string;
  permission: Permission;
  branchId?: string;
}) {
  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: input.userId,
        organizationId: input.organizationId,
      },
    },
    include: {
      customRole: { select: { permissions: true } },
      branchAccess: { select: { branchId: true } },
    },
  });

  if (
    !membership ||
    !hasPermission(
      membership.role,
      input.permission,
      membership.customRole?.permissions ?? [],
    )
  ) {
    throw new TenantAuthorizationError();
  }

  const assignedBranchIds = membership.branchAccess.map((entry) => entry.branchId);
  if (input.branchId) {
    const branch = await prisma.branch.findFirst({
      where: {
        id: input.branchId,
        organizationId: input.organizationId,
      },
      select: { id: true },
    });
    if (
      !branch ||
      !canAccessBranch(membership.role, input.branchId, assignedBranchIds)
    ) {
      throw new TenantAuthorizationError();
    }
  }

  return {
    membership,
    assignedBranchIds,
    organizationId: input.organizationId,
    role: membership.role,
  };
}

export async function getAuthenticatedUserId() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id ?? null;
}

export async function writeAuditLog(
  transaction: Prisma.TransactionClient,
  input: {
    organizationId: string;
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Prisma.InputJsonValue;
  },
) {
  await transaction.auditLog.create({
    data: {
      ...input,
      metadata: input.metadata,
    },
  });
}
