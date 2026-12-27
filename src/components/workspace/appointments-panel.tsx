"use client";

import type { FormEvent } from "react";
import { localClinicTimeToIso } from "@/lib/branch-time";
import { appointmentTransitions, payload } from "./api-client";
import { formField } from "./form-field";
import type { Appointment, Doctor, Patient } from "./types";

export function AppointmentsPanel({
  base,
  branchId,
  timezone,
  patients,
  doctors,
  appointments,
  onSubmit,
  onUpdateStatus,
}: {
  base: string;
  branchId: string;
  timezone: string;
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    path: string,
    success: string,
    options?: { method?: string; body?: unknown },
  ) => Promise<void>;
  onUpdateStatus: (appointmentId: string, status: string) => Promise<void>;
}) {
  return (
    <>
      <section className="panel">
        <h2 className="section-title">Book an appointment</h2>
        <form
          className="module-form module-form-wide"
          onSubmit={(event) => {
            const data = payload(event.currentTarget);
            const startsAt = localClinicTimeToIso(String(data.date), String(data.startsAt), timezone);
            const endsAt = localClinicTimeToIso(String(data.date), String(data.endsAt), timezone);
            void onSubmit(event, `${base}/appointments`, "Appointment booked.", {
              body: {
                branchId,
                patientId: data.patientId,
                doctorId: data.doctorId,
                startsAt,
                endsAt,
                source: "INTERNAL",
              },
            });
          }}
        >
          <label className="field">
            Patient
            <select name="patientId" required defaultValue="">
              <option value="" disabled>Select patient</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.patientNumber} · {patient.fullName}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Doctor
            <select name="doctorId" required defaultValue="">
              <option value="" disabled>Select doctor</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name}
                  {doctor.specialization ? ` · ${doctor.specialization}` : ""}
                </option>
              ))}
            </select>
          </label>
          {formField("Date", "date", "date", true)}
          {formField("Starts at", "startsAt", "time", true)}
          {formField("Ends at", "endsAt", "time", true)}
          <button className="primary-button" type="submit">Book appointment</button>
        </form>
      </section>
      <section className="panel">
        <h2 className="section-title">Upcoming appointments</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Status</th>
                <th>Update</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appointment) => (
                <tr key={appointment.id}>
                  <td>{new Date(appointment.startsAt).toLocaleString()}</td>
                  <td>{appointment.patient.fullName}</td>
                  <td>{appointment.doctor.name}</td>
                  <td>
                    <span className="status-pill">{appointment.status.replaceAll("_", " ")}</span>
                  </td>
                  <td>
                    <select
                      aria-label={`Update ${appointment.patient.fullName} appointment`}
                      value=""
                      onChange={(event) => void onUpdateStatus(appointment.id, event.target.value)}
                    >
                      <option value="" disabled>Change status</option>
                      {(appointmentTransitions[appointment.status] ?? []).map((status) => (
                        <option key={status} value={status}>
                          {status.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!appointments.length && <p className="muted-copy">No upcoming appointments.</p>}
      </section>
    </>
  );
}
