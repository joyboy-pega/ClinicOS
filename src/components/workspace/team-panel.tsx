"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { payload } from "./api-client";
import { formField } from "./form-field";
import { StatusPill } from "./status-pill";
import type { Doctor, Member, Person } from "./types";

export function TeamPanel({
  base,
  branchId,
  doctors,
  people,
  members,
  onSubmit,
  onError,
}: {
  base: string;
  branchId: string;
  doctors: Doctor[];
  people: Person[];
  members: Member[];
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    path: string,
    success: string,
    options?: { method?: string; body?: unknown },
  ) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [profileType, setProfileType] = useState<"doctor" | "staff">("doctor");

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Add an existing verified account</CardTitle>
            <CardDescription className="mt-0.5">
              The person must register and verify their email before assigning clinic access.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form
            className="module-form module-form-wide"
            onSubmit={(event) => {
              const data = payload(event.currentTarget);
              void onSubmit(event, `${base}/members`, "Clinic access assigned.", {
                body: { email: data.email, role: data.role, branchIds: [branchId] },
              });
            }}
          >
            {formField("Account email", "email", "email", true, undefined, { placeholder: "member@clinic.org", autoComplete: "email" })}
            <label className="field">
              Access role
              <Select name="role">
                <option value="DOCTOR">Doctor</option>
                <option value="RECEPTIONIST">Receptionist</option>
                <option value="ACCOUNTANT">Accountant</option>
                <option value="BRANCH_MANAGER">Branch manager</option>
              </Select>
            </label>
            <Button type="submit" className="self-end mb-1.5 w-full">Assign access</Button>
          </form>
        </CardContent>
      </Card>
      <div className="workspace-grid mt-3">
        <Card>
          <CardHeader>
            <CardTitle>Create a doctor or staff profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="module-form"
              onSubmit={(event) => {
                const data = payload(event.currentTarget);
                void onSubmit(event, `${base}/people`, "Team profile created.", {
                  body: {
                    type: profileType,
                    branchId,
                    name: data.name,
                    email: data.email,
                    phone: data.phone,
                    ...(profileType === "doctor"
                      ? { specialization: data.specialization }
                      : { roleName: data.roleName }),
                  },
                });
              }}
            >
              <label className="field">
                Profile type
                <Select
                  name="type"
                  value={profileType}
                  onChange={(event) => setProfileType(event.target.value as "doctor" | "staff")}
                >
                  <option value="doctor">Doctor</option>
                  <option value="staff">Staff</option>
                </Select>
              </label>
              {formField("Full name", "name", "text", true, undefined, {
                placeholder: profileType === "doctor" ? "Dr. Vikram Menon" : "Priya Kulkarni",
              })}
              {formField("Linked account email (optional)", "email", "email", false, undefined, { placeholder: "name@clinic.org" })}
              {formField("Phone", "phone", "tel", false, undefined, { placeholder: "+919845001100" })}
              {profileType === "doctor" ? (
                formField("Specialization", "specialization", "text", false, undefined, { placeholder: "e.g. General Medicine" })
              ) : (
                <label className="field">
                  Staff role
                  <Select name="roleName">
                    <option value="RECEPTIONIST">Receptionist</option>
                    <option value="ACCOUNTANT">Accountant</option>
                    <option value="BRANCH_MANAGER">Branch manager</option>
                  </Select>
                </label>
              )}
              <Button type="submit" className="mt-2 w-full">Create profile</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Active team</CardTitle>
            <span className="muted-copy tabular-nums">{people.length} profiles</span>
          </CardHeader>
          <CardContent>
            {people.map((person) => (
              <article className="list-row" key={person.id}>
                <div>
                  <strong>{person.name}</strong>
                  <span>{person.specialization || person.roleName || "Doctor"}</span>
                </div>
              </article>
            ))}
            {!people.length && <p className="muted-copy">No team profiles found for this branch.</p>}
          </CardContent>
        </Card>
      </div>
      {doctors.length > 0 && (
        <Card className="mt-3">
          <CardHeader>
            <CardTitle>Set weekly doctor availability</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="module-form module-form-wide"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const days = data.getAll("weekday").map(Number);
                if (!days.length) {
                  onError("Select at least one day to configure doctor availability.");
                  return;
                }
                const windows = days.map((weekday) => ({
                  weekday,
                  startsAt: String(data.get("availabilityStart")),
                  endsAt: String(data.get("availabilityEnd")),
                }));
                void onSubmit(
                  event,
                  `${base}/doctors/${encodeURIComponent(String(data.get("doctorId")))}/availability`,
                  "Availability updated.",
                  { method: "PUT", body: { branchId, windows } },
                );
              }}
            >
              <label className="field">
                Doctor
                <Select name="doctorId">
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
                  ))}
                </Select>
              </label>
              <label className="field">
                From
                <Input name="availabilityStart" type="time" defaultValue="09:00" required />
              </label>
              <label className="field">
                Until
                <Input name="availabilityEnd" type="time" defaultValue="17:00" required />
              </label>
              <div className="weekday-list" role="group" aria-label="Working days">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => (
                  <label className="weekday-pill" key={day}>
                    <input
                      type="checkbox"
                      name="weekday"
                      value={index}
                      defaultChecked={index > 0 && index < 6}
                    />
                    <span>{day}</span>
                  </label>
                ))}
              </div>
              <Button type="submit" className="w-full">Save weekly hours</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <Card className="mt-3">
        <CardHeader>
          <div>
            <CardTitle>Invite a new team member</CardTitle>
            <CardDescription className="mt-0.5">
              Creates a 7-day hashed invitation link queued for email delivery.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form
            className="module-form module-form-wide"
            onSubmit={(event) => {
              const data = payload(event.currentTarget);
              void onSubmit(event, `${base}/invitations`, "Staff invitation created.", {
                body: { branchId, email: data.inviteEmail, role: data.role },
              });
            }}
          >
            {formField("Invite email", "inviteEmail", "email", true, undefined, { placeholder: "new.member@clinic.org" })}
            <label className="field">
              Role
              <Select name="role">
                <option value="DOCTOR">Doctor</option>
                <option value="RECEPTIONIST">Receptionist</option>
                <option value="ACCOUNTANT">Accountant</option>
                <option value="BRANCH_MANAGER">Branch manager</option>
              </Select>
            </label>
            <Button type="submit" className="self-end mb-1.5 w-full">Send invitation</Button>
          </form>
        </CardContent>
      </Card>
      <Card className="mt-3">
        <CardHeader>
          <CardTitle>Clinic members</CardTitle>
          <span className="muted-copy tabular-nums">{members.length} members</span>
        </CardHeader>
        <CardContent>
          {members.map((member) => (
            <article className="list-row" key={member.id}>
              <div>
                <strong>{member.user.name}</strong>
                <span>{member.user.email}</span>
              </div>
              <StatusPill status={member.role} />
            </article>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
