"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChampTexte, ChampSelect } from "@/components/ui/champ";
import { creerActivite, type EtatFormulaire } from "./actions";

/**
 * Ajout d'une activité. Le type (coche / minuteur) et la fréquence sont
 * choisis ici ; la cible en minutes n'apparaît que pour un minuteur.
 */
export function NouvelleActivite({
  categories,
}: {
  categories: { id: string; nom: string }[];
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    creerActivite,
    {},
  );
  const [ouvert, setOuvert] = useState(false);
  const [type, setType] = useState("COCHE");
  const [frequence, setFrequence] = useState("QUOTIDIEN");

  if (!ouvert) {
    return (
      <Button variante="contour" taille="sm" onClick={() => setOuvert(true)}>
        <Plus className="size-4" aria-hidden />
        Nouvelle activité
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="verre space-y-3 rounded-card p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ChampTexte
          id="titre"
          name="titre"
          label="Activité"
          obligatoire
          placeholder="Deep work, sport, revue de mails…"
        />
        <ChampSelect id="categorieId" name="categorieId" label="Catégorie">
          <option value="">— Sans catégorie —</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </ChampSelect>
        <ChampSelect
          id="type"
          name="type"
          label="Type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="COCHE">À cocher</option>
          <option value="MINUTEUR">Minuteur (mesuré)</option>
        </ChampSelect>
        {type === "MINUTEUR" && (
          <ChampTexte
            id="cibleMinutes"
            name="cibleMinutes"
            label="Cible (minutes)"
            inputMode="numeric"
            placeholder="60"
          />
        )}
        <ChampSelect
          id="frequence"
          name="frequence"
          label="Fréquence"
          value={frequence}
          onChange={(e) => setFrequence(e.target.value)}
        >
          <option value="QUOTIDIEN">Tous les jours</option>
          <option value="JOURS_CHOISIS">Jours choisis</option>
        </ChampSelect>
        {frequence === "JOURS_CHOISIS" && (
          <ChampTexte
            id="jours"
            name="jours"
            label="Jours (1=lun … 7=dim)"
            placeholder="1,3,5"
          />
        )}
      </div>

      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variante="contour"
          taille="sm"
          onClick={() => setOuvert(false)}
        >
          Fermer
        </Button>
        <Button type="submit" taille="sm" enCours={enCours}>
          Ajouter
        </Button>
      </div>
    </form>
  );
}
