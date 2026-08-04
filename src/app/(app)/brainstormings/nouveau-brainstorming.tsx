"use client";

import { useActionState, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampZone, ChampSelect } from "@/components/ui/champ";
import { animerBrainstorming, type EtatBrainstorming } from "./actions";

export function NouveauBrainstorming({
  marques,
  briefs,
  iaConfiguree,
}: {
  marques: { id: string; name: string }[];
  briefs: { id: string; titre: string; brandId: string }[];
  iaConfiguree: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [brandId, setBrandId] = useState("");
  const [etat, action, enCours] = useActionState<EtatBrainstorming, FormData>(
    animerBrainstorming,
    {},
  );

  if (marques.length === 0) return null;

  const briefsMarque = briefs.filter((b) => b.brandId === brandId);

  if (!ouvert) {
    return (
      <Button onClick={() => setOuvert(true)} disabled={!iaConfiguree}>
        <Sparkles /> Nouvelle séance
      </Button>
    );
  }

  return (
    <Card className="w-full sm:w-[32rem]">
      <CardHeader
        titre="Lancer un brainstorming"
        sousTitre="Posez le défi ; l'assistant cadre et propose des idées."
        action={
          <button
            type="button"
            onClick={() => setOuvert(false)}
            aria-label="Fermer"
            className="text-nuit-400 hover:text-nuit-900"
          >
            <X className="size-4" />
          </button>
        }
      />
      <CardBody>
        <form action={action} className="space-y-4">
          <ChampSelect
            id="brandId"
            label="Marque"
            obligatoire
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
          >
            <option value="" disabled>
              Choisir une marque…
            </option>
            {marques.map((marque) => (
              <option key={marque.id} value={marque.id}>
                {marque.name}
              </option>
            ))}
          </ChampSelect>

          <ChampSelect
            id="briefId"
            label="Brief lié"
            aide={
              brandId && briefsMarque.length === 0
                ? "Aucun brief qualifié pour cette marque — la séance partira du seul défi."
                : "Facultatif — un brief qualifié pour nourrir l'idéation."
            }
            defaultValue=""
            disabled={!brandId}
          >
            <option value="">— Aucun —</option>
            {briefsMarque.map((b) => (
              <option key={b.id} value={b.id}>
                {b.titre}
              </option>
            ))}
          </ChampSelect>

          <ChampTexte
            id="titre"
            label="Titre de la séance"
            obligatoire
            placeholder="ex. Idées d'activation lancement"
            maxLength={160}
          />

          <ChampZone
            id="sujet"
            label="Le défi à explorer"
            obligatoire
            rows={4}
            placeholder="Sur quoi veut-on des idées ? Décrivez le défi, la contrainte, l'occasion…"
          />

          <ChampZone
            id="consignes"
            label="Consignes"
            rows={2}
            placeholder="Contraintes, tabous, directions à privilégier… (facultatif)"
          />

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
          {enCours && (
            <p className="text-xs text-nuit-500">
              L&apos;assistant réfléchit aux idées — quelques secondes.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variante="contour"
              onClick={() => setOuvert(false)}
            >
              Annuler
            </Button>
            <Button type="submit" enCours={enCours}>
              <Sparkles /> Lancer
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
