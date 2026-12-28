import * as React from "react";
import { cn } from "@/lib/utils";

const baseControl =
  "apple-control w-full rounded-[8px] border border-[#dce5e2] bg-[#f4f7f6] px-3 text-[13px] font-normal text-[#112220] caret-[#0b6b64] placeholder:text-[#7a8d8a] transition-[background-color,border-color,box-shadow] duration-150 hover:border-[#b9cbc5] hover:bg-[#f9fbfa] focus:border-[#0b6b64] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#0b6b64]/15 disabled:cursor-not-allowed disabled:bg-[#ebf1ef] disabled:text-[#667a77] disabled:opacity-75";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      baseControl,
      type === "file" ? "apple-file h-auto min-h-[40px] py-1.5" : "h-[36px]",
      type === "date" || type === "time" || type === "datetime-local" || type === "number"
        ? "tabular-nums"
        : undefined,
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(baseControl, "min-h-[68px] resize-y py-2 leading-snug", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(baseControl, "apple-select h-[36px] cursor-pointer pr-8", className)}
    {...props}
  />
));
Select.displayName = "Select";
