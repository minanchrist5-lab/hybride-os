import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { formaterMois } from "@/lib/editorial";
import { chargerContexteEdition } from "../contexte";
import { EditeurPublication } from "../editeur";
import { SupprimerPublication } from "../supprimer";
import { VariantesPublication } from "../variantes";
import { PerformancePublication } from "../performance";
import { PlanMediaPublication } from "../plan-media";
import { AtelierCreatif } from "../atelier-creatif";
import { ApercuIA } from "../apercu-ia";

export const metadata = { title: "Publication — Hybride OS" };

export default async function PageEditionPublication({
  params,
}: {
  params: Promise<{ id: string; postId: string }>;
}) {
  const { id, postId } = await params;
  const acteur = await exigerActeur();

  const contexte = await chargerContexteEdition(acteur, id);
  if (!contexte) notFound();

  const { calendrier, piliers, campagnes, membres } = contexte;

  const post = await prisma.post.findFirst({
    where: { id: postId, calendarId: calendrier.id },
    select: {
      id: true,
      publishAt: true,
      plateforme: true,
      format: true,
      statut: true,
      campaignId: true,
      pillarId: true,
      thematique: true,
      panier: true,
      cible: true,
      objectif: true,
      angle: true,
      accroche: true,
      texteVisuel: true,
      caption: true,
      appelAction: true,
      hashtags: true,
      responsableTexteId: true,
      responsableVisuelId: true,
      urlPublication: true,
      promptImage: true,
      assetId: true,
      artDirectionId: true,
      productionDossierId: true,
      variants: {
        orderBy: { plateforme: "asc" },
        select: { id: true, plateforme: true, caption: true, hashtags: true },
      },
      media: {
        orderBy: { plateforme: "asc" },
        select: {
          plateforme: true,
          budgetPrevu: true,
          budgetDepense: true,
          dureeJours: true,
          audience: true,
          objectif: true,
          boutonRedirection: true,
        },
      },
      performance: {
        select: {
          impressions: true,
          portee: true,
          engagements: true,
          clics: true,
          note: true,
        },
      },
    },
  });
  if (!post) notFound();

  const moi = await prisma.user.findUnique({
    where: { id: acteur.id },
    select: { name: true },
  });

  const iso = new Date(post.publishAt).toISOString();
  const retourHref = `/calendriers/${calendrier.id}`;

  return (
    <Page
      titre="Publication"
      sousTitre={`${calendrier.brand.name} · ${formaterMois(calendrier.mois)}`}
      action={
        <SupprimerPublication postId={post.id} calendarId={calendrier.id} />
      }
    >
      <Link
        href={retourHref}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Retour au calendrier
      </Link>

      <div className="mb-4">
        <ApercuIA
          postId={post.id}
          calendarId={calendrier.id}
          plateforme={post.plateforme}
          marque={calendrier.brand.name}
          auteur={moi?.name ?? ""}
          captionInitiale={post.caption ?? ""}
          hashtags={post.hashtags}
        />
      </div>

      <EditeurPublication
        calendarId={calendrier.id}
        retourHref={retourHref}
        piliers={piliers}
        campagnes={campagnes}
        membres={membres}
        regles={contexte.regles}
        valeurs={{
          id: post.id,
          date: iso.slice(0, 10),
          heure: iso.slice(11, 16),
          plateforme: post.plateforme,
          format: post.format,
          statut: post.statut,
          campaignId: post.campaignId ?? "",
          pillarId: post.pillarId ?? "",
          thematique: post.thematique ?? "",
          panier: post.panier ?? "",
          cible: post.cible ?? "",
          objectif: post.objectif ?? "",
          angle: post.angle ?? "",
          accroche: post.accroche ?? "",
          texteVisuel: post.texteVisuel ?? "",
          caption: post.caption ?? "",
          appelAction: post.appelAction ?? "",
          hashtags: post.hashtags.join(" "),
          responsableTexteId: post.responsableTexteId ?? "",
          responsableVisuelId: post.responsableVisuelId ?? "",
          urlPublication: post.urlPublication ?? "",
        }}
      />

      <div className="mt-4 space-y-4">
        <AtelierCreatif
          postId={post.id}
          calendarId={calendrier.id}
          format={post.format}
          promptImage={post.promptImage}
          artDirectionId={post.artDirectionId}
          productionDossierId={post.productionDossierId}
        />
        <VariantesPublication postId={post.id} variantes={post.variants} />
        <PlanMediaPublication postId={post.id} lignes={post.media} />
        <PerformancePublication postId={post.id} performance={post.performance} />
      </div>
    </Page>
  );
}
