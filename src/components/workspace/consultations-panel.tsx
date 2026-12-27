"use client";

import type { FormEvent } from "react";
import { payload } from "./api-client";
import { formField } from "./form-field";
import type { Consultation, Doctor, Patient } from "./types";

export function ConsultationsPanel({
  base,
  branchId,
  patients,
  doctors,
  consultations,
  onSubmit,
  onUpdateConsultation,
  onSavePrescription,
}: {
  base: string;
  branchId: string;
  patients: Patient[];
  doctors: Doctor[];
  consultations: Consultation[];
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    path: string,
    success: string,
    options?: { method?: string; body?: unknown },
  ) => Promise<void>;
  onUpdateConsultation: (
    consultationId: string,
    body: Record<string, unknown>,
    success: string,
  ) => Promise<void>;
  onSavePrescription: (event: FormEvent<HTMLFormElement>, consultationId: string) => Promise<void>;
}) {
  return (
    <div className="workspace-grid">
      <section className="panel">
        <h2 className="section-title">Start a consultation</h2>
        <form
          className="module-form"
          onSubmit={(event) => {
            const data = payload(event.currentTarget);
            void onSubmit(event, `${base}/consultations`, "Consultation saved.", {
              body: {
                branchId,
                patientId: data.patientId,
                doctorId: data.doctorId,
                diagnosis: data.diagnosis,
                symptoms: data.symptoms,
                notes: data.notes,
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
                </option>
              ))}
            </select>
          </label>
          {formField("Symptoms", "symptoms")}
          {formField("Diagnosis", "diagnosis")}
          <label className="field">
            Clinical notes
            <textarea name="notes" rows={4} />
          </label>
          <button className="primary-button" type="submit">Save consultation</button>
        </form>
      </section>
      <section className="panel">
        <h2 className="section-title">Recent consultations</h2>
        {consultations.map((item) => (
          <article className="list-row" key={item.id}>
            <div className="consultation-item">
              <div className="consultation-heading">
                <div>
                  <strong>{item.patient.fullName}</strong>
                  <span>
                    {item.doctor.name} · {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <span className="status-pill">{item.status}</span>
              </div>
              {item.status === "DRAFT" ? (
                <>
                  <form
                    className="module-form module-form-wide clinical-edit-form"
                    onSubmit={(event) => {
                      const data = payload(event.currentTarget);
                      void onUpdateConsultation(
                        item.id,
                        {
                          action: "save",
                          symptoms: data.symptoms,
                          diagnosis: data.diagnosis,
                          notes: data.notes,
                          treatmentPlan: data.treatmentPlan,
                        },
                        "Clinical draft saved.",
                      );
                    }}
                  >
                    <label className="field">
                      Symptoms
                      <input name="symptoms" defaultValue={item.symptoms ?? ""} />
                    </label>
                    <label className="field">
                      Diagnosis
                      <input name="diagnosis" defaultValue={item.diagnosis ?? ""} />
                    </label>
                    <label className="field">
                      Treatment plan
                      <input name="treatmentPlan" defaultValue={item.treatmentPlan ?? ""} />
                    </label>
                    <label className="field">
                      Notes
                      <textarea name="notes" rows={2} defaultValue={item.notes ?? ""} />
                    </label>
                    <button className="small-button secondary-button" type="submit">
                      Save draft
                    </button>
                  </form>
                  {!item.prescriptions.length && (
                    <form
                      className="module-form module-form-wide clinical-edit-form"
                      onSubmit={(event) => void onSavePrescription(event, item.id)}
                    >
                      <strong>Add prescription item</strong>
                      <label className="field">Medicine<input name="medicineName" required /></label>
                      <label className="field">Dosage<input name="dosage" /></label>
                      <label className="field">Frequency<input name="frequency" /></label>
                      <label className="field">Duration<input name="duration" /></label>
                      <label className="field">Instructions<input name="instructions" /></label>
                      <button className="small-button secondary-button" type="submit">
                        Save prescription
                      </button>
                    </form>
                  )}
                  <button
                    className="small-button"
                    type="button"
                    onClick={() =>
                      void onUpdateConsultation(item.id, { action: "finalize" }, "Consultation finalized.")
                    }
                  >
                    Finalize consultation
                  </button>
                </>
              ) : (
                <div className="clinical-amendment">
                  <p>{item.diagnosis || "No diagnosis entered"}</p>
                  <form
                    className="module-form module-form-wide"
                    onSubmit={(event) => {
                      const data = payload(event.currentTarget);
                      void onUpdateConsultation(
                        item.id,
                        {
                          action: "amend",
                          reason: data.reason,
                          diagnosis: data.diagnosis,
                          notes: data.notes,
                        },
                        "Clinical amendment recorded.",
                      );
                    }}
                  >
                    <label className="field">Amendment reason<input name="reason" minLength={5} required /></label>
                    <label className="field">Corrected diagnosis<input name="diagnosis" defaultValue={item.diagnosis ?? ""} /></label>
                    <label className="field">Corrected notes<textarea name="notes" rows={2} defaultValue={item.notes ?? ""} /></label>
                    <button className="small-button secondary-button" type="submit">
                      Record audited amendment
                    </button>
                  </form>
                </div>
              )}
              {item.prescriptions.map((prescription) => (
                <p className="muted-copy" key={prescription.id}>
                  Prescription:{" "}
                  {prescription.items
                    .map((medicine) => `${medicine.medicineName}${medicine.dosage ? ` (${medicine.dosage})` : ""}`)
                    .join(", ")}
                </p>
              ))}
            </div>
          </article>
        ))}
        {!consultations.length && <p className="muted-copy">No consultations recorded.</p>}
      </section>
    </div>
  );
}
