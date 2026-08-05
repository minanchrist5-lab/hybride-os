"use client";

import { useTransition } from "react";
import { Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lancerProjet } from "../actions";

/**
 * Passage du brief au projet.
 *
 * Le bouton est désactivé pendant la transition : lancer deux fois créerait
 * deux dossiers pour le même brief. La base l'interdit de toute façon, mais
 * mieux vaut que l'interface ne le propose pas.
 */
export function LancerProjet({ id }: { id: string }) {
  const [enCours, demarrer] = useTransition();

  return (
    <form
      action={(data) => demarrer(() => lancerProjet(data))}
      className="contents"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" enCours={enCours}>
        <Rocket /> Lancer le projet
      </Button>
    </form>
  );
}
