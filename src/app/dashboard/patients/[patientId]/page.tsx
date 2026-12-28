import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  FileText,
  Mail,
  MapPin,
  Phone,
  ReceiptText,
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusPill } from "@/components/workspace/status-pill";
import { UserAvatar } from "@/components/workspace/user-avatar";
import { prisma } from "@/lib/prisma";
import { hasPermission, isOrganizationWideRole } from "@/lib/rbac";
import { formatStatusLabel } from "@/lib/status-format";
import { getCurrentUser } from "@/lib/tenant";
import { cn } from "@/lib/utils";
import { fromMinorUnits, toMinorUnits } from "@/modules/billing/money";

function formatAge(dob: Date | null) {
  if (!dob) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
  return `${dob.toLocaleDateString()} (${age} yrs)`;
}

export default async function PatientProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ branchId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { patientId } = await params;
  const { branchId } = await searchParams;

  const membership = await prisma.membership.findFirst({
    where: { userId: user.id },
    include: {
      customRole: { select: { permissions: true } },
      branchAccess: { select: { branchId: true } },
      organization: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) redirect("/dashboard");

  const customPermissions = membership.customRole?.permissions ?? [];
  const canReadPatients = hasPermission(membership.role, "patient:read", customPermissions);
  if (!canReadPatients) {
    return (
      <main className="platform-denied">
        <p className="eyebrow">Restricted</p>
        <h1>Access denied</h1>
        <p className="muted-copy">You do not have permission to view patient profiles.</p>
        <p className="mt-4">
          <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to dashboard
          </Link>
        </p>
      </main>
    );
  }

  const assignedBranchIds = membership.branchAccess.map((entry) => entry.branchId);
  const orgWide = isOrganizationWideRole(membership.role);
  const branchFilter = orgWide ? {} : { branchId: { in: assignedBranchIds } };

  const canSeeAppointments = hasPermission(membership.role, "appointment:read", customPermissions);
  const canSeeClinical = hasPermission(membership.role, "clinical:read", customPermissions);
  const canSeeInvoices = hasPermission(membership.role, "invoice:read", customPermissions);
  const canSeeDocuments = hasPermission(membership.role, "document:read", customPermissions);

  const patient = await prisma.patient.findFirst({
    where: {
      id: patientId,
      organizationId: membership.organizationId,
      ...(!orgWide ? { branchAccess: { some: { branchId: { in: assignedBranchIds } } } } : {}),
    },
    include: {
      branchAccess: { include: { branch: { select: { id: true, name: true } } } },
    },
  });

  if (!patient) notFound();

  const [appointments, consultations, invoices, documents] = await Promise.all([
    canSeeAppointments
      ? prisma.appointment.findMany({
          where: { organizationId: membership.organizationId, patientId: patient.id, ...branchFilter },
          include: {
            doctor: { select: { name: true, specialization: true } },
            branch: { select: { name: true } },
          },
          orderBy: { startsAt: "desc" },
          take: 50,
        })
      : Promise.resolve([]),
    canSeeClinical
      ? prisma.consultation.findMany({
          where: {
            organizationId: membership.organizationId,
            patientId: patient.id,
            ...branchFilter,
            ...(membership.role === "DOCTOR" ? { doctor: { userId: user.id } } : {}),
          },
          include: {
            doctor: { select: { name: true, specialization: true } },
            template: { select: { name: true, specialty: true } },
            prescriptions: { include: { items: true } },
            amendments: { orderBy: { createdAt: "desc" } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        })
      : Promise.resolve([]),
    canSeeInvoices
      ? prisma.invoice.findMany({
          where: { organizationId: membership.organizationId, patientId: patient.id, ...branchFilter },
          include: {
            items: true,
            payments: { orderBy: { createdAt: "desc" } },
            refunds: { orderBy: { createdAt: "desc" } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        })
      : Promise.resolve([]),
    canSeeDocuments
      ? prisma.medicalDocument.findMany({
          where: { organizationId: membership.organizationId, patientId: patient.id, ...branchFilter },
          orderBy: { createdAt: "desc" },
          take: 50,
        })
      : Promise.resolve([]),
  ]);

  const billedPaise = invoices.reduce((sum, inv) => sum + toMinorUnits(inv.total.toNumber()), 0);
  const collectedPaise = invoices.reduce(
    (sum, inv) =>
      sum +
      inv.payments
        .filter((p) => p.status === "COMPLETED")
        .reduce((pSum, p) => pSum + toMinorUnits(p.amount.toNumber()), 0),
    0,
  );
  const refundedPaise = invoices.reduce(
    (sum, inv) =>
      sum +
      inv.refunds
        .filter((r) => r.status === "REFUNDED")
        .reduce((rSum, r) => rSum + toMinorUnits(r.amount.toNumber()), 0),
    0,
  );
  const duePaise = Math.max(0, billedPaise - collectedPaise + refundedPaise);
  const backBranch = branchId ?? patient.branchAccess[0]?.branchId ?? "";
  const branchQuery = backBranch ? `&branchId=${encodeURIComponent(backBranch)}` : "";

  return (
    <main className="mx-auto max-w-[1160px] px-4 py-5 pb-12 sm:px-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/dashboard?section=patients${branchQuery}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#536664] transition hover:text-[#0b6b64]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to patients</span>
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          {canSeeAppointments && (
            <Link
              href={`/dashboard?section=appointments${branchQuery}`}
              className={cn(buttonVariants({ variant: "default", size: "xs" }))}
            >
              Book appointment
            </Link>
          )}
          {canSeeClinical && (
            <Link
              href={`/dashboard?section=consultations${branchQuery}`}
              className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
            >
              Consultations
            </Link>
          )}
          {canSeeInvoices && (
            <Link
              href={`/dashboard?section=billing${branchQuery}`}
              className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
            >
              Billing
            </Link>
          )}
        </div>
      </div>

      {/* Patient Hero Card */}
      <Card className="mb-3">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-4">
          <div className="flex items-center gap-3">
            <UserAvatar name={patient.fullName} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 text-lg font-bold tracking-[-0.02em] text-[#112220]">
                  {patient.fullName}
                </h1>
                <span className="code-chip">{patient.patientNumber}</span>
                {patient.mobileVerified && <StatusPill status="ACTIVE" label="Mobile verified" />}
              </div>
              <p className="m-0 mt-0.5 text-xs text-[#536664]">
                Registered {patient.createdAt.toLocaleDateString()} ·{" "}
                {patient.branchAccess.map((b) => b.branch.name).join(", ") || membership.organization.name}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill
              status={patient.allowSmsNotifications ? "ACTIVE" : "INACTIVE"}
              label={`SMS ${patient.allowSmsNotifications ? "on" : "off"}`}
            />
            <StatusPill
              status={patient.allowEmailNotifications ? "ACTIVE" : "INACTIVE"}
              label={`Email ${patient.allowEmailNotifications ? "on" : "off"}`}
            />
            <StatusPill
              status={patient.allowWhatsAppNotifications ? "ACTIVE" : "INACTIVE"}
              label={`WhatsApp ${patient.allowWhatsAppNotifications ? "on" : "off"}`}
            />
          </div>
        </CardContent>
      </Card>

      {/* Summary KPIs */}
      <section className="stat-grid mb-3" aria-label="Patient summary">
        <article className="stat-card">
          <div className="stat-card-top">
            <span className="stat-card-label">Appointments</span>
            <span className="stat-card-icon"><Calendar className="h-3.5 w-3.5" /></span>
          </div>
          <strong>{canSeeAppointments ? appointments.length : "—"}</strong>
          <small>Total recorded visits</small>
        </article>
        <article className="stat-card">
          <div className="stat-card-top">
            <span className="stat-card-label">Consultations</span>
            <span className="stat-card-icon"><Stethoscope className="h-3.5 w-3.5" /></span>
          </div>
          <strong>{canSeeClinical ? consultations.length : "—"}</strong>
          <small>Clinical notes & Rx</small>
        </article>
        <article className="stat-card stat-card-accent-warn">
          <div className="stat-card-top">
            <span className="stat-card-label">Balance due</span>
            <span className="stat-card-icon"><ReceiptText className="h-3.5 w-3.5" /></span>
          </div>
          <strong>{canSeeInvoices ? `₹${fromMinorUnits(duePaise)}` : "—"}</strong>
          <small>{canSeeInvoices ? `Billed ₹${fromMinorUnits(billedPaise)}` : "Restricted"}</small>
        </article>
        <article className="stat-card">
          <div className="stat-card-top">
            <span className="stat-card-label">Documents</span>
            <span className="stat-card-icon"><FileText className="h-3.5 w-3.5" /></span>
          </div>
          <strong>{canSeeDocuments ? documents.length : "—"}</strong>
          <small>Lab reports & files</small>
        </article>
      </section>

      {/* Personal Information */}
      <Card className="mb-3">
        <CardHeader>
          <CardTitle>Personal information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Mobile", value: patient.mobile || "Not provided", icon: Phone, mono: true },
              { label: "Email", value: patient.email || "Not provided", icon: Mail, mono: false },
              { label: "Date of birth", value: formatAge(patient.dateOfBirth) || "Not provided", icon: Calendar, mono: true },
              {
                label: "Gender",
                value: patient.gender
                  ? patient.gender.charAt(0) + patient.gender.slice(1).toLowerCase()
                  : "Not provided",
                icon: User,
                mono: false,
              },
              { label: "Address", value: patient.address || "Not provided", icon: MapPin, mono: false },
              { label: "Emergency contact", value: patient.emergencyContact || "Not provided", icon: ShieldCheck, mono: false },
            ].map(({ label, value, icon: Icon, mono }) => (
              <div
                key={label}
                className="flex items-start gap-2 rounded-md border border-[#dbe4e1] bg-[#f7faf9] px-3 py-2"
              >
                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b6b64]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="m-0 text-[10px] font-bold tracking-[0.06em] text-[#536664] uppercase">
                    {label}
                  </p>
                  <p className={cn("m-0 truncate text-xs font-medium text-[#112220]", mono && "tabular-nums")}>
                    {value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Appointments History */}
      {canSeeAppointments && (
        <Card className="mb-3">
          <CardHeader>
            <CardTitle>Appointments</CardTitle>
            <span className="muted-copy tabular-nums">{appointments.length} records</span>
          </CardHeader>
          <CardContent>
            {appointments.length ? (
              <Table label="Patient appointments">
                <TableHeader>
                  <TableRow>
                    <TableHead>Date & time</TableHead>
                    <TableHead>Doctor</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {appointments.map((appt) => (
                    <TableRow key={appt.id}>
                      <TableCell className="tabular-nums">
                        <strong>{appt.startsAt.toLocaleDateString()}</strong>
                        <small>
                          {appt.startsAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}–
                          {appt.endsAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </small>
                      </TableCell>
                      <TableCell>
                        <strong>{appt.doctor.name}</strong>
                        {appt.doctor.specialization && <small>{appt.doctor.specialization}</small>}
                      </TableCell>
                      <TableCell>{appt.branch.name}</TableCell>
                      <TableCell>{appt.reason ? appt.reason.replace(/^Seed:\s*/i, "") : "—"}</TableCell>
                      <TableCell>{formatStatusLabel(appt.source)}</TableCell>
                      <TableCell><StatusPill status={appt.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="muted-copy">No appointments recorded for this patient yet.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Consultations & Prescriptions */}
      {canSeeClinical && (
        <Card className="mb-3">
          <CardHeader>
            <CardTitle>Consultations & prescriptions</CardTitle>
            <span className="muted-copy tabular-nums">{consultations.length} notes</span>
          </CardHeader>
          <CardContent className="grid gap-3">
            {consultations.length ? (
              consultations.map((note) => {
                const vitals =
                  note.vitals && typeof note.vitals === "object" && !Array.isArray(note.vitals)
                    ? Object.entries(note.vitals as Record<string, unknown>)
                    : [];
                return (
                  <article
                    key={note.id}
                    className="rounded-md border border-[#dbe4e1] bg-[#f7faf9] p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <strong className="text-[13px] text-[#112220]">
                          {note.diagnosis || "Consultation note"}
                        </strong>
                        <p className="m-0 mt-0.5 text-[11.5px] text-[#536664]">
                          {note.doctor.name}
                          {note.template ? ` · ${note.template.name}` : ""} ·{" "}
                          {note.createdAt.toLocaleDateString()}
                          {note.followUpAt ? ` · Follow-up ${note.followUpAt.toLocaleDateString()}` : ""}
                        </p>
                      </div>
                      <StatusPill status={note.status} />
                    </div>
                    {note.symptoms && (
                      <p className="mt-2 mb-0 text-xs text-[#324946]">
                        <strong>Symptoms:</strong> {note.symptoms}
                      </p>
                    )}
                    {note.notes && (
                      <p className="mt-1 mb-0 text-xs text-[#324946]">
                        <strong>Notes:</strong> {note.notes}
                      </p>
                    )}
                    {note.treatmentPlan && (
                      <p className="mt-1 mb-0 text-xs text-[#324946]">
                        <strong>Plan:</strong> {note.treatmentPlan}
                      </p>
                    )}
                    {vitals.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {vitals.map(([key, value]) => (
                          <span key={key} className="code-chip">
                            {key}: {String(value)}
                          </span>
                        ))}
                      </div>
                    )}
                    {note.prescriptions.map((rx) => (
                      <div
                        key={rx.id}
                        className="mt-2.5 rounded border border-[#dbe4e1] bg-white p-2.5"
                      >
                        <p className="m-0 mb-1.5 text-[10.5px] font-bold tracking-[0.06em] text-[#536664] uppercase">
                          Prescription
                        </p>
                        <div className="grid gap-1">
                          {rx.items.map((item) => (
                            <p key={item.id} className="m-0 text-xs text-[#112220]">
                              <strong>{item.medicineName}</strong>
                              {item.dosage ? ` · ${item.dosage}` : ""}
                              {item.frequency ? ` · ${item.frequency}` : ""}
                              {item.duration ? ` · ${item.duration}` : ""}
                              {item.instructions ? (
                                <span className="text-[#536664]"> ({item.instructions})</span>
                              ) : null}
                            </p>
                          ))}
                        </div>
                        {rx.instructions && (
                          <p className="mt-1.5 mb-0 text-[11.5px] text-[#536664]">
                            Advice: {rx.instructions}
                          </p>
                        )}
                      </div>
                    ))}
                  </article>
                );
              })
            ) : (
              <p className="muted-copy">No consultations recorded for this patient yet.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Invoices, Payments & Refunds */}
      {canSeeInvoices && (
        <Card className="mb-3">
          <CardHeader>
            <CardTitle>Invoices & payments</CardTitle>
            <span className="muted-copy tabular-nums">
              Collected ₹{fromMinorUnits(collectedPaise)} · Refunded ₹{fromMinorUnits(refundedPaise)}
            </span>
          </CardHeader>
          <CardContent>
            {invoices.length ? (
              <Table label="Patient invoices">
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="num-col">Total</TableHead>
                    <TableHead className="num-col">Paid</TableHead>
                    <TableHead className="num-col">Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => {
                    const invTotal = toMinorUnits(inv.total.toNumber());
                    const invPaid = inv.payments
                      .filter((p) => p.status === "COMPLETED")
                      .reduce((sum, p) => sum + toMinorUnits(p.amount.toNumber()), 0);
                    const invRefund = inv.refunds
                      .filter((r) => r.status === "REFUNDED")
                      .reduce((sum, r) => sum + toMinorUnits(r.amount.toNumber()), 0);
                    const invDue = Math.max(0, invTotal - invPaid + invRefund);
                    return (
                      <TableRow key={inv.id}>
                        <TableCell>
                          <strong className="mono">{inv.invoiceNumber}</strong>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {inv.createdAt.toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {inv.items.map((item) => item.description).join(", ")}
                          {inv.refunds.length > 0 && (
                            <small className="text-[#8b261d]">
                              Refunded ₹{fromMinorUnits(invRefund)}
                            </small>
                          )}
                        </TableCell>
                        <TableCell><StatusPill status={inv.status} /></TableCell>
                        <TableCell className="num-col">₹{fromMinorUnits(invTotal)}</TableCell>
                        <TableCell className="num-col">₹{fromMinorUnits(invPaid)}</TableCell>
                        <TableCell className="num-col">
                          <strong style={{ color: invDue > 0 ? "var(--warning-ink)" : "var(--success-ink)" }}>
                            ₹{fromMinorUnits(invDue)}
                          </strong>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <p className="muted-copy">No invoices issued for this patient yet.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Documents */}
      {canSeeDocuments && (
        <Card>
          <CardHeader>
            <CardTitle>Medical documents</CardTitle>
            <span className="muted-copy tabular-nums">{documents.length} files</span>
          </CardHeader>
          <CardContent>
            {documents.length ? (
              <Table label="Patient medical documents">
                <TableHeader>
                  <TableRow>
                    <TableHead>File</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead className="num-col">Size</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <a
                          className="document-link"
                          href={`/api/organizations/${encodeURIComponent(membership.organizationId)}/documents/${encodeURIComponent(doc.id)}`}
                        >
                          {doc.originalName}
                        </a>
                      </TableCell>
                      <TableCell>{formatStatusLabel(doc.category)}</TableCell>
                      <TableCell className="tabular-nums">{doc.createdAt.toLocaleDateString()}</TableCell>
                      <TableCell className="num-col">{Math.ceil(doc.sizeBytes / 1024)} KB</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="muted-copy">No medical documents uploaded for this patient yet.</p>
            )}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
