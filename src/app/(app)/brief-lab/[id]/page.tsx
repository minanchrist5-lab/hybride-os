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
    },
  });

  if (!brief || !peutVoirMarque(acteur, brief.brandId)) notFound();

  const peutSupprimer = peut(acteur, "brief.creer", { brandId: brief.brandId });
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
