import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, KanbanSquare } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { formaterMois } from "@/lib/editorial";
import { NouveauCalendrier } from "./nouveau-calendrier";
import { AgentSocial } from "./agent-social";
import { VeilleSociale } from "./veille-sociale";

export const metadata = { title: "Calendriers — Hybride OS" };

export default async function PageCalendriers() {
  const acteur = await exigerActeur();

  // La permission est à portée marque : sans marque en portée, `exiger`
  // refuserait à tort un community manager. On vérifie donc la simple
  // détention de la permission, puis on borne par les marques visibles.
  if (!acteur.permissions.has("editorial.produire")) notFound();

  // Portefeuille complet : toutes les marques de l'organisation. Sinon :
  // uniquement les marques affectées à l'acteur.
  const voitTout = acteur.permissions.has("portefeuille.voir");
  const borneMarque = voitTout
    ? {}
    : { brandId: { in: [...acteur.brandIds] } };

  const [marques, calendriers] = await Promise.all([
    prisma.brand.findMany({
      where: {
        organizationId: acteur.organizationId,
        isActive: true,
        ...(voitTout ? {} : { id: { in: [...acteur.brandIds] } }),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.editorialCalendar.findMany({
      where: {
        organizationId: acteur.organizationId,
        ...borneMarque,
      },
      orderBy: [{ mois: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        mois: true,
        brand: { select: { name: true } },
        _count: { select: { posts: true } },
        posts: { select: { statut: true } },
      },
    }),
  ]);

  return (
    <Page
      titre="Calendriers"
      sousTitre="Les calendriers éditoriaux mensuels de vos marques."
      action={
        <div className="flex flex-wrap items-start gap-2">
          <Link
            href="/calendriers/flux"
            className="inline-flex h-10 items-center gap-2 rounded-control border border-border-strong bg-surface px-4 text-sm font-medium text-nuit-900 transition-colors hover:bg-surface-muted"
          >
            <KanbanSquare className="size-4" /> Flux de production
          </Link>
          <NouveauCalendrier marques={marques} />
        </div>
      }
    >
      <AgentSocial marques={marques} />
      <VeilleSociale marques={marques} />

      {calendriers.length === 0 ? (
        <Card>
          <EtatVide
            icone={<CalendarDays className="size-5" />}
            titre="Aucun calendrier"
            message={
              marques.length === 0
                ? "Aucune marque ne vous est affectée pour le moment."
                : "Créez un premier calendrier pour planifier le mois."
            }
            action={
              marques.length > 0 ? (
                <NouveauCalendrier marques={marques} />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {calendriers.map((calendrier) => {
            const publies = calendrier.posts.filter(
              (p) => p.statut === "PUBLIE",
            ).length;
            return (
              <Link key={calendrier.id} href={`/calendriers/${calendrier.id}`}>
                <Card className="h-full transition-shadow hover:shadow-carte-active">
                  <CardBody>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-nuit-900">
                        {formaterMois(calendrier.mois)}
                      </p>
                      <Badge ton="neutre">{calendrier.brand.name}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-nuit-500">
                      {calendrier.name}
                    </p>
                    <p className="mt-4 text-xs text-nuit-500">
                      {calendrier._count.posts} publication
                      {calendrier._count.posts > 1 ? "s" : ""}
                      {calendrier._count.posts > 0 &&
                        ` · ${publies} publiée${publies > 1 ? "s" : ""}`}
                    </p>
                  </CardBody>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </Page>
  );
}
