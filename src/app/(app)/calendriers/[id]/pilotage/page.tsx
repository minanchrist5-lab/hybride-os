import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formaterMois } from "@/lib/editorial";
import { formaterMontant } from "@/lib/utils";
import { OBJECTIF_PUBLICITAIRE, PLATEFORME } from "@/lib/libelles";
import { MatriceBudgets } from "./matrice";

export const metadata = { title: "Pilotage budgétaire — Hybride OS" };

export default async function PagePilotage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const calendrier = await prisma.editorialCalendar.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      name: true,
      mois: true,
      brandId: true,
      brand: { select: { name: true } },
      budgets: {
        orderBy: [{ plateforme: "asc" }, { objectif: "asc" }],
        select: {
          plateforme: true,
          objectif: true,
          budgetPrevu: true,
          budgetDepense: true,
          deltaReporte: true,
        },
      },
    },
  });

  if (!calendrier || !peutVoirMarque(acteur, calendrier.brandId)) notFound();

  const peutProduire = peut(acteur, "editorial.produire", {
    brandId: calendrier.brandId,
  });

  // Ce qui est réellement engagé : la somme des achats posés sur les
  // publications du mois, à comparer à l'enveloppe prévue.
  const engage = await prisma.postMedia.groupBy({
    by: ["plateforme"],
    where: { post: { calendarId: calendrier.id } },
    _sum: { budgetPrevu: true, budgetDepense: true },
    _count: { _all: true },
  });

  const publicationsParPlateforme = await prisma.post.groupBy({
    by: ["plateforme"],
    where: { calendarId: calendrier.id },
    _count: { _all: true },
  });

  const engageParPlateforme = new Map<string, { prevu: number; depense: number; lignes: number }>(
    engage.map((e) => [
      e.plateforme,
      {
        prevu: e._sum.budgetPrevu ?? 0,
        depense: e._sum.budgetDepense ?? 0,
        lignes: e._count._all,
      },
    ]),
  );
  const postsParPlateforme = new Map<string, number>(
    publicationsParPlateforme.map((p) => [p.plateforme, p._count._all]),
  );

  // Enveloppes prévues, agrégées par plateforme.
  const enveloppeParPlateforme = new Map<string, number>();
  for (const budget of calendrier.budgets) {
    enveloppeParPlateforme.set(
      budget.plateforme,
      (enveloppeParPlateforme.get(budget.plateforme) ?? 0) +
        budget.budgetPrevu +
        budget.deltaReporte,
    );
  }

  // Les clés viennent de trois sources typées différemment ; on les ramène
  // à des chaînes, les libellés étant de toute façon indexés par chaîne.
  const plateformes = [
    ...new Set<string>([
      ...enveloppeParPlateforme.keys(),
      ...engageParPlateforme.keys(),
      ...postsParPlateforme.keys(),
    ]),
  ].sort();

  const totalEnveloppe = [...enveloppeParPlateforme.values()].reduce(
    (a, b) => a + b,
    0,
  );
  const totalEngage = [...engageParPlateforme.values()].reduce(
    (a, b) => a + b.prevu,
    0,
  );

  return (
    <Page
      titre="Pilotage budgétaire"
      sousTitre={`${calendrier.brand.name} · ${formaterMois(calendrier.mois)}`}
    >
      <Link
        href={`/calendriers/${calendrier.id}`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Retour au calendrier
      </Link>

      {/* Enveloppe prévue face à ce qui est réellement engagé ---------- */}
      <Card className="mb-5">
        <CardHeader
          titre="Enveloppe et engagement"
          sousTitre="Ce qui est budgété face à ce qui est réellement posé sur les publications"
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted text-left text-xs uppercase tracking-wide text-nuit-500">
                <tr>
                  <th className="px-5 py-2.5">Plateforme</th>
                  <th className="px-5 py-2.5 text-right">Publications</th>
                  <th className="px-5 py-2.5 text-right">Enveloppe prévue</th>
                  <th className="px-5 py-2.5 text-right">Engagé</th>
                  <th className="px-5 py-2.5 text-right">Reste à engager</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {plateformes.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-6 text-center text-sm text-nuit-500"
                    >
                      Aucune enveloppe ni achat pour ce mois.
                    </td>
                  </tr>
                ) : (
                  plateformes.map((plateforme) => {
                    const enveloppe = enveloppeParPlateforme.get(plateforme) ?? 0;
                    const donnees = engageParPlateforme.get(plateforme);
                    const engageMontant = donnees?.prevu ?? 0;
                    const reste = enveloppe - engageMontant;
                    return (
                      <tr key={plateforme}>
                        <td className="px-5 py-2.5 font-medium text-nuit-900">
                          {PLATEFORME[plateforme] ?? plateforme}
                        </td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-nuit-600">
                          {postsParPlateforme.get(plateforme) ?? 0}
                        </td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-nuit-900">
                          {enveloppe > 0 ? formaterMontant(enveloppe) : "—"}
                        </td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-nuit-600">
                          {engageMontant > 0
                            ? formaterMontant(engageMontant)
                            : "—"}
                        </td>
                        <td
                          className={
                            reste < 0
                              ? "px-5 py-2.5 text-right tabular-nums font-medium text-alerte-700"
                              : "px-5 py-2.5 text-right tabular-nums text-nuit-600"
                          }
                        >
                          {enveloppe === 0 && engageMontant === 0
                            ? "—"
                            : reste < 0
                              ? `dépassement de ${formaterMontant(-reste)}`
                              : formaterMontant(reste)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {plateformes.length > 0 && (
                <tfoot className="border-t border-border-strong bg-surface-muted">
                  <tr className="font-medium text-nuit-900">
                    <td className="px-5 py-2.5" colSpan={2}>
                      Total
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums">
                      {formaterMontant(totalEnveloppe)}
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums">
                      {formaterMontant(totalEngage)}
                    </td>
                    <td
                      className={
                        totalEnveloppe - totalEngage < 0
                          ? "px-5 py-2.5 text-right tabular-nums text-alerte-700"
                          : "px-5 py-2.5 text-right tabular-nums"
                      }
                    >
                      {formaterMontant(totalEnveloppe - totalEngage)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </CardBody>
      </Card>

      <MatriceBudgets
        calendarId={calendrier.id}
        lignes={calendrier.budgets}
        modifiable={peutProduire}
      />

      <p className="mt-4 text-xs text-nuit-500">
        « Engagé » additionne les budgets posés sur les publications du mois.
        Un reste négatif signale que les achats dépassent l&apos;enveloppe
        déclarée — le reliquat du mois précédent est compté dans
        l&apos;enveloppe.
      </p>
    </Page>
  );
}

export const dynamic = "force-dynamic";
