import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7fb3]/60 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#1b7fb3] text-white hover:bg-[#156a96] border border-[#176f9d]",
        rose: "bg-[#b55d78] text-white hover:bg-[#9c4c65] border border-[#9c4c65]",
        secondary: "bg-[#e9eef3] text-[#162433] hover:bg-[#dce3ea] border border-[#cdd7e1]",
        outline: "bg-[#f1f4f7] text-[#162433] hover:bg-[#e9eef3] border border-[#c8d3de]",
        ghost: "text-[#384c60] hover:bg-[#e1e8ef] hover:text-[#162433]",
        destructive: "bg-[#b55d78]/15 text-[#8f3550] hover:bg-[#b55d78] hover:text-white border border-[#b55d78]/35",
      },
      size: {
        default: "h-9 px-3.5 py-1.5",
        sm: "h-7.5 px-2.5 text-xs rounded-[3px]",
        lg: "h-10 px-5 text-sm",
        icon: "h-8 w-8 rounded-[3px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
