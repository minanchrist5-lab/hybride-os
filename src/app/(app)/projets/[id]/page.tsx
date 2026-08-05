import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
    select: { id: true, name: true },
  });
  const nomParId = new Map(responsables.map((u) => [u.id, u.name]));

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

      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge ton={tonStatut(projet.status)}>
            {STATUT_PROJET[projet.status]}
          </Badge>
          {enRetard && (
            <Badge ton="alerte">{Math.abs(restant!)} jours de retard</Badge>
          )}
        </div>
        <h1 className="mt-2 text-xl font-semibold text-nuit-900">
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
          {" · échéance "}
          {formaterDate(projet.dueDate)}
          {chargeTotale > 0 && ` · ${formaterDuree(chargeTotale)} estimées`}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Travail ------------------------------------------------------- */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader
              titre="Travail"
              sousTitre={`${projet.tasks.length} tâche${projet.tasks.length > 1 ? "s" : ""}`}
            />
            <CardBody className="p-0">
              {parStatut.length === 0 ? (
                <EtatVide
                  titre="Aucune tâche"
                  message="Les tâches se créeront depuis la recommandation retenue."
                />
              ) : (
                <div className="divide-y divide-border-subtle">
                  {parStatut.map(({ statut, taches }) => (
                    <section key={statut}>
                      <h3 className="bg-surface-muted px-5 py-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
                        {STATUT_TACHE[statut]} · {taches.length}
                      </h3>
                      <ul className="divide-y divide-border-subtle">
                        {taches.map((tache) => (
                          <li key={tache.id} className="px-5 py-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="min-w-0 flex-1 text-sm font-medium text-nuit-900">
                                {tache.title}
                              </p>
                              {tache.priority !== "NORMALE" && (
                                <Badge
                                  ton={
                                    tache.priority === "CRITIQUE" ||
                                    tache.priority === "HAUTE"
                                      ? "attention"
                                      : "neutre"
                                  }
                                >
                                  {PRIORITE[tache.priority]}
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-nuit-500">
                              {tache.assigneeId
                                ? nomParId.get(tache.assigneeId)
                                : "Non affectée"}
                              {tache.metier && ` · ${METIER[tache.metier]}`}
                              {tache.estimatedMinutes
                                ? ` · ${formaterDuree(tache.estimatedMinutes)}`
                                : ""}
                              {tache.dueDate &&
                                ` · ${formaterDate(tache.dueDate)}`}
                            </p>
                            {tache.blockedReason && (
                              <p className="mt-2 rounded bg-attention-50 px-2 py-1 text-xs text-attention-700">
                                {tache.blockedReason}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* Livrables ----------------------------------------------------- */}
        <div>
          <Card>
            <CardHeader titre="Livrables" />
            <CardBody className="p-0">
              {projet.deliverables.length === 0 ? (
                <EtatVide
                  titre="Aucun livrable"
                  message="Rien n'est encore soumis à validation."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {projet.deliverables.map((livrable) => (
                    <li key={livrable.id} className="px-5 py-3">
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
                          {validation.level === "INTERNE"
                            ? "interne"
                            : "client"}
                          {validation.round > 1 && ` · tour ${validation.round}`}
                        </p>
                      ))}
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
