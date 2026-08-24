import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { Territoire } from "./territoire";
import { NouveauTerritoire } from "./nouveau-territoire";

export const dynamic = "force-dynamic";

export default async function PageDirectionArtistique({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const da = await prisma.artDirection.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      titre: true,
      statut: true,
      brandId: true,
      territoireRetenuId: true,
      project: {
        select: { name: true, code: true, brand: { select: { name: true } } },
      },
      territoires: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          nom: true,
          intention: true,
          motsCles: true,
          palette: true,
          typographies: true,
          principesComposition: true,
          reglesDeclinaison: true,
          checklistCoherence: true,
          prompts: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              outil: true,
              prompt: true,
              promptNegatif: true,
              ratio: true,
              note: true,
            },
          },
          references: {
            orderBy: { position: "asc" },
            select: { id: true, url: true, assetId: true, legende: true },
          },
        },
      },
    },
  });
  if (!da || !peutVoirMarque(acteur, da.brandId)) notFound();

  const modifiable = peut(acteur, "creation.produire", { brandId: da.brandId });

  return (
    <Page
      titre={da.titre}
      sousTitre={`${da.project.brand.name} · ${da.project.code} · ${da.project.name}`}
    >
      <Link
        href="/creation"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Toutes les créations
      </Link>

      {da.territoireRetenuId && (
        <Card className="mb-5 border-succes-500/30 bg-succes-50">
          <CardBody>
            <p className="text-sm font-medium text-succes-700">
              Un territoire a été retenu —{" "}
              {da.territoires.find((t) => t.id === da.territoireRetenuId)?.nom}
            </p>
            <p className="mt-1 text-sm text-nuit-600">
              Les autres restent consultables : une piste écartée éclaire la
              piste choisie.
            </p>
          </CardBody>
        </Card>
      )}

      <div className="space-y-5">
        {da.territoires.length === 0 ? (
          <Card>
            <EtatVide
              titre="Aucun territoire"
              message="Un territoire porte une palette, des typographies, des mots-clés et ses règles de déclinaison."
            />
          </Card>
        ) : (
          da.territoires.map((territoire) => (
            <Territoire
              key={territoire.id}
              territoire={territoire}
              retenu={territoire.id === da.territoireRetenuId}
              modifiable={modifiable}
            />
          ))
        )}

        {modifiable && <NouveauTerritoire artDirectionId={da.id} />}
      </div>
    </Page>
  );
}
