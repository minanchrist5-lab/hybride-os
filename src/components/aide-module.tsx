"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HelpCircle, X } from "lucide-react";
import { MODULES } from "@/lib/modules";
import { cn } from "@/lib/utils";

/**
 * Aide contextuelle d'un module.
 *
 * Le texte vient de `lib/modules` — la même source que l'écran /guide et que
 * les documents de prise en main. Dupliquer ces explications garantirait
 * qu'elles divergent : on corrigerait l'une en oubliant les deux autres.
 *
 * Fermée par défaut. Une aide toujours ouverte occupe la place du travail et
 * finit ignorée ; on l'ouvre quand on en a besoin, et l'état ne survit pas au
 * changement d'écran, ce qui évite qu'elle traîne d'un module à l'autre.
 */

const TEINTE_BORDURE: Record<string, string> = {
  "/aujourdhui": "border-l-domaine-suivi",
  "/mon-espace": "border-l-domaine-suivi",
  "/progress": "border-l-domaine-suivi",
  "/projets": "border-l-domaine-suivi",
  "/brief-lab": "border-l-domaine-strategie",
  "/brainstormings": "border-l-domaine-strategie",
  "/recommandations": "border-l-domaine-strategie",
  "/creation": "border-l-domaine-creation",
  "/production": "border-l-domaine-creation",
  "/calendriers": "border-l-domaine-editorial",
  "/rapports/digital": "border-l-domaine-editorial",
  "/administration/invitations": "border-l-domaine-systeme",
  "/budgets": "border-l-domaine-gestion",
  "/clients": "border-l-domaine-gestion",
  "/rapports": "border-l-domaine-gestion",
};

export function AideModule() {
  const chemin = usePathname();
  const [ouvert, setOuvert] = useState(false);

  // Le module le plus spécifique gagne : « /rapports/digital » doit primer
  // sur « /rapports », sinon un sous-module hériterait de l'aide de son
  // parent. (`module` est un identifiant réservé côté build : d'où `moduleActif`.)
  const moduleActif = MODULES.filter(
    (m) => chemin === m.href || chemin.startsWith(`${m.href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0];

  if (!moduleActif) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        aria-controls="aide-module"
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-xs font-medium transition-colors",
          ouvert
            ? "border-border-strong bg-white/[0.08] text-nuit-900"
            : "border-border-subtle text-nuit-500 hover:border-border-strong hover:text-nuit-900",
        )}
      >
        {ouvert ? (
          <X className="size-3.5" aria-hidden />
        ) : (
          <HelpCircle className="size-3.5" aria-hidden />
        )}
        {ouvert ? "Fermer" : "À quoi sert cet écran"}
      </button>

      {ouvert && (
        <div
          id="aide-module"
          className={cn(
            "apparition mt-3 w-full rounded-card border border-l-2 border-border-subtle bg-white/[0.035] p-4",
            TEINTE_BORDURE[moduleActif.href] ?? "border-l-domaine-systeme",
          )}
        >
          <p className="text-sm leading-relaxed text-nuit-800">{moduleActif.role}</p>

          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                Ce qu&apos;il faut avant
              </dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-nuit-700">
                {moduleActif.prerequis ?? "Rien — l'écran s'ouvre directement."}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-nuit-500">
                Par où commencer
              </dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-nuit-700">
                {moduleActif.premierPas}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-xs text-nuit-400">
            Principalement pour : {moduleActif.pour} ·{" "}
            <Link href="/guide" className="text-action-500 hover:underline">
              voir tous les modules
            </Link>
          </p>
        </div>
      )}
    </>
  );
}
