import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/http-security";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";

const patientInput = z.object({
  branchId: z.string().min(1),
  fullName: z.string().trim().min(2).max(120),
  mobile: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  dateOfBirth: z.iso.date().optional().or(z.literal("")),
  gender: z.enum(["FEMALE", "MALE", "OTHER", "UNDISCLOSED"]).optional(),
  address: z.string().trim().max(500).optional(),
  emergencyContact: z.string().trim().max(100).optional(),
  allowEmailNotifications: z.boolean().default(false),
  allowSmsNotifications: z.boolean().default(false),
  allowWhatsAppNotifications: z.boolean().default(false),
  confirmDuplicates: z.boolean().default(false),
});

type RouteContext = { params: Promise<{ organizationId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;
  const url = new URL(request.url);
  const branchId = url.searchParams.get("branchId") ?? undefined;
  const search = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);

  try {
    const access = await requireClinicAccess({
      userId,
      organizationId,
      permission: "patient:read",
      branchId,
    });
    const branchFilter =
      access.role === "OWNER" || access.role === "ORG_ADMIN"
        ? branchId
          ? { branchAccess: { some: { branchId } } }
          : {}
        : {
            branchAccess: {
              some: { branchId: { in: branchId ? [branchId] : access.assignedBranchIds } },
            },
          };
    const patients = await prisma.patient.findMany({
      where: {
        organizationId,
        ...branchFilter,
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: "insensitive" } },
                { patientNumber: { contains: search, mode: "insensitive" } },
                { mobile: { contains: search } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        patientNumber: true,
        fullName: true,
        mobile: true,
        email: true,
        dateOfBirth: true,
        gender: true,
        address: true,
        emergencyContact: true,
        mobileVerified: true,
        createdAt: true,
        allowEmailNotifications: true,
        allowSmsNotifications: true,
        allowWhatsAppNotifications: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      skip: (page - 1) * 50,
    });
    return NextResponse.json({ patients, page, pageSize: 50 });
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
    return NextResponse.json({ error: "Invalid patient details." }, { status: 400 });
  }
  const parsed = patientInput.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid patient details." }, { status: 400 });
  const input = parsed.data;

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "patient:create",
      branchId: input.branchId,
    });

    const mobile = input.mobile?.replace(/\s+/g, "") || null;
    const candidates =
      mobile || input.fullName
        ? await prisma.patient.findMany({
            where: {
              organizationId,
              branchAccess: { some: { branchId: input.branchId } },
              OR: [
                ...(mobile ? [{ mobile }] : []),
                { fullName: { equals: input.fullName, mode: "insensitive" as const } },
              ],
            },
            select: { id: true, patientNumber: true, fullName: true, mobile: true },
            take: 5,
          })
        : [];

    if (candidates.length && !input.confirmDuplicates) {
      return NextResponse.json(
        {
          error: "Possible existing patient records found. Confirm to create a separate record.",
          possibleDuplicates: candidates,
        },
        { status: 409 },
      );
    }

    const patient = await prisma.$transaction(async (transaction) => {
      const sequence = await transaction.organization.update({
        where: { id: organizationId },
        data: { patientSequence: { increment: 1 } },
        select: { patientSequence: true },
      });
      const created = await transaction.patient.create({
        data: {
          organizationId,
          patientNumber: `PAT-${String(sequence.patientSequence).padStart(6, "0")}`,
          fullName: input.fullName,
          mobile,
          email: input.email || null,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          gender: input.gender ?? null,
          address: input.address || null,
          emergencyContact: input.emergencyContact || null,
          allowEmailNotifications: input.allowEmailNotifications,
          allowSmsNotifications: input.allowSmsNotifications,
          allowWhatsAppNotifications: input.allowWhatsAppNotifications,
          notificationConsentAt:
            input.allowEmailNotifications || input.allowSmsNotifications || input.allowWhatsAppNotifications
              ? new Date()
              : null,
          branchAccess: { create: { branchId: input.branchId } },
        },
        select: { id: true, patientNumber: true, fullName: true },
      });
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "patient.created",
        entityType: "patient",
        entityId: created.id,
        metadata: { branchId: input.branchId },
      });
      return created;
    });
    return NextResponse.json({ patient }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Patient registration failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Patient registration failed." }, { status: 500 });
  }
}
