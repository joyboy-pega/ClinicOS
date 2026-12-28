"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { payload } from "./api-client";
import { formField } from "./form-field";
import { StatusPill } from "./status-pill";
import type { Consultation, ConsultationTemplate, Doctor, FollowUpItem, Patient } from "./types";

export function ConsultationsPanel({
  base,
  branchId,
  patients,
  doctors,
  consultations,
  templates,
  followUps,
  onSubmit,
  onUpdateConsultation,
  onSavePrescription,
}: {
  base: string;
  branchId: string;
  patients: Patient[];
  doctors: Doctor[];
  consultations: Consultation[];
  templates: ConsultationTemplate[];
  followUps: FollowUpItem[];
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
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const activeTemplate = templates.find((template) => template.id === selectedTemplateId) ?? null;

  return (
    <div className="workspace-grid">
      <Card>
        <CardHeader>
          <CardTitle>Start a consultation</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="module-form"
            onSubmit={(event) => {
              const data = payload(event.currentTarget);
              const vitals: Record<string, string> = {};
              if (activeTemplate) {
                for (const fieldDef of activeTemplate.fields) {
                  const raw = data[`vital_${fieldDef.key}`];
                  if (typeof raw === "string" && raw.trim()) {
                    vitals[fieldDef.key] = raw.trim();
                  }
                }
              }
              const followUpRaw = typeof data.followUpDate === "string" ? data.followUpDate : "";
              void onSubmit(event, `${base}/consultations`, "Consultation saved.", {
                body: {
                  branchId,
                  patientId: data.patientId,
                  doctorId: data.doctorId,
                  templateId: selectedTemplateId || undefined,
                  diagnosis: data.diagnosis,
                  symptoms: data.symptoms,
                  notes: data.notes,
                  ...(Object.keys(vitals).length ? { vitals } : {}),
                  ...(followUpRaw ? { followUpAt: new Date(`${followUpRaw}T09:00:00.000Z`).toISOString() } : {}),
                },
              });
            }}
          >
            <label className="field">
              <span>Patient<span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span></span>
              <Select name="patientId" required defaultValue="">
                <option value="" disabled>Select patient</option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.patientNumber} · {patient.fullName}
                  </option>
                ))}
              </Select>
            </label>
            <label className="field">
              <span>Doctor<span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span></span>
              <Select name="doctorId" required defaultValue="">
                <option value="" disabled>Select doctor</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                  </option>
                ))}
              </Select>
            </label>
            {templates.length > 0 && (
              <label className="field">
                Specialty template
                <Select
                  value={selectedTemplateId}
                  onChange={(event) => setSelectedTemplateId(event.target.value)}
                >
                  <option value="">Default (general notes)</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.specialty} · {template.name}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {activeTemplate?.fields.map((fieldDef) => (
              <label className="field" key={fieldDef.key}>
                {fieldDef.label}{fieldDef.unit ? ` (${fieldDef.unit})` : ""}
                {fieldDef.type === "textarea" ? (
                  <Textarea name={`vital_${fieldDef.key}`} rows={2} />
                ) : (
                  <Input
                    name={`vital_${fieldDef.key}`}
                    type={fieldDef.type === "number" ? "number" : "text"}
                    step={fieldDef.type === "number" ? "0.1" : undefined}
                  />
                )}
              </label>
            ))}
            {formField("Symptoms", "symptoms", "text", false, undefined, { placeholder: "Chief complaint or symptoms" })}
            {formField("Diagnosis", "diagnosis", "text", false, undefined, { placeholder: "Primary diagnosis" })}
            {formField("Follow-up date (optional)", "followUpDate", "date")}
            <label className="field">
              Clinical notes
              <Textarea name="notes" rows={3} placeholder="Examination findings and advice…" />
            </label>
            <Button type="submit" className="mt-2 w-full">Save consultation</Button>
          </form>
          {followUps.length > 0 && (
            <div className="refund-queue">
              <h3>Upcoming follow-ups</h3>
              {followUps.map((followUp) => (
                <article className="list-row" key={followUp.id}>
                  <div>
                    <strong>{followUp.patient.fullName}</strong>
                    <span>{followUp.doctor.name} · {followUp.diagnosis || "Follow-up visit"}</span>
                  </div>
                  <StatusPill
                    status="INFO"
                    tone="info"
                    label={new Date(followUp.followUpAt).toLocaleDateString()}
                  />
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Recent consultations</CardTitle>
          <span className="muted-copy tabular-nums">{consultations.length} notes</span>
        </CardHeader>
        <CardContent>
          {consultations.map((item) => (
            <article className="list-row" key={item.id}>
              <div className="consultation-item">
                <div className="consultation-heading">
                  <div>
                    <strong>{item.patient.fullName}</strong>
                    <span>
                      {item.doctor.name} · {new Date(item.createdAt).toLocaleDateString()}
                      {item.followUpAt ? ` · Follow-up ${new Date(item.followUpAt).toLocaleDateString()}` : ""}
                    </span>
                  </div>
                  <StatusPill status={item.status} />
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
                        <Input name="symptoms" defaultValue={item.symptoms ?? ""} />
                      </label>
                      <label className="field">
                        Diagnosis
                        <Input name="diagnosis" defaultValue={item.diagnosis ?? ""} />
                      </label>
                      <label className="field">
                        Treatment plan
                        <Input name="treatmentPlan" defaultValue={item.treatmentPlan ?? ""} />
                      </label>
                      <label className="field col-span-full">
                        Notes
                        <Textarea name="notes" rows={2} defaultValue={item.notes ?? ""} />
                      </label>
                      <div className="button-group col-span-full mt-1">
                        <Button size="xs" variant="outline" type="submit">
                          Save draft
                        </Button>
                        <Button
                          size="xs"
                          type="button"
                          onClick={() =>
                            void onUpdateConsultation(item.id, { action: "finalize" }, "Consultation finalized.")
                          }
                        >
                          Finalize consultation
                        </Button>
                      </div>
                    </form>
                    {!item.prescriptions.length && (
                      <form
                        className="module-form module-form-wide clinical-edit-form"
                        onSubmit={(event) => void onSavePrescription(event, item.id)}
                      >
                        <strong>Add prescription item</strong>
                        <label className="field">
                          <span>Medicine<span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span></span>
                          <Input name="medicineName" placeholder="e.g. Paracetamol 500mg" required />
                        </label>
                        <label className="field">Dosage<Input name="dosage" placeholder="1 tablet" /></label>
                        <label className="field">Frequency<Input name="frequency" placeholder="TID" /></label>
                        <label className="field">Duration<Input name="duration" placeholder="5 days" /></label>
                        <label className="field">Instructions<Input name="instructions" placeholder="After food" /></label>
                        <Button size="xs" variant="outline" type="submit" className="self-end mb-1.5">
                          Save prescription
                        </Button>
                      </form>
                    )}
                  </>
                ) : (
                  <div className="clinical-amendment">
                    <p>{item.diagnosis || "No diagnosis entered"}</p>
                    <details className="consent-details">
                      <summary>Record audited amendment</summary>
                      <form
                        className="module-form module-form-wide clinical-edit-form"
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
                        <label className="field">
                          <span>Amendment reason<span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span></span>
                          <Input name="reason" minLength={5} placeholder="Reason for change" required />
                        </label>
                        <label className="field">
                          Corrected diagnosis
                          <Input name="diagnosis" defaultValue={item.diagnosis ?? ""} />
                        </label>
                        <label className="field col-span-full">
                          Corrected notes
                          <Textarea name="notes" rows={2} defaultValue={item.notes ?? ""} />
                        </label>
                        <Button size="xs" variant="outline" type="submit" className="mt-1">
                          Save amendment
                        </Button>
                      </form>
                    </details>
                  </div>
                )}
                {item.prescriptions.map((prescription) => (
                  <p className="muted-copy" key={prescription.id}>
                    Rx:{" "}
                    {prescription.items
                      .map((medicine) => `${medicine.medicineName}${medicine.dosage ? ` (${medicine.dosage})` : ""}`)
                      .join(", ")}
                  </p>
                ))}
              </div>
            </article>
          ))}
          {!consultations.length && (
            <div className="empty-state">
              <strong>No consultations recorded</strong>
              <span>Start a consultation note using the form on the left.</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
