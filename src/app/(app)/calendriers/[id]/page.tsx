import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Plus, Clock, Download, Wallet } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peutVoirMarque, peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import {
  PLATEFORME,
  FORMAT_PUBLICATION,
  STATUT_PUBLICATION,
  tonStatut,
} from "@/lib/libelles";
import {
  formaterMois,
  formaterHeure,
  formaterJourLong,
  cleJour,
} from "@/lib/editorial";
import { Settings2 } from "lucide-react";
import { GenererCalendrier } from "./generer";
import { VueCalendrier } from "./vue-calendrier";

export default async function PageCalendrier({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const calendrier = await prisma.editorialCalendar.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      name: true,
      mois: true,
      objectifMensuel: true,
      brandId: true,
      brand: { select: { name: true } },
      posts: {
        orderBy: [{ publishAt: "asc" }, { position: "asc" }],
        select: {
          id: true,
          publishAt: true,
          plateforme: true,
          format: true,
          statut: true,
          accroche: true,
          caption: true,
          objectif: true,
          responsableTexteId: true,
          responsableVisuelId: true,
          campaign: { select: { name: true, couleur: true } },
          pillar: { select: { label: true, couleur: true } },
        },
      },
    },
  });

  if (!calendrier || !peutVoirMarque(acteur, calendrier.brandId)) notFound();

  const peutProduire = peut(acteur, "editorial.produire", {
    brandId: calendrier.brandId,
  });

  // Les responsables sont des identifiants libres (pas de relation Prisma) :
  // on résout leurs noms en une seule requête.
  const idsResponsables = [
    ...new Set(
      calendrier.posts.flatMap((p) =>
        [p.responsableTexteId, p.responsableVisuelId].filter(
          (x): x is string => Boolean(x),
        ),
      ),
    ),
  ];
  const utilisateurs =
    idsResponsables.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: idsResponsables } },
          select: { id: true, name: true },
        })
      : [];
  const nomParId = new Map(utilisateurs.map((u) => [u.id, u.name]));

  // Regroupement par jour, dans l'ordre de publication déjà appliqué.
  const parJour = new Map<string, typeof calendrier.posts>();
  for (const post of calendrier.posts) {
    const clef = cleJour(post.publishAt);
    const liste = parJour.get(clef);
    if (liste) liste.push(post);
    else parJour.set(clef, [post]);
  }

  return (
    <Page
      titre={formaterMois(calendrier.mois)}
      sousTitre={`${calendrier.brand.name} · ${calendrier.name}`}
      action={
        peutProduire ? (
          <LienBouton href={`/calendriers/${calendrier.id}/publication/nouveau`}>
            <Plus className="size-4" /> Nouvelle publication
          </LienBouton>
        ) : undefined
      }
    >
      <Link
        href="/calendriers"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Tous les calendriers
      </Link>

      {peutProduire && (
        <div className="mb-4 flex flex-wrap items-start gap-2">
          <Link
            href={`/calendriers/marques/${calendrier.brandId}`}
            className="inline-flex h-10 items-center gap-2 rounded-control border border-border-strong bg-surface px-4 text-sm font-medium text-nuit-900 transition-colors hover:bg-surface-muted"
          >
            <Settings2 className="size-4" /> Réglages éditoriaux
          </Link>
          <Link
            href={`/calendriers/${calendrier.id}/pilotage`}
            className="inline-flex h-10 items-center gap-2 rounded-control border border-border-strong bg-surface px-4 text-sm font-medium text-nuit-900 transition-colors hover:bg-surface-muted"
          >
            <Wallet className="size-4" aria-hidden /> Pilotage budgétaire
          </Link>
          <GenererCalendrier calendarId={calendrier.id} />

          {/* Trois formats pour trois usages : Excel pour retravailler,
              PowerPoint pour présenter au client, PDF pour joindre. */}
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs text-nuit-500">Exporter</span>
            {(
              [
                ["xlsx", "Excel"],
                ["pptx", "PowerPoint"],
                ["pdf", "PDF"],
              ] as const
            ).map(([extension, libelle]) => (
              <a
                key={extension}
                href={`/api/calendriers/${calendrier.id}/export/${extension}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-sm font-medium text-nuit-900 transition-colors hover:bg-surface-muted"
              >
                <Download className="size-4" aria-hidden />
                {libelle}
              </a>
            ))}
          </div>
        </div>
      )}

      {calendrier.objectifMensuel && (
        <Card className="mb-4">
          <CardBody>
            <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
              Objectif du mois
            </p>
            <p className="mt-1 text-sm text-nuit-800">
              {calendrier.objectifMensuel}
            </p>
          </CardBody>
        </Card>
      )}

      <Card className="mb-6">
        <CardBody>
          <VueCalendrier
            calendarId={calendrier.id}
            moisIso={calendrier.mois.toISOString()}
            peutProduire={peutProduire}
            posts={calendrier.posts.map((p) => ({
              id: p.id,
              date: format(new Date(p.publishAt), "yyyy-MM-dd"),
              heure: formaterHeure(p.publishAt),
              statut: p.statut,
              plateforme: p.plateforme,
              titre:
                p.accroche ||
                p.caption?.slice(0, 60) ||
                p.objectif?.slice(0, 60) ||
                "(sans titre)",
            }))}
          />
        </CardBody>
      </Card>

      {calendrier.posts.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Clock className="size-5" />}
            titre="Aucune publication"
            message="Planifiez la première publication de ce calendrier."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          <h2 className="text-sm font-semibold text-nuit-700">Détail par jour</h2>
          {[...parJour.entries()].map(([clef, posts]) => (
            <section key={clef}>
              <h2 className="mb-2 text-sm font-semibold text-nuit-700">
                {formaterJourLong(posts[0].publishAt)}
              </h2>
              <div className="space-y-2">
                {posts.map((post) => {
                  const apercu =
                    post.accroche || post.caption || post.objectif || null;
                  const lien = peutProduire
                    ? `/calendriers/${calendrier.id}/publication/${post.id}`
                    : undefined;
                  const contenu = (
                    <Card
                      className={
                        lien
                          ? "transition-shadow hover:shadow-carte-active"
                          : undefined
                      }
                    >
                      <CardBody className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                        <span className="inline-flex items-center gap-1 text-sm font-medium tabular-nums text-nuit-700">
                          <Clock className="size-3.5 text-nuit-400" />
                          {formaterHeure(post.publishAt)}
                        </span>
                        <Badge ton="info">
                          {PLATEFORME[post.plateforme] ?? post.plateforme}
                        </Badge>
                        <span className="text-xs text-nuit-500">
                          {FORMAT_PUBLICATION[post.format] ?? post.format}
                        </span>
                        {post.pillar && (
                          <span className="inline-flex items-center gap-1.5 text-xs text-nuit-500">
                            <span
                              aria-hidden
                              className="size-2 rounded-full"
                              style={{ backgroundColor: post.pillar.couleur }}
                            />
                            {post.pillar.label}
                          </span>
                        )}
                        {post.campaign && (
                          <Badge ton="neutre">{post.campaign.name}</Badge>
                        )}
                        <Badge ton={tonStatut(post.statut)}>
                          {STATUT_PUBLICATION[post.statut] ?? post.statut}
                        </Badge>
                        {apercu && (
                          <p className="w-full truncate text-sm text-nuit-600">
                            {apercu}
                          </p>
                        )}
                        {(post.responsableTexteId || post.responsableVisuelId) && (
                          <p className="w-full text-xs text-nuit-400">
                            {post.responsableTexteId &&
                              `Texte : ${nomParId.get(post.responsableTexteId) ?? "—"}`}
                            {post.responsableTexteId &&
                              post.responsableVisuelId &&
                              " · "}
                            {post.responsableVisuelId &&
                              `Visuel : ${nomParId.get(post.responsableVisuelId) ?? "—"}`}
                          </p>
                        )}
                      </CardBody>
                    </Card>
                  );
                  return lien ? (
                    <Link key={post.id} href={lien} className="block">
                      {contenu}
                    </Link>
                  ) : (
                    <div key={post.id}>{contenu}</div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}

/** Lien présenté comme le bouton d'action principal d'un écran. */
function LienBouton({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex h-10 items-center gap-2 rounded-control bg-action-plein px-4 text-sm font-medium text-white transition-colors hover:bg-action-plein-survol"
    >
      {children}
    </Link>
  );
}
