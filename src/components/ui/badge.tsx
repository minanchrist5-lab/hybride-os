import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const styles = cva(
  "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      ton: {
        neutre: "bg-surface-sunken text-nuit-600",
        info: "bg-info-50 text-info-700",
        succes: "bg-succes-50 text-succes-700",
        attention: "bg-attention-50 text-attention-700",
        alerte: "bg-alerte-50 text-alerte-700",
      },
    },
    defaultVariants: { ton: "neutre" },
  },
);

export function Badge({
  ton,
  className,
  children,
}: VariantProps<typeof styles> & { className?: string; children: ReactNode }) {
  return <span className={cn(styles({ ton }), className)}>{children}</span>;
}
