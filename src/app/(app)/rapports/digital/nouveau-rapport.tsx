"use client";

import { useActionState } from "react";
import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { genererRapport, type EtatRapport } from "./actions";

/** Les douze derniers mois, du plus récent au plus ancien. */
function derniersMois(): { valeur: string; libelle: string }[] {
  const maintenant = new Date();
  const formateur = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(
      Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - i, 1),
    );
    return {
      valeur: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
      libelle: formateur.format(d),
    };
  });
}

export function NouveauRapport({
  marques,
}: {
  marques: { id: string; name: string }[];
}) {
  const [etat, action, enCours] = useActionState<EtatRapport, FormData>(
    genererRapport,
    {},
  );
  const mois = derniersMois();

  if (marques.length === 0) {
    return (
      <p className="text-sm text-nuit-500">
        Aucune marque dans votre portefeuille.
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <select
          name="brandId"
          aria-label="Marque"
          className="h-10 min-w-[10rem] flex-1 rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
        >
          {marques.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        <select
          name="mois"
          aria-label="Mois"
          defaultValue={mois[1]?.valeur ?? mois[0].valeur}
          className="h-10 min-w-[9rem] rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
        >
          {mois.map((m) => (
            <option key={m.valeur} value={m.valeur}>
              {m.libelle}
            </option>
          ))}
        </select>

        <Button type="submit" enCours={enCours}>
          <BarChart3 /> Produire le bilan
        </Button>
      </div>

      <p className="text-xs text-nuit-500">
        Régénérer un bilan existant met ses chiffres à jour et conserve le
        commentaire déjà écrit.
      </p>

      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}
    </form>
  );
}
