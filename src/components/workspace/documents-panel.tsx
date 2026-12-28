"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MedicalDocument, Patient } from "./types";

export function DocumentsPanel({
  base,
  patients,
  documents,
  selectedDocumentPatient,
  onSelectPatient,
  onUpload,
}: {
  base: string;
  patients: Patient[];
  documents: MedicalDocument[];
  selectedDocumentPatient: string;
  onSelectPatient: (patientId: string) => void;
  onUpload: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Upload a medical document</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="module-form module-form-wide" onSubmit={(event) => void onUpload(event)}>
            <label className="field">
              <span>Patient<span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span></span>
              <Select
                required
                value={selectedDocumentPatient}
                onChange={(event) => onSelectPatient(event.target.value)}
              >
                <option value="" disabled>Select patient</option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.patientNumber} · {patient.fullName}
                  </option>
                ))}
              </Select>
            </label>
            <label className="field">
              Category
              <Select name="category">
                <option value="BLOOD_REPORT">Blood report</option>
                <option value="PATHOLOGY">Pathology</option>
                <option value="IMAGING">Imaging</option>
                <option value="PRESCRIPTION">Prescription</option>
                <option value="CERTIFICATE">Certificate</option>
                <option value="REFERRAL">Referral</option>
                <option value="OTHER">Other</option>
              </Select>
            </label>
            <label className="field">
              <span>PDF, JPEG, or PNG<span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span></span>
              <Input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required />
            </label>
            <Button type="submit" className="self-end mb-1.5">Upload privately</Button>
          </form>
        </CardContent>
      </Card>
      <Card className="mt-3">
        <CardHeader>
          <CardTitle>Patient documents</CardTitle>
          <span className="muted-copy tabular-nums">{documents.length} files</span>
        </CardHeader>
        <CardContent>
          {documents.length ? (
            <Table label="Patient documents">
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="num-col">Size</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((document) => (
                  <TableRow key={document.id}>
                    <TableCell>
                      <a
                        className="document-link"
                        href={`${base}/documents/${encodeURIComponent(document.id)}`}
                      >
                        {document.originalName}
                      </a>
                    </TableCell>
                    <TableCell>{document.category.replaceAll("_", " ")}</TableCell>
                    <TableCell className="tabular-nums">
                      {new Date(document.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="num-col">{Math.ceil(document.sizeBytes / 1024)} KB</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="empty-state">
              <strong>No documents found</strong>
              <span>Select a patient or upload a PDF, JPEG, or PNG above.</span>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
