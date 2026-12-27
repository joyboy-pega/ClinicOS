"use client";

import type { Appointment, Doctor, Invoice, Patient } from "./types";

export function OverviewPanel({
  userName,
  branchName,
  canSeeAppointments,
  canSeeInvoices,
  appointments,
  patients,
  doctors,
  invoices,
}: {
  userName: string;
  branchName: string;
  canSeeAppointments: boolean;
  canSeeInvoices: boolean;
  appointments: Appointment[];
  patients: Patient[];
  doctors: Doctor[];
  invoices: Invoice[];
}) {
  return (
    <>
      <section className="welcome-card">
        <div>
          <p className="eyebrow">Your clinic workspace</p>
          <h2>Good day, {userName.split(" ")[0]}.</h2>
          <p>Operations snapshot for {branchName}.</p>
        </div>
        <span className="welcome-symbol" aria-hidden="true">✚</span>
      </section>
      <h2 className="section-title">Today at a glance</h2>
      <section className="stat-grid" aria-label="Clinic summary">
        {[
          ["Upcoming visits", canSeeAppointments ? appointments.length : "—"],
          ["Recent patients", canSeeAppointments ? patients.length : "—"],
          [
            "Pending invoices",
            canSeeInvoices ? invoices.filter((invoice) => Number(invoice.outstanding) > 0).length : "—",
          ],
          ["Doctors", canSeeAppointments ? doctors.length : "—"],
        ].map(([label, count]) => (
          <article className="stat-card" key={label}>
            <span>{label}</span>
            <strong>{count}</strong>
          </article>
        ))}
      </section>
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
