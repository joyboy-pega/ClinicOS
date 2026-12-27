"use client";

import type { FormEvent } from "react";
import { localClinicTimeToIso } from "@/lib/branch-time";
import { payload } from "./api-client";
import { formField } from "./form-field";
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
  return (
    <>
      <section className="panel">
        <h2 className="section-title">My attendance</h2>
        <p className="muted-copy">
          Attendance is associated with your verified clinic membership and staff profile.
        </p>
        <div className="attendance-actions">
          <button className="small-button" type="button" onClick={() => void onRecordAttendance("CHECK_IN")}>
            Check in
          </button>
          <button
            className="small-button secondary-button"
            type="button"
            onClick={() => void onRecordAttendance("CHECK_OUT")}
          >
            Check out
          </button>
        </div>
        {attendance.map((record) => (
          <article className="list-row" key={record.id}>
            <div>
              <strong>{record.staff.name}</strong>
              <span>
                In: {record.checkInAt ? new Date(record.checkInAt).toLocaleTimeString() : "—"}
              </span>
            </div>
            <span>
              Out: {record.checkOutAt ? new Date(record.checkOutAt).toLocaleTimeString() : "—"}
            </span>
          </article>
        ))}
        {!attendance.length && <p className="muted-copy">No attendance recorded today.</p>}
      </section>
      <div className="workspace-grid">
        <section className="panel">
          <h2 className="section-title">Request leave</h2>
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
              Reason
              <textarea name="reason" rows={3} minLength={3} required />
            </label>
            <button className="primary-button" type="submit">Submit leave request</button>
          </form>
        </section>
        <section className="panel">
          <h2 className="section-title">Leave requests</h2>
          {leaveRequests.map((request) => (
            <article className="list-row" key={request.id}>
              <div>
                <strong>{request.staff.name} · {request.status}</strong>
                <span>
                  {new Date(request.startsAt).toLocaleDateString()} –{" "}
                  {new Date(request.endsAt).toLocaleDateString()}
                </span>
              </div>
              {request.status === "PENDING" &&
                ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER"].includes(role) && (
                  <div>
                    <button
                      className="small-button"
                      type="button"
                      onClick={() => void onReviewLeave(request.id, "APPROVED")}
                    >
                      Approve
                    </button>
                    <button
                      className="small-button secondary-button"
                      type="button"
                      onClick={() => void onReviewLeave(request.id, "REJECTED")}
                    >
                      Reject
                    </button>
                  </div>
                )}
            </article>
          ))}
          {!leaveRequests.length && <p className="muted-copy">No leave requests.</p>}
        </section>
      </div>
    </>
  );
}
