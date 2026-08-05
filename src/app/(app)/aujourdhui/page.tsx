import Link from "next/link";
import { CheckCircle2, CircleAlert, Clock, ShieldCheck } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { filtreMarquesVisibles } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { formaterDate, formaterDuree, joursRestants } from "@/lib/utils";

export const metadata = { title: "Aujourd'hui — Hybride OS" };

/** Statuts qui ne demandent plus de travail : exclus des files actives. */
const STATUTS_TERMINES = ["APPROUVE", "LIVRE", "ARCHIVE"] as const;

export default async function PageAujourdhui() {
  const acteur = await exigerActeur();
  const portee = filtreMarquesVisibles(acteur);
  const voitLePortefeuille = acteur.permissions.has("portefeuille.voir");

  const [mesTaches, validations, bloquees, enRetard] = await Promise.all([
    prisma.task.findMany({
      where: {
        assigneeId: acteur.id,
        status: { notIn: [...STATUTS_TERMINES] },
      },
      orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
      take: 8,
      select: {
        id: true,
        title: true,
        status: true,
        dueDate: true,
        estimatedMinutes: true,
        project: { select: { name: true, code: true } },
      },
    }),

    prisma.approval.findMany({
      where: {
        approverId: acteur.id,
        status: "EN_ATTENTE",
        organizationId: acteur.organizationId,
      },
      orderBy: { dueAt: "asc" },
      take: 6,
      select: {
        id: true,
        level: true,
        round: true,
        dueAt: true,
        deliverableId: true,
        deliverable: {
          select: { title: true, project: { select: { name: true } } },
        },
      },
    }),

    prisma.task.findMany({
      where: { ...portee, status: "BLOQUE" },
      orderBy: { dueDate: "asc" },
      take: 6,
      select: {
        id: true,
        title: true,
        blockedReason: true,
        project: { select: { name: true } },
      },
    }),

    voitLePortefeuille
      ? prisma.project.findMany({
          where: {
            ...portee,
            dueDate: { lt: new Date() },
            status: { notIn: ["LIVRE", "ARCHIVE", "ANNULE"] },
          },
          orderBy: { dueDate: "asc" },
          take: 6,
          select: {
            id: true,
            code: true,
            name: true,
            dueDate: true,
            brand: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-nuit-900">Aujourd&apos;hui</h1>
        <p className="mt-1 text-sm text-nuit-500">
          Ce qui vous attend, ce qui attend après vous, et ce qui bloque
          quelqu&apos;un d&apos;autre.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* À faire maintenant ------------------------------------------- */}
        <Card>
          <CardHeader
            titre="À faire maintenant"
            sousTitre={`${mesTaches.length} tâche${mesTaches.length > 1 ? "s" : ""} en cours`}
          />
          <CardBody className="p-0">
            {mesTaches.length === 0 ? (
              <EtatVide
                icone={<CheckCircle2 className="size-5" />}
                titre="Rien en attente de votre part"
                message="Aucune tâche active ne vous est affectée."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {mesTaches.map((tache) => {
                  const restant = joursRestants(tache.dueDate);
                  const enRetardTache = restant !== null && restant < 0;
                  return (
                    <li
                      key={tache.id}
                      className="flex items-start gap-3 px-5 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-nuit-900">
                          {tache.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-nuit-500">
                          {tache.project
                            ? `${tache.project.code} · ${tache.project.name}`
                            : "Sans projet"}
                          {tache.estimatedMinutes
                            ? ` · ${formaterDuree(tache.estimatedMinutes)}`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={
                          enRetardTache
                            ? "shrink-0 rounded bg-alerte-50 px-2 py-0.5 text-xs font-medium text-alerte-700"
                            : "shrink-0 text-xs text-nuit-500"
                        }
                      >
                        {enRetardTache
                          ? `${Math.abs(restant!)} j de retard`
                          : formaterDate(tache.dueDate)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* En attente de vous -------------------------------------------- */}
        <Card>
          <CardHeader
            titre="En attente de votre décision"
            sousTitre="Validations que vous seul pouvez débloquer"
          />
          <CardBody className="p-0">
            {validations.length === 0 ? (
              <EtatVide
                icone={<ShieldCheck className="size-5" />}
                titre="Aucune validation en attente"
                message="Rien n'attend votre approbation pour le moment."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {validations.map((validation) => (
                  <li key={validation.id} className="px-5 py-3">
                    <Link
                      href={`/livrables/${validation.deliverableId}`}
                      className="block truncate text-sm font-medium text-nuit-900 hover:text-action-600"
                    >
                      {validation.deliverable?.title ?? "Élément à valider"}
                    </Link>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {validation.deliverable?.project.name} ·{" "}
                      {validation.level === "INTERNE"
                        ? "validation interne"
                        : "validation client"}
                      {validation.round > 1 ? ` · tour ${validation.round}` : ""}
                      {validation.dueAt
                        ? ` · avant le ${formaterDate(validation.dueAt)}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Blocages ------------------------------------------------------ */}
        <Card>
          <CardHeader
            titre="Blocages"
            sousTitre="Travail arrêté en attente d'une réponse"
          />
          <CardBody className="p-0">
            {bloquees.length === 0 ? (
              <EtatVide
                icone={<Clock className="size-5" />}
                titre="Aucun blocage"
                message="Aucune tâche n'est en attente d'un déblocage."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {bloquees.map((tache) => (
                  <li key={tache.id} className="px-5 py-3">
                    <p className="truncate text-sm font-medium text-nuit-900">
                      {tache.title}
                    </p>
                    <p className="mt-0.5 text-xs text-nuit-500">
                      {tache.project?.name ?? "Sans projet"}
                    </p>
                    {tache.blockedReason && (
                      <p className="mt-1.5 rounded bg-attention-50 px-2 py-1 text-xs text-attention-700">
                        {tache.blockedReason}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Projets à risque — BU Manager uniquement ---------------------- */}
        {voitLePortefeuille && (
          <Card>
            <CardHeader
              titre="Projets à risque"
              sousTitre="Échéance dépassée, projet non livré"
              action={
                <Link
                  href="/projets"
                  className="text-sm font-medium text-action-600 hover:text-action-700"
                >
                  Tout voir
                </Link>
              }
            />
            <CardBody className="p-0">
              {enRetard.length === 0 ? (
                <EtatVide
                  icone={<CheckCircle2 className="size-5" />}
                  titre="Aucun projet en retard"
                  message="Toutes les échéances sont tenues."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {enRetard.map((projet) => (
                    <li
                      key={projet.id}
                      className="flex items-start gap-3 px-5 py-3"
                    >
                      <CircleAlert className="mt-0.5 size-4 shrink-0 text-alerte-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-nuit-900">
                          {projet.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-nuit-500">
                          {projet.brand.name} · {projet.code}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-alerte-50 px-2 py-0.5 text-xs font-medium text-alerte-700">
                        {Math.abs(joursRestants(projet.dueDate)!)} j
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
