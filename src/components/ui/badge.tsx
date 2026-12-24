import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium leading-tight tracking-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-[#e1f0f8] text-[#146089] border border-[#bfdced]",
        rose: "bg-[#f5e6eb] text-[#8e4159] border border-[#e3c2cd]",
        muted: "bg-[#e4eaf0] text-[#455a6e] border border-[#d0dae3]",
        dark: "bg-[#133e63] text-white",
        success: "bg-[#e0f2ec] text-[#1b634b] border border-[#badcd0]",
        warning: "bg-[#f7efe0] text-[#7c5617] border border-[#e4d0ac]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[6px] border border-[#d2dbe3] bg-[#f1f4f7] text-[#162433]",
        className
      )}
      {...props}
    />
  );
}

export function InnerItem({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[4px] border border-[#d8e0e8] bg-[#e9eef3]",
        className
      )}
      {...props}
    />
  );
}
