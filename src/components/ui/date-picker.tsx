"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function formatDisplay(value: string, compact?: boolean) {
  const parsed = parseIso(value);
  if (!parsed) return "";
  const date = new Date(parsed.year, parsed.month, parsed.day);
  return date.toLocaleDateString(
    undefined,
    compact
      ? { day: "numeric", month: "short", year: "numeric" }
      : { weekday: "short", day: "numeric", month: "short", year: "numeric" },
  );
}

function toIso(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function DatePickerInput({
  name,
  value,
  defaultValue = "",
  onChange,
  required,
  placeholder = "Select date",
  compact = false,
  align = "left",
  ariaLabel,
  className,
}: {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (next: string) => void;
  required?: boolean;
  placeholder?: string;
  compact?: boolean;
  align?: "left" | "right";
  ariaLabel?: string;
  className?: string;
}) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;
  const today = useMemo(() => todayIso(), []);
  const initial = parseIso(currentValue) ?? parseIso(today)!;
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function commit(next: string) {
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
    setOpen(false);
  }

  function openCalendar() {
    const parsed = parseIso(currentValue) ?? parseIso(today)!;
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setOpen((prev) => !prev);
  }

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const list: Array<{ iso: string; day: number; outside: boolean }> = [];

    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const date = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      list.push({
        iso: toIso(date.getFullYear(), date.getMonth(), date.getDate()),
        day: date.getDate(),
        outside: true,
      });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push({ iso: toIso(viewYear, viewMonth, day), day, outside: false });
    }
    const trailing = (7 - (list.length % 7)) % 7;
    for (let day = 1; day <= trailing; day += 1) {
      const date = new Date(viewYear, viewMonth + 1, day);
      list.push({
        iso: toIso(date.getFullYear(), date.getMonth(), date.getDate()),
        day: date.getDate(),
        outside: true,
      });
    }
    return list;
  }, [viewMonth, viewYear]);

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 130 }, (_, index) => currentYear + 5 - index);
  }, []);

  const display = formatDisplay(currentValue, compact);

  return (
    <div ref={wrapRef} className={cn("apple-dp-wrap", className)}>
      {name && (
        <input
          type="text"
          name={name}
          value={currentValue}
          required={required}
          readOnly
          tabIndex={-1}
          aria-hidden="true"
          className="apple-dp-hidden"
        />
      )}
      <button
        type="button"
        aria-label={ariaLabel ?? (display ? `Selected date ${display}` : placeholder)}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={openCalendar}
        className={cn(
          "apple-dp-trigger",
          compact && "apple-dp-trigger-compact",
          !display && "apple-dp-placeholder",
        )}
      >
        <CalendarDays className="apple-dp-icon" aria-hidden="true" />
        <span className="tabular-nums truncate">{display || placeholder}</span>
      </button>

      {open && (
        <div
          className={cn("apple-dp-popover", align === "right" && "apple-dp-popover-right")}
          role="dialog"
          aria-label="Choose date"
        >
          <div className="apple-dp-header">
            <button
              type="button"
              className="apple-dp-nav"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <div className="apple-dp-selects">
              <select
                aria-label="Month"
                className="apple-dp-select"
                value={viewMonth}
                onChange={(event) => setViewMonth(Number(event.target.value))}
              >
                {MONTHS.map((label, index) => (
                  <option key={label} value={index}>
                    {label.slice(0, 3)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Year"
                className="apple-dp-select tabular-nums"
                value={viewYear}
                onChange={(event) => setViewYear(Number(event.target.value))}
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="apple-dp-nav"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="apple-dp-weekdays" aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="apple-dp-grid">
            {cells.map((cell) => {
              const selected = cell.iso === currentValue;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => commit(cell.iso)}
                  aria-pressed={selected}
                  aria-label={formatDisplay(cell.iso)}
                  className={cn(
                    "apple-dp-day tabular-nums",
                    cell.outside && "apple-dp-day-outside",
                    isToday && !selected && "apple-dp-day-today",
                    selected && "apple-dp-day-selected",
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="apple-dp-footer">
            {!required ? (
              <button
                type="button"
                className="apple-dp-foot-btn"
                onClick={() => commit("")}
              >
                Clear
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="apple-dp-foot-btn apple-dp-foot-primary"
              onClick={() => commit(today)}
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
