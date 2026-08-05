"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { enregistrerCommentaire, type EtatRapport } from "../actions";

/**
 * L'analyse, réécrivable.
 *
 * Les chiffres du bilan ne sont pas éditables ; ce texte l'est entièrement.
 * C'est le community manager qui signe l'analyse présentée au client, et il
 * doit pouvoir contredire ce que l'assistant a proposé.
 */
export function Commentaire({
  id,
  synthese,
  faitsMarquants,
  recommandations,
  modifiable,
}: {
  id: string;
  synthese: string;
  faitsMarquants: string[];
  recommandations: string[];
  modifiable: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatRapport, FormData>(
    enregistrerCommentaire,
    {},
  );

  if (!modifiable) {
    return (
      <div className="space-y-4">
        <Lecture titre="Synthèse" texte={synthese} />
        <ListeLecture titre="Faits marquants" items={faitsMarquants} />
        <ListeLecture titre="Recommandations" items={recommandations} />
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />

      <Champ
        nom="synthese"
        libelle="Synthèse"
        aide="Le mois en quelques phrases, pour un client non spécialiste."
        defaut={synthese}
        lignes={4}
      />
      <Champ
        nom="faitsMarquants"
        libelle="Faits marquants"
        aide="Un par ligne."
        defaut={faitsMarquants.join("\n")}
        lignes={5}
      />
      <Champ
        nom="recommandations"
        libelle="Recommandations"
        aide="Un par ligne. Ce qu'il faut faire le mois prochain."
        defaut={recommandations.join("\n")}
        lignes={5}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" enCours={enCours}>
          <Save /> Enregistrer
        </Button>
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
      </div>
    </form>
  );
}

function Champ({
  nom,
  libelle,
  aide,
  defaut,
  lignes,
}: {
  nom: string;
  libelle: string;
  aide: string;
  defaut: string;
  lignes: number;
}) {
  return (
    <div>
      <label
        htmlFor={nom}
        className="text-xs font-medium uppercase tracking-wide text-nuit-500"
      >
        {libelle}
      </label>
      <textarea
        id={nom}
        name={nom}
        rows={lignes}
        defaultValue={defaut}
        className="mt-1 w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 py-2 text-sm leading-relaxed text-nuit-900 outline-none focus:border-action-500"
      />
      <p className="mt-0.5 text-xs text-nuit-400">{aide}</p>
    </div>
  );
}

function Lecture({ titre, texte }: { titre: string; texte: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
        {titre}
      </p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-nuit-800">
        {texte || "Non renseigné."}
      </p>
    </div>
  );
}

function ListeLecture({ titre, items }: { titre: string; items: string[] }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
        {titre}
      </p>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-nuit-400">Non renseigné.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {items.map((x, i) => (
            <li key={i} className="text-sm leading-relaxed text-nuit-800">
              — {x}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
