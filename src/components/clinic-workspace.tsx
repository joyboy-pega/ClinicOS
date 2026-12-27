"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { localClinicTimeToIso, zonedDateParts } from "@/lib/branch-time";

type Patient = {
  id: string;
  patientNumber: string;
  fullName: string;
  mobile: string | null;
  email: string | null;
  allowEmailNotifications: boolean;
  allowSmsNotifications: boolean;
  allowWhatsAppNotifications: boolean;
};
type PatientMatch = Pick<Patient, "id" | "patientNumber" | "fullName" | "mobile">;
type Doctor = { id: string; name: string; specialization: string | null };
type Appointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  patient: Patient;
  doctor: Doctor;
};
type Invoice = {
  id: string;
  invoiceNumber: string;
  total: string;
  paid: string;
  outstanding: string;
  status: string;
  patient: Patient;
  payments: Payment[];
  refunds: Refund[];
};
type Payment = { id: string; amount: string; method: string; status: string };
type Refund = { id: string; paymentId: string | null; amount: string; reason: string; status: string };
type Consultation = {
  id: string;
  createdAt: string;
  status: string;
  symptoms: string | null;
  diagnosis: string | null;
  notes: string | null;
  treatmentPlan: string | null;
  patient: Patient;
  doctor: Doctor;
  prescriptions: { id: string; instructions: string | null; items: { medicineName: string; dosage: string | null; frequency: string | null; duration: string | null }[] }[];
};
type Person = { id: string; name: string; roleName?: string; specialization?: string | null };
type Member = { id: string; role: string; user: { name: string; email: string } };
type MedicalDocument = { id: string; category: string; originalName: string; sizeBytes: number; createdAt: string };
type AttendanceRecord = { id: string; checkInAt: string | null; checkOutAt: string | null; staff: Person };
type LeaveRequest = { id: string; status: string; startsAt: string; endsAt: string; reason: string; staff: Person };
type Subscription = {
  status: string;
  startsAt: string;
  endsAt: string | null;
  plan: { name: string; monthlyPrice: string; annualPrice: string; maxBranches: number; maxDoctors: number; maxStaff: number; features: string[] };
  invoices: { id: string; invoiceNumber: string; amount: string; status: string; dueAt: string }[];
};
type SubscriptionUsage = { branches: number; doctors: number; staff: number };
type ApiResult = Record<string, unknown>;

const sectionTitles: Record<string, { title: string; subtitle: string }> = {
  overview: { title: "Clinic overview", subtitle: "A live view of your clinic operations." },
  patients: { title: "Patients", subtitle: "Search and manage patient records." },
  appointments: { title: "Appointments", subtitle: "Schedule visits and manage today's queue." },
  consultations: { title: "Consultations", subtitle: "Create clinical notes and follow-up records." },
  billing: { title: "Billing", subtitle: "Create invoices and record clinic payments." },
  team: { title: "Team", subtitle: "Manage doctor and staff profiles." },
  documents: { title: "Medical documents", subtitle: "Upload and retrieve private patient files." },
  attendance: { title: "Attendance & leave", subtitle: "Record attendance and review staff leave." },
  subscription: { title: "Plan & subscription", subtitle: "Review your ClinicOS plan, usage, and subscription invoices." },
};
const appointmentTransitions: Record<string, string[]> = {
  BOOKED: ["CONFIRMED", "CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["CANCELLED"],
};

async function api<T = ApiResult>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  let result: ApiResult;
  try {
    result = (await response.json()) as ApiResult;
  } catch {
    throw new Error("The server returned an invalid response.");
  }
  if (!response.ok) {
    const message = typeof result.error === "string" ? result.error : "The request could not be completed.";
    throw new Error(message);
  }
  return result as T;
}

function payload(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form).entries());
}

declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string;
      amount: number;
      currency: string;
      name: string;
      description: string;
      order_id: string;
      handler: () => void;
      modal: { ondismiss: () => void };
    }) => { open: () => void };
  }
}

async function openRazorpayCheckout(order: {
  keyId?: string;
  orderId: string;
  amountPaise: number;
  currency: string;
}) {
  if (!order.keyId) throw new Error("Online payments are not configured.");
  if (!window.Razorpay) {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.append(script);
    await new Promise<void>((resolve, reject) => {
      script.addEventListener("load", () => resolve(), { once: true });
      script.addEventListener("error", () => reject(new Error("Unable to load secure payment checkout.")), { once: true });
    });
  }
  if (!window.Razorpay) throw new Error("Secure payment checkout is unavailable.");
  const checkout = new window.Razorpay({
    key: order.keyId,
    amount: order.amountPaise,
    currency: order.currency,
    name: "ClinicOS",
    description: "Clinic invoice payment",
    order_id: order.orderId,
    handler: () => window.dispatchEvent(new Event("clinicos-payment-submitted")),
    modal: { ondismiss: () => undefined },
  });
  checkout.open();
}

export function ClinicWorkspace({
  organizationId,
  branchId,
  branchName,
  timezone,
  userName,
  role,
  section,
}: {
  organizationId: string;
  branchId: string;
  branchName: string;
  timezone: string;
  userName: string;
  role: string;
  section: string;
}) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [documents, setDocuments] = useState<MedicalDocument[]>([]);
  const [selectedDocumentPatient, setSelectedDocumentPatient] = useState("");
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [subscriptionUsage, setSubscriptionUsage] = useState<SubscriptionUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [duplicatePatient, setDuplicatePatient] = useState<Record<string, FormDataEntryValue> | null>(null);
  const [duplicateMatches, setDuplicateMatches] = useState<PatientMatch[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const title = sectionTitles[section] ?? sectionTitles.overview;
  const base = `/api/organizations/${encodeURIComponent(organizationId)}`;
  const canSeeAppointments = ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST"].includes(role);
  const canSeeInvoices = ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"].includes(role);

  useEffect(() => {
    let active = true;
    const query = `?branchId=${encodeURIComponent(branchId)}`;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        if (section === "patients") {
          const result = await api<{ patients: Patient[] }>(
            `${base}/patients${query}&q=${encodeURIComponent(patientSearch)}`,
          );
          if (active) setPatients(result.patients);
        } else if (section === "appointments") {
          const [visitResult, patientResult, doctorResult] = await Promise.all([
            api<{ appointments: Appointment[] }>(`${base}/appointments${query}`),
            api<{ patients: Patient[] }>(`${base}/patients${query}`),
            api<{ doctors: Doctor[] }>(`${base}/doctors${query}`),
          ]);
          if (active) {
            setAppointments(visitResult.appointments);
            setPatients(patientResult.patients);
            setDoctors(doctorResult.doctors);
          }
        } else if (section === "overview") {
          const [visitResult, patientResult, doctorResult, invoiceResult] = await Promise.all([
            canSeeAppointments
              ? api<{ appointments: Appointment[] }>(`${base}/appointments${query}`)
              : Promise.resolve({ appointments: [] }),
            canSeeAppointments
              ? api<{ patients: Patient[] }>(`${base}/patients${query}`)
              : Promise.resolve({ patients: [] }),
            canSeeAppointments
              ? api<{ doctors: Doctor[] }>(`${base}/doctors${query}`)
              : Promise.resolve({ doctors: [] }),
            canSeeInvoices
              ? api<{ invoices: Invoice[] }>(`${base}/invoices${query}`)
              : Promise.resolve({ invoices: [] }),
          ]);
          if (active) {
            setAppointments(visitResult.appointments);
            setPatients(patientResult.patients);
            setDoctors(doctorResult.doctors);
            setInvoices(invoiceResult.invoices);
          }
        } else if (section === "consultations") {
          const [clinicalResult, patientResult, doctorResult] = await Promise.all([
            api<{ consultations: Consultation[] }>(`${base}/consultations${query}`),
            api<{ patients: Patient[] }>(`${base}/patients${query}`),
            api<{ doctors: Doctor[] }>(`${base}/doctors${query}`),
          ]);
          if (active) {
            setConsultations(clinicalResult.consultations);
            setPatients(patientResult.patients);
            setDoctors(doctorResult.doctors);
          }
        } else if (section === "billing") {
          const [invoiceResult, patientResult] = await Promise.all([
            api<{ invoices: Invoice[] }>(`${base}/invoices${query}`),
            api<{ patients: Patient[] }>(`${base}/patients${query}`),
          ]);
          if (active) {
            setInvoices(invoiceResult.invoices);
            setPatients(patientResult.patients);
          }
        } else if (section === "team") {
          const [result, memberResult] = await Promise.all([
            api<{ doctors: Person[]; staff: Person[] }>(`${base}/people${query}`),
            api<{ members: Member[] }>(`${base}/members`),
          ]);
          if (active) {
            setDoctors(result.doctors.map((doctor) => ({
              id: doctor.id,
              name: doctor.name,
              specialization: doctor.specialization ?? null,
            })));
            setPeople([...result.doctors, ...result.staff]);
            setMembers(memberResult.members);
          }
        } else if (section === "documents") {
          const result = await api<{ patients: Patient[] }>(`${base}/patients${query}`);
          if (active) {
            setPatients(result.patients);
            if (!selectedDocumentPatient && result.patients[0]) {
              setSelectedDocumentPatient(result.patients[0].id);
            }
          }
          if (selectedDocumentPatient) {
            const documentResult = await api<{ documents: MedicalDocument[] }>(
              `${base}/documents${query}&patientId=${encodeURIComponent(selectedDocumentPatient)}`,
            );
            if (active) setDocuments(documentResult.documents);
          } else if (active) {
            setDocuments([]);
          }
        } else if (section === "attendance") {
          const localDate = zonedDateParts(new Date(), timezone);
          const [attendanceResult, leaveResult] = await Promise.all([
            api<{ records: AttendanceRecord[] }>(`${base}/attendance${query}&date=${localDate.year}-${localDate.month}-${localDate.day}`),
            api<{ requests: LeaveRequest[] }>(`${base}/leave-requests${query}`),
          ]);
          if (active) {
            setAttendance(attendanceResult.records);
            setLeaveRequests(leaveResult.requests);
          }
        } else if (section === "subscription") {
          const result = await api<{ subscription: Subscription; usage: SubscriptionUsage }>(`${base}/subscription`);
          if (active) {
            setSubscription(result.subscription);
            setSubscriptionUsage(result.usage);
          }
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load this workspace.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [base, branchId, canSeeAppointments, canSeeInvoices, patientSearch, refreshKey, role, section, selectedDocumentPatient, timezone]);

  async function submit(
    event: FormEvent<HTMLFormElement>,
    path: string,
    success: string,
    options: { method?: string; body?: unknown } = {},
  ) {
    event.preventDefault();
    setError("");
    setNotice("");
    const form = event.currentTarget;
    try {
      await api(path, {
        method: options.method ?? "POST",
        ...(options.body !== undefined
          ? { body: JSON.stringify(options.body) }
          : { body: JSON.stringify(payload(form)) }),
      });
      form.reset();
      setNotice(success);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request could not be completed.");
    }
  }

  async function createPatient(data: Record<string, FormDataEntryValue>) {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${base}/patients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          branchId,
          allowEmailNotifications: data.allowEmailNotifications === "true",
          allowSmsNotifications: data.allowSmsNotifications === "true",
          allowWhatsAppNotifications: data.allowWhatsAppNotifications === "true",
          confirmDuplicates: data.confirmDuplicates === "true",
        }),
      });
      const result = (await response.json()) as ApiResult;
      if (response.status === 409 && Array.isArray(result.possibleDuplicates)) {
        setDuplicatePatient(data);
        setDuplicateMatches(result.possibleDuplicates.filter((candidate): candidate is PatientMatch => {
          if (!candidate || typeof candidate !== "object") return false;
          const match = candidate as Partial<PatientMatch>;
          return typeof match.id === "string" && typeof match.patientNumber === "string" &&
            typeof match.fullName === "string" && (typeof match.mobile === "string" || match.mobile === null);
        }));
        setError(`${String(result.error)} Review the possible matches, then confirm if this is a separate patient.`);
        return;
      }
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Patient could not be created.");
      setDuplicatePatient(null);
      setDuplicateMatches([]);
      setNotice("Patient record created.");
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Patient could not be created.");
    }
  }

  async function updateAppointment(appointmentId: string, status: string) {
    setError("");
    setNotice("");
    try {
      await api(`${base}/appointments/${encodeURIComponent(appointmentId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice("Appointment updated.");
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Appointment could not be updated.");
    }
  }

  async function recordPayment(invoice: Invoice) {
    setError("");
    setNotice("");
    try {
      await api(`${base}/invoices/${encodeURIComponent(invoice.id)}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(invoice.outstanding),
          method: "CASH",
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      setNotice(`Cash payment recorded for ${invoice.invoiceNumber}.`);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment could not be recorded.");
    }
  }

  async function requestRefund(invoice: Invoice, payment: Payment, remainingPaise: number) {
    const amount = Number(window.prompt("Refund amount in INR:", (remainingPaise / 100).toFixed(2)));
    if (!Number.isFinite(amount) || amount <= 0 || amount * 100 > remainingPaise) {
      setError("Enter a valid amount no greater than the remaining refundable balance.");
      return;
    }
    const reason = window.prompt("Enter a reason for this refund (at least 5 characters):");
    if (!reason) return;
    setError("");
    setNotice("");
    try {
      await api(`${base}/invoices/${encodeURIComponent(invoice.id)}/refunds`, {
        method: "POST",
        body: JSON.stringify({ paymentId: payment.id, amount, reason }),
      });
      setNotice("Refund request submitted for approval.");
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Refund request failed.");
    }
  }

  async function reviewRefund(refundId: string, decision: "APPROVE" | "REJECT") {
    setError("");
    setNotice("");
    try {
      await api(`${base}/refunds/${encodeURIComponent(refundId)}`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      setNotice(`Refund ${decision.toLowerCase()}d.`);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Refund review failed.");
    }
  }

  async function updateConsultation(consultationId: string, body: Record<string, unknown>, success: string) {
    setError("");
    setNotice("");
    try {
      await api(`${base}/consultations/${encodeURIComponent(consultationId)}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setNotice(success);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Consultation could not be updated.");
    }
  }

  async function savePrescription(event: FormEvent<HTMLFormElement>, consultationId: string) {
    const data = payload(event.currentTarget);
    void submit(event, `${base}/consultations/${encodeURIComponent(consultationId)}/prescription`, "Prescription saved.", {
      body: {
        instructions: data.instructions,
        items: [{
          medicineName: data.medicineName,
          dosage: data.dosage,
          frequency: data.frequency,
          duration: data.duration,
        }],
      },
    });
  }

  async function startCheckout(invoice: Invoice) {
    setError("");
    setNotice("");
    try {
      const order = await api<{
        orderId: string;
        amountPaise: number;
        currency: string;
        keyId?: string;
      }>(`${base}/invoices/${encodeURIComponent(invoice.id)}/checkout`, {
        method: "POST",
        body: JSON.stringify({ idempotencyKey: crypto.randomUUID() }),
      });
      await openRazorpayCheckout(order);
      setNotice("Complete payment in the secure checkout. The invoice updates after provider verification.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to start online checkout.");
    }
  }

  async function recordAttendance(action: "CHECK_IN" | "CHECK_OUT") {
    setError("");
    setNotice("");
    try {
      await api(`${base}/attendance`, {
        method: "POST",
        body: JSON.stringify({ branchId, action }),
      });
      setNotice(action === "CHECK_IN" ? "Check-in recorded." : "Check-out recorded.");
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Attendance could not be recorded.");
    }
  }

  async function reviewLeave(requestId: string, status: "APPROVED" | "REJECTED") {
    setError("");
    setNotice("");
    try {
      await api(`${base}/leave-requests/${encodeURIComponent(requestId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(`Leave request ${status.toLowerCase()}.`);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Leave request could not be reviewed.");
    }
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("branchId", branchId);
    formData.set("patientId", selectedDocumentPatient);
    try {
      const response = await fetch(`${base}/documents`, { method: "POST", body: formData });
      const result = (await response.json()) as ApiResult;
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Document upload failed.");
      form.reset();
      setNotice("Document stored securely.");
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Document upload failed.");
    }
  }

  const field = (label: string, name: string, type = "text", required = false, extra?: ReactNode) => (
    <label className="field" key={name}>
      {label}
      <input name={name} type={type} required={required} step={type === "number" ? "0.01" : undefined} />
      {extra}
    </label>
  );

  return (
    <div className="main-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{branchName}</p>
          <h1>{title.title}</h1>
          <p>{title.subtitle}</p>
        </div>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {notice && <p className="success-notice" role="status">{notice}</p>}
      {loading ? (
        <section className="panel empty-state" aria-live="polite">Loading your clinic data…</section>
      ) : section === "patients" ? (
        <div className="workspace-grid">
          <section className="panel">
            <h2 className="section-title">Register a patient</h2>
            <form
              className="module-form"
              onSubmit={(event) => {
                event.preventDefault();
                void createPatient({ ...payload(event.currentTarget), branchId });
              }}
            >
              {field("Full name", "fullName", "text", true)}
              {field("Mobile", "mobile", "tel")}
              {field("Email", "email", "email")}
              {field("Date of birth", "dateOfBirth", "date")}
              <label className="check-field"><input name="allowSmsNotifications" type="checkbox" value="true" /> SMS reminders consent</label>
              <label className="check-field"><input name="allowEmailNotifications" type="checkbox" value="true" /> Email notifications consent</label>
              <button className="primary-button" type="submit">Create patient record</button>
            </form>
          </section>
          <section className="panel">
            <h2 className="section-title">Patient records</h2>
            <form className="search-form" onSubmit={(event) => event.preventDefault()}>
              <label className="field">Search name, patient number, or mobile
                <input aria-label="Search patient records" value={patientSearch} onChange={(event) => setPatientSearch(event.target.value)} />
              </label>
            </form>
            {patients.length ? (
              <div className="table-wrap"><table><thead><tr><th>Patient</th><th>Contact</th><th>Preferences</th></tr></thead>
                <tbody>{patients.map((patient) => <tr key={patient.id}>
                  <td><strong>{patient.fullName}</strong><small>{patient.patientNumber}</small></td>
                  <td>{patient.mobile || patient.email || "—"}</td><td>
                    <details className="consent-details"><summary>Notification preferences</summary>
                      <form className="consent-form" onSubmit={(event) => {
                        const values = new FormData(event.currentTarget);
                        void submit(event, `${base}/patients/${encodeURIComponent(patient.id)}`, "Patient preferences updated.", {
                          method: "PATCH",
                          body: {
                            branchId,
                            allowEmailNotifications: values.get("allowEmailNotifications") === "true",
                            allowSmsNotifications: values.get("allowSmsNotifications") === "true",
                            allowWhatsAppNotifications: values.get("allowWhatsAppNotifications") === "true",
                          },
                        });
                      }}>
                        <label className="check-field"><input name="allowEmailNotifications" type="checkbox" value="true" defaultChecked={patient.allowEmailNotifications} /> Email</label>
                        <label className="check-field"><input name="allowSmsNotifications" type="checkbox" value="true" defaultChecked={patient.allowSmsNotifications} /> SMS</label>
                        <label className="check-field"><input name="allowWhatsAppNotifications" type="checkbox" value="true" defaultChecked={patient.allowWhatsAppNotifications} /> WhatsApp</label>
                        <button className="small-button secondary-button" type="submit">Save preferences</button>
                      </form>
                    </details>
                  </td>
                </tr>)}</tbody></table></div>
            ) : <p className="muted-copy">No patients registered at this branch yet.</p>}
          </section>
        </div>
      ) : section === "appointments" ? (
        <>
          <section className="panel">
            <h2 className="section-title">Book an appointment</h2>
            <form
              className="module-form module-form-wide"
              onSubmit={(event) => {
                const form = event.currentTarget;
                const data = payload(form);
                const startsAt = localClinicTimeToIso(String(data.date), String(data.startsAt), timezone);
                const endsAt = localClinicTimeToIso(String(data.date), String(data.endsAt), timezone);
                void submit(event, `${base}/appointments`, "Appointment booked.", {
                  body: { branchId, patientId: data.patientId, doctorId: data.doctorId, startsAt, endsAt, source: "INTERNAL" },
                });
              }}
            >
              <label className="field">Patient<select name="patientId" required defaultValue=""><option value="" disabled>Select patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.patientNumber} · {patient.fullName}</option>)}</select></label>
              <label className="field">Doctor<select name="doctorId" required defaultValue=""><option value="" disabled>Select doctor</option>{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}{doctor.specialization ? ` · ${doctor.specialization}` : ""}</option>)}</select></label>
              {field("Date", "date", "date", true)}
              {field("Starts at", "startsAt", "time", true)}
              {field("Ends at", "endsAt", "time", true)}
              <button className="primary-button" type="submit">Book appointment</button>
            </form>
          </section>
          <section className="panel">
            <h2 className="section-title">Upcoming appointments</h2>
            <div className="table-wrap"><table><thead><tr><th>Time</th><th>Patient</th><th>Doctor</th><th>Status</th><th>Update</th></tr></thead>
              <tbody>{appointments.map((appointment) => <tr key={appointment.id}>
                <td>{new Date(appointment.startsAt).toLocaleString()}</td>
                <td>{appointment.patient.fullName}</td><td>{appointment.doctor.name}</td>
                <td><span className="status-pill">{appointment.status.replaceAll("_", " ")}</span></td>
                <td><select aria-label={`Update ${appointment.patient.fullName} appointment`} value="" onChange={(event) => void updateAppointment(appointment.id, event.target.value)}>
                  <option value="" disabled>Change status</option>
                  {(appointmentTransitions[appointment.status] ?? [])
                    .map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
                </select></td>
              </tr>)}</tbody></table></div>
            {!appointments.length && <p className="muted-copy">No upcoming appointments.</p>}
          </section>
        </>
      ) : section === "consultations" ? (
        <div className="workspace-grid">
          <section className="panel">
            <h2 className="section-title">Start a consultation</h2>
            <form className="module-form" onSubmit={(event) => {
              const data = payload(event.currentTarget);
              void submit(event, `${base}/consultations`, "Consultation saved.", {
                body: { branchId, patientId: data.patientId, doctorId: data.doctorId, diagnosis: data.diagnosis, symptoms: data.symptoms, notes: data.notes },
              });
            }}>
              <label className="field">Patient<select name="patientId" required defaultValue=""><option value="" disabled>Select patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.patientNumber} · {patient.fullName}</option>)}</select></label>
              <label className="field">Doctor<select name="doctorId" required defaultValue=""><option value="" disabled>Select doctor</option>{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label>
              {field("Symptoms", "symptoms")}
              {field("Diagnosis", "diagnosis")}
              <label className="field">Clinical notes<textarea name="notes" rows={4} /></label>
              <button className="primary-button" type="submit">Save consultation</button>
            </form>
          </section>
          <section className="panel">
            <h2 className="section-title">Recent consultations</h2>
            {consultations.map((item) => <article className="list-row" key={item.id}>
              <div className="consultation-item">
                <div className="consultation-heading">
                  <div><strong>{item.patient.fullName}</strong><span>{item.doctor.name} · {new Date(item.createdAt).toLocaleDateString()}</span></div>
                  <span className="status-pill">{item.status}</span>
                </div>
                {item.status === "DRAFT" ? (
                  <>
                    <form className="module-form module-form-wide clinical-edit-form" onSubmit={(event) => {
                      const data = payload(event.currentTarget);
                      void updateConsultation(item.id, {
                        action: "save",
                        symptoms: data.symptoms,
                        diagnosis: data.diagnosis,
                        notes: data.notes,
                        treatmentPlan: data.treatmentPlan,
                      }, "Clinical draft saved.");
                    }}>
                      <label className="field">Symptoms<input name="symptoms" defaultValue={item.symptoms ?? ""} /></label>
                      <label className="field">Diagnosis<input name="diagnosis" defaultValue={item.diagnosis ?? ""} /></label>
                      <label className="field">Treatment plan<input name="treatmentPlan" defaultValue={item.treatmentPlan ?? ""} /></label>
                      <label className="field">Notes<textarea name="notes" rows={2} defaultValue={item.notes ?? ""} /></label>
                      <button className="small-button secondary-button" type="submit">Save draft</button>
                    </form>
                    {!item.prescriptions.length && <form className="module-form module-form-wide clinical-edit-form" onSubmit={(event) => void savePrescription(event, item.id)}>
                      <strong>Add prescription item</strong>
                      <label className="field">Medicine<input name="medicineName" required /></label>
                      <label className="field">Dosage<input name="dosage" /></label>
                      <label className="field">Frequency<input name="frequency" /></label>
                      <label className="field">Duration<input name="duration" /></label>
                      <label className="field">Instructions<input name="instructions" /></label>
                      <button className="small-button secondary-button" type="submit">Save prescription</button>
                    </form>}
                    <button className="small-button" type="button" onClick={() => void updateConsultation(item.id, { action: "finalize" }, "Consultation finalized.")}>Finalize consultation</button>
                  </>
                ) : (
                  <div className="clinical-amendment">
                    <p>{item.diagnosis || "No diagnosis entered"}</p>
                    <form className="module-form module-form-wide" onSubmit={(event) => {
                      const data = payload(event.currentTarget);
                      void updateConsultation(item.id, {
                        action: "amend",
                        reason: data.reason,
                        diagnosis: data.diagnosis,
                        notes: data.notes,
                      }, "Clinical amendment recorded.");
                    }}>
                      <label className="field">Amendment reason<input name="reason" minLength={5} required /></label>
                      <label className="field">Corrected diagnosis<input name="diagnosis" defaultValue={item.diagnosis ?? ""} /></label>
                      <label className="field">Corrected notes<textarea name="notes" rows={2} defaultValue={item.notes ?? ""} /></label>
                      <button className="small-button secondary-button" type="submit">Record audited amendment</button>
                    </form>
                  </div>
                )}
                {item.prescriptions.map((prescription) => <p className="muted-copy" key={prescription.id}>
                  Prescription: {prescription.items.map((medicine) => `${medicine.medicineName}${medicine.dosage ? ` (${medicine.dosage})` : ""}`).join(", ")}
                </p>)}
              </div>
            </article>)}
            {!consultations.length && <p className="muted-copy">No consultations recorded.</p>}
          </section>
        </div>
      ) : section === "billing" ? (
        <>
          <section className="panel">
            <h2 className="section-title">Create an invoice</h2>
            <form className="module-form module-form-wide" onSubmit={(event) => {
              const data = payload(event.currentTarget);
              void submit(event, `${base}/invoices`, "Invoice created.", {
                body: {
                  branchId,
                  patientId: data.patientId,
                  items: [{ description: data.description, quantity: 1, unitPrice: Number(data.unitPrice) }],
                  discount: Number(data.discount || 0),
                  taxRate: Number(data.taxRate || 0),
                },
              });
            }}>
              <label className="field">Patient<select name="patientId" required defaultValue=""><option value="" disabled>Select patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.patientNumber} · {patient.fullName}</option>)}</select></label>
              {field("Service", "description", "text", true)}
              {field("Amount (INR)", "unitPrice", "number", true)}
              {field("Discount (INR)", "discount", "number")}
              {field("Tax rate (%)", "taxRate", "number")}
              <button className="primary-button" type="submit">Create invoice</button>
            </form>
          </section>
          <section className="panel">
            <h2 className="section-title">Invoices</h2>
            <div className="table-wrap"><table><thead><tr><th>Invoice</th><th>Patient</th><th>Total</th><th>Due</th><th>Actions</th></tr></thead>
              <tbody>{invoices.map((invoice) => <tr key={invoice.id}>
                <td><strong>{invoice.invoiceNumber}</strong><small>{invoice.status.replaceAll("_", " ")}</small></td>
                <td>{invoice.patient.fullName}</td><td>₹{invoice.total}</td><td>₹{invoice.outstanding}</td>
                <td className="action-cell">{Number(invoice.outstanding) > 0 && <>
                  <button className="small-button" type="button" onClick={() => void recordPayment(invoice)}>Record cash</button>
                  <button className="small-button secondary-button" type="button" onClick={() => void startCheckout(invoice)}>Online checkout</button>
                </>}</td>
              </tr>)}</tbody></table></div>
            {!invoices.length && <p className="muted-copy">No invoices created yet.</p>}
            {invoices.some((invoice) => invoice.refunds.some((refund) => refund.status === "PENDING")) && (
              <div className="refund-queue">
                <h3>Refund approvals</h3>
                {invoices.flatMap((invoice) => invoice.refunds
                  .filter((refund) => refund.status === "PENDING")
                  .map((refund) => <article className="list-row" key={refund.id}>
                    <div><strong>{invoice.invoiceNumber} · ₹{refund.amount}</strong><span>{refund.reason}</span></div>
                    {["OWNER", "ORG_ADMIN"].includes(role) && <div>
                      <button className="small-button" type="button" onClick={() => void reviewRefund(refund.id, "APPROVE")}>Approve</button>
                      <button className="small-button secondary-button" type="button" onClick={() => void reviewRefund(refund.id, "REJECT")}>Reject</button>
                    </div>}
                  </article>))}
              </div>
            )}
            {["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"].includes(role) &&
              invoices.some((invoice) => invoice.payments.some((payment) => payment.status === "COMPLETED")) && (
              <div className="refund-queue">
                <h3>Request a refund</h3>
                {invoices.flatMap((invoice) => invoice.payments
                  .filter((payment) => payment.status === "COMPLETED")
                  .map((payment) => {
                    const reservedPaise = invoice.refunds
                      .filter((refund) => refund.paymentId === payment.id && ["PENDING", "PROCESSING", "REFUNDING", "REFUNDED"].includes(refund.status))
                      .reduce((sum, refund) => sum + Math.round(Number(refund.amount) * 100), 0);
                    const remainingPaise = Math.round(Number(payment.amount) * 100) - reservedPaise;
                    return remainingPaise > 0 ? <article className="list-row" key={payment.id}>
                      <div><strong>{invoice.invoiceNumber} · ₹{(remainingPaise / 100).toFixed(2)} refundable</strong><span>{payment.method.replaceAll("_", " ")}</span></div>
                      <button className="small-button secondary-button" type="button" onClick={() => void requestRefund(invoice, payment, remainingPaise)}>Request refund</button>
                    </article> : null;
                  }))}
              </div>
            )}
          </section>
        </>
      ) : section === "team" ? (
        <>
          <section className="panel">
            <h2 className="section-title">Add an existing verified account</h2>
            <p className="muted-copy">The person must register and verify their email before you assign clinic access.</p>
            <form className="module-form module-form-wide" onSubmit={(event) => {
              const data = payload(event.currentTarget);
              void submit(event, `${base}/members`, "Clinic access assigned.", {
                body: { email: data.email, role: data.role, branchIds: [branchId] },
              });
            }}>
              {field("Account email", "email", "email", true)}
              <label className="field">Access role<select name="role">
                <option value="DOCTOR">Doctor</option><option value="RECEPTIONIST">Receptionist</option>
                <option value="ACCOUNTANT">Accountant</option><option value="BRANCH_MANAGER">Branch manager</option>
              </select></label>
              <button className="primary-button" type="submit">Assign access</button>
            </form>
          </section>
          <div className="workspace-grid">
            <section className="panel">
              <h2 className="section-title">Create a doctor or staff profile</h2>
              <form className="module-form" onSubmit={(event) => {
                const data = payload(event.currentTarget);
                void submit(event, `${base}/people`, "Team profile created.", {
                  body: {
                    type: data.type,
                    branchId,
                    name: data.name,
                    email: data.email,
                    phone: data.phone,
                    ...(data.type === "doctor" ? { specialization: data.specialization } : { roleName: data.roleName }),
                  },
                });
              }}>
                <label className="field">Profile type<select name="type"><option value="doctor">Doctor</option><option value="staff">Staff</option></select></label>
                {field("Full name", "name", "text", true)}
                {field("Linked account email (optional)", "email", "email")}
                {field("Phone", "phone", "tel")}
                {field("Specialization (doctor)", "specialization")}
                <label className="field">Staff role<select name="roleName"><option value="RECEPTIONIST">Receptionist</option><option value="ACCOUNTANT">Accountant</option><option value="BRANCH_MANAGER">Branch manager</option></select></label>
                <button className="primary-button" type="submit">Create profile</button>
              </form>
            </section>
            <section className="panel">
              <h2 className="section-title">Active team</h2>
              {people.map((person) => <article className="list-row" key={person.id}>
                <div><strong>{person.name}</strong><span>{person.specialization || person.roleName || "Doctor"}</span></div>
              </article>)}
              {!people.length && <p className="muted-copy">No team profiles found for this branch.</p>}
            </section>
          </div>
          {doctors.length > 0 && <section className="panel">
            <h2 className="section-title">Set weekly doctor availability</h2>
            <form className="module-form module-form-wide" onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const days = data.getAll("weekday").map(Number);
              if (!days.length) {
                setError("Select at least one day to configure doctor availability.");
                return;
              }
              const windows = days.map((weekday) => ({
                weekday,
                startsAt: String(data.get("availabilityStart")),
                endsAt: String(data.get("availabilityEnd")),
              }));
              void submit(event, `${base}/doctors/${encodeURIComponent(String(data.get("doctorId")))}/availability`, "Availability updated.", {
                method: "PUT",
                body: { branchId, windows },
              });
            }}>
              <label className="field">Doctor<select name="doctorId">{doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label>
              <label className="field">From<input name="availabilityStart" type="time" defaultValue="09:00" required /></label>
              <label className="field">Until<input name="availabilityEnd" type="time" defaultValue="17:00" required /></label>
              <div className="weekday-list">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => (
                <label className="check-field" key={day}><input type="checkbox" name="weekday" value={index} defaultChecked={index > 0 && index < 6} />{day}</label>
              ))}</div>
              <button className="primary-button" type="submit">Save weekly hours</button>
            </form>
          </section>}
          <section className="panel">
            <h2 className="section-title">Clinic members</h2>
            {members.map((member) => <article className="list-row" key={member.id}>
              <div><strong>{member.user.name}</strong><span>{member.user.email}</span></div><span className="status-pill">{member.role.replaceAll("_", " ")}</span>
            </article>)}
          </section>
        </>
      ) : section === "documents" ? (
        <>
          <section className="panel">
            <h2 className="section-title">Upload a medical document</h2>
            <form className="module-form module-form-wide" onSubmit={(event) => void uploadDocument(event)}>
              <label className="field">Patient<select required value={selectedDocumentPatient} onChange={(event) => setSelectedDocumentPatient(event.target.value)}>
                <option value="" disabled>Select patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.patientNumber} · {patient.fullName}</option>)}
              </select></label>
              <label className="field">Category<select name="category">
                <option value="BLOOD_REPORT">Blood report</option><option value="PATHOLOGY">Pathology</option>
                <option value="IMAGING">Imaging</option><option value="PRESCRIPTION">Prescription</option>
                <option value="CERTIFICATE">Certificate</option><option value="REFERRAL">Referral</option><option value="OTHER">Other</option>
              </select></label>
              <label className="field">PDF, JPEG, or PNG<input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label>
              <button className="primary-button" type="submit">Upload privately</button>
            </form>
          </section>
          <section className="panel">
            <h2 className="section-title">Patient documents</h2>
            <div className="table-wrap"><table><thead><tr><th>File</th><th>Category</th><th>Uploaded</th><th>Size</th></tr></thead><tbody>
              {documents.map((document) => <tr key={document.id}>
                <td><a className="document-link" href={`${base}/documents/${encodeURIComponent(document.id)}`}>{document.originalName}</a></td>
                <td>{document.category.replaceAll("_", " ")}</td><td>{new Date(document.createdAt).toLocaleDateString()}</td><td>{Math.ceil(document.sizeBytes / 1024)} KB</td>
              </tr>)}
            </tbody></table></div>
            {!documents.length && <p className="muted-copy">No documents for the selected patient.</p>}
          </section>
        </>
      ) : section === "attendance" ? (
        <>
          <section className="panel">
            <h2 className="section-title">My attendance</h2>
            <p className="muted-copy">Attendance is associated with your verified clinic membership and staff profile.</p>
            <div className="attendance-actions">
              <button className="small-button" type="button" onClick={() => void recordAttendance("CHECK_IN")}>Check in</button>
              <button className="small-button secondary-button" type="button" onClick={() => void recordAttendance("CHECK_OUT")}>Check out</button>
            </div>
            {attendance.map((record) => <article className="list-row" key={record.id}>
              <div><strong>{record.staff.name}</strong><span>In: {record.checkInAt ? new Date(record.checkInAt).toLocaleTimeString() : "—"}</span></div>
              <span>Out: {record.checkOutAt ? new Date(record.checkOutAt).toLocaleTimeString() : "—"}</span>
            </article>)}
            {!attendance.length && <p className="muted-copy">No attendance recorded today.</p>}
          </section>
          <div className="workspace-grid">
            <section className="panel">
              <h2 className="section-title">Request leave</h2>
              <form className="module-form" onSubmit={(event) => {
                const data = payload(event.currentTarget);
                const startValue = String(data.startsAt);
                const endValue = String(data.endsAt);
                const startsAt = localClinicTimeToIso(startValue.slice(0, 10), startValue.slice(11, 16), timezone);
                const endsAt = localClinicTimeToIso(endValue.slice(0, 10), endValue.slice(11, 16), timezone);
                void submit(event, `${base}/leave-requests`, "Leave request submitted.", {
                  body: { branchId, startsAt, endsAt, reason: data.reason },
                });
              }}>
                {field("Starts", "startsAt", "datetime-local", true)}
                {field("Ends", "endsAt", "datetime-local", true)}
                <label className="field">Reason<textarea name="reason" rows={3} minLength={3} required /></label>
                <button className="primary-button" type="submit">Submit leave request</button>
              </form>
            </section>
            <section className="panel">
              <h2 className="section-title">Leave requests</h2>
              {leaveRequests.map((request) => <article className="list-row" key={request.id}>
                <div><strong>{request.staff.name} · {request.status}</strong><span>{new Date(request.startsAt).toLocaleDateString()} – {new Date(request.endsAt).toLocaleDateString()}</span></div>
                {request.status === "PENDING" && ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER"].includes(role) && <div>
                  <button className="small-button" type="button" onClick={() => void reviewLeave(request.id, "APPROVED")}>Approve</button>
                  <button className="small-button secondary-button" type="button" onClick={() => void reviewLeave(request.id, "REJECTED")}>Reject</button>
                </div>}
              </article>)}
              {!leaveRequests.length && <p className="muted-copy">No leave requests.</p>}
            </section>
          </div>
        </>
      ) : section === "subscription" && subscription && subscriptionUsage ? (
        <>
          <section className="welcome-card">
            <div>
              <p className="eyebrow">Current subscription</p>
              <h2>{subscription.plan.name}</h2>
              <p>Status: {subscription.status.replaceAll("_", " ")} · Started {new Date(subscription.startsAt).toLocaleDateString()}</p>
              {subscription.endsAt && <p>Renewal or expiry: {new Date(subscription.endsAt).toLocaleDateString()}</p>}
            </div>
            <span className="status-pill">{subscription.status}</span>
          </section>
          <h2 className="section-title">Plan usage</h2>
          <section className="stat-grid">
            {([
              ["Branches", subscriptionUsage.branches, subscription.plan.maxBranches],
              ["Doctors", subscriptionUsage.doctors, subscription.plan.maxDoctors],
              ["Staff", subscriptionUsage.staff, subscription.plan.maxStaff],
            ] as const).map(([label, used, limit]) => (
              <article className="stat-card" key={label}><span>{label}</span><strong>{used} / {limit}</strong></article>
            ))}
          </section>
          <section className="panel subscription-invoices">
            <h2 className="section-title">ClinicOS subscription invoices</h2>
            <p className="muted-copy">These are separate from patient invoices and clinic payment records.</p>
            {subscription.invoices.map((invoice) => <article className="list-row" key={invoice.id}>
              <div><strong>{invoice.invoiceNumber}</strong><span>Due {new Date(invoice.dueAt).toLocaleDateString()}</span></div>
              <span>₹{invoice.amount} · {invoice.status}</span>
            </article>)}
            {!subscription.invoices.length && <p className="muted-copy">No subscription invoices have been issued.</p>}
          </section>
        </>
      ) : (
        <>
          <section className="welcome-card">
            <div><p className="eyebrow">Your clinic workspace</p><h2>Good day, {userName.split(" ")[0]}.</h2><p>Operations snapshot for {branchName}.</p></div>
            <span className="welcome-symbol" aria-hidden="true">✚</span>
          </section>
          <h2 className="section-title">Today at a glance</h2>
          <section className="stat-grid" aria-label="Clinic summary">
            {[
              ["Upcoming visits", canSeeAppointments ? appointments.length : "—"],
              ["Recent patients", canSeeAppointments ? patients.length : "—"],
              ["Pending invoices", canSeeInvoices ? invoices.filter((invoice) => Number(invoice.outstanding) > 0).length : "—"],
              ["Doctors", canSeeAppointments ? doctors.length : "—"],
            ].map(([label, count]) => (
              <article className="stat-card" key={label}><span>{label}</span><strong>{count}</strong></article>
            ))}
          </section>
          <h2 className="section-title">Your day</h2>
          <section className="panel">
            {appointments.slice(0, 8).map((appointment) => <article className="list-row" key={appointment.id}>
              <div><strong>{new Date(appointment.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {appointment.patient.fullName}</strong><span>{appointment.doctor.name}</span></div>
              <span className="status-pill">{appointment.status.replaceAll("_", " ")}</span>
            </article>)}
            {!appointments.length && <p className="muted-copy">No upcoming appointments at this branch.</p>}
          </section>
        </>
      )}
      {duplicatePatient && (
        <section className="confirm-banner" role="alert">
          <p>Possible matching patient records were found. Confirm only if this is a separate patient.</p>
          {duplicateMatches.map((candidate) => (
            <p className="duplicate-match" key={candidate.id}>
              {candidate.patientNumber} · {candidate.fullName}{candidate.mobile ? ` · ${candidate.mobile}` : ""}
            </p>
          ))}
          <button className="small-button" type="button" onClick={() => void createPatient({ ...duplicatePatient, branchId, confirmDuplicates: "true" })}>
            Create separate record
          </button>
          <button className="small-button secondary-button" type="button" onClick={() => { setDuplicatePatient(null); setDuplicateMatches([]); }}>Cancel</button>
        </section>
      )}
    </div>
  );
}
