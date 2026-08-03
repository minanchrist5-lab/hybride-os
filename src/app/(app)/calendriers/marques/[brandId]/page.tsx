import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Piliers } from "./piliers";
import { Campagnes } from "./campagnes";
import { Marronniers } from "./marronniers";

export const metadata = { title: "Réglages éditoriaux — Hybride OS" };

export default async function PageReglagesMarque({
  params,
}: {
  params: Promise<{ brandId: string }>;
}) {
  const { brandId } = await params;
  const acteur = await exigerActeur();

  const marque = await prisma.brand.findFirst({
    where: { id: brandId, organizationId: acteur.organizationId },
    select: { id: true, name: true },
  });
  if (!marque || !peut(acteur, "editorial.produire", { brandId })) notFound();

  const [piliers, campagnes, marronniers] = await Promise.all([
    prisma.contentPillar.findMany({
      where: { brandId },
      orderBy: { position: "asc" },
      select: {
        id: true,
        label: true,
        description: true,
        couleur: true,
        partCible: true,
        isActive: true,
      },
    }),
    prisma.campaign.findMany({
      where: { brandId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        objectif: true,
        startDate: true,
        endDate: true,
        couleur: true,
      },
    }),
    prisma.keyDate.findMany({
      // Les dates de la marque et les dates d'agence (brandId nul).
      where: {
        organizationId: acteur.organizationId,
        OR: [{ brandId }, { brandId: null }],
      },
      orderBy: { date: "asc" },
      select: {
        id: true,
        label: true,
        date: true,
        recurrentAnnuel: true,
        note: true,
        brandId: true,
      },
    }),
  ]);

  return (
    <Page
      titre="Réglages éditoriaux"
      sousTitre={marque.name}
    >
      <Link
        href="/calendriers"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Tous les calendriers
      </Link>

      <div className="space-y-6">
        <Piliers brandId={brandId} piliers={piliers} />
        <Campagnes brandId={brandId} campagnes={campagnes} />
        <Marronniers brandId={brandId} marronniers={marronniers} />
      </div>
    </Page>
  );
}
