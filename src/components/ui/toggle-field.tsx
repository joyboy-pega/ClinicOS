"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function ToggleField({
  label,
  description,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: string;
}) {
  return (
    <label className={cn("apple-toggle-row", className)}>
      <span className="apple-toggle-copy">
        <span className="apple-toggle-label">{label}</span>
        {description && <span className="apple-toggle-desc">{description}</span>}
      </span>
      <span className="apple-switch">
        <input type="checkbox" className="apple-switch-input" {...props} />
        <span className="apple-switch-track" aria-hidden="true">
          <span className="apple-switch-thumb" />
        </span>
      </span>
    </label>
  );
}
