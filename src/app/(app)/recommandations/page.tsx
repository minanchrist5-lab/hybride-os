import Link from "next/link";
import { notFound } from "next/navigation";
import { Presentation, Sparkles } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { STATUT_RECOMMANDATION, tonStatut } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import { IA_CONFIGUREE } from "@/lib/claude";
import { NouvelleRecommandation } from "./nouvelle-recommandation";

export const metadata = { title: "Recommandations — Hybride OS" };

export default async function PageRecommandations() {
  const acteur = await exigerActeur();
  if (!acteur.permissions.has("recommandation.creer")) notFound();

  const voitTout = acteur.permissions.has("portefeuille.voir");
  const borneMarque = voitTout ? {} : { brandId: { in: [...acteur.brandIds] } };

  const [marques, briefs, recos] = await Promise.all([
    prisma.brand.findMany({
      where: {
        organizationId: acteur.organizationId,
        isActive: true,
        ...(voitTout ? {} : { id: { in: [...acteur.brandIds] } }),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.brief.findMany({
      where: {
        organizationId: acteur.organizationId,
        statut: "QUALIFIE",
        ...borneMarque,
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, titre: true, brandId: true },
    }),
    prisma.recommandation.findMany({
      where: { organizationId: acteur.organizationId, ...borneMarque },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        titre: true,
        statut: true,
        createdAt: true,
        brand: { select: { name: true } },
      },
    }),
  ]);

  return (
    <Page
      titre="Recommandations"
      sousTitre="Bâtissez une recommandation stratégique à partir d'un brief qualifié."
      action={
        <NouvelleRecommandation
          marques={marques}
          briefs={briefs}
          iaConfiguree={IA_CONFIGUREE}
        />
      }
    >
      {!IA_CONFIGUREE && (
        <Card className="mb-4 border-attention-500/40">
          <CardBody className="flex items-center gap-2 text-sm text-attention-700">
            <Sparkles className="size-4" />
            L&apos;assistant n&apos;est pas configuré (clé API absente) : la
            génération est indisponible.
          </CardBody>
        </Card>
      )}

      {recos.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Presentation className="size-5" />}
            titre="Aucune recommandation"
            message={
              marques.length === 0
                ? "Aucune marque ne vous est affectée pour le moment."
                : "Générez une première recommandation."
            }
            action={
              marques.length > 0 ? (
                <NouvelleRecommandation
                  marques={marques}
                  briefs={briefs}
                  iaConfiguree={IA_CONFIGUREE}
                />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {recos.map((reco) => (
            <Link
              key={reco.id}
              href={`/recommandations/${reco.id}`}
              className="block"
            >
              <Card className="transition-shadow hover:shadow-carte-active">
                <CardBody className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-nuit-900">
                      {reco.titre}
                    </p>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {reco.brand.name} · {formaterDate(reco.createdAt)}
                    </p>
                  </div>
                  <Badge ton={tonStatut(reco.statut)}>
                    {STATUT_RECOMMANDATION[reco.statut] ?? reco.statut}
                  </Badge>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Page>
  );
}
