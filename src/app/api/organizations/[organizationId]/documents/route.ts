import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { isSameOrigin } from "@/lib/http-security";
import { prisma } from "@/lib/prisma";
import {
  deletePrivateObject,
  isValidDocument,
  MAX_DOCUMENT_BYTES,
  newPrivateStorageKey,
  putPrivateObject,
  scanDocument,
  StorageConfigurationError,
} from "@/modules/storage/object-storage";

const documentFields = z.object({
  branchId: z.string().min(1),
  patientId: z.string().min(1),
  category: z.enum([
    "BLOOD_REPORT",
    "PATHOLOGY",
    "IMAGING",
    "PRESCRIPTION",
    "CERTIFICATE",
    "REFERRAL",
    "OTHER",
  ]),
  consultationId: z.string().optional(),
  appointmentId: z.string().optional(),
});
type RouteContext = { params: Promise<{ organizationId: string }> };

function safeFileName(name: string) {
  return name
    .replace(/[\\/]/g, "_")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 180);
}

export async function GET(request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId } = await context.params;
  const url = new URL(request.url);
  const branchId = url.searchParams.get("branchId");
  const patientId = url.searchParams.get("patientId");
  if (!branchId || !patientId) {
    return NextResponse.json({ error: "Branch and patient are required." }, { status: 400 });
  }

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "document:read",
      branchId,
    });
    const documents = await prisma.medicalDocument.findMany({
      where: {
        organizationId,
        branchId,
        patientId,
        patient: { branchAccess: { some: { branchId } } },
      },
      select: {
        id: true,
        category: true,
        originalName: true,
        contentType: true,
        sizeBytes: true,
        createdAt: true,
        uploadedById: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ documents });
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
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid document upload." }, { status: 400 });
  }

  const file = form.get("file");
  const fields = documentFields.safeParse({
    branchId: form.get("branchId"),
    patientId: form.get("patientId"),
    category: form.get("category"),
    consultationId: form.get("consultationId") || undefined,
    appointmentId: form.get("appointmentId") || undefined,
  });
  if (!fields.success || !(file instanceof File)) {
    return NextResponse.json({ error: "Invalid document upload." }, { status: 400 });
  }
  if (file.size < 1 || file.size > MAX_DOCUMENT_BYTES) {
    return NextResponse.json({ error: "Document must be between 1 byte and 10 MB." }, { status: 413 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isValidDocument(bytes, file.type)) {
    return NextResponse.json({ error: "Only valid PDF, JPEG, and PNG documents are accepted." }, { status: 415 });
  }

  try {
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "document:write",
      branchId: fields.data.branchId,
    });
    const patient = await prisma.patient.findFirst({
      where: {
        id: fields.data.patientId,
        organizationId,
        branchAccess: { some: { branchId: fields.data.branchId } },
      },
      select: { id: true },
    });
    if (!patient) return NextResponse.json({ error: "Patient not found." }, { status: 404 });

    if (fields.data.consultationId) {
      const consultation = await prisma.consultation.findFirst({
        where: {
          id: fields.data.consultationId,
          organizationId,
          branchId: fields.data.branchId,
          patientId: patient.id,
        },
        select: { id: true },
      });
      if (!consultation) return NextResponse.json({ error: "Consultation not found." }, { status: 404 });
    }
    if (fields.data.appointmentId) {
      const appointment = await prisma.appointment.findFirst({
        where: {
          id: fields.data.appointmentId,
          organizationId,
          branchId: fields.data.branchId,
          patientId: patient.id,
        },
        select: { id: true },
      });
      if (!appointment) return NextResponse.json({ error: "Appointment not found." }, { status: 404 });
    }

    await scanDocument(bytes, file.name, file.type);
    const key = newPrivateStorageKey(organizationId, patient.id);
    await putPrivateObject(key, bytes, file.type);
    try {
      const document = await prisma.$transaction(async (transaction) => {
        const created = await transaction.medicalDocument.create({
          data: {
            organizationId,
            branchId: fields.data.branchId,
            patientId: patient.id,
            uploadedById: userId,
            category: fields.data.category,
            originalName: safeFileName(file.name) || "medical-document",
            storageKey: key,
            contentType: file.type,
            sizeBytes: file.size,
            consultationId: fields.data.consultationId,
            appointmentId: fields.data.appointmentId,
          },
          select: { id: true, category: true, originalName: true, createdAt: true },
        });
        await writeAuditLog(transaction, {
          organizationId,
          actorId: userId,
          action: "document.uploaded",
          entityType: "document",
          entityId: created.id,
          metadata: { branchId: fields.data.branchId, patientId: patient.id },
        });
        return created;
      });
      return NextResponse.json({ document }, { status: 201 });
    } catch (error) {
      await deletePrivateObject(key);
      throw error;
    }
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof StorageConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Document upload failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to upload the document." }, { status: 500 });
  }
}
