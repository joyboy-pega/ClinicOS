import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isSameOrigin } from "@/lib/http-security";
import { organizationInput } from "@/lib/organization-input";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid organization details." }, { status: 400 });
  }

  const parsed = organizationInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid organization details." }, { status: 400 });
  }
  const input = parsed.data;

  const existingMembership = await prisma.membership.findFirst({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (existingMembership) {
    return NextResponse.json(
      { error: "An organization is already associated with this account." },
      { status: 409 },
    );
  }

  const slugBase =
    input.name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70) || "clinic";
  const slug = `${slugBase}-${crypto.randomUUID().slice(0, 8)}`;

  let organization;
  try {
    organization = await prisma.$transaction(async (transaction) => {
      const createdOrganization = await transaction.organization.create({
        data: { name: input.name, slug },
      });
      await transaction.branch.create({
        data: {
          organizationId: createdOrganization.id,
          name: input.branchName,
        },
      });
      await transaction.membership.create({
        data: {
          userId: session.user.id,
          organizationId: createdOrganization.id,
          role: "OWNER",
        },
      });
      const trialPlan = await transaction.subscriptionPlan.upsert({
        where: { name: "Trial" },
        update: {},
        create: {
          name: "Trial",
          monthlyPrice: 0,
          annualPrice: 0,
          maxBranches: Number(process.env.DEFAULT_TRIAL_MAX_BRANCHES ?? 3),
          maxDoctors: Number(process.env.DEFAULT_TRIAL_MAX_DOCTORS ?? 10),
          maxStaff: Number(process.env.DEFAULT_TRIAL_MAX_STAFF ?? 50),
          features: ["CLINIC_CORE"],
        },
      });
      await transaction.organizationSubscription.create({
        data: {
          organizationId: createdOrganization.id,
          planId: trialPlan.id,
          status: "TRIAL",
        },
      });
      return createdOrganization;
    });
  } catch (error) {
    console.error(
      "Initial organization provisioning failed.",
      error instanceof Error ? error.name : "Unknown error",
    );
    return NextResponse.json(
      { error: "The clinic workspace could not be created. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { id: organization.id, name: organization.name },
    { status: 201 },
  );
}
