"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { creerTache, type EtatProgress } from "./actions";

/**
 * Ajout rapide.
 *
 * Un seul champ obligatoire. Une liste de tâches qui exige de remplir un
 * formulaire complet à chaque ligne n'est pas tenue à jour — et une liste
 * qui n'est pas à jour ne sert à rien.
 */
export function NouvelleTache({
  marques,
}: {
  marques: { id: string; name: string }[];
}) {
  const [titre, setTitre] = useState("");

  const [etat, action, enCours] = useActionState<EtatProgress, FormData>(
    async (precedent, data) => {
      const r = await creerTache(precedent, data);
      if (!r.erreur) setTitre("");
      return r;
    },
    {},
  );

  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {/* Le repère ne vit que dans le placeholder, qui disparaît dès la
            première frappe et qu'aucun lecteur d'écran n'annonce comme un
            libellé. Le libellé existe donc, masqué visuellement. */}
        <label htmlFor="nouvelle-tache-titre" className="sr-only">
          Intitulé de la tâche
        </label>
        <input
          id="nouvelle-tache-titre"
          name="titre"
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
          placeholder="Qu'y a-t-il à faire ?"
          className="h-10 min-w-0 flex-1 rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500"
        />
        <Button type="submit" enCours={enCours} disabled={titre.trim().length < 3}>
          <Plus /> Ajouter
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          name="brandId"
          defaultValue=""
          aria-label="Marque concernée"
          className="h-9 rounded-control border border-border-strong bg-surface px-2 text-sm text-nuit-700 outline-none focus:border-action-500"
        >
          <option value="">Aucune marque</option>
          {marques.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          name="echeance"
          aria-label="Échéance"
          className="h-9 rounded-control border border-border-strong bg-surface px-2 text-sm text-nuit-700 outline-none focus:border-action-500"
        />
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
  );
}
