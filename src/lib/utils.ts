import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Fusionne des classes Tailwind en laissant la dernière l'emporter. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const FORMATEUR_MONNAIE = new Intl.NumberFormat("fr-CI", {
  style: "currency",
  currency: "XOF",
  maximumFractionDigits: 0,
});

/** Montant en francs CFA, sans décimales (le XOF n'en utilise pas). */
export function formaterMontant(valeur: number, devise = "XOF") {
  if (devise === "XOF") return FORMATEUR_MONNAIE.format(valeur);
  return new Intl.NumberFormat("fr-CI", {
    style: "currency",
    currency: devise,
  }).format(valeur);
}

/** Durée stockée en minutes, affichée en heures et minutes. */
export function formaterDuree(minutes: number | null | undefined) {
  if (!minutes || minutes <= 0) return "—";
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  if (heures === 0) return `${reste} min`;
  if (reste === 0) return `${heures} h`;
  return `${heures} h ${String(reste).padStart(2, "0")}`;
}

const FORMATEUR_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Abidjan",
});

export function formaterDate(date: Date | string | null | undefined) {
  if (!date) return "—";
  return FORMATEUR_DATE.format(new Date(date));
}

/**
 * Écart en jours par rapport à aujourd'hui. Négatif = en retard.
 * Sert aux badges d'échéance et au repérage des projets à risque.
 */
export function joursRestants(date: Date | string | null | undefined) {
  if (!date) return null;
  const cible = new Date(date);
  const aujourdhui = new Date();
  cible.setHours(0, 0, 0, 0);
  aujourdhui.setHours(0, 0, 0, 0);
  return Math.round((cible.getTime() - aujourdhui.getTime()) / 86_400_000);
}
