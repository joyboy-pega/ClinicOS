"use client";

import type { FormEvent } from "react";
import { payload } from "./api-client";
import { formField } from "./form-field";
import type { Patient } from "./types";

export function PatientsPanel({
  base,
  branchId,
  patients,
  patientSearch,
  onSearchChange,
  onCreatePatient,
  onSubmit,
}: {
  base: string;
  branchId: string;
  patients: Patient[];
  patientSearch: string;
  onSearchChange: (value: string) => void;
  onCreatePatient: (data: Record<string, FormDataEntryValue>) => Promise<void>;
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    path: string,
    success: string,
    options?: { method?: string; body?: unknown },
  ) => Promise<void>;
}) {
  return (
    <div className="workspace-grid">
      <section className="panel">
        <h2 className="section-title">Register a patient</h2>
        <form
          className="module-form"
          onSubmit={(event) => {
            event.preventDefault();
            void onCreatePatient({ ...payload(event.currentTarget), branchId });
          }}
        >
          {formField("Full name", "fullName", "text", true)}
          {formField("Mobile", "mobile", "tel")}
          {formField("Email", "email", "email")}
          {formField("Date of birth", "dateOfBirth", "date")}
          <label className="check-field">
            <input name="allowSmsNotifications" type="checkbox" value="true" /> SMS reminders consent
          </label>
          <label className="check-field">
            <input name="allowEmailNotifications" type="checkbox" value="true" /> Email notifications consent
          </label>
          <button className="primary-button" type="submit">Create patient record</button>
        </form>
      </section>
      <section className="panel">
        <div className="panel-header">
          <h2 className="section-title">Patient records</h2>
          <span className="muted-copy tabular-nums">{patients.length} shown</span>
        </div>
        <form className="search-form" onSubmit={(event) => event.preventDefault()}>
          <label className="field">
            Search name, patient number, or mobile
            <input
              type="search"
              placeholder="e.g. PT-00001 or Rohan"
              aria-label="Search patient records"
              value={patientSearch}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </label>
        </form>
        {patients.length ? (
          <div className="table-wrap" role="region" aria-label="Patient directory" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Contact</th>
                  <th>Preferences</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <strong>{patient.fullName}</strong>
                      <small>
                        <span className="code-chip">{patient.patientNumber}</span>
                      </small>
                    </td>
                    <td>
                      <span>{patient.mobile || "—"}</span>
                      {patient.email && <small>{patient.email}</small>}
                    </td>
                    <td>
                      <details className="consent-details">
                        <summary>Notification preferences</summary>
                        <form
                          className="consent-form"
                          onSubmit={(event) => {
                            const values = new FormData(event.currentTarget);
                            void onSubmit(
                              event,
                              `${base}/patients/${encodeURIComponent(patient.id)}`,
                              "Patient preferences updated.",
                              {
                                method: "PATCH",
                                body: {
                                  branchId,
                                  allowEmailNotifications: values.get("allowEmailNotifications") === "true",
                                  allowSmsNotifications: values.get("allowSmsNotifications") === "true",
                                  allowWhatsAppNotifications: values.get("allowWhatsAppNotifications") === "true",
                                },
                              },
                            );
                          }}
                        >
                          <label className="check-field">
                            <input
                              name="allowEmailNotifications"
                              type="checkbox"
                              value="true"
                              defaultChecked={patient.allowEmailNotifications}
                            />{" "}
                            Email
                          </label>
                          <label className="check-field">
                            <input
                              name="allowSmsNotifications"
                              type="checkbox"
                              value="true"
                              defaultChecked={patient.allowSmsNotifications}
                            />{" "}
                            SMS
                          </label>
                          <label className="check-field">
                            <input
                              name="allowWhatsAppNotifications"
                              type="checkbox"
                              value="true"
                              defaultChecked={patient.allowWhatsAppNotifications}
                            />{" "}
                            WhatsApp
                          </label>
                          <button className="small-button secondary-button" type="submit">
                            Save preferences
                          </button>
                        </form>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <strong>No matching patients</strong>
            <span>Try a different search or register a new patient record.</span>
          </div>
        )}
      </section>
    </div>
  );
}
