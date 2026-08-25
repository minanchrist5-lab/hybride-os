"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { STATUT_TACHE, PRIORITE } from "@/lib/libelles";
import {
  basculerTerminee,
  changerStatut,
  affecter,
  daterEcheance,
  supprimerTache,
} from "./actions";

export type TacheAffichee = {
  id: string;
  titre: string;
  statut: string;
  priorite: string;
  /** Format AAAA-MM-JJ, ou null. */
  echeance: string | null;
  assigneeId: string | null;
  marque: string | null;
  projetCode: string | null;
  projetId: string | null;
};

type Membre = { id: string; name: string; image?: string | null };

const TERMINES = new Set(["APPROUVE", "LIVRE", "ARCHIVE"]);

const STATUTS_COURANTS = [
  "A_FAIRE",
  "EN_COURS",
  "BLOQUE",
  "VALIDATION_INTERNE",
  "VALIDATION_CLIENT",
  "CORRECTIONS",
  "APPROUVE",
  "LIVRE",
];

/**
 * Colonnes du tableau, par statut — la lecture kanban attendue. Chaque colonne
 * regroupe un ou plusieurs statuts et porte sa teinte de repérage. L'urgence
 * n'est pas perdue pour autant : une échéance dépassée s'affiche en rouge sur
 * la carte, quelle que soit sa colonne.
 */
const COLONNES: { titre: string; teinte: string; statuts: string[] }[] = [
  { titre: "À faire", teinte: "bg-nuit-400", statuts: ["A_FAIRE"] },
  { titre: "En cours", teinte: "bg-domaine-suivi", statuts: ["EN_COURS"] },
  { titre: "Bloqué", teinte: "bg-alerte-500", statuts: ["BLOQUE"] },
  {
    titre: "En validation",
    teinte: "bg-attention-500",
    statuts: ["VALIDATION_INTERNE", "VALIDATION_CLIENT", "CORRECTIONS"],
  },
  { titre: "Terminé", teinte: "bg-succes-500", statuts: ["APPROUVE", "LIVRE"] },
];

const ACCENT_PRIORITE: Record<string, string> = {
  CRITIQUE: "before:bg-alerte-500",
  HAUTE: "before:bg-attention-500",
  NORMALE: "before:bg-transparent",
  BASSE: "before:bg-transparent",
};

function aujourdhui(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function jourCourt(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(a, m - 1, j).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
}

export function ListeTaches({
  taches,
  equipe,
  acteurId,
}: {
  taches: TacheAffichee[];
  equipe: Membre[];
  acteurId: string;
}) {
  const jour = aujourdhui();
  const parId = useMemo(() => new Map(equipe.map((m) => [m.id, m])), [equipe]);

  if (taches.length === 0) {
    return (
      <p className="text-sm text-nuit-500">
        Aucune tâche pour l&apos;instant. Ajoutez-en une ci-dessus, ou importez
        un fichier de tâches.
      </p>
    );
  }

  const colonnes = COLONNES.map((c) => ({
    ...c,
    // Les statuts hors colonnes connues retombent dans « À faire ».
    taches: taches.filter((t) =>
      c.statuts.includes(t.statut) ||
      (c.titre === "À faire" && !STATUTS_COURANTS.slice(1).includes(t.statut)),
    ),
  }));

  return (
    <div className="flex gap-4 overflow-x-auto pb-2 defilement-discret">
      {colonnes.map((colonne) => (
        <section
          key={colonne.titre}
          className="flex w-[19rem] shrink-0 flex-col"
        >
          <div className="mb-2 flex items-center gap-2 px-1">
            <span
              aria-hidden
              className={`size-2 rounded-full ${colonne.teinte}`}
            />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-nuit-700">
              {colonne.titre}
            </h2>
            <span className="rounded-pilule bg-surface-sunken px-1.5 text-xs font-medium text-nuit-500">
              {colonne.taches.length}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {colonne.taches.length === 0 ? (
              <p className="rounded-card border border-dashed border-border-subtle px-3 py-6 text-center text-xs text-nuit-400">
                Rien ici
              </p>
            ) : (
              colonne.taches.map((t) => (
                <Carte
                  key={t.id}
                  tache={t}
                  membre={t.assigneeId ? parId.get(t.assigneeId) : undefined}
                  equipe={equipe}
                  acteurId={acteurId}
                  jour={jour}
                />
              ))
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

function Carte({
  tache,
  membre,
  equipe,
  acteurId,
  jour,
}: {
  tache: TacheAffichee;
  membre?: Membre;
  equipe: Membre[];
  acteurId: string;
  jour: string;
}) {
  const [enCours, demarrer] = useTransition();
  const [ouvert, setOuvert] = useState(false);
  const termine = TERMINES.has(tache.statut);
  const enRetard = !termine && tache.echeance !== null && tache.echeance < jour;

  function envoyer(
    action: (d: FormData) => Promise<void>,
    champs: Record<string, string>,
  ) {
    const data = new FormData();
    data.set("id", tache.id);
    for (const [k, v] of Object.entries(champs)) data.set(k, v);
    demarrer(() => action(data));
  }

  return (
    <article
      className={`verre relative overflow-hidden rounded-card p-3 pl-3.5 transition-opacity before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-[''] ${
        ACCENT_PRIORITE[tache.priorite] ?? "before:bg-transparent"
      } ${enCours ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={() => envoyer(basculerTerminee, {})}
          disabled={enCours}
          aria-pressed={termine}
          title={termine ? "Rouvrir la tâche" : "Marquer comme terminée"}
          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition-colors ${
            termine
              ? "border-succes-500 bg-succes-500 text-white"
              : "border-border-strong hover:border-succes-500"
          }`}
        >
          {termine && <Check className="size-3.5" aria-hidden />}
          <span className="sr-only">
            {termine ? "Rouvrir" : "Terminer"} : {tache.titre}
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOuvert((o) => !o)}
            className="block w-full text-left"
          >
            <p
              className={`text-sm leading-snug ${
                termine ? "text-nuit-500 line-through" : "text-nuit-900"
              }`}
            >
              {tache.titre}
            </p>
          </button>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {tache.marque && <Badge>{tache.marque}</Badge>}
            {tache.projetCode && tache.projetId && (
              <Link
                href={`/projets/${tache.projetId}`}
                className="text-xs font-medium text-action-500 hover:underline"
              >
                {tache.projetCode}
              </Link>
            )}
            {tache.priorite !== "NORMALE" && tache.priorite !== "BASSE" && (
              <Badge ton={tache.priorite === "CRITIQUE" ? "alerte" : "attention"}>
                {PRIORITE[tache.priorite] ?? tache.priorite}
              </Badge>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            {tache.echeance ? (
              <span
                className={`rounded-pilule px-2 py-0.5 text-xs font-medium ${
                  enRetard
                    ? "bg-alerte-50 text-alerte-700"
                    : "bg-surface-sunken text-nuit-500"
                }`}
              >
                {enRetard ? "En retard · " : ""}
                {jourCourt(tache.echeance)}
              </span>
            ) : (
              <span className="text-xs text-nuit-400">Sans échéance</span>
            )}
            {membre ? (
              <Avatar
                nom={membre.id === acteurId ? "Moi" : membre.name}
                image={membre.image}
                taille="xs"
                className="ring-2 ring-panneau"
              />
            ) : (
              <span className="text-xs text-nuit-400">Non affectée</span>
            )}
          </div>

          {/* Contrôles détaillés, repliés par défaut pour garder la carte nette. */}
          {ouvert && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border-subtle pt-3">
              <select
                value={tache.statut}
                onChange={(e) =>
                  envoyer(changerStatut, { statut: e.target.value })
                }
                disabled={enCours}
                aria-label={`Statut de « ${tache.titre} »`}
                className="h-7 rounded border border-border-strong bg-surface px-1.5 text-xs text-nuit-700 outline-none focus:border-action-500"
              >
                {STATUTS_COURANTS.map((s) => (
                  <option key={s} value={s}>
                    {STATUT_TACHE[s] ?? s}
                  </option>
                ))}
              </select>

              <select
                value={tache.assigneeId ?? ""}
                onChange={(e) =>
                  envoyer(affecter, { assigneeId: e.target.value })
                }
                disabled={enCours}
                aria-label={`Personne affectée à « ${tache.titre} »`}
                className="h-7 max-w-[9rem] rounded border border-border-strong bg-surface px-1.5 text-xs text-nuit-700 outline-none focus:border-action-500"
              >
                <option value="">Personne</option>
                {equipe.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id === acteurId ? "Moi" : m.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={tache.echeance ?? ""}
                onChange={(e) =>
                  envoyer(daterEcheance, { echeance: e.target.value })
                }
                disabled={enCours}
                aria-label={`Échéance de « ${tache.titre} »`}
                className="h-7 rounded border border-border-strong bg-surface px-1.5 text-xs text-nuit-700 outline-none focus:border-action-500"
              />

              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Supprimer « ${tache.titre} » ? Cette action est définitive.`,
                    )
                  )
                    envoyer(supprimerTache, {});
                }}
                disabled={enCours}
                title="Supprimer la tâche"
                className="ml-auto rounded p-1 text-nuit-400 transition-colors hover:bg-surface-sunken hover:text-alerte-500"
              >
                <Trash2 className="size-3.5" aria-hidden />
                <span className="sr-only">Supprimer : {tache.titre}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
