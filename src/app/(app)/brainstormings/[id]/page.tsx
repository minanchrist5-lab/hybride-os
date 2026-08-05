import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles, Zap } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peutVoirMarque, peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formaterDate } from "@/lib/utils";
import { SupprimerBrainstorming } from "./supprimer-brainstorming";
import { Contributions } from "./contributions";

export const metadata = { title: "Brainstorming — Hybride OS" };

type Contenu = {
  cadrage?: string;
  idees?: { titre: string; description: string; execution: string }[];
  pistesAudace?: string[];
};

export default async function PageBrainstorming({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const seance = await prisma.brainstorming.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      titre: true,
      sujet: true,
      cadrage: true,
      contenu: true,
      modele: true,
      genereLe: true,
      brandId: true,
      brand: { select: { name: true } },
      brief: { select: { id: true, titre: true } },
      contributions: {
        orderBy: [{ retenue: "desc" }, { createdAt: "asc" }],
        select: {
          id: true,
          type: true,
          contenu: true,
          retenue: true,
          authorId: true,
          createdAt: true,
          author: { select: { name: true } },
        },
      },
    },
  });

  if (!seance || !peutVoirMarque(acteur, seance.brandId)) notFound();

  const peutSupprimer = peut(acteur, "brainstorm.animer", {
    brandId: seance.brandId,
  });
  const contenu = (seance.contenu ?? {}) as Contenu;

  const contributions = seance.contributions.map((c) => ({
    id: c.id,
    type: c.type,
    contenu: c.contenu,
    retenue: c.retenue,
    auteur: c.author?.name ?? null,
    sienne: c.authorId === acteur.id,
    createdAt: formaterDate(c.createdAt),
  }));

  return (
    <Page
      titre={seance.titre}
      sousTitre={seance.brand.name}
      action={
        peutSupprimer ? <SupprimerBrainstorming id={seance.id} /> : undefined
      }
    >
      <Link
        href="/brainstormings"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Toutes les séances
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {seance.brief && (
          <Link
            href={`/brief-lab/${seance.brief.id}`}
            className="text-xs text-action-600 hover:underline"
          >
            ← lié au brief « {seance.brief.titre} »
          </Link>
        )}
        {seance.modele && (
          <span className="inline-flex items-center gap-1 text-xs text-nuit-400">
            <Sparkles className="size-3.5" />
            {seance.modele}
            {seance.genereLe && ` · ${formaterDate(seance.genereLe)}`}
          </span>
        )}
      </div>

      <Card className="mb-4">
        <CardBody>
          <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
            Le défi
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-nuit-800">
            {seance.sujet}
          </p>
          {contenu.cadrage && (
            <>
              <p className="mt-4 text-xs font-medium uppercase tracking-wide text-nuit-500">
                Cadrage
              </p>
              <p className="mt-1 text-sm leading-relaxed text-nuit-800">
                {contenu.cadrage}
              </p>
            </>
          )}
        </CardBody>
      </Card>

      {contenu.idees && contenu.idees.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {contenu.idees.map((idee, i) => (
            <Card key={i} className="h-full">
              <CardBody>
                <p className="text-sm font-semibold text-nuit-900">
                  {idee.titre}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-nuit-700">
                  {idee.description}
                </p>
                {idee.execution && (
                  <p className="mt-3 rounded-[--radius-control] bg-surface-sunken/60 p-2 text-xs leading-relaxed text-nuit-600">
                    <span className="font-medium text-nuit-700">Exécution : </span>
                    {idee.execution}
                  </p>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {contenu.pistesAudace && contenu.pistesAudace.length > 0 && (
        <Card className="mt-4">
          <CardHeader
            titre="Pistes plus audacieuses"
            sousTitre="À débattre en séance."
          />
          <CardBody>
            <ul className="space-y-2">
              {contenu.pistesAudace.map((piste, i) => (
                <li key={i} className="flex gap-2 text-sm text-nuit-800">
                  <Zap className="mt-0.5 size-4 shrink-0 text-action-500" />
                  <span className="leading-relaxed">{piste}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader
          titre="Apports de l'équipe"
          sousTitre="L'assistant amorce, l'équipe complète. Chacun peut ajouter une idée, une question, une référence ou signaler un risque."
        />
        <CardBody>
          <Contributions
            brainstormingId={seance.id}
            contributions={contributions}
            peutAnimer={peutSupprimer}
          />
        </CardBody>
      </Card>
    </Page>
  );
}
