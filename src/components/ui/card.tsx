import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[--radius-card] border border-border-subtle bg-surface shadow-[--shadow-carte]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  titre,
  sousTitre,
  action,
  className,
}: {
  titre: ReactNode;
  sousTitre?: ReactNode;
  /** Bouton ou lien aligné à droite du titre. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle px-5 py-4",
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="truncate text-sm font-semibold text-nuit-900">
          {titre}
        </h2>
        {sousTitre && (
          <p className="mt-0.5 text-sm text-nuit-500">{sousTitre}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}
