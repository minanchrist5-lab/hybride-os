"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChampTexte } from "@/components/ui/champ";
import { changerMotDePasse, type EtatMotDePasse } from "./actions";

export function FormulaireMotDePasse() {
  const [etat, action, enCours] = useActionState<EtatMotDePasse, FormData>(
    changerMotDePasse,
    {},
  );

  return (
    <form action={action} className="max-w-md space-y-4">
      <ChampTexte
        id="actuel"
        label="Mot de passe actuel"
        type="password"
        autoComplete="current-password"
        obligatoire
      />
      <ChampTexte
        id="nouveau"
        label="Nouveau mot de passe"
        type="password"
        autoComplete="new-password"
        obligatoire
        aide="Au moins 12 caractères, avec majuscules, minuscules et un chiffre."
      />
      <ChampTexte
        id="confirmation"
        label="Confirmer le nouveau mot de passe"
        type="password"
        autoComplete="new-password"
        obligatoire
      />

      <Button type="submit" enCours={enCours}>
        <KeyRound /> Changer le mot de passe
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
    </form>
  );
}
