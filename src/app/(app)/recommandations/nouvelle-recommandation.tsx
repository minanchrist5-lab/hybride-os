"use client";

import { useActionState, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampZone, ChampSelect } from "@/components/ui/champ";
import { genererRecommandation, type EtatRecommandation } from "./actions";

export function NouvelleRecommandation({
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
  const [etat, action, enCours] = useActionState<EtatRecommandation, FormData>(
    genererRecommandation,
    {},
  );

  if (marques.length === 0) return null;

  // Les briefs proposés suivent la marque choisie.
  const briefsMarque = briefs.filter((b) => b.brandId === brandId);

  if (!ouvert) {
    return (
      <Button onClick={() => setOuvert(true)} disabled={!iaConfiguree}>
        <Sparkles /> Nouvelle recommandation
      </Button>
    );
  }

  return (
    <Card className="w-full sm:w-[32rem]">
      <CardHeader
        titre="Générer une recommandation"
        sousTitre="Partez d'un brief qualifié et laissez l'assistant proposer une stratégie."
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
            label="Brief de départ"
            aide={
              brandId && briefsMarque.length === 0
                ? "Aucun brief qualifié pour cette marque — la reco partira des seules consignes."
                : "Facultatif — le brief qualifié qui nourrit la recommandation."
            }
            defaultValue=""
            disabled={!brandId}
          >
            <option value="">— Sans brief —</option>
            {briefsMarque.map((b) => (
              <option key={b.id} value={b.id}>
                {b.titre}
              </option>
            ))}
          </ChampSelect>

          <ChampTexte
            id="titre"
            label="Titre de la recommandation"
            obligatoire
            placeholder="ex. Stratégie rentrée 2026"
            maxLength={160}
          />

          <ChampZone
            id="consignes"
            label="Consignes"
            rows={3}
            placeholder="Orientations, contraintes, éléments à intégrer… (facultatif)"
          />

          {etat.erreur && (
            <p role="alert" className="text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
          {enCours && (
            <p className="text-xs text-nuit-500">
              L&apos;assistant construit la recommandation — cela prend un moment.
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
              <Sparkles /> Générer
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
