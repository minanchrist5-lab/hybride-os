import Link from "next/link";
import { exigerActeur, exiger } from "@/lib/auth/session";
import { filtreMarquesVisibles } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EtatVide } from "@/components/ui/states";
import { METIER } from "@/lib/libelles";
import { formaterDuree } from "@/lib/utils";

export const metadata = { title: "Rapports — Hybride OS" };

const TERMINES = ["APPROUVE", "LIVRE", "ARCHIVE"] as const;

/** Barre de charge : verte sous la capacité, orange au-delà. */
function Jauge({ valeur, maximum }: { valeur: number; maximum: number }) {
  const ratio = maximum > 0 ? Math.min(valeur / maximum, 1.5) : 0;
  const surcharge = valeur > maximum;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
      <div
        className={surcharge ? "h-full bg-alerte-500" : "h-full bg-succes-500"}
        style={{ width: `${Math.min(ratio * 100, 100)}%` }}
      />
    </div>
  );
}

export default async function PageRapports() {
  const acteur = await exigerActeur();
  exiger(acteur, "rapport.voir");

  const portee = filtreMarquesVisibles(acteur);

  const [taches, collaborateurs, marques] = await Promise.all([
    prisma.task.findMany({
      where: { ...portee, status: { notIn: [...TERMINES] } },
      select: {
        assigneeId: true,
        brandId: true,
        metier: true,
        estimatedMinutes: true,
      },
    }),
    prisma.user.findMany({
      where: { organizationId: acteur.organizationId, status: "ACTIF" },
      select: {
        id: true,
        name: true,
        metier: true,
        capacityHoursPerWeek: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.brand.findMany({
      where: { organizationId: acteur.organizationId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const cumul = (clef: (t: (typeof taches)[number]) => string | null) => {
    const total = new Map<string, number>();
    for (const tache of taches) {
      const k = clef(tache);
      if (!k) continue;
      total.set(k, (total.get(k) ?? 0) + (tache.estimatedMinutes ?? 0));
    }
    return total;
  };

  const parPersonne = cumul((t) => t.assigneeId);
  const parMarque = cumul((t) => t.brandId);
  const parMetier = cumul((t) => t.metier);

  const chargeTotale = [...parPersonne.values()].reduce((a, b) => a + b, 0);

  return (
    <Page
      titre="Rapports"
      action={
        <Link
          href="/rapports/digital"
          className="inline-flex h-9 items-center rounded-[--radius-control] border border-border-strong px-3 text-sm font-medium text-nuit-800 transition-colors hover:border-action-500"
        >
          Bilans digitaux
        </Link>
      }
      sousTitre="Charge à venir, calculée sur les durées estimées des tâches non terminées"
    >
      {chargeTotale === 0 ? (
        <Card>
          <EtatVide
            titre="Pas encore de charge mesurable"
            message="Les rapports se remplissent dès que les tâches portent une durée estimée."
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <CardHeader
              titre="Charge par collaborateur"
              sousTitre="Comparée à la capacité hebdomadaire configurée"
            />
            <CardBody className="space-y-4">
              {collaborateurs.map((personne) => {
                const charge = parPersonne.get(personne.id) ?? 0;
                const capacite = personne.capacityHoursPerWeek * 60;
                const semaines = capacite > 0 ? charge / capacite : 0;
                return (
                  <div key={personne.id}>
                    <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-nuit-900">
                        {personne.name}
                        <span className="ml-2 text-xs font-normal text-nuit-500">
                          {METIER[personne.metier]}
                        </span>
                      </p>
                      <p className="text-xs text-nuit-500">
                        {formaterDuree(charge)}
                        {semaines > 0 &&
                          ` · ${semaines.toFixed(1)} sem. de capacité`}
                      </p>
                    </div>
                    <Jauge valeur={charge} maximum={capacite} />
                  </div>
                );
              })}
            </CardBody>
          </Card>

          <Card>
            <CardHeader titre="Charge par marque" />
            <CardBody className="space-y-3">
              {marques.map((marque) => {
                const charge = parMarque.get(marque.id) ?? 0;
                return (
                  <div key={marque.id}>
                    <div className="mb-1 flex items-baseline justify-between gap-2">
                      <p className="text-sm text-nuit-900">{marque.name}</p>
                      <p className="text-xs text-nuit-500">
                        {formaterDuree(charge)}
                      </p>
                    </div>
                    <Jauge valeur={charge} maximum={chargeTotale} />
                  </div>
                );
              })}
            </CardBody>
          </Card>

          <Card>
            <CardHeader titre="Charge par métier" />
            <CardBody className="space-y-3">
              {[...parMetier.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([metier, charge]) => (
                  <div key={metier}>
                    <div className="mb-1 flex items-baseline justify-between gap-2">
                      <p className="text-sm text-nuit-900">{METIER[metier]}</p>
                      <p className="text-xs text-nuit-500">
                        {formaterDuree(charge)}
                      </p>
                    </div>
                    <Jauge valeur={charge} maximum={chargeTotale} />
                  </div>
                ))}
            </CardBody>
          </Card>
        </div>
      )}
    </Page>
  );
}
