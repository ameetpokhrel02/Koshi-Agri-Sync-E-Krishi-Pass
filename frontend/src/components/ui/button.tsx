import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-sovereign-green disabled:pointer-events-none disabled:opacity-50 min-h-[44px]",
  {
    variants: {
      variant: {
        default: "bg-brand-sovereign-green text-white hover:opacity-95",
        destructive: "bg-status-danger text-white hover:opacity-95",
        navy: "bg-brand-governance-navy text-white hover:opacity-95",
        amber: "bg-brand-terai-amber text-white hover:opacity-95",
        outline:
          "border border-slate-300 bg-white text-ink-primary hover:bg-slate-50",
        secondary: "bg-slate-100 text-ink-primary hover:bg-slate-200",
        ghost: "text-ink-secondary hover:bg-slate-100 hover:text-ink-primary",
      },
      size: {
        default: "px-4 py-2.5",
        touch: "min-h-[48px] px-5 py-3 text-sm",
        sm: "min-h-[36px] px-3 py-1.5 text-xs",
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
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
