"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Icones from "lucide-react";
import type { EntreeNavigation } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/**
 * Teinte de chaque famille métier.
 *
 * Écrite en dur plutôt que composée dynamiquement : Tailwind ne génère que
 * les classes qu'il voit littéralement dans le source, et une classe
 * assemblée à l'exécution ne produirait aucune couleur.
 */
const TEINTE: Record<string, { texte: string; fond: string; trait: string }> = {
  suivi: {
    texte: "text-domaine-suivi",
    fond: "bg-domaine-suivi/12",
    trait: "bg-domaine-suivi",
  },
  strategie: {
    texte: "text-domaine-strategie",
    fond: "bg-domaine-strategie/12",
    trait: "bg-domaine-strategie",
  },
  creation: {
    texte: "text-domaine-creation",
    fond: "bg-domaine-creation/12",
    trait: "bg-domaine-creation",
  },
  editorial: {
    texte: "text-domaine-editorial",
    fond: "bg-domaine-editorial/12",
    trait: "bg-domaine-editorial",
  },
  gestion: {
    texte: "text-domaine-gestion",
    fond: "bg-domaine-gestion/12",
    trait: "bg-domaine-gestion",
  },
  systeme: {
    texte: "text-domaine-systeme",
    fond: "bg-domaine-systeme/12",
    trait: "bg-domaine-systeme",
  },
};

function Icone({ nom, className }: { nom: string; className?: string }) {
  const Composant = (Icones as unknown as Record<string, Icones.LucideIcon>)[nom];
  if (!Composant) return null;
  return <Composant className={className} aria-hidden />;
}

/**
 * Rail de navigation.
 *
 * Icônes seules, libellé au survol. Le gain de place n'est pas l'objectif
 * principal : c'est le contenu qui doit occuper l'écran, et une colonne de
 * seize libellés en permanence lui prend un sixième de la largeur pour une
 * information qu'on connaît par cœur au bout de deux jours.
 *
 * L'infobulle est en CSS pur, sans état React : un survol ne doit pas
 * provoquer de rendu. Le libellé reste dans le DOM pour les lecteurs
 * d'écran, qui n'ont pas besoin du survol pour l'atteindre.
 */
export function NavigationLaterale({
  entrees,
}: {
  entrees: EntreeNavigation[];
}) {
  const chemin = usePathname();

  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-1">
      {entrees.map((entree) => {
        const actif =
          chemin === entree.href || chemin.startsWith(`${entree.href}/`);
        const disponible = entree.disponible ?? entree.phase === 1;
        const teinte = TEINTE[entree.domaine ?? "systeme"];

        const contenu = (
          <>
            <Icone
              nom={entree.icone}
              className={cn(
                "size-[18px] shrink-0 transition-colors",
                actif ? teinte.texte : "text-nuit-400 group-hover:text-nuit-900",
              )}
            />
            {/* Infobulle : apparaît à droite du rail, jamais sous le curseur. */}
            <span
              role="tooltip"
              className="pointer-events-none absolute left-[calc(100%+0.5rem)] z-50 origin-left scale-95 whitespace-nowrap rounded-control border border-border-subtle bg-panneau-clair px-2.5 py-1.5 text-xs font-medium text-nuit-900 opacity-0 shadow-panneau transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
            >
              {entree.libelle}
              {!disponible && ` · phase ${entree.phase}`}
            </span>
          </>
        );

        const base =
          "group relative flex size-11 items-center justify-center rounded-control border transition-colors duration-150";

        // Lien externe : nouvel onglet, jamais actif ni préchargé.
        if (entree.externe) {
          return (
            <a
              key={entree.href}
              href={entree.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${entree.libelle} (nouvel onglet)`}
              className={cn(base, "border-transparent hover:bg-white/[0.06]")}
            >
              {contenu}
            </a>
          );
        }

        if (!disponible) {
          return (
            <div
              key={entree.href}
              aria-disabled="true"
              className={cn(base, "cursor-not-allowed border-transparent opacity-40")}
            >
              {contenu}
            </div>
          );
        }

        return (
          <Link
            key={entree.href}
            href={entree.href}
            aria-current={actif ? "page" : undefined}
            aria-label={entree.libelle}
            className={cn(
              base,
              actif
                ? `border-white/10 shadow-[0_1px_0_0_rgb(255_255_255/0.07)_inset] ${teinte.fond}`
                : "border-transparent hover:bg-white/[0.06]",
            )}
          >
            {/* Repère d'état actif : un trait court à gauche du rail. Il
                double la couleur de l'icône, pour ne pas reposer sur elle
                seule. */}
            {actif && (
              <span
                aria-hidden
                className={cn(
                  "absolute -left-2 h-5 w-0.5 rounded-full",
                  teinte.trait,
                )}
              />
            )}
            {contenu}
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
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border-subtle bg-panneau/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      {principales.map((entree) => {
        const actif =
          !entree.externe &&
          (chemin === entree.href || chemin.startsWith(`${entree.href}/`));
        if (entree.externe) {
          return (
            <a
              key={entree.href}
              href={entree.href}
              target="_blank"
              rel="noopener noreferrer"
              className="relative flex flex-1 flex-col items-center gap-1 px-1 py-2 text-[11px] text-nuit-500 transition-colors"
            >
              <Icone nom={entree.icone} className="size-5" />
              <span className="truncate">{entree.libelle}</span>
            </a>
          );
        }
        return (
          <Link
            key={entree.href}
            href={entree.href}
            aria-current={actif ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center gap-1 px-1 py-2 text-[11px] transition-colors",
              actif
                ? (TEINTE[entree.domaine ?? "systeme"].texte)
                : "text-nuit-500",
            )}
          >
            {actif && (
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-4 top-0 h-0.5 rounded-full",
                  TEINTE[entree.domaine ?? "systeme"].trait,
                )}
              />
            )}
            <Icone nom={entree.icone} className="size-5" />
            <span className="truncate">{entree.libelle}</span>
          </Link>
        );
      })}
    </nav>
  );
}
