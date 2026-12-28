"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { localClinicTimeToIso, zonedDateParts } from "@/lib/branch-time";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePickerInput } from "@/components/ui/date-picker";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { appointmentTransitions, payload } from "./api-client";
import { formatStatusLabel, StatusPill } from "./status-pill";
import { UserAvatar } from "./user-avatar";
import type { Appointment, Doctor, Patient } from "./types";

const START_HOUR = 9;
const END_HOUR = 19;
const TOTAL_MINUTES = (END_HOUR - START_HOUR) * 60;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, index) => START_HOUR + index);

type CalendarView = "day" | "week" | "list";

const STATUS_META: Array<{ key: string; label: string; colorClass: string; swatch: string }> = [
  { key: "BOOKED", label: "Booked", colorClass: "cal-ev-booked", swatch: "#cbd6d3" },
  { key: "CONFIRMED", label: "Confirmed", colorClass: "cal-ev-confirmed", swatch: "#94bbf5" },
  { key: "CHECKED_IN", label: "Checked in", colorClass: "cal-ev-checked-in", swatch: "#a9db4c" },
  { key: "IN_CONSULTATION", label: "In consult", colorClass: "cal-ev-in-consultation", swatch: "#0f2e2b" },
  { key: "COMPLETED", label: "Completed", colorClass: "cal-ev-completed", swatch: "#7dc7aa" },
  { key: "CANCELLED", label: "Cancelled", colorClass: "cal-ev-cancelled", swatch: "#e29a93" },
];

function eventColorClass(status: string) {
  if (status === "NO_SHOW") return "cal-ev-cancelled";
  return STATUS_META.find((item) => item.key === status)?.colorClass ?? "cal-ev-booked";
}

function dateKeyInZone(date: Date, timezone: string) {
  const parts = zonedDateParts(date, timezone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function minutesInZone(date: Date, timezone: string) {
  const parts = zonedDateParts(date, timezone);
  return Number(parts.hour) * 60 + Number(parts.minute);
}

function formatHourLabel(hour: number) {
  const suffix = hour >= 12 ? "PM" : "AM";
  const normalized = hour % 12 === 0 ? 12 : hour % 12;
  return `${normalized} ${suffix}`;
}

function formatClock(hour: number, minute = 0) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function shiftDateKey(dateKey: string, deltaDays: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return shifted.toISOString().slice(0, 10);
}

function weekStartKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const weekday = utc.getUTCDay();
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return shiftDateKey(dateKey, offset);
}

function formatShortDay(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return {
    weekday: utc.toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" }),
    dayNumber: String(day),
  };
}

function formatLocalTime(iso: string, timezone: string) {
  return new Date(iso).toLocaleTimeString([], {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
  });
}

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
  const todayKey = useMemo(() => dateKeyInZone(new Date(), timezone), [timezone]);
  const [view, setView] = useState<CalendarView>("day");
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [draftDoctorId, setDraftDoctorId] = useState("");
  const [draftDate, setDraftDate] = useState(todayKey);
  const [draftStart, setDraftStart] = useState("10:00");
  const [draftEnd, setDraftEnd] = useState("10:30");

  const nowMinutes = useMemo(() => minutesInZone(new Date(), timezone), [timezone]);
  const showNowLine =
    selectedDate === todayKey && nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60;
  const nowPercent = ((nowMinutes - START_HOUR * 60) / TOTAL_MINUTES) * 100;
  const nowLabel = `${String(Math.floor(nowMinutes / 60)).padStart(2, "0")}:${String(nowMinutes % 60).padStart(2, "0")}`;

  const weekDays = useMemo(() => {
    const start = weekStartKey(selectedDate);
    return Array.from({ length: 7 }, (_, index) => shiftDateKey(start, index));
  }, [selectedDate]);

  const appointmentsByDateDoctor = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const appt of appointments) {
      const key = `${dateKeyInZone(new Date(appt.startsAt), timezone)}::${appt.doctor.id}`;
      const list = map.get(key) ?? [];
      list.push(appt);
      map.set(key, list);
    }
    return map;
  }, [appointments, timezone]);

  const selectedAppointment = appointments.find((item) => item.id === selectedId) ?? null;

  function openSlotBooking(doctorId: string, dateKey: string, startHour = 10) {
    setDraftDoctorId(doctorId);
    setDraftDate(dateKey);
    setDraftStart(formatClock(startHour, 0));
    setDraftEnd(formatClock(startHour, 30));
    setBookingOpen(true);
  }

  function stepDate(direction: -1 | 1) {
    setSelectedDate((current) => shiftDateKey(current, view === "week" ? direction * 7 : direction));
  }

  const dayTotal = appointments.filter(
    (item) => dateKeyInZone(new Date(item.startsAt), timezone) === selectedDate,
  ).length;

  return (
    <>
      {bookingOpen && (
        <Card className="mb-3">
          <CardHeader>
            <CardTitle>Book an appointment</CardTitle>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Close booking form"
              onClick={() => setBookingOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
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
                }).then(() => setBookingOpen(false));
              }}
            >
              <label className="field">
                Patient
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
                Doctor
                <Select
                  name="doctorId"
                  required
                  value={draftDoctorId}
                  onChange={(event) => setDraftDoctorId(event.target.value)}
                >
                  <option value="" disabled>Select doctor</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name}
                      {doctor.specialization ? ` · ${doctor.specialization}` : ""}
                    </option>
                  ))}
                </Select>
              </label>
              <div className="field">
                <span>Date</span>
                <DatePickerInput
                  name="date"
                  required
                  value={draftDate}
                  onChange={setDraftDate}
                  ariaLabel="Appointment date"
                />
              </div>
              <label className="field">
                Starts at
                <Input
                  name="startsAt"
                  type="time"
                  required
                  value={draftStart}
                  onChange={(event) => setDraftStart(event.target.value)}
                />
              </label>
              <label className="field">
                Ends at
                <Input
                  name="endsAt"
                  type="time"
                  required
                  value={draftEnd}
                  onChange={(event) => setDraftEnd(event.target.value)}
                />
              </label>
              <Button type="submit" className="self-end mb-1.5 w-full">Book appointment</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <div className="cal-toolbar">
          <div className="cal-title-block">
            <div className="cal-title-row">
              <CardTitle>Patient flow</CardTitle>
              <span className="muted-copy" style={{ margin: 0 }}>
                {doctors.length} {doctors.length === 1 ? "doctor" : "doctors"} ·{" "}
                {view === "day" ? `${dayTotal} visits` : `${appointments.length} upcoming`}
              </span>
            </div>
            <div className="cal-legend" aria-label="Appointment status legend">
              {STATUS_META.map((item) => (
                <span className="cal-legend-item" key={item.key}>
                  <span
                    className="cal-legend-dot"
                    style={{ background: item.swatch }}
                    aria-hidden="true"
                  />
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="cal-controls">
            {view !== "list" && (
              <>
                <div className="cal-date-nav">
                  <button
                    type="button"
                    className="cal-date-nav-btn"
                    onClick={() => stepDate(-1)}
                    aria-label={view === "week" ? "Previous week" : "Previous day"}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <DatePickerInput
                    compact
                    align="right"
                    value={selectedDate}
                    ariaLabel="Select schedule date"
                    onChange={(next) => {
                      if (next) setSelectedDate(next);
                    }}
                  />
                  <button
                    type="button"
                    className="cal-date-nav-btn"
                    onClick={() => stepDate(1)}
                    aria-label={view === "week" ? "Next week" : "Next day"}
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setSelectedDate(todayKey)}
                >
                  Today
                </Button>
              </>
            )}

            <div className="cal-view-switch" role="group" aria-label="Calendar view">
              {(["day", "week", "list"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className="cal-view-btn"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                >
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </button>
              ))}
            </div>

            <Button
              size="xs"
              onClick={() => {
                setDraftDoctorId(doctors[0]?.id ?? "");
                setDraftDate(selectedDate);
                setBookingOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Book</span>
            </Button>
          </div>
        </div>

        {view === "day" && (
          <div className="cal-scroll" role="region" aria-label="Daily practitioner schedule" tabIndex={0}>
            <div className="cal-grid">
              <div className="cal-header-row">
                <div className="cal-corner">Practitioner</div>
                <div className="cal-hours-track">
                  {HOURS.map((hour) => (
                    <div className="cal-hour-label" key={hour}>
                      {formatHourLabel(hour)}
                    </div>
                  ))}
                  {showNowLine && (
                    <span className="cal-now-pill" style={{ left: `${nowPercent}%` }}>
                      {nowLabel}
                    </span>
                  )}
                </div>
              </div>

              {doctors.length ? (
                doctors.map((doctor) => {
                  const rowEvents =
                    appointmentsByDateDoctor.get(`${selectedDate}::${doctor.id}`) ?? [];
                  return (
                    <div className="cal-row" key={doctor.id}>
                      <div className="cal-doctor-cell">
                        <UserAvatar name={doctor.name.replace(/^Dr\.\s*/i, "")} />
                        <div className="cal-doctor-meta">
                          <strong title={doctor.name}>{doctor.name}</strong>
                          <small>{doctor.specialization || "Doctor"}</small>
                        </div>
                      </div>
                      <div className="cal-lane">
                        {HOURS.map((hour) => (
                          <button
                            key={hour}
                            type="button"
                            className="cal-slot-btn"
                            aria-label={`Book with ${doctor.name} at ${formatHourLabel(hour)}`}
                            onClick={() => openSlotBooking(doctor.id, selectedDate, hour)}
                          >
                            +
                          </button>
                        ))}
                        {showNowLine && (
                          <div
                            className="cal-now-line"
                            style={{ left: `${nowPercent}%` }}
                            aria-hidden="true"
                          />
                        )}
                        {rowEvents.map((appointment) => {
                          const startMin = minutesInZone(new Date(appointment.startsAt), timezone);
                          const endMin = minutesInZone(new Date(appointment.endsAt), timezone);
                          const clampedStart = Math.max(START_HOUR * 60, startMin);
                          const clampedEnd = Math.min(END_HOUR * 60, Math.max(clampedStart + 30, endMin));
                          if (endMin <= START_HOUR * 60 || startMin >= END_HOUR * 60) return null;
                          const leftPct = ((clampedStart - START_HOUR * 60) / TOTAL_MINUTES) * 100;
                          const widthPct = ((clampedEnd - clampedStart) / TOTAL_MINUTES) * 100;
                          return (
                            <button
                              key={appointment.id}
                              type="button"
                              className={`cal-event ${eventColorClass(appointment.status)}`}
                              data-selected={selectedId === appointment.id}
                              style={{
                                left: `calc(${leftPct}% + 2px)`,
                                width: `calc(${widthPct}% - 4px)`,
                              }}
                              title={`${appointment.patient.fullName} · ${formatLocalTime(appointment.startsAt, timezone)} (${formatStatusLabel(appointment.status)})`}
                              onClick={() => setSelectedId(appointment.id)}
                            >
                              <strong>{appointment.patient.fullName}</strong>
                              <small>{formatLocalTime(appointment.startsAt, timezone)}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="empty-state">
                  <strong>No doctors at this branch</strong>
                  <span>Add a doctor profile in Team to view the schedule timeline.</span>
                </div>
              )}
            </div>
          </div>
        )}

        {view === "week" && (
          <div className="cal-scroll" role="region" aria-label="Weekly practitioner schedule" tabIndex={0}>
            <div className="cal-week-grid">
              <div className="cal-week-header">
                <div className="cal-corner">Practitioner</div>
                {weekDays.map((dayKey) => {
                  const { weekday, dayNumber } = formatShortDay(dayKey);
                  return (
                    <div
                      key={dayKey}
                      className="cal-week-day"
                      data-today={dayKey === todayKey}
                    >
                      <span>{weekday}</span>
                      <strong>{dayNumber}</strong>
                    </div>
                  );
                })}
              </div>
              {doctors.map((doctor) => (
                <div className="cal-week-row" key={doctor.id}>
                  <div className="cal-doctor-cell">
                    <UserAvatar name={doctor.name.replace(/^Dr\.\s*/i, "")} />
                    <div className="cal-doctor-meta">
                      <strong title={doctor.name}>{doctor.name}</strong>
                      <small>{doctor.specialization || "Doctor"}</small>
                    </div>
                  </div>
                  {weekDays.map((dayKey) => {
                    const dayEvents = appointmentsByDateDoctor.get(`${dayKey}::${doctor.id}`) ?? [];
                    return (
                      <div
                        className="cal-week-cell"
                        key={dayKey}
                        data-today={dayKey === todayKey}
                      >
                        {dayEvents.map((appointment) => (
                          <button
                            key={appointment.id}
                            type="button"
                            className={`cal-week-event ${eventColorClass(appointment.status)}`}
                            onClick={() => setSelectedId(appointment.id)}
                          >
                            <strong>{appointment.patient.fullName}</strong>
                            <small>{formatLocalTime(appointment.startsAt, timezone)}</small>
                          </button>
                        ))}
                        <button
                          type="button"
                          className="cal-week-add"
                          onClick={() => openSlotBooking(doctor.id, dayKey, 10)}
                        >
                          + Slot
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {view === "list" && (
          <CardContent className="pt-3">
            {appointments.length ? (
              <Table label="Upcoming appointments">
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead>Doctor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Update</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {appointments.map((appointment) => {
                    const transitions = appointmentTransitions[appointment.status] ?? [];
                    return (
                      <TableRow key={appointment.id}>
                        <TableCell className="tabular-nums">
                          <strong>{formatLocalTime(appointment.startsAt, timezone)}</strong>
                          <small>{new Date(appointment.startsAt).toLocaleDateString()}</small>
                        </TableCell>
                        <TableCell>
                          <strong>{appointment.patient.fullName}</strong>
                          <small><span className="code-chip">{appointment.patient.patientNumber}</span></small>
                        </TableCell>
                        <TableCell>
                          <strong>{appointment.doctor.name}</strong>
                          {appointment.doctor.specialization && (
                            <small>{appointment.doctor.specialization}</small>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusPill status={appointment.status} />
                        </TableCell>
                        <TableCell>
                          {transitions.length ? (
                            <Select
                              aria-label={`Update ${appointment.patient.fullName} appointment`}
                              value=""
                              className="h-[30px] min-w-[132px] text-xs"
                              onChange={(event) => void onUpdateStatus(appointment.id, event.target.value)}
                            >
                              <option value="" disabled>Change status</option>
                              {transitions.map((status) => (
                                <option key={status} value={status}>
                                  {formatStatusLabel(status)}
                                </option>
                              ))}
                            </Select>
                          ) : (
                            <span className="muted-copy">No actions</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="empty-state">
                <strong>No upcoming appointments</strong>
                <span>Click Book above to add a visit to this branch schedule.</span>
              </div>
            )}
          </CardContent>
        )}

        {selectedAppointment && (
          <div className="cal-inspector" role="region" aria-label="Selected appointment details">
            <div className="grid gap-1">
              <div className="cal-inspector-info">
                <Link
                  href={`/dashboard/patients/${encodeURIComponent(selectedAppointment.patient.id)}?branchId=${encodeURIComponent(branchId)}`}
                  className="font-bold text-[#112220] hover:text-[#0b6b64] hover:underline"
                >
                  {selectedAppointment.patient.fullName}
                </Link>
                <span className="code-chip">{selectedAppointment.patient.patientNumber}</span>
                <span>{selectedAppointment.doctor.name}</span>
                <span className="tabular-nums">
                  {new Date(selectedAppointment.startsAt).toLocaleDateString()} ·{" "}
                  {formatLocalTime(selectedAppointment.startsAt, timezone)}–
                  {formatLocalTime(selectedAppointment.endsAt, timezone)}
                </span>
                <StatusPill status={selectedAppointment.status} />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#536664]">
                {selectedAppointment.patient.mobile && (
                  <span className="tabular-nums">Phone: {selectedAppointment.patient.mobile}</span>
                )}
                {selectedAppointment.patient.email && (
                  <span>Email: {selectedAppointment.patient.email}</span>
                )}
                {selectedAppointment.source && (
                  <span>Source: {formatStatusLabel(selectedAppointment.source)}</span>
                )}
                {selectedAppointment.reason && (
                  <span>Reason: {selectedAppointment.reason.replace(/^Seed:\s*/i, "")}</span>
                )}
              </div>
            </div>
            <div className="button-group">
              <Link
                href={`/dashboard/patients/${encodeURIComponent(selectedAppointment.patient.id)}?branchId=${encodeURIComponent(branchId)}`}
                className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
              >
                <span>Patient profile</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
              {(appointmentTransitions[selectedAppointment.status] ?? []).map((nextStatus) => (
                <Button
                  key={nextStatus}
                  size="xs"
                  variant={nextStatus === "CANCELLED" || nextStatus === "NO_SHOW" ? "destructive" : "outline"}
                  onClick={() => void onUpdateStatus(selectedAppointment.id, nextStatus)}
                >
                  {formatStatusLabel(nextStatus)}
                </Button>
              ))}
              <Button
                size="icon"
                variant="ghost"
                aria-label="Close appointment details"
                onClick={() => setSelectedId(null)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
