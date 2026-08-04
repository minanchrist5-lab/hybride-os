"use client";

import { useActionState, useState } from "react";
import { Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChampTexte, ChampSelect } from "@/components/ui/champ";
import { EtatVide } from "@/components/ui/states";
import { OBJECTIF_PUBLICITAIRE, PLATEFORME } from "@/lib/libelles";
import { formaterMontant } from "@/lib/utils";
import {
  enregistrerBudgetCalendrier,
  supprimerBudgetCalendrier,
  type EtatFormulaire,
} from "../../actions";

export type LigneBudget = {
  plateforme: string;
  objectif: string;
  budgetPrevu: number;
  budgetDepense: number | null;
  deltaReporte: number;
};

/**
 * Matrice budgétaire du mois, plateforme par objectif.
 *
 * Reproduit le bloc de pilotage en tête des plannings de l'agence : ce qui
 * est prévu par plateforme et par objectif, ce qui a été dépensé, et le
 * reliquat reporté du mois précédent.
 */
export function MatriceBudgets({
  calendarId,
  lignes,
  modifiable,
}: {
  calendarId: string;
  lignes: LigneBudget[];
  modifiable: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    enregistrerBudgetCalendrier,
    {},
  );
  const [ouvert, setOuvert] = useState(false);

  // Pivot : les objectifs réellement utilisés deviennent les colonnes.
  const objectifs = [...new Set(lignes.map((l) => l.objectif))].sort();
  const plateformes = [...new Set(lignes.map((l) => l.plateforme))].sort();

  const cellule = (plateforme: string, objectif: string) =>
    lignes.find((l) => l.plateforme === plateforme && l.objectif === objectif);

  const totalParObjectif = (objectif: string) =>
    lignes
      .filter((l) => l.objectif === objectif)
      .reduce((s, l) => s + l.budgetPrevu + l.deltaReporte, 0);

  const totalParPlateforme = (plateforme: string) =>
    lignes
      .filter((l) => l.plateforme === plateforme)
      .reduce((s, l) => s + l.budgetPrevu + l.deltaReporte, 0);

  const total = lignes.reduce((s, l) => s + l.budgetPrevu + l.deltaReporte, 0);

  return (
    <Card>
      <CardHeader
        titre="Enveloppes par plateforme et par objectif"
        sousTitre="Le reliquat reporté du mois précédent est compté dans l'enveloppe"
        action={
          modifiable ? (
            <Button
              variante="contour"
              taille="sm"
              onClick={() => setOuvert((o) => !o)}
            >
              {ouvert ? "Fermer" : "Poser une enveloppe"}
            </Button>
          ) : undefined
        }
      />
      <CardBody className="space-y-4">
        {lignes.length === 0 ? (
          <EtatVide
            icone={<Wallet className="size-5" />}
            titre="Aucune enveloppe posée"
            message="Déclarez le budget prévu par plateforme et par objectif pour suivre l'engagement du mois."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border-subtle text-left text-xs uppercase tracking-wide text-nuit-500">
                <tr>
                  <th className="py-2 pr-4">Plateforme</th>
                  {objectifs.map((objectif) => (
                    <th key={objectif} className="py-2 pr-4 text-right">
                      {OBJECTIF_PUBLICITAIRE[objectif] ?? objectif}
                    </th>
                  ))}
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {plateformes.map((plateforme) => (
                  <tr key={plateforme}>
                    <td className="py-2 pr-4 font-medium text-nuit-900">
                      {PLATEFORME[plateforme] ?? plateforme}
                    </td>
                    {objectifs.map((objectif) => {
                      const ligne = cellule(plateforme, objectif);
                      return (
                        <td
                          key={objectif}
                          className="py-2 pr-4 text-right tabular-nums text-nuit-700"
                        >
                          {ligne ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span>
                                {formaterMontant(
                                  ligne.budgetPrevu + ligne.deltaReporte,
                                )}
                                {ligne.deltaReporte > 0 && (
                                  <span className="ml-1 text-xs text-nuit-400">
                                    (dont {formaterMontant(ligne.deltaReporte)}{" "}
                                    reporté)
                                  </span>
                                )}
                              </span>
                              {modifiable && (
                                <form action={supprimerBudgetCalendrier}>
                                  <input
                                    type="hidden"
                                    name="calendarId"
                                    value={calendarId}
                                  />
                                  <input
                                    type="hidden"
                                    name="plateforme"
                                    value={plateforme}
                                  />
                                  <input
                                    type="hidden"
                                    name="objectif"
                                    value={objectif}
                                  />
                                  <button
                                    type="submit"
                                    aria-label="Retirer cette enveloppe"
                                    className="rounded p-1 text-nuit-300 hover:bg-alerte-50 hover:text-alerte-700"
                                  >
                                    <Trash2 className="size-3.5" aria-hidden />
                                  </button>
                                </form>
                              )}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2 text-right font-medium tabular-nums text-nuit-900">
                      {formaterMontant(totalParPlateforme(plateforme))}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-border-strong">
                <tr className="font-medium text-nuit-900">
                  <td className="py-2 pr-4">Total</td>
                  {objectifs.map((objectif) => (
                    <td
                      key={objectif}
                      className="py-2 pr-4 text-right tabular-nums"
                    >
                      {formaterMontant(totalParObjectif(objectif))}
                    </td>
                  ))}
                  <td className="py-2 text-right tabular-nums">
                    {formaterMontant(total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {ouvert && modifiable && (
          <form
            action={action}
            className="space-y-4 rounded-[--radius-control] border border-border-subtle bg-surface-muted p-4"
          >
            <input type="hidden" name="calendarId" value={calendarId} />

            <div className="grid gap-4 sm:grid-cols-2">
              <ChampSelect id="plateforme" label="Plateforme" obligatoire>
                {Object.entries(PLATEFORME).map(([valeur, libelle]) => (
                  <option key={valeur} value={valeur}>
                    {libelle}
                  </option>
                ))}
              </ChampSelect>

              <ChampSelect id="objectif" label="Objectif" obligatoire>
                {Object.entries(OBJECTIF_PUBLICITAIRE).map(
                  ([valeur, libelle]) => (
                    <option key={valeur} value={valeur}>
                      {libelle}
                    </option>
                  ),
                )}
              </ChampSelect>

              <ChampTexte
                id="budgetPrevu"
                label="Budget prévu"
                inputMode="numeric"
                placeholder="205000"
                aide="En francs CFA, sans décimale."
              />
              <ChampTexte
                id="deltaReporte"
                label="Reliquat reporté"
                inputMode="numeric"
                aide="Reste non dépensé du mois précédent."
              />
              <ChampTexte
                id="budgetDepense"
                label="Budget dépensé"
                inputMode="numeric"
                aide="À renseigner en fin de mois."
                className="sm:col-span-2"
              />
            </div>

            {etat.erreur && (
              <p role="alert" className="text-sm text-alerte-500">
                {etat.erreur}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" enCours={enCours}>
                Enregistrer l&apos;enveloppe
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
