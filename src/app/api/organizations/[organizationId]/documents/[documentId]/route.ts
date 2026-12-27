import { NextResponse } from "next/server";
import { getAuthenticatedUserId, requireClinicAccess, TenantAuthorizationError, writeAuditLog } from "@/lib/tenant-access";
import { prisma } from "@/lib/prisma";
import { getPrivateObject, StorageConfigurationError } from "@/modules/storage/object-storage";

type RouteContext = { params: Promise<{ organizationId: string; documentId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const userId = await getAuthenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { organizationId, documentId } = await context.params;

  try {
    const document = await prisma.medicalDocument.findFirst({
      where: {
        id: documentId,
        organizationId,
      },
      select: {
        id: true,
        branchId: true,
        patientId: true,
        storageKey: true,
        contentType: true,
        originalName: true,
      },
    });
    if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    await requireClinicAccess({
      userId,
      organizationId,
      permission: "document:read",
      branchId: document.branchId,
    });
    const patientAccess = await prisma.patientBranchAccess.findUnique({
      where: {
        patientId_branchId: {
          patientId: document.patientId,
          branchId: document.branchId,
        },
      },
      select: { id: true },
    });
    if (!patientAccess) return NextResponse.json({ error: "Document not found." }, { status: 404 });

    await prisma.$transaction(async (transaction) => {
      await writeAuditLog(transaction, {
        organizationId,
        actorId: userId,
        action: "document.accessed",
        entityType: "document",
        entityId: document.id,
        metadata: { branchId: document.branchId },
      });
    });
    const object = await getPrivateObject(document.storageKey, {
      contentType: document.contentType,
      fileName: document.originalName,
    });
    if (object.redirectUrl) return NextResponse.redirect(object.redirectUrl, { status: 307 });
    return new NextResponse(object.bytes, {
      headers: {
        "Content-Type": document.contentType,
        "Content-Disposition": `attachment; filename="${document.originalName.replace(/["\\]/g, "_")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof TenantAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof StorageConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Document retrieval failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Unable to retrieve the document." }, { status: 500 });
  }
}
