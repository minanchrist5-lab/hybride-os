"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as Icones from "lucide-react";
import { Plus, X } from "lucide-react";

/**
 * Bouton d'action flottant.
 *
 * Un raccourci constant, en bas à droite, vers les créations les plus
 * fréquentes — ce que les tableaux de bord de référence placent toujours à
 * portée de pouce. Chaque action n'apparaît que si son module est accessible
 * à la personne : on ne propose jamais une création qu'elle n'a pas le droit
 * de faire. Au-dessus de la barre mobile, à l'écart du contenu sur grand écran.
 */

type Action = { libelle: string; href: string; module: string; icone: string };

const ACTIONS: Action[] = [
  { libelle: "Nouveau brief", href: "/brief-lab", module: "/brief-lab", icone: "FileSearch" },
  { libelle: "Nouvelle recommandation", href: "/recommandations", module: "/recommandations", icone: "Presentation" },
  { libelle: "Nouveau brainstorming", href: "/brainstormings", module: "/brainstormings", icone: "Lightbulb" },
  { libelle: "Nouveau calendrier", href: "/calendriers", module: "/calendriers", icone: "CalendarDays" },
  { libelle: "Nouvelle tâche", href: "/progress", module: "/progress", icone: "ListChecks" },
  { libelle: "Inviter un membre", href: "/administration/invitations", module: "/administration", icone: "UserPlus" },
];

function Icone({ nom, className }: { nom: string; className?: string }) {
  const C = (Icones as unknown as Record<string, Icones.LucideIcon>)[nom];
  return C ? <C className={className} aria-hidden /> : null;
}

export function BoutonAction({ modules }: { modules: string[] }) {
  const [ouvert, setOuvert] = useState(false);
  const conteneur = useRef<HTMLDivElement>(null);

  const dispo = new Set(modules);
  const actions = ACTIONS.filter((a) => dispo.has(a.module));

  // Fermer au clic à l'extérieur et à l'échap.
  useEffect(() => {
    if (!ouvert) return;
    function surClic(e: MouseEvent) {
      if (!conteneur.current?.contains(e.target as Node)) setOuvert(false);
    }
    function surTouche(e: KeyboardEvent) {
      if (e.key === "Escape") setOuvert(false);
    }
    document.addEventListener("mousedown", surClic);
    document.addEventListener("keydown", surTouche);
    return () => {
      document.removeEventListener("mousedown", surClic);
      document.removeEventListener("keydown", surTouche);
    };
  }, [ouvert]);

  if (actions.length === 0) return null;

  return (
    <div
      ref={conteneur}
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] right-4 z-40 flex flex-col items-end gap-2 lg:bottom-6 lg:right-6"
    >
      {ouvert && (
        <div className="apparition verre flex flex-col overflow-hidden rounded-card p-1 shadow-panneau">
          {actions.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              onClick={() => setOuvert(false)}
              className="flex items-center gap-3 rounded-control px-3 py-2.5 text-sm text-nuit-900 transition-colors hover:bg-white/[0.06]"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-control border border-border-subtle bg-white/[0.04] text-nuit-500">
                <Icone nom={a.icone} className="size-4" />
              </span>
              {a.libelle}
            </Link>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-label={ouvert ? "Fermer les actions" : "Créer"}
        className="lustre-action flex size-14 items-center justify-center rounded-full text-white shadow-panneau transition-[filter,transform] duration-150 hover:brightness-110 active:scale-95"
      >
        {ouvert ? (
          <X className="size-6" aria-hidden />
        ) : (
          <Plus className="size-6" aria-hidden />
        )}
      </button>
    </div>
  );
}
