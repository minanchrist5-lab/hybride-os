import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { FLUX_PUBLICATION, STATUT_PUBLICATION, tonStatut } from "@/lib/libelles";
import { cn } from "@/lib/utils";
import { CarteFlux, type PostFlux } from "./carte-flux";

export const metadata = { title: "Flux de production — Hybride OS" };

/** Colonnes du tableau : le flux de production, plus une sortie « Annulé ». */
const COLONNES = [...FLUX_PUBLICATION, "ANNULE"] as const;

export default async function PageFlux({
  searchParams,
}: {
  searchParams: Promise<{ marque?: string }>;
}) {
  const acteur = await exigerActeur();
  if (!acteur.permissions.has("editorial.produire")) notFound();

  const { marque: marqueFiltre } = await searchParams;

  const voitTout = acteur.permissions.has("portefeuille.voir");
  const brandIdsVisibles = voitTout ? null : [...acteur.brandIds];

  // Filtre marque : borné aux marques visibles pour éviter tout débordement.
  const brandId =
    marqueFiltre && (voitTout || acteur.brandIds.has(marqueFiltre))
      ? marqueFiltre
      : undefined;

  const [marques, posts] = await Promise.all([
    prisma.brand.findMany({
      where: {
        organizationId: acteur.organizationId,
        isActive: true,
        ...(brandIdsVisibles ? { id: { in: brandIdsVisibles } } : {}),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.post.findMany({
      where: {
        organizationId: acteur.organizationId,
        ...(brandId
          ? { brandId }
          : brandIdsVisibles
            ? { brandId: { in: brandIdsVisibles } }
            : {}),
      },
      orderBy: [{ publishAt: "asc" }],
      select: {
        id: true,
        calendarId: true,
        publishAt: true,
        plateforme: true,
        statut: true,
        accroche: true,
        caption: true,
        objectif: true,
        brand: { select: { name: true } },
      },
    }),
  ]);

  const cartes: PostFlux[] = posts.map((p) => ({
    id: p.id,
    calendarId: p.calendarId,
    brandName: p.brand.name,
    publishAt: new Date(p.publishAt).toISOString(),
    plateforme: p.plateforme,
    statut: p.statut,
    apercu: p.accroche || p.caption || p.objectif || null,
  }));

  const parStatut = new Map<string, PostFlux[]>();
  for (const carte of cartes) {
    const liste = parStatut.get(carte.statut);
    if (liste) liste.push(carte);
    else parStatut.set(carte.statut, [carte]);
  }

  const lien = (id?: string) =>
    id ? `/calendriers/flux?marque=${id}` : "/calendriers/flux";

  return (
    <Page
      titre="Flux de production"
      sousTitre="Chaque publication, de l'idée à la parution."
    >
      <Link
        href="/calendriers"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Tous les calendriers
      </Link>

      {marques.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Link
            href={lien()}
            className={cn(
              "rounded-full px-3 py-1 text-sm",
              !brandId
                ? "bg-nuit-900 text-white"
                : "bg-surface-sunken text-nuit-600 hover:text-nuit-900",
            )}
          >
            Toutes les marques
          </Link>
          {marques.map((m) => (
            <Link
              key={m.id}
              href={lien(m.id)}
              className={cn(
                "rounded-full px-3 py-1 text-sm",
                brandId === m.id
                  ? "bg-nuit-900 text-white"
                  : "bg-surface-sunken text-nuit-600 hover:text-nuit-900",
              )}
            >
              {m.name}
            </Link>
          ))}
        </div>
      )}

      {cartes.length === 0 ? (
        <p className="text-sm text-nuit-500">
          Aucune publication à afficher. Créez ou générez un calendrier.
        </p>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 defilement-discret">
          {COLONNES.map((statut) => {
            const liste = parStatut.get(statut) ?? [];
            return (
              <div key={statut} className="flex w-72 shrink-0 flex-col">
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <Badge ton={tonStatut(statut)}>
                    {STATUT_PUBLICATION[statut] ?? statut}
                  </Badge>
                  <span className="text-xs tabular-nums text-nuit-400">
                    {liste.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2 rounded-[--radius-card] bg-surface-sunken/50 p-2">
                  {liste.length === 0 ? (
                    <p className="px-1 py-6 text-center text-xs text-nuit-400">
                      —
                    </p>
                  ) : (
                    liste.map((post) => <CarteFlux key={post.id} post={post} />)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
}
