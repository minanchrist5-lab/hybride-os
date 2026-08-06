"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Icones from "lucide-react";
import type { EntreeNavigation } from "@/lib/navigation";
import { cn } from "@/lib/utils";

function Icone({ nom, className }: { nom: string; className?: string }) {
  const Composant = (Icones as unknown as Record<string, Icones.LucideIcon>)[nom];
  if (!Composant) return null;
  return <Composant className={className} aria-hidden />;
}

export function NavigationLaterale({
  entrees,
}: {
  entrees: EntreeNavigation[];
}) {
  const chemin = usePathname();

  return (
    <nav aria-label="Navigation principale" className="space-y-0.5">
      {entrees.map((entree) => {
        const actif =
          chemin === entree.href || chemin.startsWith(`${entree.href}/`);
        const disponible = entree.disponible ?? entree.phase === 1;

        if (!disponible) {
          return (
            <div
              key={entree.href}
              className="flex cursor-not-allowed items-center gap-3 rounded-[--radius-control] px-3 py-2 text-sm text-nuit-500/60"
              title={`Disponible en phase ${entree.phase}`}
            >
              <Icone nom={entree.icone} className="size-4 shrink-0" />
              <span className="truncate">{entree.libelle}</span>
              <span className="ml-auto shrink-0 rounded bg-panneau-clair px-1.5 py-0.5 text-[10px] font-medium text-nuit-300">
                P{entree.phase}
              </span>
            </div>
          );
        }

        return (
          <Link
            key={entree.href}
            href={entree.href}
            aria-current={actif ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-[--radius-control] px-3 py-2 text-sm transition-colors",
              actif
                ? "border border-white/10 bg-white/[0.09] font-medium text-nuit-900 shadow-[0_1px_0_0_rgb(255_255_255/0.07)_inset]"
                : "border border-transparent text-nuit-500 hover:bg-white/[0.05] hover:text-nuit-900",
            )}
          >
            <Icone
              nom={entree.icone}
              className={cn(
                "size-4 shrink-0",
                actif ? "text-action-500" : "text-nuit-400",
              )}
            />
            <span className="truncate">{entree.libelle}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Barre inférieure mobile : les cinq entrées les plus utilisées. */
export function NavigationMobile({
  entrees,
}: {
  entrees: EntreeNavigation[];
}) {
  const chemin = usePathname();
  const principales = entrees.filter((e) => e.phase === 1).slice(0, 5);

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {principales.map((entree) => {
        const actif =
          chemin === entree.href || chemin.startsWith(`${entree.href}/`);
        return (
          <Link
            key={entree.href}
            href={entree.href}
            aria-current={actif ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 px-1 py-2 text-[11px]",
              actif ? "text-action-600" : "text-nuit-500",
            )}
          >
            <Icone nom={entree.icone} className="size-5" />
            <span className="truncate">{entree.libelle}</span>
          </Link>
        );
      })}
    </nav>
  );
}
