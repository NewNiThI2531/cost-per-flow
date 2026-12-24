import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-[4px] border border-[#c9d4de] bg-white px-2.5 py-1.5 text-sm text-[#162433] placeholder:text-[#7c8ea0] focus-visible:outline-none focus-visible:border-[#1b7fb3] focus-visible:ring-2 focus-visible:ring-[#1b7fb3]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => {
    return (
      <select
        className={cn(
          "flex h-9 w-full rounded-[4px] border border-[#c9d4de] bg-white px-2.5 py-1.5 text-sm text-[#162433] focus-visible:outline-none focus-visible:border-[#1b7fb3] focus-visible:ring-2 focus-visible:ring-[#1b7fb3]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[72px] w-full rounded-[4px] border border-[#c9d4de] bg-white px-2.5 py-2 text-sm text-[#162433] placeholder:text-[#7c8ea0] focus-visible:outline-none focus-visible:border-[#1b7fb3] focus-visible:ring-2 focus-visible:ring-[#1b7fb3]/20 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";
