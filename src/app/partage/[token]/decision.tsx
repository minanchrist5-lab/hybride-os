"use client";

import { useActionState } from "react";
import { Check, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { enregistrerDecisionClient, type EtatPortail } from "./actions";

/**
 * Décision du client sur un livrable.
 *
 * Le nom est saisi à chaque décision plutôt que déduit : le lien peut
 * circuler entre plusieurs personnes chez le client, et la trace doit dire
 * qui a réellement approuvé.
 */
export function DecisionClient({
  jeton,
  deliverableId,
}: {
  jeton: string;
  deliverableId: string;
}) {
  const [etat, action, enCours] = useActionState<EtatPortail, FormData>(
    enregistrerDecisionClient,
    {},
  );

  if (etat.succes) {
    return (
      <p className="flex items-center gap-2 rounded bg-succes-50 px-3 py-2 text-sm text-succes-700">
        <Check className="size-4 shrink-0" aria-hidden />
        {etat.succes}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="jeton" value={jeton} />
      <input type="hidden" name="deliverableId" value={deliverableId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`nom-${deliverableId}`}
            className="mb-1.5 block text-sm font-medium text-nuit-800"
          >
            Votre nom
          </label>
          <input
            id={`nom-${deliverableId}`}
            name="nom"
            required
            className="h-10 w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={`commentaire-${deliverableId}`}
          className="mb-1.5 block text-sm font-medium text-nuit-800"
        >
          Commentaire
        </label>
        <textarea
          id={`commentaire-${deliverableId}`}
          name="commentaire"
          rows={3}
          placeholder="Obligatoire si vous demandez des corrections"
          className="w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 py-2 text-sm text-nuit-900 outline-none focus:border-action-500"
        />
      </div>

      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="submit"
          name="decision"
          value="DEMANDE_DE_CORRECTION"
          variante="contour"
          enCours={enCours}
        >
          <MessageSquare className="size-4" aria-hidden />
          Demander des corrections
        </Button>
        <Button
          type="submit"
          name="decision"
          value="APPROBATION"
          enCours={enCours}
        >
          <Check className="size-4" aria-hidden />
          Approuver
        </Button>
      </div>
    </form>
  );
}
