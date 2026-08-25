"use client";

import { useActionState, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { ChampTexte, ChampSelect } from "@/components/ui/champ";
import {
  calculerLigne,
  calculerScenario,
  formaterPourcentage,
} from "@/lib/finance";
import { formaterMontant } from "@/lib/utils";
import {
  changerStatutLigne,
  emettreDevis,
  enregistrerLigne,
  supprimerLigne,
  type EtatFormulaire,
} from "../actions";

const CATEGORIES: Record<string, string> = {
  HONORAIRES: "Honoraires",
  PRODUCTION: "Production",
  ACHAT_MEDIA: "Achat média",
  PRESTATAIRE: "Prestataire",
  DEPLACEMENT: "Déplacement",
  MATERIEL: "Matériel",
  IMPRESSION: "Impression",
  IMPREVUS: "Imprévus",
  AUTRE: "Autre",
};

const STATUTS: Record<string, string> = {
  PREVUE: "Prévue",
  ENGAGEE: "Engagée",
  FACTUREE: "Facturée",
  ANNULEE: "Annulée",
};

export type LigneAffichee = {
  id: string;
  categorie: string;
  description: string;
  quantite: number;
  unite: string;
  coutUnitaire: number;
  prixVente: number;
  remiseCentiemes: number;
  statut: string;
  fournisseur: string | null;
  taxeLabel: string | null;
  tauxTaxeCentiemes: number | null;
};

export function Scenario({
  scenario,
  taxes,
  fournisseurs,
  voitMarges,
  peutEmettre,
}: {
  scenario: {
    id: string;
    niveau: string;
    libelle: string;
    lignes: LigneAffichee[];
  };
  taxes: { id: string; label: string; tauxCentiemes: number; isDefault: boolean }[];
  fournisseurs: { id: string; name: string }[];
  voitMarges: boolean;
  peutEmettre: boolean;
}) {
  const [etatLigne, actionLigne, ajoutEnCours] = useActionState<
    EtatFormulaire,
    FormData
  >(enregistrerLigne, {});
  const [etatDevis, actionDevis, devisEnCours] = useActionState<
    EtatFormulaire,
    FormData
  >(emettreDevis, {});
  const [ouvert, setOuvert] = useState(false);

  const totaux = calculerScenario(
    scenario.lignes.map((l) => ({
      quantite: l.quantite,
      coutUnitaire: l.coutUnitaire,
      prixVente: l.prixVente,
      remiseCentiemes: l.remiseCentiemes,
      tauxTaxeCentiemes: l.tauxTaxeCentiemes,
    })),
  );

  return (
    <Card>
      <CardHeader
        titre={scenario.libelle}
        sousTitre={`${totaux.nombreLignes} ligne${totaux.nombreLignes > 1 ? "s" : ""} · ${formaterMontant(totaux.totalTTC)} TTC`}
        action={
          <div className="flex gap-2">
            <Button
              variante="contour"
              taille="sm"
              onClick={() => setOuvert((o) => !o)}
            >
              <Plus className="size-4" aria-hidden />
              {ouvert ? "Fermer" : "Ligne"}
            </Button>
            {peutEmettre && totaux.nombreLignes > 0 && (
              <form action={actionDevis} className="flex items-center gap-1.5">
                <input type="hidden" name="scenarioId" value={scenario.id} />
                <label className="flex items-center gap-1 rounded-control border border-border-subtle bg-surface px-2 py-1 text-xs text-nuit-500">
                  Honoraires
                  <input
                    type="number"
                    name="honoraires"
                    defaultValue="15"
                    min="0"
                    max="100"
                    step="0.5"
                    aria-label="Taux d'honoraires d'agence en pourcent"
                    className="w-12 bg-transparent text-right tabular-nums text-nuit-900 outline-none"
                  />
                  %
                </label>
                <Button type="submit" taille="sm" enCours={devisEnCours}>
                  <Send className="size-4" aria-hidden />
                  Devis
                </Button>
              </form>
            )}
          </div>
        }
      />
      <CardBody className="space-y-4 p-0">
        {scenario.lignes.length === 0 ? (
          <EtatVide
            titre="Scénario vide"
            message="Ajoutez les lignes qui composent cette offre."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-left text-xs uppercase tracking-wide text-nuit-500">
                <tr>
                  <th className="px-5 py-2">Description</th>
                  <th className="px-3 py-2 text-right">Qté</th>
                  {voitMarges && (
                    <th className="px-3 py-2 text-right">Coût u.</th>
                  )}
                  <th className="px-3 py-2 text-right">P. vente u.</th>
                  <th className="px-3 py-2 text-right">Remise</th>
                  <th className="px-3 py-2 text-right">Total HT</th>
                  {voitMarges && (
                    <th className="px-3 py-2 text-right">Marge</th>
                  )}
                  <th className="px-3 py-2">Statut</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {scenario.lignes.map((ligne) => {
                  const t = calculerLigne({
                    quantite: ligne.quantite,
                    coutUnitaire: ligne.coutUnitaire,
                    prixVente: ligne.prixVente,
                    remiseCentiemes: ligne.remiseCentiemes,
                    tauxTaxeCentiemes: ligne.tauxTaxeCentiemes,
                  });
                  return (
                    <tr key={ligne.id} className="align-top">
                      <td className="px-5 py-2">
                        <p className="text-nuit-900">{ligne.description}</p>
                        <p className="text-xs text-nuit-500">
                          {CATEGORIES[ligne.categorie] ?? ligne.categorie}
                          {ligne.fournisseur && ` · ${ligne.fournisseur}`}
                          {ligne.taxeLabel && ` · ${ligne.taxeLabel}`}
                        </p>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-nuit-600">
                        {ligne.quantite}
                        <span className="ml-1 text-xs text-nuit-400">
                          {ligne.unite}
                        </span>
                      </td>
                      {voitMarges && (
                        <td className="px-3 py-2 text-right tabular-nums text-nuit-600">
                          {formaterMontant(ligne.coutUnitaire)}
                        </td>
                      )}
                      <td className="px-3 py-2 text-right tabular-nums text-nuit-700">
                        {formaterMontant(ligne.prixVente)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-nuit-500">
                        {ligne.remiseCentiemes > 0
                          ? formaterPourcentage(ligne.remiseCentiemes)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium text-nuit-900">
                        {formaterMontant(t.venteNette)}
                      </td>
                      {voitMarges && (
                        <td
                          className={
                            t.marge < 0
                              ? "px-3 py-2 text-right tabular-nums font-medium text-alerte-700"
                              : "px-3 py-2 text-right tabular-nums text-nuit-600"
                          }
                        >
                          {formaterMontant(t.marge)}
                        </td>
                      )}
                      <td className="px-3 py-2">
                        <form action={changerStatutLigne}>
                          <input type="hidden" name="id" value={ligne.id} />
                          <select
                            name="statut"
                            defaultValue={ligne.statut}
                            onChange={(e) => e.currentTarget.form?.requestSubmit()}
                            className="rounded border border-border-subtle bg-surface px-1.5 py-1 text-xs text-nuit-700"
                          >
                            {Object.entries(STATUTS).map(([v, l]) => (
                              <option key={v} value={v}>
                                {l}
                              </option>
                            ))}
                          </select>
                        </form>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <form
                          action={supprimerLigne}
                          onSubmit={(e) => {
                            if (
                              !window.confirm(
                                "Supprimer cette ligne ? Cette action est définitive.",
                              )
                            )
                              e.preventDefault();
                          }}
                        >
                          <input type="hidden" name="id" value={ligne.id} />
                          <button
                            type="submit"
                            aria-label="Supprimer la ligne"
                            className="rounded p-1 text-nuit-300 hover:bg-alerte-50 hover:text-alerte-700"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-border-strong bg-surface-muted">
                <tr className="font-medium text-nuit-900">
                  <td className="px-5 py-2" colSpan={voitMarges ? 5 : 4}>
                    Total
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formaterMontant(totaux.venteNette)}
                  </td>
                  {voitMarges && (
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formaterMontant(totaux.marge)}
                      <span className="ml-1 text-xs font-normal text-nuit-500">
                        {formaterPourcentage(totaux.tauxMargeCentiemes)}
                      </span>
                    </td>
                  )}
                  <td colSpan={2} className="px-3 py-2 text-right text-xs text-nuit-500">
                    {formaterMontant(totaux.totalTTC)} TTC
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {etatDevis.erreur && (
          <p role="alert" className="px-5 text-sm text-alerte-500">
            {etatDevis.erreur}
          </p>
        )}
        {etatDevis.message && (
          <p className="px-5 text-sm text-succes-700">{etatDevis.message}</p>
        )}

        {ouvert && (
          <form
            action={actionLigne}
            className="space-y-4 border-t border-border-subtle bg-surface-muted p-5"
          >
            <input type="hidden" name="scenarioId" value={scenario.id} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ChampSelect id="categorie" label="Catégorie" obligatoire>
                {Object.entries(CATEGORIES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </ChampSelect>
              <ChampTexte
                id="code"
                label="Code"
                aide="Colonne CODE du devis, ex. CREA. Sinon dérivé de la catégorie."
              />
              <ChampTexte
                id="description"
                label="Description"
                obligatoire
                className="lg:col-span-2"
              />
              <ChampTexte
                id="quantite"
                label="Quantité"
                inputMode="numeric"
                defaultValue="1"
              />
              <ChampTexte id="unite" label="Unité" defaultValue="forfait" />
              <ChampTexte
                id="coutUnitaire"
                label="Coût unitaire"
                inputMode="numeric"
                aide="Ce que l'agence paie."
              />
              <ChampTexte
                id="prixVente"
                label="Prix de vente unitaire"
                inputMode="numeric"
                aide="Ce que le client paie."
              />
              <ChampTexte
                id="remise"
                label="Remise"
                inputMode="decimal"
                aide="En pourcentage, ex. 7,5"
              />
              <ChampSelect id="taxRateId" label="Taxe">
                <option value="">— Aucune —</option>
                {taxes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </ChampSelect>
              <ChampSelect id="supplierId" label="Fournisseur">
                <option value="">— Aucun —</option>
                {fournisseurs.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </ChampSelect>
            </div>

            {etatLigne.erreur && (
              <p role="alert" className="text-sm text-alerte-500">
                {etatLigne.erreur}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" enCours={ajoutEnCours}>
                Ajouter la ligne
              </Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
