"use client";

import type { ReactNode } from "react";
import { DatePickerInput } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";

export function formField(
  label: string,
  name: string,
  type = "text",
  required = false,
  extra?: ReactNode,
  options?: { placeholder?: string; min?: number | string; max?: number | string; autoComplete?: string },
) {
  const labelText = (
    <span>
      {label}
      {required && (
        <span aria-hidden="true" className="ml-0.5 text-[#cc4438]">
          *
        </span>
      )}
    </span>
  );

  if (type === "date") {
    return (
      <div className="field" key={name}>
        {labelText}
        <DatePickerInput
          name={name}
          required={required}
          placeholder={options?.placeholder ?? "Select date"}
          ariaLabel={label}
        />
        {extra}
      </div>
    );
  }

  return (
    <label className="field" key={name}>
      {labelText}
      <Input
        name={name}
        type={type}
        required={required}
        step={type === "number" ? "0.01" : undefined}
        placeholder={options?.placeholder}
        min={options?.min}
        max={options?.max}
        autoComplete={options?.autoComplete}
      />
      {extra}
    </label>
  );
}
