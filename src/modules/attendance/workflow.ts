import { Prisma } from "@prisma/client";

export type AttendanceAction = "CHECK_IN" | "CHECK_OUT";

export class AttendanceConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AttendanceConflictError";
  }
}

export function workDateForTimezone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return new Date(`${value.year}-${value.month}-${value.day}T00:00:00.000Z`);
}

export async function recordAttendance(
  transaction: Prisma.TransactionClient,
  input: {
    organizationId: string;
    branchId: string;
    staffId: string;
    workDate: Date;
    action: AttendanceAction;
    occurredAt: Date;
    actorId: string | null;
    eventId?: string;
    source: string;
    correctionNote?: string;
  },
) {
  if (input.eventId) {
    const duplicate = await transaction.attendanceEvent.findUnique({
      where: { eventId: input.eventId },
      include: { attendance: true },
    });
    if (duplicate) {
      if (
        duplicate.attendance.staffId === input.staffId &&
        duplicate.action === input.action
      ) {
        return { record: duplicate.attendance, duplicate: true };
      }
      throw new AttendanceConflictError("This event identifier was already used.");
    }
  }

  let attendance = await transaction.attendanceRecord.findUnique({
    where: { staffId_workDate: { staffId: input.staffId, workDate: input.workDate } },
  });
  if (input.action === "CHECK_IN") {
    if (attendance?.checkInAt) {
      throw new AttendanceConflictError("Staff member has already checked in for this work date.");
    }
    attendance = attendance
      ? await transaction.attendanceRecord.update({
          where: { id: attendance.id },
          data: {
            checkInAt: input.occurredAt,
            status: "PRESENT",
            correctionNote: input.correctionNote,
            updatedById: input.actorId,
          },
        })
      : await transaction.attendanceRecord.create({
          data: {
            organizationId: input.organizationId,
            branchId: input.branchId,
            staffId: input.staffId,
            workDate: input.workDate,
            checkInAt: input.occurredAt,
            status: "PRESENT",
            correctionNote: input.correctionNote,
            updatedById: input.actorId,
          },
        });
  } else {
    if (!attendance?.checkInAt || attendance.checkOutAt) {
      throw new AttendanceConflictError("A valid check-in is required before check-out.");
    }
    if (input.occurredAt <= attendance.checkInAt) {
      throw new AttendanceConflictError("Check-out must be after check-in.");
    }
    attendance = await transaction.attendanceRecord.update({
      where: { id: attendance.id },
      data: {
        checkOutAt: input.occurredAt,
        correctionNote: input.correctionNote ?? attendance.correctionNote,
        updatedById: input.actorId,
      },
    });
  }

  await transaction.attendanceEvent.create({
    data: {
      attendanceId: attendance.id,
      eventId: input.eventId,
      actorId: input.actorId,
      action: input.action,
      source: input.source,
      occurredAt: input.occurredAt,
    },
  });
  await transaction.auditLog.create({
    data: {
      organizationId: input.organizationId,
      actorId: input.actorId ?? "DEVICE",
      action: `attendance.${input.action.toLowerCase()}`,
      entityType: "attendance",
      entityId: attendance.id,
      metadata: { branchId: input.branchId, source: input.source },
    },
  });
  return { record: attendance, duplicate: false };
}
