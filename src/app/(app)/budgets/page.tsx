import Link from "next/link";
import { Calculator } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { filtreMarquesVisibles } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { calculerScenario } from "@/lib/finance";
import { formaterMontant } from "@/lib/utils";

export const metadata = { title: "Budgets et devis — Hybride OS" };
export const dynamic = "force-dynamic";

export default async function PageBudgets() {
  const acteur = await exigerActeur();
  exiger(acteur, "budget.creer");

  const voitMarges = acteur.permissions.has("budget.voir_marges");

  const projets = await prisma.project.findMany({
    where: {
      ...filtreMarquesVisibles(acteur),
      status: { notIn: ["ARCHIVE", "ANNULE"] },
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      code: true,
      name: true,
      brand: { select: { name: true } },
      budget: {
        select: {
          id: true,
          scenarios: {
            select: {
              niveau: true,
              lignes: {
                select: {
                  quantite: true,
                  coutUnitaire: true,
                  prixVente: true,
                  remiseCentiemes: true,
                  taxRate: { select: { tauxCentiemes: true } },
                },
              },
            },
          },
          devis: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { numero: true, statut: true, totalTTC: true },
          },
        },
      },
    },
  });

  const avecBudget = projets.filter((p) => p.budget);

  return (
    <Page
      titre="Budgets et devis"
      sousTitre={`${avecBudget.length} projet${avecBudget.length > 1 ? "s" : ""} chiffré${avecBudget.length > 1 ? "s" : ""} sur ${projets.length} actif${projets.length > 1 ? "s" : ""}`}
    >
      {projets.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Calculator className="size-5" />}
            titre="Aucun projet actif"
            message="Les budgets se rattachent à un projet."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-left text-xs uppercase tracking-wide text-nuit-500">
                <tr>
                  <th className="px-5 py-2.5">Projet</th>
                  <th className="px-5 py-2.5">Marque</th>
                  <th className="px-5 py-2.5 text-right">Recommandé (TTC)</th>
                  {voitMarges && (
                    <th className="px-5 py-2.5 text-right">Marge</th>
                  )}
                  <th className="px-5 py-2.5">Dernier devis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {projets.map((projet) => {
                  const recommande = projet.budget?.scenarios.find(
                    (s) => s.niveau === "RECOMMANDE",
                  );
                  const totaux = recommande
                    ? calculerScenario(
                        recommande.lignes.map((l) => ({
                          quantite: l.quantite,
                          coutUnitaire: l.coutUnitaire,
                          prixVente: l.prixVente,
                          remiseCentiemes: l.remiseCentiemes,
                          tauxTaxeCentiemes: l.taxRate?.tauxCentiemes ?? null,
                        })),
                      )
                    : null;
                  const devis = projet.budget?.devis[0];

                  return (
                    <tr key={projet.id} className="hover:bg-surface-muted">
                      <td className="px-5 py-2.5">
                        <Link
                          href={`/budgets/${projet.id}`}
                          className="font-medium text-nuit-900 hover:text-action-600"
                        >
                          {projet.name}
                        </Link>
                        <p className="text-xs text-nuit-500">{projet.code}</p>
                      </td>
                      <td className="px-5 py-2.5 text-nuit-600">
                        {projet.brand.name}
                      </td>
                      <td className="px-5 py-2.5 text-right tabular-nums text-nuit-900">
                        {totaux && totaux.nombreLignes > 0
                          ? formaterMontant(totaux.totalTTC)
                          : "—"}
                      </td>
                      {voitMarges && (
                        <td
                          className={
                            totaux && totaux.marge < 0
                              ? "px-5 py-2.5 text-right tabular-nums font-medium text-alerte-700"
                              : "px-5 py-2.5 text-right tabular-nums text-nuit-600"
                          }
                        >
                          {totaux && totaux.nombreLignes > 0
                            ? formaterMontant(totaux.marge)
                            : "—"}
                        </td>
                      )}
                      <td className="px-5 py-2.5">
                        {devis ? (
                          <span className="inline-flex items-center gap-2">
                            <Badge
                              ton={
                                devis.statut === "ACCEPTE"
                                  ? "succes"
                                  : devis.statut === "REFUSE"
                                    ? "alerte"
                                    : devis.statut === "ENVOYE"
                                      ? "info"
                                      : "attention"
                              }
                            >
                              {devis.numero}
                            </Badge>
                            <span className="text-xs text-nuit-500">
                              {formaterMontant(devis.totalTTC)}
                            </span>
                          </span>
                        ) : (
                          <span className="text-nuit-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!voitMarges && (
        <p className="mt-4 text-xs text-nuit-500">
          Les marges ne vous sont pas affichées : elles demandent la permission
          « Voir les coûts internes et les marges ».
        </p>
      )}
    </Page>
  );
}
