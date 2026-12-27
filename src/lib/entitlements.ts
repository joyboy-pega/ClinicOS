import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type EntitledResource = "branches" | "doctors" | "staff";

export class EntitlementLimitError extends Error {
  readonly status = 403;

  constructor(resource: EntitledResource) {
    super(`The organization's plan limit for ${resource} has been reached.`);
    this.name = "EntitlementLimitError";
  }
}

export async function assertCanCreate(organizationId: string, resource: EntitledResource) {
  return assertCanCreateWithClient(prisma, organizationId, resource);
}

type EntitlementClient = Pick<
  Prisma.TransactionClient,
  "organizationSubscription" | "branch" | "doctorProfile" | "staffProfile"
>;

export async function assertCanCreateWithClient(
  client: EntitlementClient,
  organizationId: string,
  resource: EntitledResource,
) {
  const subscription = await client.organizationSubscription.findUnique({
    where: { organizationId },
    include: { plan: { select: { maxBranches: true, maxDoctors: true, maxStaff: true } } },
  });
  if (!subscription || ["CANCELLED", "SUSPENDED", "EXPIRED"].includes(subscription.status)) {
    throw new EntitlementLimitError(resource);
  }

  const currentCount =
    resource === "branches"
      ? await client.branch.count({ where: { organizationId } })
      : resource === "doctors"
        ? await client.doctorProfile.count({ where: { organizationId, active: true } })
        : await client.staffProfile.count({ where: { organizationId, employmentStatus: "ACTIVE" } });
  const maximum =
    resource === "branches"
      ? subscription.plan.maxBranches
      : resource === "doctors"
        ? subscription.plan.maxDoctors
        : subscription.plan.maxStaff;

  if (currentCount >= maximum) throw new EntitlementLimitError(resource);
}
