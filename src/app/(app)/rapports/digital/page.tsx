import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NouveauRapport } from "./nouveau-rapport";

export const metadata = { title: "Rapports digitaux — Hybride OS" };
export const dynamic = "force-dynamic";

const TON: Record<string, "neutre" | "attention" | "succes"> = {
  BROUILLON: "attention",
  VALIDE: "neutre",
  ENVOYE: "succes",
};

const LIBELLE: Record<string, string> = {
  BROUILLON: "Brouillon",
  VALIDE: "Validé",
  ENVOYE: "Envoyé au client",
};

function moisEnFrancais(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Bilans mensuels de réseaux sociaux.
 *
 * Le livrable récurrent du community management : un bilan par marque et par
 * mois, à présenter au client. Il n'existait nulle part dans l'application
 * alors qu'il figure chaque mois dans le planning de l'agence.
 */
export default async function PageRapportsDigitaux() {
  const acteur = await exigerActeur();
  const toutVoir = peut(acteur, "portefeuille.voir");

  const marques = await prisma.brand.findMany({
    where: toutVoir
      ? { organizationId: acteur.organizationId, isActive: true }
      : { id: { in: [...acteur.brandIds] }, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  const rapports = await prisma.rapportDigital.findMany({
    where: toutVoir
      ? { organizationId: acteur.organizationId }
      : { brandId: { in: [...acteur.brandIds] } },
    orderBy: [{ mois: "desc" }, { createdAt: "desc" }],
    take: 60,
    select: {
      id: true,
      mois: true,
      statut: true,
      chiffres: true,
      brand: { select: { name: true } },
    },
  });

  const peutProduire = marques.some((m) =>
    peut(acteur, "editorial.produire", { brandId: m.id }),
  );

  return (
    <Page
      titre="Rapports digitaux"
      sousTitre="Le bilan mensuel de chaque marque, à présenter au client."
    >
      <Link
        href="/rapports"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden /> Rapports internes
      </Link>

      {peutProduire && (
        <Card className="mb-5">
          <CardHeader
            titre="Produire un bilan"
            sousTitre="Les chiffres sont agrégés depuis le calendrier éditorial. Le commentaire est proposé, puis vous le réécrivez."
          />
          <CardBody>
            <NouveauRapport marques={marques} />
          </CardBody>
        </Card>
      )}

      {rapports.length === 0 ? (
        <p className="text-sm text-nuit-500">
          Aucun bilan pour l&apos;instant. Il faut des publications marquées
          « Publiée » dans un calendrier, avec leurs chiffres saisis.
        </p>
      ) : (
        <ul className="space-y-2">
          {rapports.map((r) => {
            const c = r.chiffres as {
              publications?: number;
              portee?: number;
              tauxEngagementCentiemes?: number;
              lacunes?: string[];
            };
            return (
              <li key={r.id}>
                <Link
                  href={`/rapports/digital/${r.id}`}
                  className="block rounded-[--radius-control] border border-border-strong p-3 transition-colors hover:border-action-500"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-nuit-900">
                      {r.brand.name} — {moisEnFrancais(r.mois)}
                    </p>
                    <Badge ton={TON[r.statut] ?? "neutre"}>
                      {LIBELLE[r.statut] ?? r.statut}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-nuit-500">
                    {c.publications ?? 0} publication(s) · portée{" "}
                    {(c.portee ?? 0).toLocaleString("fr-FR")} · engagement{" "}
                    {((c.tauxEngagementCentiemes ?? 0) / 100).toFixed(2)} %
                    {c.lacunes && c.lacunes.length > 0
                      ? ` · ${c.lacunes.length} lacune(s) signalée(s)`
                      : ""}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
