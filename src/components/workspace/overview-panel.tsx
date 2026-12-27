"use client";

import type { Appointment, Doctor, Invoice, OverviewReport, Patient } from "./types";

export function OverviewPanel({
  userName,
  branchName,
  canSeeAppointments,
  canSeeInvoices,
  appointments,
  patients,
  doctors,
  invoices,
  report,
}: {
  userName: string;
  branchName: string;
  canSeeAppointments: boolean;
  canSeeInvoices: boolean;
  appointments: Appointment[];
  patients: Patient[];
  doctors: Doctor[];
  invoices: Invoice[];
  report: OverviewReport | null;
}) {
  const pendingInvoices = report?.billing
    ? `₹${report.billing.outstanding}`
    : canSeeInvoices
      ? invoices.filter((invoice) => Number(invoice.outstanding) > 0).length
      : "—";

  return (
    <>
      <section className="welcome-card">
        <div>
          <p className="eyebrow">{branchName}</p>
          <h2>Good day, {userName.split(" ")[0]}.</h2>
          <p>Live operational snapshot for {branchName}.</p>
        </div>
        <span className="welcome-symbol" aria-hidden="true">✚</span>
      </section>
      <h2 className="section-title">Today at a glance</h2>
      <section className="stat-grid" aria-label="Clinic summary">
        {[
          ["Upcoming visits", canSeeAppointments ? appointments.length : "—"],
          ["Patients", report?.patientsCount ?? (canSeeAppointments ? patients.length : "—")],
          [report?.billing ? "Outstanding balance" : "Pending invoices", pendingInvoices],
          ["Doctors", report?.doctorsCount ?? (canSeeAppointments ? doctors.length : "—")],
        ].map(([label, count]) => (
          <article className="stat-card" key={label}>
            <span>{label}</span>
            <strong>{count}</strong>
          </article>
        ))}
      </section>
      {(report?.billing || report?.staffOps) && (
        <section className="stat-grid" aria-label="Operational metrics">
          {report.billing && (
            <>
              <article className="stat-card">
                <span>Collected revenue</span>
                <strong>₹{report.billing.collected}</strong>
              </article>
              <article className="stat-card">
                <span>Refunded</span>
                <strong>₹{report.billing.refunded}</strong>
              </article>
            </>
          )}
          {report.staffOps?.pendingLeaveRequests !== null &&
            report.staffOps?.pendingLeaveRequests !== undefined && (
              <article className="stat-card">
                <span>Pending leave</span>
                <strong>{report.staffOps.pendingLeaveRequests}</strong>
              </article>
            )}
          {report.staffOps?.attendanceRecords !== null &&
            report.staffOps?.attendanceRecords !== undefined && (
              <article className="stat-card">
                <span>Attendance logged</span>
                <strong>{report.staffOps.attendanceRecords}</strong>
              </article>
            )}
        </section>
      )}
      <h2 className="section-title">Your day</h2>
      <section className="panel">
        {appointments.slice(0, 8).map((appointment) => (
          <article className="list-row" key={appointment.id}>
            <div>
              <strong>
                {new Date(appointment.startsAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · {appointment.patient.fullName}
              </strong>
              <span>{appointment.doctor.name}</span>
            </div>
            <span className="status-pill">{appointment.status.replaceAll("_", " ")}</span>
          </article>
        ))}
        {!appointments.length && <p className="muted-copy">No upcoming appointments at this branch.</p>}
      </section>
    </>
  );
}
