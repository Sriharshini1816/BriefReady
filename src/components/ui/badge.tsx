import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#ede9fe] text-[#3730a3]",
        secondary: "border-[#e4e2f0] bg-[#f4f3f9] text-[#475569]",
        outline: "border-[#d9d6ea] bg-white text-[#334155]",
        confirmed: "border-emerald-200 bg-emerald-50 text-emerald-800",
        assumed: "border-amber-200 bg-amber-50 text-amber-800",
        missing: "border-rose-200 bg-rose-50 text-rose-800",
        conflicting: "border-violet-300 bg-violet-100 text-violet-900",
        demo: "border-indigo-200 bg-indigo-50 text-indigo-700",
        high: "border-rose-200 bg-rose-50 text-rose-700",
        medium: "border-amber-200 bg-amber-50 text-amber-700",
        low: "border-slate-200 bg-slate-100 text-slate-600",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
