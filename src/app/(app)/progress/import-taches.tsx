"use client";

import { useActionState, useRef, useTransition } from "react";
import { Upload, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { importerFichier, balayerMaintenant, type EtatProgress } from "./actions";

/**
 * Alimentation du tableau depuis l'extérieur.
 *
 * Deux voies, deux disponibilités. Le fichier marche tout de suite ; la boîte
 * mail attend l'App Registration Azure AD. L'écran le dit au lieu de proposer
 * un bouton qui échouerait — un bouton qui ne peut pas fonctionner est pire
 * qu'un bouton absent.
 */
export function ImportTaches({
  peutImporter,
  iaConfiguree,
  microsoftConfigure,
  dernierBalayage,
}: {
  peutImporter: boolean;
  iaConfiguree: boolean;
  microsoftConfigure: boolean;
  dernierBalayage: {
    origine: string;
    proposes: number;
    erreur: string | null;
    quand: string;
  } | null;
}) {
  const champ = useRef<HTMLInputElement>(null);
  const [enBalayage, demarrerBalayage] = useTransition();

  const [etat, action, enCours] = useActionState<EtatProgress, FormData>(
    async (precedent, data) => {
      const r = await importerFichier(precedent, data);
      if (!r.erreur && champ.current) champ.current.value = "";
      return r;
    },
    {},
  );

  if (!peutImporter) {
    return (
      <p className="text-sm text-nuit-500">
        L&apos;import de tâches est réservé aux personnes qui affectent le
        travail de l&apos;équipe.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-2">
        <input
          ref={champ}
          type="file"
          name="fichier"
          accept=".xlsx,.xls,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="block w-full text-sm text-nuit-700 file:mr-3 file:h-9 file:cursor-pointer file:rounded-[--radius-control] file:border file:border-border-strong file:bg-surface file:px-3 file:text-sm file:text-nuit-700 hover:file:border-action-500"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" enCours={enCours}>
            <Upload /> Importer les tâches
          </Button>
          <p className="text-xs text-nuit-500">
            Le tableur doit avoir une colonne « Tâche », « Titre » ou
            « Action ».
            {!iaConfiguree &&
              " L'import PDF demande l'assistant, qui n'est pas configuré."}
          </p>
        </div>

        {etat.erreur && (
          <p role="alert" className="text-sm text-alerte-500">
            {etat.erreur}
          </p>
        )}
        {etat.succes && (
          <p role="status" className="text-sm text-succes-700">
            {etat.succes}
          </p>
        )}
      </form>

      <div className="border-t border-border-strong pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variante="secondaire"
            enCours={enBalayage}
            disabled={!microsoftConfigure}
            onClick={() => demarrerBalayage(() => balayerMaintenant())}
          >
            <Mail /> Chercher dans mes emails
          </Button>

          {microsoftConfigure ? (
            <p className="text-xs text-nuit-500">
              Lancé automatiquement chaque matin à 6 h. Lecture seule : rien
              n&apos;est envoyé ni marqué comme lu.
            </p>
          ) : (
            <p className="text-xs text-attention-700">
              Indisponible : la boîte mail n&apos;est pas reliée. Il manque
              l&apos;App Registration Azure AD.
            </p>
          )}
        </div>

        {dernierBalayage && (
          <p className="mt-2 text-xs text-nuit-400">
            Dernier passage sur « {dernierBalayage.origine} », le{" "}
            {dernierBalayage.quand} :{" "}
            {dernierBalayage.erreur
              ? dernierBalayage.erreur
              : `${dernierBalayage.proposes} tâche(s) proposée(s).`}
          </p>
        )}
      </div>
    </div>
  );
}
