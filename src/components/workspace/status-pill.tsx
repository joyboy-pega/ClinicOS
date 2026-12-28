"use client";

import { Chip } from "@heroui/react";
import { formatStatusLabel, statusTone, type PillTone } from "@/lib/status-format";

const heroColorMap: Record<PillTone, "success" | "accent" | "warning" | "danger" | "default"> = {
  success: "success",
  info: "accent",
  warning: "warning",
  danger: "danger",
  neutral: "default",
};

export { formatStatusLabel, statusTone, type PillTone };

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
    <Chip
      size="sm"
      variant="soft"
      color={heroColorMap[resolvedTone]}
      className={`status-pill status-${resolvedTone}`}
    >
      <span className="status-dot" aria-hidden="true" />
      <Chip.Label className="p-0 leading-none">{label ?? formatStatusLabel(status)}</Chip.Label>
    </Chip>
  );
}
