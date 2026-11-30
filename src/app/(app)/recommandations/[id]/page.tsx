import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles, Check, Lightbulb } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peutVoirMarque, peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STATUT_RECOMMANDATION, tonStatut } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import { SupprimerRecommandation } from "./supprimer-recommandation";
import { validerRecommandation } from "../actions";

export const metadata = { title: "Recommandation — Hybride OS" };

type Contenu = {
  contexte?: string;
  objectifs?: string[];
  cibles?: { nom: string; description: string; attente: string }[];
  concurrence?: { nom: string; priseDeParole: string; faille: string }[];
  auditMarque?: { canal: string; etat: string; correction: string }[];
  enseignements?: string[];
  mesure?: { indicateur: string; cible: string; source: string }[];
  budgetIndicatif?: { poste: string; montant: string }[];
  pointsAValider?: string[];
  synthese?: string;
  insight?: string;
  ideeDirectrice?: string;
  axesStrategiques?: string[];
  dispositif?: { canal: string; role: string; actions: string[] }[];
  phases?: { nom: string; objectif: string; duree?: string }[];
  prochainEtapes?: string[];
};

export default async function PageRecommandation({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const reco = await prisma.recommandation.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      titre: true,
      statut: true,
      synthese: true,
      contenu: true,
      consignes: true,
      modele: true,
      genereLe: true,
      brandId: true,
      projectId: true,
      brand: { select: { name: true } },
      brief: { select: { id: true, titre: true } },
    },
  });

  if (!reco || !peutVoirMarque(acteur, reco.brandId)) notFound();

  const peutModifier = peut(acteur, "recommandation.creer", {
    brandId: reco.brandId,
  });
  const peutValider =
    reco.statut === "A_VALIDER" &&
    peut(acteur, "recommandation.valider", { brandId: reco.brandId });
  const contenu = (reco.contenu ?? {}) as Contenu;

  return (
    <Page
      titre={reco.titre}
      sousTitre={reco.brand.name}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {peutValider && (
            <form action={validerRecommandation}>
              <input type="hidden" name="id" value={reco.id} />
              <Button type="submit">
                <Check /> Valider
              </Button>
            </form>
          )}
          {peutModifier && <SupprimerRecommandation id={reco.id} />}
        </div>
      }
    >
      <Link
        href="/recommandations"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Toutes les recommandations
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge ton={tonStatut(reco.statut)}>
          {STATUT_RECOMMANDATION[reco.statut] ?? reco.statut}
        </Badge>
        {reco.brief && (
          <Link
            href={`/brief-lab/${reco.brief.id}`}
            className="text-xs text-action-600 hover:underline"
          >
            ← à partir du brief « {reco.brief.titre} »
          </Link>
        )}
        {reco.modele && (
          <span className="inline-flex items-center gap-1 text-xs text-nuit-400">
            <Sparkles className="size-3.5" />
            {reco.modele}
            {reco.genereLe && ` · ${formaterDate(reco.genereLe)}`}
          </span>
        )}
      </div>

      {reco.statut === "VALIDEE" && reco.projectId && (
        <Card className="mb-4 border-action-500/30 bg-action-500/5">
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-nuit-900">
                Budget et devis générés
              </p>
              <p className="text-sm text-nuit-600">
                Le dispositif a rempli l&apos;offre « Recommandé » et un devis
                brouillon. Ajustez les lignes et les montants, puis mettez le
                devis à jour.
              </p>
            </div>
            <Link
              href={`/budgets/${reco.projectId}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-control bg-action-plein px-3 py-2 text-sm font-medium text-white hover:bg-action-plein-survol"
            >
              Ouvrir le budget & devis
            </Link>
          </CardBody>
        </Card>
      )}

      {reco.synthese && (
        <Card className="mb-4">
          <CardBody>
            <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
              En bref
            </p>
            <p className="mt-1 text-sm leading-relaxed text-nuit-800">
              {reco.synthese}
            </p>
          </CardBody>
        </Card>
      )}

      {/* Le diagnostic vient avant la proposition : c'est lui qui la rend
          défendable devant un client, qui connaît son marché mieux que nous. */}
      {contenu.contexte && (
        <Card className="mb-4">
          <CardHeader titre="Contexte" sousTitre="La situation du client cette année." />
          <CardBody>
            <p className="text-sm leading-relaxed text-nuit-800">{contenu.contexte}</p>
          </CardBody>
        </Card>
      )}

      {contenu.objectifs && contenu.objectifs.length > 0 && (
        <Card className="mb-4">
          <CardHeader titre="Objectifs" />
          <CardBody>
            <ul className="space-y-1.5">
              {contenu.objectifs.map((o, i) => (
                <li key={i} className="text-sm leading-relaxed text-nuit-800">
                  — {o}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {contenu.cibles && contenu.cibles.length > 0 && (
        <Card className="mb-4">
          <CardHeader titre="Cibles" sousTitre="Décrites comme des personnes, pas comme des tranches d'âge." />
          <CardBody className="grid gap-3 sm:grid-cols-2">
            {contenu.cibles.map((c, i) => (
              <div key={i} className="rounded-control border border-border-subtle p-3">
                <p className="text-sm font-medium text-nuit-900">{c.nom}</p>
                <p className="mt-1 text-sm leading-relaxed text-nuit-600">{c.description}</p>
                <p className="mt-2 text-sm leading-relaxed text-nuit-800">
                  <span className="text-nuit-500">Attend : </span>{c.attente}
                </p>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {contenu.concurrence && contenu.concurrence.length > 0 && (
        <Card className="mb-4">
          <CardHeader
            titre="Ce que font les concurrents"
            sousTitre="À compléter par l'équipe : l'assistant ne cite que ce que le brief lui a donné."
          />
          <CardBody className="space-y-3">
            {contenu.concurrence.map((c, i) => (
              <div key={i} className="rounded-control border border-border-subtle p-3">
                <p className="text-sm font-medium text-nuit-900">{c.nom}</p>
                <p className="mt-1 text-sm leading-relaxed text-nuit-600">{c.priseDeParole}</p>
                <p className="mt-2 text-sm leading-relaxed text-action-600">
                  Faille à occuper : {c.faille}
                </p>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {contenu.auditMarque && contenu.auditMarque.length > 0 && (
        <Card className="mb-4">
          <CardHeader titre="Ce que fait déjà la marque" sousTitre="Canal par canal." />
          <CardBody>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border-subtle text-left">
                    <th className="pb-2 pr-3 font-medium text-nuit-500">Canal</th>
                    <th className="pb-2 pr-3 font-medium text-nuit-500">État constaté</th>
                    <th className="pb-2 font-medium text-nuit-500">À corriger</th>
                  </tr>
                </thead>
                <tbody>
                  {contenu.auditMarque.map((a, i) => (
                    <tr key={i} className="border-b border-border-subtle last:border-0">
                      <td className="py-2 pr-3 font-medium text-nuit-900">{a.canal}</td>
                      <td className="py-2 pr-3 text-nuit-600">{a.etat}</td>
                      <td className="py-2 text-nuit-800">{a.correction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      {contenu.enseignements && contenu.enseignements.length > 0 && (
        <Card className="mb-4">
          <CardHeader
            titre="Ce que le diagnostic nous apprend"
            sousTitre="C'est ce qui justifie la proposition qui suit."
          />
          <CardBody>
            <ul className="space-y-1.5">
              {contenu.enseignements.map((e, i) => (
                <li key={i} className="text-sm leading-relaxed text-nuit-800">
                  — {e}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {contenu.insight && (
          <Card>
            <CardHeader titre="Insight" />
            <CardBody>
              <p className="text-sm leading-relaxed text-nuit-800">
                {contenu.insight}
              </p>
            </CardBody>
          </Card>
        )}
        {contenu.ideeDirectrice && (
          <Card>
            <CardHeader titre="Idée directrice" />
            <CardBody>
              <p className="flex gap-2 text-sm leading-relaxed text-nuit-800">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-action-500" />
                {contenu.ideeDirectrice}
              </p>
            </CardBody>
          </Card>
        )}
      </div>

      {contenu.axesStrategiques && contenu.axesStrategiques.length > 0 && (
        <Card className="mt-4">
          <CardHeader titre="Axes stratégiques" />
          <CardBody>
            <ul className="space-y-2">
              {contenu.axesStrategiques.map((axe, i) => (
                <li key={i} className="flex gap-2 text-sm text-nuit-800">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-nuit-300" />
                  <span className="leading-relaxed">{axe}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {contenu.dispositif && contenu.dispositif.length > 0 && (
        <Card className="mt-4">
          <CardHeader titre="Dispositif" sousTitre="Canal par canal." />
          <CardBody className="space-y-3">
            {contenu.dispositif.map((d, i) => (
              <div
                key={i}
                className="rounded-control border border-border-subtle p-3"
              >
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-semibold text-nuit-900">
                    {d.canal}
                  </span>
                  <span className="text-xs text-nuit-500">{d.role}</span>
                </div>
                {d.actions?.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {d.actions.map((a, j) => (
                      <li key={j} className="flex gap-2 text-sm text-nuit-700">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-nuit-300" />
                        <span className="leading-relaxed">{a}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {contenu.phases && contenu.phases.length > 0 && (
        <Card className="mt-4">
          <CardHeader titre="Déroulé" />
          <CardBody>
            <ol className="space-y-3">
              {contenu.phases.map((p, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-xs font-semibold text-nuit-600">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-nuit-900">{p.nom}</p>
                    <p className="text-sm text-nuit-600">{p.objectif}</p>
                  </div>
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>
      )}

      {contenu.mesure && contenu.mesure.length > 0 && (
        <Card className="mt-4">
          <CardHeader
            titre="Comment on saura que ça a marché"
            sousTitre="Indicateurs rattachés aux objectifs énoncés plus haut."
          />
          <CardBody className="overflow-x-auto">
            <table className="w-full min-w-[32rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left">
                  <th className="pb-2 pr-3 text-xs font-medium text-nuit-500">
                    Indicateur
                  </th>
                  <th className="pb-2 pr-3 text-xs font-medium text-nuit-500">
                    Cible
                  </th>
                  <th className="pb-2 text-xs font-medium text-nuit-500">
                    Source de la mesure
                  </th>
                </tr>
              </thead>
              <tbody>
                {contenu.mesure.map((m, i) => (
                  <tr
                    key={i}
                    className="border-b border-border-subtle last:border-0"
                  >
                    <td className="py-2 pr-3 text-nuit-900">{m.indicateur}</td>
                    <td className="py-2 pr-3 text-nuit-700">{m.cible}</td>
                    <td className="py-2 text-nuit-500">{m.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      )}

      {contenu.budgetIndicatif && contenu.budgetIndicatif.length > 0 && (
        <Card className="mt-4">
          <CardHeader
            titre="Budget indicatif"
            sousTitre="Une structure de coûts, pas un devis. Le chiffrage ferme se fait dans Budgets et devis."
          />
          <CardBody>
            <ul className="space-y-1.5">
              {contenu.budgetIndicatif.map((b, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border-subtle pb-1.5 text-sm last:border-0"
                >
                  <span className="text-nuit-800">{b.poste}</span>
                  <span className="tabular-nums text-nuit-600">{b.montant}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {contenu.pointsAValider && contenu.pointsAValider.length > 0 && (
        <Card className="mt-4 border-attention-500/30">
          <CardHeader
            titre="À trancher avec le client"
            sousTitre="Ce qui reste ouvert. Mieux vaut le poser en réunion que le découvrir en production."
          />
          <CardBody>
            <ul className="space-y-1.5">
              {contenu.pointsAValider.map((x, i) => (
                <li key={i} className="text-sm leading-relaxed text-nuit-800">
                  — {x}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {contenu.prochainEtapes && contenu.prochainEtapes.length > 0 && (
        <Card className="mt-4">
          <CardHeader titre="Prochaines étapes" />
          <CardBody>
            <ul className="space-y-2">
              {contenu.prochainEtapes.map((e, i) => (
                <li key={i} className="flex gap-2 text-sm text-nuit-800">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-nuit-300" />
                  <span className="leading-relaxed">{e}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </Page>
  );
}
