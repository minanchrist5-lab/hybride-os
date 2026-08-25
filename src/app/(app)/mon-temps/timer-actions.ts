"use client";

import { arreter } from "@/lib/minuteur";
import { enregistrerTemps, enregistrerTempsTache } from "./actions";

/**
 * Arrête le minuteur global et enregistre le temps mesuré au bon endroit :
 * une activité libre ou une tâche d'agence. Point unique appelé aussi bien
 * par la carte que par le mini-lecteur flottant, pour n'avoir qu'un chemin.
 */
export async function stopperEtEnregistrer(): Promise<void> {
  const r = arreter();
  if (!r || r.secondes <= 0) return;
  const data = new FormData();
  data.set("secondes", String(r.secondes));
  if (r.genre === "activite") {
    data.set("activiteId", r.id);
    await enregistrerTemps(data);
  } else {
    data.set("taskId", r.id);
    await enregistrerTempsTache(data);
  }
}
