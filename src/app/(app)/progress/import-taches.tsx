"use client";

import { useRef, useState, useTransition } from "react";
import { Upload, Mail } from "lucide-react";
import { upload } from "@vercel/blob/client";
import { Button } from "@/components/ui/button";
import {
  importerFichier,
  importerDepuisBlob,
  balayerMaintenant,
  type EtatProgress,
} from "./actions";

/**
 * Alimentation du tableau depuis l'extérieur.
 *
 * Deux voies, deux disponibilités. Le fichier marche tout de suite ; la boîte
 * mail attend l'App Registration Azure AD. L'écran le dit au lieu de proposer
 * un bouton qui échouerait — un bouton qui ne peut pas fonctionner est pire
 * qu'un bouton absent.
 *
 * Un gros fichier (un export Loop de toute l'agence dépasse vite 4,5 Mo) ne
 * peut pas transiter par une action serveur : Vercel plafonne le corps d'une
 * action. Le navigateur le dépose alors directement dans le stockage objet,
 * et le serveur va le lire là-bas. En dessous du seuil, on garde la voie
 * directe, plus simple.
 */

/** Seuil de bascule : au-delà, Vercel refuse le corps d'une action serveur. */
const SEUIL_BLOB = 4 * 1024 * 1024;
/** Plafond dur, aligné sur le jeton de téléversement. */
const TAILLE_MAX = 25 * 1024 * 1024;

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

  const [etat, setEtat] = useState<EtatProgress>({});
  const [enCours, setEnCours] = useState(false);
  const [phase, setPhase] = useState<string | null>(null);

  async function soumettre(e: React.FormEvent) {
    e.preventDefault();
    const fichier = champ.current?.files?.[0];
    if (!fichier) {
      setEtat({ erreur: "Choisissez un fichier." });
      return;
    }
    if (fichier.size > TAILLE_MAX) {
      setEtat({ erreur: "Fichier trop lourd (25 Mo maximum)." });
      return;
    }

    setEnCours(true);
    setEtat({});
    try {
      let resultat: EtatProgress;
      if (fichier.size > SEUIL_BLOB) {
        // Trop gros pour une action serveur : dépôt direct dans le Blob.
        setPhase("Téléversement du fichier…");
        const blob = await upload(fichier.name, fichier, {
          access: "public",
          handleUploadUrl: "/api/progress/upload",
          contentType: fichier.type || undefined,
        });
        setPhase("Lecture des tâches…");
        resultat = await importerDepuisBlob({
          url: blob.url,
          nomFichier: fichier.name,
        });
      } else {
        setPhase("Lecture des tâches…");
        const data = new FormData();
        data.set("fichier", fichier);
        resultat = await importerFichier({}, data);
      }
      setEtat(resultat);
      if (!resultat.erreur && champ.current) champ.current.value = "";
    } catch {
      setEtat({
        erreur:
          "Le téléversement a échoué. Réessayez, ou vérifiez qu'il s'agit d'un .xlsx ou d'un PDF non protégé.",
      });
    } finally {
      setEnCours(false);
      setPhase(null);
    }
  }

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
      <form onSubmit={soumettre} className="space-y-2">
        <label htmlFor="import-taches-fichier" className="sr-only">
          Fichier de tâches à importer (Excel ou PDF Loop)
        </label>
        <input
          id="import-taches-fichier"
          ref={champ}
          type="file"
          name="fichier"
          accept=".xlsx,.xls,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="block w-full text-sm text-nuit-700 file:mr-3 file:h-9 file:cursor-pointer file:rounded-control file:border file:border-border-strong file:bg-surface file:px-3 file:text-sm file:text-nuit-700 hover:file:border-action-500"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" enCours={enCours}>
            <Upload /> Importer les tâches
          </Button>
          <p className="text-xs text-nuit-500">
            {enCours && phase ? (
              <span className="text-action-600">{phase}</span>
            ) : (
              <>
                Le tableur doit avoir une colonne « Tâche », « Titre » ou
                « Action ».
                {!iaConfiguree &&
                  " L'import PDF non-Loop demande l'assistant, qui n'est pas configuré."}
              </>
            )}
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
