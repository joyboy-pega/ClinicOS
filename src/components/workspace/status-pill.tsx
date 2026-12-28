export type PillTone = "success" | "info" | "warning" | "danger" | "neutral";

const statusToneMap: Record<string, PillTone> = {
  COMPLETED: "success",
  PAID: "success",
  ACTIVE: "success",
  APPROVED: "success",
  FINALIZED: "success",
  PRESENT: "success",
  CHECKED_IN: "info",
  IN_CONSULTATION: "info",
  CONFIRMED: "info",
  TRIAL: "info",
  BOOKED: "neutral",
  DRAFT: "warning",
  PENDING: "warning",
  PARTIALLY_PAID: "warning",
  ISSUED: "warning",
  PAST_DUE: "danger",
  CANCELLED: "danger",
  NO_SHOW: "danger",
  REJECTED: "danger",
  REFUNDED: "danger",
  FAILED: "danger",
  EXPIRED: "danger",
  INACTIVE: "neutral",
  NONE: "neutral",
  OWNER: "info",
  ORG_ADMIN: "info",
  BRANCH_MANAGER: "neutral",
  DOCTOR: "success",
  RECEPTIONIST: "neutral",
  ACCOUNTANT: "neutral",
};

export function statusTone(status: string): PillTone {
  return statusToneMap[status.toUpperCase()] ?? "neutral";
}

export function formatStatusLabel(status: string) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function StatusPill({
  status,
  label,
  tone,
}: {
  status: string;
  label?: string;
  tone?: PillTone;
}) {
  const resolvedTone = tone ?? statusTone(status);
  return (
    <span className={`status-pill status-${resolvedTone}`}>
      <span className="status-dot" aria-hidden="true" />
      {label ?? formatStatusLabel(status)}
    </span>
  );
}
