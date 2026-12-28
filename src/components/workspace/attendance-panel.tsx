"use client";

import { useState, type FormEvent } from "react";
import { localClinicTimeToIso } from "@/lib/branch-time";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { api, payload } from "./api-client";
import { formField } from "./form-field";
import { StatusPill } from "./status-pill";
import type { AttendanceRecord, LeaveRequest } from "./types";

export function AttendancePanel({
  base,
  branchId,
  timezone,
  role,
  attendance,
  leaveRequests,
  onRecordAttendance,
  onReviewLeave,
  onSubmit,
}: {
  base: string;
  branchId: string;
  timezone: string;
  role: string;
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  onRecordAttendance: (action: "CHECK_IN" | "CHECK_OUT") => Promise<void>;
  onReviewLeave: (requestId: string, status: "APPROVED" | "REJECTED") => Promise<void>;
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    path: string,
    success: string,
    options?: { method?: string; body?: unknown },
  ) => Promise<void>;
}) {
  const [newDeviceSecret, setNewDeviceSecret] = useState("");
  const [deviceError, setDeviceError] = useState("");
  const canManageDevices = ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER"].includes(role);

  async function registerDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeviceError("");
    const form = event.currentTarget;
    const data = payload(form);
    try {
      const result = await api<{ device: { id: string; name: string }; secret: string }>(
        `${base}/attendance/devices`,
        {
          method: "POST",
          body: JSON.stringify({ branchId, provider: data.provider, name: data.name }),
        },
      );
      form.reset();
      setNewDeviceSecret(`Device ID: ${result.device.id} · Secret (copy once): ${result.secret}`);
    } catch (cause) {
      setDeviceError(cause instanceof Error ? cause.message : "Unable to register device.");
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>My attendance</CardTitle>
            <CardDescription className="mt-0.5">
              Linked to your verified clinic membership and staff profile.
            </CardDescription>
          </div>
          <div className="button-group">
            <Button size="sm" type="button" onClick={() => void onRecordAttendance("CHECK_IN")}>
              Check in
            </Button>
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={() => void onRecordAttendance("CHECK_OUT")}
            >
              Check out
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {attendance.map((record) => (
            <article className="list-row" key={record.id}>
              <div>
                <strong>{record.staff.name}</strong>
                <span className="tabular-nums">
                  In: {record.checkInAt ? new Date(record.checkInAt).toLocaleTimeString() : "—"}
                </span>
              </div>
              <span className="muted-copy tabular-nums">
                Out: {record.checkOutAt ? new Date(record.checkOutAt).toLocaleTimeString() : "—"}
              </span>
            </article>
          ))}
          {!attendance.length && <p className="muted-copy">No attendance recorded today.</p>}
        </CardContent>
      </Card>
      <div className="workspace-grid mt-3">
        <Card>
          <CardHeader>
            <CardTitle>Request leave</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="module-form"
              onSubmit={(event) => {
                const data = payload(event.currentTarget);
                const startValue = String(data.startsAt);
                const endValue = String(data.endsAt);
                const startsAt = localClinicTimeToIso(startValue.slice(0, 10), startValue.slice(11, 16), timezone);
                const endsAt = localClinicTimeToIso(endValue.slice(0, 10), endValue.slice(11, 16), timezone);
                void onSubmit(event, `${base}/leave-requests`, "Leave request submitted.", {
                  body: { branchId, startsAt, endsAt, reason: data.reason },
                });
              }}
            >
              {formField("Starts", "startsAt", "datetime-local", true)}
              {formField("Ends", "endsAt", "datetime-local", true)}
              <label className="field">
                <span>Reason<span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span></span>
                <Textarea name="reason" rows={2} minLength={3} placeholder="Brief reason for leave" required />
              </label>
              <Button type="submit" className="mt-2 w-full">Submit leave request</Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Leave requests</CardTitle>
            <span className="muted-copy tabular-nums">{leaveRequests.length} items</span>
          </CardHeader>
          <CardContent>
            {leaveRequests.map((request) => (
              <article className="list-row" key={request.id}>
                <div>
                  <strong>{request.staff.name}</strong>
                  <span>
                    {new Date(request.startsAt).toLocaleDateString()} –{" "}
                    {new Date(request.endsAt).toLocaleDateString()} · {request.reason}
                  </span>
                </div>
                <div className="button-group">
                  <StatusPill status={request.status} />
                  {request.status === "PENDING" &&
                    ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER"].includes(role) && (
                      <>
                        <Button
                          size="xs"
                          type="button"
                          onClick={() => void onReviewLeave(request.id, "APPROVED")}
                        >
                          Approve
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          type="button"
                          onClick={() => void onReviewLeave(request.id, "REJECTED")}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                </div>
              </article>
            ))}
            {!leaveRequests.length && <p className="muted-copy">No leave requests.</p>}
          </CardContent>
        </Card>
      </div>
      {canManageDevices && (
        <Card className="mt-3">
          <CardHeader>
            <div>
              <CardTitle>Attendance devices</CardTitle>
              <CardDescription className="mt-0.5">
                Register biometric/RFID devices pushing to{" "}
                <code>/api/webhooks/attendance/&lt;deviceId&gt;</code>.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form className="module-form module-form-wide" onSubmit={(event) => void registerDevice(event)}>
              {formField("Provider", "provider", "text", true, undefined, { placeholder: "e.g. ZKTeco" })}
              {formField("Device name", "name", "text", true, undefined, { placeholder: "e.g. Main Desk Reader" })}
              <Button type="submit" className="self-end mb-1.5 w-full">Register device</Button>
            </form>
            {deviceError && <Alert variant="danger" role="alert" className="mt-2">{deviceError}</Alert>}
            {newDeviceSecret && <Alert variant="success" role="status" className="mt-2 font-mono">{newDeviceSecret}</Alert>}
          </CardContent>
        </Card>
      )}
    </>
  );
}
