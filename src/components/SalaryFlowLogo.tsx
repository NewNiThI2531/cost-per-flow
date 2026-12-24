import * as React from "react";
import { cn } from "@/lib/utils";

export interface SalaryFlowLogoProps {
  size?: number;
  className?: string;
}

export function SalaryFlowLogo({ size = 32, className }: SalaryFlowLogoProps) {
  const gradientId = React.useId();
  const borderId = React.useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      role="img"
      aria-label="SalaryFlow logo"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0c1d2c" />
          <stop offset="36%" stopColor="#133e63" />
          <stop offset="70%" stopColor="#1c72a3" />
          <stop offset="100%" stopColor="#583c59" />
        </linearGradient>
        <linearGradient
          id={borderId}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      {/* Background */}
      <rect width="64" height="64" rx="14" fill={`url(#${gradientId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="13"
        stroke={`url(#${borderId})`}
        strokeWidth="1.5"
      />

      {/* Tier 1: Gross Income (full-width white bar) */}
      <rect x="13" y="16" width="38" height="7" rx="3.5" fill="#ffffff" />

      {/* Tier 2: Transfers (#63ccf5) + Deductions (#e58ca8) */}
      <rect x="13" y="28.5" width="23" height="7" rx="3.5" fill="#63ccf5" />
      <rect x="39" y="28.5" width="12" height="7" rx="3.5" fill="#e58ca8" />

      {/* Tier 3: Net Remaining (#7de0be) + translucent white 22% */}
      <rect x="13" y="41" width="17" height="7" rx="3.5" fill="#7de0be" />
      <rect
        x="33"
        y="41"
        width="18"
        height="7"
        rx="3.5"
        fill="#ffffff"
        fillOpacity="0.22"
      />
    </svg>
  );
}
