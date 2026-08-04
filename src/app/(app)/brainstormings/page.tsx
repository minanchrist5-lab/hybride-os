import Link from "next/link";
import { notFound } from "next/navigation";
import { Lightbulb, Sparkles } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { formaterDate } from "@/lib/utils";
import { IA_CONFIGUREE } from "@/lib/claude";
import { NouveauBrainstorming } from "./nouveau-brainstorming";

export const metadata = { title: "Brainstormings — Hybride OS" };

export default async function PageBrainstormings() {
  const acteur = await exigerActeur();
  if (!acteur.permissions.has("brainstorm.animer")) notFound();

  const voitTout = acteur.permissions.has("portefeuille.voir");
  const borneMarque = voitTout ? {} : { brandId: { in: [...acteur.brandIds] } };

  const [marques, briefs, seances] = await Promise.all([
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
    prisma.brainstorming.findMany({
      where: { organizationId: acteur.organizationId, ...borneMarque },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        titre: true,
        createdAt: true,
        brand: { select: { name: true } },
      },
    }),
  ]);

  return (
    <Page
      titre="Brainstormings"
      sousTitre="Posez un défi, l'assistant lance la salve d'idées."
      action={
        <NouveauBrainstorming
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
            L&apos;assistant n&apos;est pas configuré (clé API absente) :
            l&apos;idéation est indisponible.
          </CardBody>
        </Card>
      )}

      {seances.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Lightbulb className="size-5" />}
            titre="Aucune séance"
            message={
              marques.length === 0
                ? "Aucune marque ne vous est affectée pour le moment."
                : "Lancez une première séance d'idéation."
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {seances.map((seance) => (
            <Link
              key={seance.id}
              href={`/brainstormings/${seance.id}`}
              className="block"
            >
              <Card className="transition-shadow hover:shadow-[--shadow-carte-active]">
                <CardBody className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-nuit-900">
                      {seance.titre}
                    </p>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {seance.brand.name} · {formaterDate(seance.createdAt)}
                    </p>
                  </div>
                  <Badge ton="info">Idées</Badge>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Page>
  );
}
