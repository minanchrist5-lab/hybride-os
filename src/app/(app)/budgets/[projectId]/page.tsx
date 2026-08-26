import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calculator } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { calculerScenario, formaterPourcentage } from "@/lib/finance";
import { formaterMontant } from "@/lib/utils";
import { creerBudget } from "../actions";
import { Scenario } from "./scenario";
import { ListeDevis } from "./devis";

export const dynamic = "force-dynamic";

const LIBELLE_NIVEAU: Record<string, string> = {
  ESSENTIEL: "Essentiel",
  RECOMMANDE: "Recommandé",
  PREMIUM: "Premium",
};

export default async function PageBudget({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const acteur = await exigerActeur();
  exiger(acteur, "budget.creer");

  const projet = await prisma.project.findFirst({
    where: { id: projectId, organizationId: acteur.organizationId },
    select: {
      id: true,
      code: true,
      name: true,
      brandId: true,
      brand: { select: { name: true } },
    },
  });
  if (!projet || !peutVoirMarque(acteur, projet.brandId)) notFound();

  const voitMarges = peut(acteur, "budget.voir_marges", {
    brandId: projet.brandId,
  });
  const peutEmettre = peut(acteur, "devis.creer", { brandId: projet.brandId });
  const peutValider = peut(acteur, "devis.valider", { brandId: projet.brandId });

  const budget = await prisma.budget.findUnique({
    where: { projectId },
    select: {
      id: true,
      scenarios: {
        orderBy: { niveau: "asc" },
        select: {
          id: true,
          niveau: true,
          name: true,
          lignes: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              categorie: true,
              description: true,
              quantite: true,
              unite: true,
              coutUnitaire: true,
              prixVente: true,
              remiseCentiemes: true,
              statut: true,
              supplier: { select: { name: true } },
              taxRate: { select: { label: true, tauxCentiemes: true } },
            },
          },
        },
      },
      devis: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          numero: true,
          version: true,
          statut: true,
          objet: true,
          totalHT: true,
          totalTaxes: true,
          totalTTC: true,
          createdAt: true,
        },
      },
    },
  });

  const [taxes, fournisseurs] = await Promise.all([
    prisma.taxRate.findMany({
      where: { organizationId: acteur.organizationId, isActive: true },
      orderBy: { label: "asc" },
      select: { id: true, label: true, tauxCentiemes: true, isDefault: true },
    }),
    prisma.supplier.findMany({
      where: { organizationId: acteur.organizationId, isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <Page
      titre="Budget"
      sousTitre={`${projet.brand.name} · ${projet.code} · ${projet.name}`}
    >
      <Link
        href="/budgets"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Tous les budgets
      </Link>

      {!budget ? (
        <Card>
          <EtatVide
            icone={<Calculator className="size-5" />}
            titre="Aucun budget"
            message="Créez le budget de ce projet : ses trois scénarios seront posés d'emblée."
            action={
              <form action={creerBudget}>
                <input type="hidden" name="projectId" value={projet.id} />
                <Button type="submit">Créer le budget</Button>
              </form>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Comparatif des trois scénarios ---------------------------- */}
          <Card>
            <CardHeader
              titre="Comparatif"
              sousTitre="Le client choisit entre des périmètres, pas entre des remises."
            />
            <CardBody className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border-subtle bg-surface-muted text-left text-xs uppercase tracking-wide text-nuit-500">
                    <tr>
                      <th className="px-5 py-2.5">Scénario</th>
                      <th className="px-5 py-2.5 text-right">Lignes</th>
                      {voitMarges && (
                        <th className="px-5 py-2.5 text-right">Coût</th>
                      )}
                      <th className="px-5 py-2.5 text-right">HT</th>
                      <th className="px-5 py-2.5 text-right">Taxes</th>
                      <th className="px-5 py-2.5 text-right">TTC</th>
                      {voitMarges && (
                        <th className="px-5 py-2.5 text-right">Marge</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {budget.scenarios.map((scenario) => {
                      const t = calculerScenario(
                        scenario.lignes.map((l) => ({
                          quantite: l.quantite,
                          coutUnitaire: l.coutUnitaire,
                          prixVente: l.prixVente,
                          remiseCentiemes: l.remiseCentiemes,
                          tauxTaxeCentiemes: l.taxRate?.tauxCentiemes ?? null,
                        })),
                      );
                      return (
                        <tr key={scenario.id}>
                          <td className="px-5 py-2.5 font-medium text-nuit-900">
                            {LIBELLE_NIVEAU[scenario.niveau] ?? scenario.name}
                          </td>
                          <td className="px-5 py-2.5 text-right tabular-nums text-nuit-600">
                            {t.nombreLignes}
                          </td>
                          {voitMarges && (
                            <td className="px-5 py-2.5 text-right tabular-nums text-nuit-600">
                              {formaterMontant(t.coutTotal)}
                            </td>
                          )}
                          <td className="px-5 py-2.5 text-right tabular-nums text-nuit-700">
                            {formaterMontant(t.venteNette)}
                          </td>
                          <td className="px-5 py-2.5 text-right tabular-nums text-nuit-500">
                            {formaterMontant(t.taxes)}
                          </td>
                          <td className="px-5 py-2.5 text-right tabular-nums font-medium text-nuit-900">
                            {formaterMontant(t.totalTTC)}
                          </td>
                          {voitMarges && (
                            <td
                              className={
                                t.marge < 0
                                  ? "px-5 py-2.5 text-right tabular-nums font-medium text-alerte-700"
                                  : "px-5 py-2.5 text-right tabular-nums text-succes-700"
                              }
                            >
                              {formaterMontant(t.marge)}
                              <span className="ml-1 text-xs text-nuit-500">
                                {formaterPourcentage(t.tauxMargeCentiemes)}
                              </span>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>

          {budget.scenarios.map((scenario) => (
            <Scenario
              key={scenario.id}
              scenario={{
                id: scenario.id,
                niveau: scenario.niveau,
                libelle: LIBELLE_NIVEAU[scenario.niveau] ?? scenario.name,
                lignes: scenario.lignes.map((l) => ({
                  id: l.id,
                  categorie: l.categorie,
                  description: l.description,
                  quantite: l.quantite,
                  unite: l.unite,
                  coutUnitaire: l.coutUnitaire,
                  prixVente: l.prixVente,
                  remiseCentiemes: l.remiseCentiemes,
                  statut: l.statut,
                  fournisseur: l.supplier?.name ?? null,
                  taxeLabel: l.taxRate?.label ?? null,
                  tauxTaxeCentiemes: l.taxRate?.tauxCentiemes ?? null,
                })),
              }}
              taxes={taxes}
              fournisseurs={fournisseurs}
              voitMarges={voitMarges}
              peutEmettre={peutEmettre}
            />
          ))}

          <ListeDevis
            devis={budget.devis}
            peutValider={peutValider}
            peutModifier={peutEmettre}
          />
        </div>
      )}
    </Page>
  );
}
