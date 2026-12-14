import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold transition-colors",
  {
    variants: {
      variant: {
        verified: "border-green-200 bg-green-50 text-status-verified",
        warning: "border-amber-300 bg-amber-50 text-brand-terai-amber",
        danger: "border-red-200 bg-red-50 text-status-danger",
        navy: "border-blue-200 bg-blue-50 text-brand-governance-navy",
        green: "border-transparent bg-brand-sovereign-green/10 text-brand-sovereign-green",
        outline: "border-slate-200 bg-white text-ink-secondary",
      },
    },
    defaultVariants: {
      variant: "outline",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
