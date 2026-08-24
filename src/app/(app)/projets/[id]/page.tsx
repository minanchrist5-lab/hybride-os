import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { CalendarClock, ClipboardList, FileCheck2, Timer } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, PileAvatars } from "@/components/ui/avatar";
import { EtatVide } from "@/components/ui/states";
import {
  METIER,
  PRIORITE,
  STATUT_LIVRABLE,
  STATUT_PROJET,
  STATUT_TACHE,
  tonStatut,
} from "@/lib/libelles";
import { formaterDate, formaterDuree, joursRestants } from "@/lib/utils";

/** Ordre d'affichage des colonnes de travail. */
const COLONNES = [
  "A_QUALIFIER",
  "A_PLANIFIER",
  "A_FAIRE",
  "EN_COURS",
  "BLOQUE",
  "VALIDATION_INTERNE",
  "VALIDATION_CLIENT",
  "CORRECTIONS",
  "APPROUVE",
  "LIVRE",
] as const;

export default async function PageProjet({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const projet = await prisma.project.findFirst({
    where: { id, organizationId: acteur.organizationId },
    include: {
      brand: { select: { id: true, name: true, slug: true } },
      // Le brief d'origine, quand le projet en vient : savoir ce que le
      // client a réellement demandé vaut mieux que le titre du projet.
      brief: { select: { id: true, titre: true } },
      tasks: {
        orderBy: [{ position: "asc" }, { dueDate: "asc" }],
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          metier: true,
          dueDate: true,
          estimatedMinutes: true,
          blockedReason: true,
          assigneeId: true,
        },
      },
      deliverables: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          status: true,
          currentVersion: true,
          dueDate: true,
          approvals: {
            where: { status: "EN_ATTENTE" },
            select: { id: true, level: true, round: true },
          },
        },
      },
    },
  });

  // Projet inexistant OU marque non affectée : même réponse 404, pour ne
  // pas révéler l'existence d'un projet auquel on n'a pas accès.
  if (!projet || !peutVoirMarque(acteur, projet.brandId)) notFound();

  // Un seul aller-retour pour tous les responsables cités.
  const idsResponsables = [
    ...new Set(projet.tasks.map((t) => t.assigneeId).filter(Boolean)),
  ] as string[];
  const responsables = await prisma.user.findMany({
    where: { id: { in: idsResponsables } },
    select: { id: true, name: true, image: true },
  });
  const membreParId = new Map(responsables.map((u) => [u.id, u]));

  const parStatut = COLONNES.map((statut) => ({
    statut,
    taches: projet.tasks.filter((t) => t.status === statut),
  })).filter((colonne) => colonne.taches.length > 0);

  const restant = joursRestants(projet.dueDate);
  const enRetard =
    restant !== null &&
    restant < 0 &&
    !["LIVRE", "ARCHIVE", "ANNULE"].includes(projet.status);

  const chargeTotale = projet.tasks.reduce(
    (somme, t) => somme + (t.estimatedMinutes ?? 0),
    0,
  );

  const terminees = projet.tasks.filter((t) =>
    ["APPROUVE", "LIVRE"].includes(t.status),
  ).length;
  const avancement = projet.tasks.length
    ? Math.round((terminees / projet.tasks.length) * 100)
    : 0;
  const membres = responsables;

  const teinteColonne: Record<string, string> = {
    A_QUALIFIER: "bg-nuit-400",
    A_PLANIFIER: "bg-nuit-400",
    A_FAIRE: "bg-nuit-400",
    EN_COURS: "bg-domaine-suivi",
    BLOQUE: "bg-alerte-500",
    VALIDATION_INTERNE: "bg-attention-500",
    VALIDATION_CLIENT: "bg-attention-500",
    CORRECTIONS: "bg-attention-500",
    APPROUVE: "bg-succes-500",
    LIVRE: "bg-succes-500",
  };
  const accentPriorite: Record<string, string> = {
    CRITIQUE: "before:bg-alerte-500",
    HAUTE: "before:bg-attention-500",
  };

  const chips = [
    {
      icone: <ClipboardList className="size-4" aria-hidden />,
      valeur: `${terminees}/${projet.tasks.length}`,
      libelle: "tâches faites",
    },
    {
      icone: <Timer className="size-4" aria-hidden />,
      valeur: chargeTotale > 0 ? formaterDuree(chargeTotale) : "—",
      libelle: "charge estimée",
    },
    {
      icone: <FileCheck2 className="size-4" aria-hidden />,
      valeur: String(projet.deliverables.length),
      libelle: "livrables",
    },
    {
      icone: <CalendarClock className="size-4" aria-hidden />,
      valeur: formaterDate(projet.dueDate),
      libelle: "échéance",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <Link
        href="/projets"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Tous les projets
      </Link>

      {projet.brief && (
        <p className="mb-4 text-sm text-nuit-500">
          Lancé depuis le brief{" "}
          <Link
            href={`/brief-lab/${projet.brief.id}`}
            className="font-medium text-action-500 hover:underline"
          >
            {projet.brief.titre}
          </Link>
        </p>
      )}

      {/* En-tête projet : identité, équipe et repères, façon fiche de travail. */}
      <Card className="mb-6">
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge ton={tonStatut(projet.status)}>
                  {STATUT_PROJET[projet.status]}
                </Badge>
                {enRetard && (
                  <Badge ton="alerte">
                    {Math.abs(restant!)} jours de retard
                  </Badge>
                )}
              </div>
              <h1 className="mt-2 text-2xl font-semibold text-nuit-900">
                {projet.name}
              </h1>
              <p className="mt-1 text-sm text-nuit-500">
                <Link
                  href={`/clients/${projet.brand.slug}`}
                  className="hover:text-action-600"
                >
                  {projet.brand.name}
                </Link>
                {" · "}
                {projet.code}
              </p>
            </div>
            {membres.length > 0 && (
              <div className="text-right">
                <p className="mb-1.5 text-xs text-nuit-500">Équipe</p>
                <PileAvatars
                  membres={membres.map((m) => ({ nom: m.name, image: m.image }))}
                  taille="sm"
                  limite={6}
                />
              </div>
            )}
          </div>

          {/* Avancement + repères chiffrés. */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-nuit-500">
              <span>Avancement</span>
              <span className="tabular-nums">{avancement}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-pilule bg-surface-sunken">
              <div
                className="h-full rounded-pilule bg-action-500 transition-all"
                style={{ width: `${avancement}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {chips.map((chip) => (
              <div
                key={chip.libelle}
                className="flex items-center gap-2.5 rounded-control border border-border-subtle bg-white/[0.03] px-3 py-2.5"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-white/[0.05] text-nuit-500">
                  {chip.icone}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold tabular-nums text-nuit-900">
                    {chip.valeur}
                  </span>
                  <span className="block truncate text-xs text-nuit-500">
                    {chip.libelle}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Tableau du travail, en colonnes par statut. */}
      <section className="mb-6">
        <h2 className="mb-3 text-sm font-semibold text-nuit-900">
          Travail ·{" "}
          <span className="font-normal text-nuit-500">
            {projet.tasks.length} tâche{projet.tasks.length > 1 ? "s" : ""}
          </span>
        </h2>
        {parStatut.length === 0 ? (
          <Card>
            <EtatVide
              titre="Aucune tâche"
              message="Les tâches se créeront depuis la recommandation retenue."
            />
          </Card>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 defilement-discret">
            {parStatut.map(({ statut, taches }) => (
              <div key={statut} className="flex w-[19rem] shrink-0 flex-col">
                <div className="mb-2 flex items-center gap-2 px-1">
                  <span
                    aria-hidden
                    className={`size-2 rounded-full ${teinteColonne[statut] ?? "bg-nuit-400"}`}
                  />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-nuit-700">
                    {STATUT_TACHE[statut]}
                  </h3>
                  <span className="rounded-pilule bg-surface-sunken px-1.5 text-xs font-medium text-nuit-500">
                    {taches.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {taches.map((tache) => {
                    const membre = tache.assigneeId
                      ? membreParId.get(tache.assigneeId)
                      : undefined;
                    return (
                      <article
                        key={tache.id}
                        className={`verre relative overflow-hidden rounded-card p-3 pl-3.5 before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-[''] ${
                          accentPriorite[tache.priority] ?? "before:bg-transparent"
                        }`}
                      >
                        <p className="text-sm font-medium leading-snug text-nuit-900">
                          {tache.title}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {tache.metier && <Badge>{METIER[tache.metier]}</Badge>}
                          {(tache.priority === "CRITIQUE" ||
                            tache.priority === "HAUTE") && (
                            <Badge
                              ton={
                                tache.priority === "CRITIQUE"
                                  ? "alerte"
                                  : "attention"
                              }
                            >
                              {PRIORITE[tache.priority]}
                            </Badge>
                          )}
                        </div>
                        {tache.blockedReason && (
                          <p className="mt-2 rounded bg-attention-50 px-2 py-1 text-xs text-attention-700">
                            {tache.blockedReason}
                          </p>
                        )}
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="text-xs text-nuit-500">
                            {tache.dueDate
                              ? formaterDate(tache.dueDate)
                              : tache.estimatedMinutes
                                ? formaterDuree(tache.estimatedMinutes)
                                : "—"}
                          </span>
                          {membre ? (
                            <Avatar
                              nom={membre.name}
                              image={membre.image}
                              taille="xs"
                              className="ring-2 ring-panneau"
                            />
                          ) : (
                            <span className="text-xs text-nuit-400">
                              Non affectée
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Livrables ------------------------------------------------------- */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-nuit-900">Livrables</h2>
        {projet.deliverables.length === 0 ? (
          <Card>
            <EtatVide
              titre="Aucun livrable"
              message="Rien n'est encore soumis à validation."
            />
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projet.deliverables.map((livrable) => (
              <Card key={livrable.id} className="verre-survol">
                <CardBody>
                  <Link
                    href={`/livrables/${livrable.id}`}
                    className="text-sm font-medium text-nuit-900 hover:text-action-600"
                  >
                    {livrable.title}
                  </Link>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Badge ton={tonStatut(livrable.status)}>
                      {STATUT_LIVRABLE[livrable.status]}
                    </Badge>
                    <span className="text-xs text-nuit-500">
                      version {livrable.currentVersion}
                    </span>
                  </div>
                  {livrable.approvals.map((validation) => (
                    <p
                      key={validation.id}
                      className="mt-2 rounded bg-attention-50 px-2 py-1 text-xs text-attention-700"
                    >
                      En attente de validation{" "}
                      {validation.level === "INTERNE" ? "interne" : "client"}
                      {validation.round > 1 && ` · tour ${validation.round}`}
                    </p>
                  ))}
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
