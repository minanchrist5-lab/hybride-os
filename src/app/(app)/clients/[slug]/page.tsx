import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  CalendarDays,
  FolderKanban,
} from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { SectionPasseport } from "@/components/passeport-section";
import {
  METIER,
  SECTION_PASSEPORT,
  STATUT_PROJET,
  tonStatut,
} from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";

/** Statuts de projet clos : exclus du décompte « projets actifs ». */
const PROJETS_CLOS = ["LIVRE", "ARCHIVE", "ANNULE"] as const;

/** Libellé et ton d'un rapport digital, propres à cet écran. */
const STATUT_RAPPORT: Record<string, { libelle: string; ton: "attention" | "neutre" | "succes" }> = {
  BROUILLON: { libelle: "Brouillon", ton: "attention" },
  VALIDE: { libelle: "Validé", ton: "neutre" },
  ENVOYE: { libelle: "Envoyé", ton: "succes" },
};

/** Mois d'un calendrier ou d'un rapport, en toutes lettres. */
const MOIS_LONG = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Ordre d'affichage imposé : de l'identité vers la mémoire. */
const ORDRE_SECTIONS = [
  "IDENTITE",
  "STRATEGIE",
  "EDITORIAL",
  "VISUEL",
  "PRODUCTION",
  "MEMOIRE",
] as const;

export default async function PageMarque({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const acteur = await exigerActeur();

  const marque = await prisma.brand.findFirst({
    where: { slug, organizationId: acteur.organizationId },
    include: {
      client: { select: { name: true, sector: true, country: true } },
      passport: {
        include: {
          sections: true,
          entries: { orderBy: { createdAt: "desc" }, take: 10 },
          proposals: {
            where: { status: "EN_ATTENTE" },
            orderBy: { proposedAt: "desc" },
          },
        },
      },
      assignments: { select: { userId: true, metier: true, isLead: true } },
      projects: {
        orderBy: { dueDate: "asc" },
        select: { id: true, code: true, name: true, status: true, dueDate: true },
      },
      calendars: {
        orderBy: { mois: "desc" },
        take: 4,
        select: {
          id: true,
          name: true,
          mois: true,
          _count: { select: { posts: true } },
        },
      },
      rapportsDigitaux: {
        orderBy: { mois: "desc" },
        take: 4,
        select: { id: true, mois: true, statut: true },
      },
      _count: {
        select: { calendars: true, rapportsDigitaux: true },
      },
    },
  });

  if (!marque || !peutVoirMarque(acteur, marque.id)) notFound();

  const membres = await prisma.user.findMany({
    where: { id: { in: marque.assignments.map((a) => a.userId) } },
    select: { id: true, name: true },
  });
  const nomParId = new Map(membres.map((u) => [u.id, u.name]));

  const sectionParType = new Map(
    (marque.passport?.sections ?? []).map((s) => [s.kind, s]),
  );
  const propositions = marque.passport?.proposals ?? [];

  // Synthèse chiffrée de la marque : le « 360 » commence par ces repères,
  // avant le détail du passeport.
  const projetsActifs = marque.projects.filter(
    (p) => !PROJETS_CLOS.includes(p.status as (typeof PROJETS_CLOS)[number]),
  );
  const prochaine = marque.projects.find(
    (p) =>
      p.dueDate &&
      p.dueDate >= new Date(new Date().setHours(0, 0, 0, 0)) &&
      !PROJETS_CLOS.includes(p.status as (typeof PROJETS_CLOS)[number]),
  );
  const rapportsEnvoyes = marque.rapportsDigitaux.filter(
    (r) => r.statut === "ENVOYE",
  ).length;

  const reperes = [
    {
      libelle: projetsActifs.length > 1 ? "projets actifs" : "projet actif",
      valeur: String(projetsActifs.length),
      icone: <FolderKanban className="size-4" aria-hidden />,
    },
    {
      libelle: "calendriers",
      valeur: String(marque._count.calendars),
      icone: <CalendarDays className="size-4" aria-hidden />,
    },
    {
      libelle: "rapports envoyés",
      valeur: `${rapportsEnvoyes}/${marque._count.rapportsDigitaux}`,
      icone: <BarChart3 className="size-4" aria-hidden />,
    },
    {
      libelle: "prochaine échéance",
      valeur: prochaine ? formaterDate(prochaine.dueDate) : "—",
      icone: <CalendarClock className="size-4" aria-hidden />,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <Link
        href="/clients"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Tous les clients
      </Link>

      <header className="mb-6">
        <h1 className="text-xl font-semibold text-nuit-900">{marque.name}</h1>
        <p className="mt-1 text-sm text-nuit-500">
          {marque.client.name}
          {marque.client.sector && ` · ${marque.client.sector}`}
          {` · ${marque.client.country}`}
          {marque.passport && ` · passeport version ${marque.passport.version}`}
        </p>
      </header>

      {/* Repères de la marque ------------------------------------------- */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {reperes.map((repere) => (
          <div
            key={repere.libelle}
            className="verre flex items-center gap-3 rounded-card px-4 py-3"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-white/[0.05] text-nuit-500">
              {repere.icone}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-lg font-semibold tabular-nums text-nuit-900">
                {repere.valeur}
              </span>
              <span className="block truncate text-xs text-nuit-500">
                {repere.libelle}
              </span>
            </span>
          </div>
        ))}
      </div>

      {/* Propositions de mise à jour en attente ------------------------- */}
      {propositions.length > 0 && (
        <Card className="mb-5 border-attention-500/30 bg-attention-50">
          <CardBody>
            <p className="text-sm font-semibold text-attention-700">
              {propositions.length} modification
              {propositions.length > 1 ? "s" : ""} du passeport en attente
              d&apos;approbation
            </p>
            <ul className="mt-2 space-y-1">
              {propositions.map((proposition) => (
                <li key={proposition.id} className="text-sm text-nuit-700">
                  {SECTION_PASSEPORT[proposition.section]} ·{" "}
                  {proposition.fieldPath}
                  {proposition.rationale && ` — ${proposition.rationale}`}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Passeport ----------------------------------------------------- */}
        <div className="space-y-5 lg:col-span-2">
          {ORDRE_SECTIONS.map((type) => {
            const section = sectionParType.get(type);
            return (
              <Card key={type}>
                <CardHeader titre={SECTION_PASSEPORT[type]} />
                <CardBody>
                  <SectionPasseport data={section?.data ?? {}} />
                </CardBody>
              </Card>
            );
          })}
        </div>

        {/* Équipe et projets --------------------------------------------- */}
        <div className="space-y-5">
          <Card>
            <CardHeader titre="Équipe Agence X" />
            <CardBody className="p-0">
              {marque.assignments.length === 0 ? (
                <EtatVide
                  titre="Aucune affectation"
                  message="Personne n'est encore affecté à cette marque."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {marque.assignments.map((affectation) => (
                    <li
                      key={`${affectation.userId}-${affectation.metier}`}
                      className="flex items-center justify-between gap-2 px-5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm text-nuit-900">
                          {nomParId.get(affectation.userId) ?? "—"}
                        </p>
                        <p className="text-xs text-nuit-500">
                          {METIER[affectation.metier]}
                        </p>
                      </div>
                      {affectation.isLead && <Badge ton="info">Référent</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader titre="Projets" />
            <CardBody className="p-0">
              {marque.projects.length === 0 ? (
                <EtatVide titre="Aucun projet" />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {marque.projects.map((projet) => (
                    <li key={projet.id} className="px-5 py-2.5">
                      <Link
                        href={`/projets/${projet.id}`}
                        className="text-sm font-medium text-nuit-900 hover:text-action-600"
                      >
                        {projet.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <Badge ton={tonStatut(projet.status)}>
                          {STATUT_PROJET[projet.status]}
                        </Badge>
                        <span className="text-xs text-nuit-500">
                          {formaterDate(projet.dueDate)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              titre="Calendriers éditoriaux"
              action={
                <Link
                  href="/calendriers"
                  className="text-sm font-medium text-action-600 hover:text-action-700"
                >
                  Ouvrir
                </Link>
              }
            />
            <CardBody className="p-0">
              {marque.calendars.length === 0 ? (
                <EtatVide
                  titre="Aucun calendrier"
                  message="Créez le calendrier du mois pour cette marque."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {marque.calendars.map((calendrier) => (
                    <li key={calendrier.id} className="px-5 py-2.5">
                      <Link
                        href={`/calendriers/${calendrier.id}`}
                        className="text-sm font-medium text-nuit-900 hover:text-action-600"
                      >
                        <span className="capitalize">
                          {MOIS_LONG.format(calendrier.mois)}
                        </span>
                      </Link>
                      <p className="mt-0.5 text-xs text-nuit-500">
                        {calendrier._count.posts} publication
                        {calendrier._count.posts > 1 ? "s" : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              titre="Rapports digitaux"
              sousTitre="Le bilan mensuel attendu par le client"
              action={
                <Link
                  href="/rapports/digital"
                  className="text-sm font-medium text-action-600 hover:text-action-700"
                >
                  Ouvrir
                </Link>
              }
            />
            <CardBody className="p-0">
              {marque.rapportsDigitaux.length === 0 ? (
                <EtatVide
                  titre="Aucun rapport"
                  message="Le premier bilan se produit dès qu'un mois est publié."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {marque.rapportsDigitaux.map((rapport) => {
                    const etat =
                      STATUT_RAPPORT[rapport.statut] ?? STATUT_RAPPORT.BROUILLON;
                    return (
                      <li
                        key={rapport.id}
                        className="flex items-center justify-between gap-2 px-5 py-2.5"
                      >
                        <Link
                          href={`/rapports/digital/${rapport.id}`}
                          className="min-w-0 flex-1 truncate text-sm font-medium capitalize text-nuit-900 hover:text-action-600"
                        >
                          {MOIS_LONG.format(rapport.mois)}
                        </Link>
                        <Badge ton={etat.ton}>{etat.libelle}</Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              titre="Mémoire de la relation"
              sousTitre="Décisions, retours et apprentissages"
            />
            <CardBody className="p-0">
              {!marque.passport?.entries.length ? (
                <EtatVide
                  titre="Mémoire vide"
                  message="Elle se remplira à chaque décision structurante validée."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {marque.passport.entries.map((entree) => (
                    <li key={entree.id} className="px-5 py-2.5">
                      <p className="text-sm text-nuit-900">{entree.title}</p>
                      <p className="mt-0.5 text-xs text-nuit-500">
                        {formaterDate(entree.occurredAt ?? entree.createdAt)}
                        {entree.origin === "IA" && " · proposé par l'IA"}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
