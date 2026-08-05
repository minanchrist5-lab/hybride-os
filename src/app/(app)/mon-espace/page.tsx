import Link from "next/link";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { METIER, STATUT_TACHE, tonStatut } from "@/lib/libelles";
import { formaterDate, formaterDuree, joursRestants } from "@/lib/utils";

export const metadata = { title: "Mon espace — Hybride OS" };

/**
 * L'accroche change selon le métier : un DA et un chef de publicité ne
 * viennent pas chercher la même chose en ouvrant leur espace.
 */
const ACCROCHE: Record<string, string> = {
  DIRECTION: "Votre portefeuille et ce qui attend votre arbitrage.",
  CHEF_DE_PUBLICITE: "Vos marques, du brief qualifié à la livraison.",
  DIRECTION_ARTISTIQUE:
    "Vos créations en cours et les contraintes de marque à respecter.",
  COMMUNITY_MANAGEMENT: "Vos marques éditoriales et vos contenus à produire.",
  PRODUCTION: "Vos tournages, vos livrables et leurs versions.",
  ADMINISTRATION: "Configuration et supervision de la plateforme.",
};

const TERMINES = ["APPROUVE", "LIVRE", "ARCHIVE"] as const;

export default async function PageMonEspace() {
  const acteur = await exigerActeur();

  const [utilisateur, mesTaches, mesMarques, mesValidations] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: acteur.id },
        select: { name: true, jobTitle: true, capacityHoursPerWeek: true },
      }),

      prisma.task.findMany({
        where: { assigneeId: acteur.id, status: { notIn: [...TERMINES] } },
        orderBy: [{ dueDate: "asc" }],
        select: {
          id: true,
          title: true,
          status: true,
          dueDate: true,
          estimatedMinutes: true,
          project: { select: { id: true, name: true } },
          brandId: true,
        },
      }),

      prisma.brand.findMany({
        where: acteur.permissions.has("portefeuille.voir")
          ? { organizationId: acteur.organizationId, isActive: true }
          : { id: { in: [...acteur.brandIds] } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true },
      }),

      prisma.approval.count({
        where: { approverId: acteur.id, status: "EN_ATTENTE" },
      }),
    ]);

  // Charge à venir : somme des durées estimées des tâches non terminées.
  const chargeMinutes = mesTaches.reduce(
    (somme, t) => somme + (t.estimatedMinutes ?? 0),
    0,
  );
  const capaciteHebdo = (utilisateur?.capacityHoursPerWeek ?? 35) * 60;
  const semaines = capaciteHebdo > 0 ? chargeMinutes / capaciteHebdo : 0;

  return (
    <Page
      titre={utilisateur?.name ?? "Mon espace"}
      sousTitre={ACCROCHE[acteur.metier] ?? METIER[acteur.metier]}
    >
      {/* Repères chiffrés ------------------------------------------------ */}
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardBody>
            <p className="text-xs uppercase tracking-wide text-nuit-500">
              Tâches actives
            </p>
            <p className="mt-1 text-2xl font-semibold text-nuit-900">
              {mesTaches.length}
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs uppercase tracking-wide text-nuit-500">
              Charge estimée
            </p>
            <p className="mt-1 text-2xl font-semibold text-nuit-900">
              {formaterDuree(chargeMinutes)}
            </p>
            <p className="mt-0.5 text-xs text-nuit-500">
              {semaines > 0
                ? `≈ ${semaines.toFixed(1)} semaine${semaines >= 2 ? "s" : ""} de travail`
                : "Aucune charge planifiée"}
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs uppercase tracking-wide text-nuit-500">
              Validations à rendre
            </p>
            <p className="mt-1 text-2xl font-semibold text-nuit-900">
              {mesValidations}
            </p>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader titre="Mes tâches" />
            <CardBody className="p-0">
              {mesTaches.length === 0 ? (
                <EtatVide
                  titre="Aucune tâche active"
                  message="Rien ne vous est affecté pour le moment."
                />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {mesTaches.map((tache) => {
                    const restant = joursRestants(tache.dueDate);
                    const enRetard = restant !== null && restant < 0;
                    return (
                      <li key={tache.id} className="px-5 py-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-sm font-medium text-nuit-900">
                            {tache.title}
                          </p>
                          <Badge ton={tonStatut(tache.status)}>
                            {STATUT_TACHE[tache.status]}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-nuit-500">
                          {tache.project ? (
                            <Link
                              href={`/projets/${tache.project.id}`}
                              className="hover:text-action-600"
                            >
                              {tache.project.name}
                            </Link>
                          ) : (
                            "Sans projet"
                          )}
                          {tache.estimatedMinutes
                            ? ` · ${formaterDuree(tache.estimatedMinutes)}`
                            : ""}
                          {" · "}
                          {enRetard ? (
                            <span className="font-medium text-alerte-700">
                              {Math.abs(restant!)} j de retard
                            </span>
                          ) : (
                            formaterDate(tache.dueDate)
                          )}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <Card>
          <CardHeader titre="Mes marques" />
          <CardBody className="p-0">
            {mesMarques.length === 0 ? (
              <EtatVide
                titre="Aucune marque"
                message="Aucune marque ne vous est affectée."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {mesMarques.map((marque) => (
                  <li key={marque.id}>
                    <Link
                      href={`/clients/${marque.slug}`}
                      className="block px-5 py-2.5 text-sm text-nuit-900 hover:bg-surface-muted hover:text-action-600"
                    >
                      {marque.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </Page>
  );
}
