import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, HelpCircle, Sparkles } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peutVoirMarque, peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { STATUT_BRIEF, tonStatut } from "@/lib/libelles";
import { formaterDate } from "@/lib/utils";
import { SupprimerBrief } from "./supprimer-brief";
import { LancerProjet } from "./lancer-projet";

export const metadata = { title: "Brief — Hybride OS" };

type Analyse = {
  synthese?: string;
  objectifs?: string[];
  cible?: string[];
  messagesCles?: string[];
  questionsClient?: string[];
  anglesCreatifs?: string[];
  risques?: string[];
  kpis?: string[];
};

export default async function PageBrief({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const brief = await prisma.brief.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      titre: true,
      statut: true,
      synthese: true,
      analyse: true,
      texteSource: true,
      modele: true,
      genereLe: true,
      brandId: true,
      brand: { select: { name: true } },
      projet: { select: { id: true, code: true, name: true } },
    },
  });

  if (!brief || !peutVoirMarque(acteur, brief.brandId)) notFound();

  const peutSupprimer = peut(acteur, "brief.creer", { brandId: brief.brandId });
  const peutLancer =
    peut(acteur, "brief.qualifier", { brandId: brief.brandId }) &&
    brief.statut === "QUALIFIE" &&
    !brief.projet;
  const analyse = (brief.analyse ?? {}) as Analyse;

  return (
    <Page
      titre={brief.titre}
      sousTitre={brief.brand.name}
      action={peutSupprimer ? <SupprimerBrief id={brief.id} /> : undefined}
    >
      <Link
        href="/brief-lab"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Tous les briefs
      </Link>

      {/* Suite du brief : soit on lance le projet, soit on rejoint celui
          qui l'a déjà été. Un brief qualifié sans suite visible est une
          impasse — l'écran doit toujours montrer le pas suivant. */}
      {brief.projet ? (
        <Card className="mb-4 border-succes-500/30">
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-nuit-900">
                Projet lancé depuis ce brief
              </p>
              <p className="mt-0.5 text-sm text-nuit-500">
                <code className="text-xs">{brief.projet.code}</code> ·{" "}
                {brief.projet.name}
              </p>
            </div>
            <Link
              href={`/projets/${brief.projet.id}`}
              className="text-sm font-medium text-action-500 hover:underline"
            >
              Ouvrir le projet
            </Link>
          </CardBody>
        </Card>
      ) : peutLancer ? (
        <Card className="mb-4">
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-nuit-900">
                Ce brief est qualifié
              </p>
              <p className="mt-0.5 text-sm text-nuit-500">
                Le lancer crée un projet rattaché, dont vous serez responsable.
              </p>
            </div>
            <LancerProjet id={brief.id} />
          </CardBody>
        </Card>
      ) : null}

      <div className="mb-4 flex items-center gap-2">
        <Badge ton={tonStatut(brief.statut)}>
          {STATUT_BRIEF[brief.statut] ?? brief.statut}
        </Badge>
        {brief.modele && (
          <span className="inline-flex items-center gap-1 text-xs text-nuit-400">
            <Sparkles className="size-3.5" />
            {brief.modele}
            {brief.genereLe && ` · ${formaterDate(brief.genereLe)}`}
          </span>
        )}
      </div>

      {brief.synthese && (
        <Card className="mb-4">
          <CardBody>
            <p className="text-xs font-medium uppercase tracking-wide text-nuit-500">
              Synthèse
            </p>
            <p className="mt-1 text-sm leading-relaxed text-nuit-800">
              {brief.synthese}
            </p>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <SectionListe titre="Objectifs" items={analyse.objectifs} />
        <SectionListe titre="Cible" items={analyse.cible} />
        <SectionListe titre="Messages-clés" items={analyse.messagesCles} />
        <SectionListe
          titre="Questions à poser au client"
          items={analyse.questionsClient}
          icone={<HelpCircle className="size-4 text-action-500" />}
        />
        <SectionListe titre="Angles créatifs" items={analyse.anglesCreatifs} />
        <SectionListe titre="Risques et angles morts" items={analyse.risques} />
        <SectionListe titre="Indicateurs proposés" items={analyse.kpis} />
      </div>

      <Card className="mt-4">
        <CardHeader titre="Brief source" sousTitre="Le texte reçu du client, tel quel." />
        <CardBody>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-nuit-700">
            {brief.texteSource}
          </p>
        </CardBody>
      </Card>
    </Page>
  );
}

function SectionListe({
  titre,
  items,
  icone,
}: {
  titre: string;
  items?: string[];
  icone?: React.ReactNode;
}) {
  if (!items || items.length === 0) return null;
  return (
    <Card>
      <CardHeader titre={titre} />
      <CardBody>
        <ul className="space-y-2">
          {items.map((item, i) => (
            <li key={i} className="flex gap-2 text-sm text-nuit-800">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-nuit-300" />
              <span className="leading-relaxed">
                {icone && <span className="mr-1 inline-block align-middle">{icone}</span>}
                {item}
              </span>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
