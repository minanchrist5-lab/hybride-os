"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Check, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

/** Aujourd'hui au format AAAA-MM-JJ, dans le fuseau du navigateur. */
function aujourdhui(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Le tableau de suivi.
 *
 * Groupé par urgence plutôt que par statut : ce qu'on veut savoir en ouvrant
 * l'écran, c'est ce qui est en retard, pas la répartition des colonnes. Les
 * tâches terminées restent visibles en bas — une liste où le travail accompli
 * disparaît ne donne aucune satisfaction, et empêche de corriger une case
 * cochée par erreur.
 */
export function ListeTaches({
  taches,
  equipe,
  acteurId,
}: {
  taches: TacheAffichee[];
  equipe: { id: string; name: string }[];
  acteurId: string;
}) {
  const jour = aujourdhui();

  const actives = taches.filter((t) => !TERMINES.has(t.statut));
  const finies = taches.filter((t) => TERMINES.has(t.statut));

  const groupes: { titre: string; ton: string; taches: TacheAffichee[] }[] = [
    {
      titre: "En retard",
      ton: "text-alerte-500",
      taches: actives.filter((t) => t.echeance && t.echeance < jour),
    },
    {
      titre: "Aujourd'hui",
      ton: "text-action-500",
      taches: actives.filter((t) => t.echeance === jour),
    },
    {
      titre: "À venir",
      ton: "text-nuit-600",
      taches: actives.filter((t) => t.echeance && t.echeance > jour),
    },
    {
      titre: "Sans échéance",
      ton: "text-nuit-500",
      taches: actives.filter((t) => !t.echeance),
    },
  ];

  if (taches.length === 0) {
    return (
      <p className="text-sm text-nuit-500">
        Aucune tâche pour l&apos;instant. Ajoutez-en une ci-dessus, ou importez
        un fichier de tâches.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {groupes
        .filter((g) => g.taches.length > 0)
        .map((g) => (
          <section key={g.titre}>
            <h2 className={`mb-2 text-xs font-semibold uppercase tracking-wide ${g.ton}`}>
              {g.titre} ({g.taches.length})
            </h2>
            <ul className="space-y-1.5">
              {g.taches.map((t) => (
                <Ligne key={t.id} tache={t} equipe={equipe} acteurId={acteurId} />
              ))}
            </ul>
          </section>
        ))}

      {finies.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-succes-700">
            Terminées ({finies.length})
          </h2>
          <ul className="space-y-1.5">
            {finies.map((t) => (
              <Ligne key={t.id} tache={t} equipe={equipe} acteurId={acteurId} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Ligne({
  tache,
  equipe,
  acteurId,
}: {
  tache: TacheAffichee;
  equipe: { id: string; name: string }[];
  acteurId: string;
}) {
  const [enCours, demarrer] = useTransition();
  const termine = TERMINES.has(tache.statut);

  function envoyer(action: (d: FormData) => Promise<void>, champs: Record<string, string>) {
    const data = new FormData();
    data.set("id", tache.id);
    for (const [k, v] of Object.entries(champs)) data.set(k, v);
    demarrer(() => action(data));
  }

  return (
    <li
      className={`rounded-[--radius-control] border p-2.5 transition-opacity ${
        termine ? "border-border-strong/60 bg-surface-sunken/40" : "border-border-strong"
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
              ? "border-succes-700 bg-succes-700 text-white"
              : "border-border-strong hover:border-succes-700"
          }`}
        >
          {termine && <Check className="size-3.5" aria-hidden />}
          <span className="sr-only">
            {termine ? "Rouvrir" : "Terminer"} : {tache.titre}
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <p
            className={`text-sm leading-snug ${
              termine ? "text-nuit-500 line-through" : "text-nuit-900"
            }`}
          >
            {tache.titre}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {tache.marque && <Badge>{tache.marque}</Badge>}
            {tache.projetCode && tache.projetId && (
              <Link
                href={`/projets/${tache.projetId}`}
                className="text-xs text-action-500 hover:underline"
              >
                {tache.projetCode}
              </Link>
            )}
            {tache.priorite !== "NORMALE" && (
              <Badge ton={tache.priorite === "CRITIQUE" ? "alerte" : "attention"}>
                {PRIORITE[tache.priorite] ?? tache.priorite}
              </Badge>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <select
              value={tache.statut}
              onChange={(e) => envoyer(changerStatut, { statut: e.target.value })}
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
              onChange={(e) => envoyer(affecter, { assigneeId: e.target.value })}
              disabled={enCours}
              aria-label={`Personne affectée à « ${tache.titre} »`}
              className="h-7 max-w-[11rem] rounded border border-border-strong bg-surface px-1.5 text-xs text-nuit-700 outline-none focus:border-action-500"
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
              onChange={(e) => envoyer(daterEcheance, { echeance: e.target.value })}
              disabled={enCours}
              aria-label={`Échéance de « ${tache.titre} »`}
              className="h-7 rounded border border-border-strong bg-surface px-1.5 text-xs text-nuit-700 outline-none focus:border-action-500"
            />

            <button
              type="button"
              onClick={() => envoyer(supprimerTache, {})}
              disabled={enCours}
              title="Supprimer la tâche"
              className="ml-auto rounded p-1 text-nuit-400 transition-colors hover:bg-surface-sunken hover:text-alerte-500"
            >
              <Trash2 className="size-3.5" aria-hidden />
              <span className="sr-only">Supprimer : {tache.titre}</span>
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
