"use client";

import { useTransition } from "react";
import { Check, CheckCheck, Trash2, X, FileSpreadsheet, FileText, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  accepterProposition,
  accepterToutesPropositions,
  ecarterProposition,
  ecarterToutesPropositions,
  rattacherPropositionMarque,
} from "./actions";

export type PropositionAffichee = {
  id: string;
  titre: string;
  description: string | null;
  echeance: string | null;
  source: string;
  origine: string;
  confiance: string;
  brandId: string | null;
};

export type MarqueOption = { id: string; name: string };

const ICONE: Record<string, typeof Mail> = {
  EXCEL: FileSpreadsheet,
  LOOP_PDF: FileText,
  EMAIL: Mail,
};

const LIBELLE_SOURCE: Record<string, string> = {
  EXCEL: "Tableur",
  LOOP_PDF: "PDF Loop",
  EMAIL: "Email",
  MANUELLE: "Saisie",
};

/**
 * Boîte d'arbitrage.
 *
 * Rien de ce qui est ici n'existe encore comme travail. Chaque ligne dit d'où
 * elle vient et ce qu'elle vaut : une ligne lue dans un tableur est un fait,
 * une phrase repérée dans un email est une hypothèse. La différence est
 * affichée parce qu'elle change la décision.
 */
export function Propositions({
  propositions,
  peutDecider,
  marques,
}: {
  propositions: PropositionAffichee[];
  peutDecider: boolean;
  marques: MarqueOption[];
}) {
  if (!peutDecider) {
    return (
      <p className="text-sm text-nuit-500">
        {propositions.length} tâche(s) en attente d&apos;arbitrage. Seules les
        personnes qui affectent les tâches peuvent les accepter.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-end gap-2">
        <BoutonToutAccepter nombre={propositions.length} />
        <BoutonToutEcarter />
      </div>
      <ul className="space-y-2">
        {propositions.map((p) => (
          <LigneProposition key={p.id} proposition={p} marques={marques} />
        ))}
      </ul>
    </div>
  );
}

/** Accepte tout l'import en attente d'un coup, après confirmation. */
function BoutonToutAccepter({ nombre }: { nombre: number }) {
  const [enCours, demarrer] = useTransition();
  return (
    <button
      type="button"
      disabled={enCours}
      onClick={() => {
        if (
          window.confirm(
            `Ajouter les ${nombre} tâche(s) proposée(s) à votre espace ? Vous pourrez encore les modifier ensuite.`,
          )
        )
          demarrer(() => accepterToutesPropositions());
      }}
      className="inline-flex items-center gap-1.5 rounded-control border border-succes-500/40 px-2.5 py-1 text-xs text-succes-700 transition-colors hover:bg-succes-500/10"
    >
      <CheckCheck className="size-3.5" aria-hidden />
      Tout accepter
    </button>
  );
}

/** Vide l'import en attente, après confirmation. */
function BoutonToutEcarter() {
  const [enCours, demarrer] = useTransition();
  return (
    <button
      type="button"
      disabled={enCours}
      onClick={() => {
        if (
          window.confirm(
            "Écarter toutes les propositions de cet import ? Cette action est définitive.",
          )
        )
          demarrer(() => ecarterToutesPropositions());
      }}
      className="inline-flex items-center gap-1.5 rounded-control border border-border-subtle px-2.5 py-1 text-xs text-nuit-500 transition-colors hover:border-alerte-500/40 hover:text-alerte-700"
    >
      <Trash2 className="size-3.5" aria-hidden />
      Tout écarter
    </button>
  );
}

function LigneProposition({
  proposition,
  marques,
}: {
  proposition: PropositionAffichee;
  marques: MarqueOption[];
}) {
  const [enCours, demarrer] = useTransition();
  const Icone = ICONE[proposition.source] ?? Mail;

  function decider(action: (d: FormData) => Promise<void>) {
    const data = new FormData();
    data.set("id", proposition.id);
    demarrer(() => action(data));
  }

  function rattacher(brandId: string) {
    const data = new FormData();
    data.set("id", proposition.id);
    data.set("brandId", brandId);
    demarrer(() => rattacherPropositionMarque(data));
  }

  return (
    <li
      className={`rounded-control border border-border-strong p-3 ${
        enCours ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug text-nuit-900">
            {proposition.titre}
          </p>

          {proposition.description && (
            <p className="mt-1 text-sm leading-relaxed text-nuit-600">
              {proposition.description}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs text-nuit-500">
              <Icone className="size-3.5" aria-hidden />
              {LIBELLE_SOURCE[proposition.source] ?? proposition.source} ·{" "}
              {proposition.origine}
            </span>

            {proposition.echeance && (
              <Badge>Échéance {proposition.echeance}</Badge>
            )}

            <Badge ton={proposition.confiance === "CONFIRME" ? "succes" : "attention"}>
              {proposition.confiance === "CONFIRME"
                ? "Lu dans le fichier"
                : "À confirmer"}
            </Badge>

            {marques.length > 0 && (
              <label className="inline-flex items-center gap-1 text-xs text-nuit-500">
                <span className="sr-only">Marque de : {proposition.titre}</span>
                Marque&nbsp;:
                <select
                  value={proposition.brandId ?? ""}
                  disabled={enCours}
                  onChange={(e) => rattacher(e.target.value)}
                  className="rounded-control border border-border-subtle bg-panneau px-1.5 py-0.5 text-xs text-nuit-800 outline-none focus:border-action-500"
                >
                  <option value="">— sans marque —</option>
                  {marques.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => decider(accepterProposition)}
            disabled={enCours}
            title="Ajouter au tableau"
            className="rounded p-1.5 text-nuit-500 transition-colors hover:bg-succes-500/10 hover:text-succes-700"
          >
            <Check className="size-4" aria-hidden />
            <span className="sr-only">Accepter : {proposition.titre}</span>
          </button>
          <button
            type="button"
            onClick={() => decider(ecarterProposition)}
            disabled={enCours}
            title="Écarter"
            className="rounded p-1.5 text-nuit-500 transition-colors hover:bg-surface-sunken hover:text-alerte-500"
          >
            <X className="size-4" aria-hidden />
            <span className="sr-only">Écarter : {proposition.titre}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
