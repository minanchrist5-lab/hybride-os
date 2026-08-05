"use client";

import { useActionState, useState } from "react";
import { Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ajouterContribution,
  basculerRetenue,
  supprimerContribution,
  type EtatContribution,
} from "../actions";

/**
 * Apports de l'équipe à une séance.
 *
 * Le formulaire reste toujours visible, en tête : une séance vide doit
 * inviter à écrire, pas afficher un état vide muet. Les contributions
 * retenues remontent en premier, parce que c'est ce tri qui sert ensuite à
 * la recommandation.
 */

const TYPES = [
  { valeur: "IDEE", libelle: "Idée" },
  { valeur: "QUESTION", libelle: "Question" },
  { valeur: "REFERENCE", libelle: "Référence" },
  { valeur: "RISQUE", libelle: "Risque" },
] as const;

const TON: Record<string, "neutre" | "attention" | "info"> = {
  IDEE: "info",
  QUESTION: "neutre",
  REFERENCE: "neutre",
  RISQUE: "attention",
};

export type ContributionAffichee = {
  id: string;
  type: string;
  contenu: string;
  retenue: boolean;
  auteur: string | null;
  sienne: boolean;
  createdAt: string;
};

export function Contributions({
  brainstormingId,
  contributions,
  peutAnimer,
}: {
  brainstormingId: string;
  contributions: ContributionAffichee[];
  peutAnimer: boolean;
}) {
  const [texte, setTexte] = useState("");
  const [type, setType] = useState<string>("IDEE");

  const [etat, action, enCours] = useActionState<EtatContribution, FormData>(
    async (precedent, data) => {
      const resultat = await ajouterContribution(precedent, data);
      if (!resultat.erreur) setTexte("");
      return resultat;
    },
    {},
  );

  const retenues = contributions.filter((c) => c.retenue);
  const autres = contributions.filter((c) => !c.retenue);

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-3">
        <input type="hidden" name="brainstormingId" value={brainstormingId} />
        <input type="hidden" name="type" value={type} />

        <textarea
          name="contenu"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          rows={3}
          placeholder="Votre idée, une question à trancher, une référence utile…"
          className="w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 py-2 text-sm leading-relaxed text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {TYPES.map((t) => (
              <button
                key={t.valeur}
                type="button"
                onClick={() => setType(t.valeur)}
                aria-pressed={type === t.valeur}
                className={
                  type === t.valeur
                    ? "rounded-full bg-action-500 px-2.5 py-1 text-xs font-medium text-white"
                    : "rounded-full border border-border-strong px-2.5 py-1 text-xs text-nuit-600 hover:border-action-500"
                }
              >
                {t.libelle}
              </button>
            ))}
          </div>

          <Button type="submit" enCours={enCours} disabled={texte.trim().length < 3}>
            <Plus /> Ajouter
          </Button>
        </div>

        {etat.erreur && (
          <p role="alert" className="text-sm text-alerte-500">
            {etat.erreur}
          </p>
        )}
      </form>

      {contributions.length === 0 ? (
        <p className="text-sm text-nuit-500">
          Personne n&apos;a encore contribué. Les idées de l&apos;équipe
          s&apos;ajoutent ici, à côté de celles proposées par l&apos;assistant.
        </p>
      ) : (
        <div className="space-y-4">
          {retenues.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-succes-700">
                Retenues ({retenues.length})
              </p>
              <ul className="space-y-2">
                {retenues.map((c) => (
                  <Ligne
                    key={c.id}
                    contribution={c}
                    peutAnimer={peutAnimer}
                  />
                ))}
              </ul>
            </div>
          )}

          {autres.length > 0 && (
            <div>
              {retenues.length > 0 && (
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
                  Autres apports ({autres.length})
                </p>
              )}
              <ul className="space-y-2">
                {autres.map((c) => (
                  <Ligne
                    key={c.id}
                    contribution={c}
                    peutAnimer={peutAnimer}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Ligne({
  contribution,
  peutAnimer,
}: {
  contribution: ContributionAffichee;
  peutAnimer: boolean;
}) {
  return (
    <li
      className={
        contribution.retenue
          ? "rounded-[--radius-control] border border-succes-500/40 bg-succes-500/5 p-3"
          : "rounded-[--radius-control] border border-border-strong p-3"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Badge ton={TON[contribution.type] ?? "neutre"}>
          {TYPES.find((t) => t.valeur === contribution.type)?.libelle ??
            contribution.type}
        </Badge>

        <div className="flex items-center gap-1">
          {peutAnimer && (
            <form action={basculerRetenue}>
              <input type="hidden" name="id" value={contribution.id} />
              <button
                type="submit"
                title={
                  contribution.retenue
                    ? "Ne plus retenir cette contribution"
                    : "Retenir cette contribution"
                }
                className="rounded p-1 text-nuit-400 transition-colors hover:bg-surface-sunken hover:text-succes-700"
              >
                <Star
                  className={
                    contribution.retenue ? "size-4 fill-current text-succes-700" : "size-4"
                  }
                  aria-hidden
                />
                <span className="sr-only">
                  {contribution.retenue ? "Ne plus retenir" : "Retenir"}
                </span>
              </button>
            </form>
          )}

          {(contribution.sienne || peutAnimer) && (
            <form action={supprimerContribution}>
              <input type="hidden" name="id" value={contribution.id} />
              <button
                type="submit"
                title="Retirer cette contribution"
                className="rounded p-1 text-nuit-400 transition-colors hover:bg-surface-sunken hover:text-alerte-500"
              >
                <Trash2 className="size-4" aria-hidden />
                <span className="sr-only">Retirer</span>
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-nuit-800">
        {contribution.contenu}
      </p>
      <p className="mt-1.5 text-xs text-nuit-400">
        {contribution.auteur ?? "Auteur retiré"} · {contribution.createdAt}
      </p>
    </li>
  );
}
