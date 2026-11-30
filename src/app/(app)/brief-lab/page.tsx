import Link from "next/link";
import { notFound } from "next/navigation";
import { FileSearch, Sparkles } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { STATUT_BRIEF, tonStatut } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import { IA_CONFIGUREE } from "@/lib/claude";
import { NouveauBrief } from "./nouveau-brief";

export const metadata = { title: "Brief Lab — Hybride OS" };

export default async function PageBriefLab() {
  const acteur = await exigerActeur();
  if (!acteur.permissions.has("brief.creer")) notFound();

  const voitTout = acteur.permissions.has("portefeuille.voir");
  const borneMarque = voitTout
    ? {}
    : { brandId: { in: [...acteur.brandIds] } };

  const [marques, briefs] = await Promise.all([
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
      titre="Brief Lab"
      sousTitre="Qualifiez un brief client avec l'assistant avant de vous engager."
      action={<NouveauBrief marques={marques} iaConfiguree={IA_CONFIGUREE} />}
    >
      {!IA_CONFIGUREE && (
        <Card className="mb-4 border-attention-500/40">
          <CardBody className="flex items-center gap-2 text-sm text-attention-700">
            <Sparkles className="size-4" />
            L&apos;assistant n&apos;est pas configuré (clé API absente) : la
            qualification automatique est indisponible.
          </CardBody>
        </Card>
      )}

      {briefs.length === 0 ? (
        <Card>
          <EtatVide
            icone={<FileSearch className="size-5" />}
            titre="Aucun brief"
            message={
              marques.length === 0
                ? "Aucune marque ne vous est affectée pour le moment."
                : "Collez un premier brief pour le faire qualifier."
            }
            action={
              marques.length > 0 ? (
                <NouveauBrief marques={marques} iaConfiguree={IA_CONFIGUREE} />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {briefs.map((brief) => (
            <Link key={brief.id} href={`/brief-lab/${brief.id}`} className="block">
              <Card className="transition-shadow hover:shadow-carte-active">
                <CardBody className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-nuit-900">
                      {brief.titre}
                    </p>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {brief.brand.name} · {formaterDate(brief.createdAt)}
                    </p>
                  </div>
                  <Badge ton={tonStatut(brief.statut)}>
                    {STATUT_BRIEF[brief.statut] ?? brief.statut}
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
