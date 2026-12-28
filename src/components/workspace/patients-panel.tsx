"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Calendar, Eye, Mail, MapPin, Phone, ShieldCheck, User, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleField } from "@/components/ui/toggle-field";
import { payload } from "./api-client";
import { formField } from "./form-field";
import { StatusPill } from "./status-pill";
import { UserAvatar } from "./user-avatar";
import type { Patient } from "./types";

function formatAge(dob?: string | null) {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return `${birth.toLocaleDateString()} (${age} yrs)`;
}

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedPatient = patients.find((patient) => patient.id === selectedId) ?? null;

  return (
    <div className="workspace-grid">
      <Card>
        <CardHeader>
          <CardTitle>Register a patient</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="module-form"
            onSubmit={(event) => {
              event.preventDefault();
              void onCreatePatient({ ...payload(event.currentTarget), branchId });
            }}
          >
            {formField("Full name", "fullName", "text", true, undefined, { placeholder: "e.g. Rohan Sharma", autoComplete: "name" })}
            {formField("Mobile", "mobile", "tel", false, undefined, { placeholder: "+919876543210", autoComplete: "tel" })}
            {formField("Email", "email", "email", false, undefined, { placeholder: "patient@example.com", autoComplete: "email" })}
            {formField("Date of birth", "dateOfBirth", "date", false, undefined, { autoComplete: "bday" })}
            <label className="field">
              Gender
              <Select name="gender" defaultValue="">
                <option value="">Select gender</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
                <option value="UNDISCLOSED">Prefer not to say</option>
              </Select>
            </label>
            {formField("Address", "address", "text", false, undefined, { placeholder: "Street, area, city", autoComplete: "street-address" })}
            {formField("Emergency contact", "emergencyContact", "text", false, undefined, { placeholder: "Name & phone number" })}
            <div className="apple-toggle-group">
              <ToggleField
                name="allowSmsNotifications"
                value="true"
                label="SMS reminders"
                description="Appointment confirmations and updates"
              />
              <ToggleField
                name="allowEmailNotifications"
                value="true"
                label="Email notifications"
                description="Receipts and visit summaries"
              />
            </div>
            <Button type="submit" className="mt-2 w-full">Create patient record</Button>
          </form>
        </CardContent>
      </Card>
      <div className="grid gap-3">
        <Card>
          <CardHeader>
            <CardTitle>Patient records</CardTitle>
            <span className="muted-copy tabular-nums">{patients.length} shown</span>
          </CardHeader>
          <CardContent>
            <form className="search-form" onSubmit={(event) => event.preventDefault()}>
              <label className="grid gap-1 text-xs font-semibold text-[#324946]">
                Search name, patient number, or mobile
                <Input
                  type="search"
                  placeholder="e.g. PT-00001 or Rohan"
                  aria-label="Search patient records"
                  value={patientSearch}
                  onChange={(event) => onSearchChange(event.target.value)}
                />
              </label>
            </form>
            {patients.length ? (
              <Table label="Patient directory">
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patients.map((patient) => (
                    <TableRow
                      key={patient.id}
                      className={selectedId === patient.id ? "bg-[#eef6f4]" : undefined}
                    >
                      <TableCell>
                        <Link
                          href={`/dashboard/patients/${encodeURIComponent(patient.id)}?branchId=${encodeURIComponent(branchId)}`}
                          className="group inline-block"
                        >
                          <strong className="group-hover:text-[#0b6b64]">{patient.fullName}</strong>
                          <small>
                            <span className="code-chip">{patient.patientNumber}</span>
                          </small>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <span className="tabular-nums">{patient.mobile || "—"}</span>
                        {patient.email && <small>{patient.email}</small>}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-[#324946]">
                          {patient.gender ? patient.gender.charAt(0) + patient.gender.slice(1).toLowerCase() : "—"}
                        </span>
                        {patient.dateOfBirth && (
                          <small className="tabular-nums">{formatAge(patient.dateOfBirth)}</small>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/dashboard/patients/${encodeURIComponent(patient.id)}?branchId=${encodeURIComponent(branchId)}`}
                            className={cn(buttonVariants({ variant: "default", size: "xs" }))}
                          >
                            <span>Open profile</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                          <Button
                            size="icon"
                            variant="outline"
                            aria-label={`Quick view ${patient.fullName}`}
                            onClick={() => setSelectedId(patient.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="empty-state">
                <strong>No matching patients</strong>
                <span>Try a different search or register a new patient record.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {selectedPatient && (
          <Card role="region" aria-label={`Patient details for ${selectedPatient.fullName}`}>
            <CardHeader className="border-b border-[#dbe4e1] pb-3">
              <div className="flex items-center gap-2.5">
                <UserAvatar name={selectedPatient.fullName} />
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <span>{selectedPatient.fullName}</span>
                    <span className="code-chip">{selectedPatient.patientNumber}</span>
                  </CardTitle>
                  <p className="mt-0.5 text-[11.5px] text-[#536664]">
                    {selectedPatient.createdAt
                      ? `Registered ${new Date(selectedPatient.createdAt).toLocaleDateString()}`
                      : "Clinic patient record"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/patients/${encodeURIComponent(selectedPatient.id)}?branchId=${encodeURIComponent(branchId)}`}
                  className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                >
                  <span>Full page</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
                {selectedPatient.mobileVerified && (
                  <StatusPill status="ACTIVE" label="Mobile verified" />
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Close patient info"
                  onClick={() => setSelectedId(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 pt-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="flex items-start gap-2 rounded-md border border-[#dbe4e1] bg-[#f7faf9] px-3 py-2">
                  <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b6b64]" aria-hidden="true" />
                  <div>
                    <p className="m-0 text-[10.5px] font-semibold text-[#536664] uppercase">Mobile</p>
                    <p className="m-0 text-xs font-medium text-[#112220] tabular-nums">
                      {selectedPatient.mobile || "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-md border border-[#dbe4e1] bg-[#f7faf9] px-3 py-2">
                  <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b6b64]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="m-0 text-[10.5px] font-semibold text-[#536664] uppercase">Email</p>
                    <p className="m-0 truncate text-xs font-medium text-[#112220]">
                      {selectedPatient.email || "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-md border border-[#dbe4e1] bg-[#f7faf9] px-3 py-2">
                  <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b6b64]" aria-hidden="true" />
                  <div>
                    <p className="m-0 text-[10.5px] font-semibold text-[#536664] uppercase">Date of birth</p>
                    <p className="m-0 text-xs font-medium text-[#112220] tabular-nums">
                      {formatAge(selectedPatient.dateOfBirth) || "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-md border border-[#dbe4e1] bg-[#f7faf9] px-3 py-2">
                  <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b6b64]" aria-hidden="true" />
                  <div>
                    <p className="m-0 text-[10.5px] font-semibold text-[#536664] uppercase">Gender</p>
                    <p className="m-0 text-xs font-medium text-[#112220]">
                      {selectedPatient.gender
                        ? selectedPatient.gender.charAt(0) + selectedPatient.gender.slice(1).toLowerCase()
                        : "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-md border border-[#dbe4e1] bg-[#f7faf9] px-3 py-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b6b64]" aria-hidden="true" />
                  <div>
                    <p className="m-0 text-[10.5px] font-semibold text-[#536664] uppercase">Address</p>
                    <p className="m-0 text-xs font-medium text-[#112220]">
                      {selectedPatient.address || "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-md border border-[#dbe4e1] bg-[#f7faf9] px-3 py-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0b6b64]" aria-hidden="true" />
                  <div>
                    <p className="m-0 text-[10.5px] font-semibold text-[#536664] uppercase">Emergency contact</p>
                    <p className="m-0 text-xs font-medium text-[#112220]">
                      {selectedPatient.emergencyContact || "Not provided"}
                    </p>
                  </div>
                </div>
              </div>

              <form
                key={selectedPatient.id}
                onSubmit={(event) => {
                  const values = new FormData(event.currentTarget);
                  void onSubmit(
                    event,
                    `${base}/patients/${encodeURIComponent(selectedPatient.id)}`,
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
                <p className="mb-1 text-[11px] font-bold tracking-[0.06em] text-[#536664] uppercase">
                  Notification preferences
                </p>
                <div className="apple-toggle-group">
                  <ToggleField
                    name="allowEmailNotifications"
                    value="true"
                    label="Email"
                    defaultChecked={selectedPatient.allowEmailNotifications}
                  />
                  <ToggleField
                    name="allowSmsNotifications"
                    value="true"
                    label="SMS"
                    defaultChecked={selectedPatient.allowSmsNotifications}
                  />
                  <ToggleField
                    name="allowWhatsAppNotifications"
                    value="true"
                    label="WhatsApp"
                    defaultChecked={selectedPatient.allowWhatsAppNotifications}
                  />
                </div>
                <Button variant="outline" size="xs" type="submit" className="mt-2">
                  Save preferences
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
