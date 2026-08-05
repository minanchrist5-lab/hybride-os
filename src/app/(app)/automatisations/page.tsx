import { AlertTriangle, Play, Workflow } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EtatVide } from "@/components/ui/states";
import { ACTIONS, DECLENCHEURS } from "@/lib/automatisation/catalogue";
import type { ActionConfiguree, Condition } from "@/lib/automatisation/catalogue";
import {
  basculerRegle,
  executerMaintenant,
  installerReglesUsine,
} from "./actions";

export const metadata = { title: "Automatisations — Hybride OS" };
export const dynamic = "force-dynamic";

const HORODATAGE = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Africa/Abidjan",
});

export default async function PageAutomatisations() {
  const acteur = await exigerActeur();
  exiger(acteur, "automatisation.gerer");

  const [regles, journal, enAttente] = await Promise.all([
    prisma.automationRule.findMany({
      where: { organizationId: acteur.organizationId },
      orderBy: [{ active: "desc" }, { libelle: "asc" }],
      select: {
        id: true,
        libelle: true,
        description: true,
        declencheur: true,
        cron: true,
        conditions: true,
        actions: true,
        effetExterne: true,
        active: true,
        dernierLancement: true,
        _count: { select: { executions: true } },
      },
    }),
    prisma.automationRun.findMany({
      where: { organizationId: acteur.organizationId },
      orderBy: { executeLe: "desc" },
      take: 40,
      select: {
        id: true,
        statut: true,
        motif: true,
        erreur: true,
        actionsProduites: true,
        dureeMs: true,
        executeLe: true,
        rule: { select: { libelle: true } },
      },
    }),
    prisma.domainEvent.count({ where: { processedAt: null } }),
  ]);

  const actives = regles.filter((r) => r.active).length;

  return (
    <Page
      titre="Automatisations"
      sousTitre={`${actives} règle${actives > 1 ? "s" : ""} active${actives > 1 ? "s" : ""} sur ${regles.length} · ${enAttente} événement${enAttente > 1 ? "s" : ""} en attente`}
      action={
        <div className="flex flex-wrap gap-2">
          {regles.length === 0 && (
            <form action={installerReglesUsine}>
              <Button type="submit" variante="contour">
                Installer les règles d&apos;usine
              </Button>
            </form>
          )}
          <form action={executerMaintenant}>
            <Button type="submit">
              <Play className="size-4" aria-hidden />
              Exécuter maintenant
            </Button>
          </form>
        </div>
      }
    >
      {regles.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Workflow className="size-5" />}
            titre="Aucune automatisation"
            message="Installez les règles d'usine pour partir d'une base. Elles arrivent toutes désactivées : vous choisissez lesquelles activer."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {regles.map((regle) => {
            const actions = Array.isArray(regle.actions)
              ? (regle.actions as ActionConfiguree[])
              : [];
            const conditions = Array.isArray(regle.conditions)
              ? (regle.conditions as Condition[])
              : [];

            return (
              <Card key={regle.id}>
                <CardBody className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-nuit-900">
                          {regle.libelle}
                        </p>
                        <Badge ton={regle.active ? "succes" : "neutre"}>
                          {regle.active ? "Active" : "Inactive"}
                        </Badge>
                        {regle.effetExterne && (
                          <Badge ton="alerte">Effet externe</Badge>
                        )}
                      </div>
                      {regle.description && (
                        <p className="mt-1 text-sm text-nuit-500">
                          {regle.description}
                        </p>
                      )}
                    </div>

                    <form action={basculerRegle} className="shrink-0">
                      <input type="hidden" name="id" value={regle.id} />
                      <Button
                        type="submit"
                        variante={regle.active ? "contour" : "principal"}
                        taille="sm"
                      >
                        {regle.active ? "Désactiver" : "Activer"}
                      </Button>
                    </form>
                  </div>

                  {regle.effetExterne && !regle.active && (
                    <p className="flex items-start gap-2 rounded bg-alerte-50 px-3 py-2 text-sm text-alerte-700">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                      Cette règle produit un effet hors de l&apos;agence. Elle
                      n&apos;agira qu&apos;une fois activée ici, délibérément.
                    </p>
                  )}

                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-nuit-500">
                        Déclencheur
                      </dt>
                      <dd className="mt-0.5 text-nuit-800">
                        {regle.declencheur
                          ? (DECLENCHEURS[
                              regle.declencheur as keyof typeof DECLENCHEURS
                            ] ?? regle.declencheur)
                          : regle.cron
                            ? `Planifié — ${regle.cron}`
                            : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-nuit-500">
                        Dernier lancement
                      </dt>
                      <dd className="mt-0.5 text-nuit-800">
                        {regle.dernierLancement
                          ? HORODATAGE.format(regle.dernierLancement)
                          : "jamais"}
                        <span className="ml-2 text-xs text-nuit-500">
                          {regle._count.executions} exécution
                          {regle._count.executions > 1 ? "s" : ""}
                        </span>
                      </dd>
                    </div>
                  </dl>

                  {conditions.length > 0 && (
                    <div>
                      <p className="text-xs uppercase tracking-wide text-nuit-500">
                        Conditions
                      </p>
                      <ul className="mt-1 space-y-0.5">
                        {conditions.map((c, i) => (
                          <li key={i} className="text-sm text-nuit-700">
                            {c.champ} {c.operateur}
                            {c.valeur !== undefined && ` « ${c.valeur} »`}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <p className="text-xs uppercase tracking-wide text-nuit-500">
                      Actions
                    </p>
                    <ol className="mt-1 space-y-0.5">
                      {actions.map((a, i) => (
                        <li key={i} className="text-sm text-nuit-700">
                          {i + 1}. {ACTIONS[a.type]?.libelle ?? a.type}
                          {ACTIONS[a.type]?.effetExterne && (
                            <span className="ml-2 text-xs text-alerte-700">
                              effet externe
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* Journal d'exécution ------------------------------------------- */}
      <Card className="mt-6">
        <CardHeader
          titre="Journal d'exécution"
          sousTitre="Y compris ce qui n'a rien produit : une règle qui ne se déclenche pas est une information"
        />
        <CardBody className="p-0">
          {journal.length === 0 ? (
            <EtatVide
              titre="Aucune exécution"
              message="Le journal se remplira au premier passage du moteur."
            />
          ) : (
            <ul className="divide-y divide-border-subtle">
              {journal.map((execution) => {
                const produites = Array.isArray(execution.actionsProduites)
                  ? (execution.actionsProduites as string[])
                  : [];
                return (
                  <li key={execution.id} className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        ton={
                          execution.statut === "SUCCES"
                            ? "succes"
                            : execution.statut === "ECHEC"
                              ? "alerte"
                              : "neutre"
                        }
                      >
                        {execution.statut === "SUCCES"
                          ? "Exécutée"
                          : execution.statut === "ECHEC"
                            ? "Échec"
                            : "Ignorée"}
                      </Badge>
                      <span className="text-sm font-medium text-nuit-900">
                        {execution.rule.libelle}
                      </span>
                      <span className="ml-auto text-xs text-nuit-500">
                        {HORODATAGE.format(execution.executeLe)}
                        {execution.dureeMs !== null && ` · ${execution.dureeMs} ms`}
                      </span>
                    </div>

                    {execution.motif && (
                      <p className="mt-1 text-sm text-nuit-500">
                        {execution.motif}
                      </p>
                    )}
                    {execution.erreur && (
                      <p className="mt-1 rounded bg-alerte-50 px-2 py-1 text-sm text-alerte-700">
                        {execution.erreur}
                      </p>
                    )}
                    {produites.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5">
                        {produites.map((action, i) => (
                          <li key={i} className="text-sm text-nuit-600">
                            → {action}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </Page>
  );
}
