import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Send, Sparkles } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formaterDate } from "@/lib/utils";
import { TableauBord } from "@/components/rapport/tableau-bord";
import type { Chiffres } from "@/lib/rapport/agregation";
import { Commentaire } from "./commentaire";
import { validerRapport, marquerEnvoye } from "../actions";

export const metadata = { title: "Bilan digital — Hybride OS" };
export const dynamic = "force-dynamic";

const TON: Record<string, "attention" | "neutre" | "succes"> = {
  BROUILLON: "attention",
  VALIDE: "neutre",
  ENVOYE: "succes",
};

const LIBELLE: Record<string, string> = {
  BROUILLON: "Brouillon",
  VALIDE: "Validé",
  ENVOYE: "Envoyé au client",
};

export default async function PageBilan({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avertissement?: string }>;
}) {
  const { id } = await params;
  const { avertissement } = await searchParams;
  const acteur = await exigerActeur();

  const rapport = await prisma.rapportDigital.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      mois: true,
      statut: true,
      chiffres: true,
      synthese: true,
      faitsMarquants: true,
      recommandations: true,
      modele: true,
      genereLe: true,
      valideLe: true,
      envoyeLe: true,
      brandId: true,
      brand: { select: { name: true } },
    },
  });

  if (!rapport || !peutVoirMarque(acteur, rapport.brandId)) notFound();

  const chiffres = rapport.chiffres as unknown as Chiffres;
  const peutEcrire =
    peut(acteur, "editorial.produire", { brandId: rapport.brandId }) &&
    rapport.statut !== "ENVOYE";
  const peutValider =
    peut(acteur, "recommandation.valider", { brandId: rapport.brandId }) &&
    rapport.statut === "BROUILLON" &&
    Boolean(rapport.synthese);
  const peutEnvoyer =
    peut(acteur, "editorial.produire", { brandId: rapport.brandId }) &&
    rapport.statut === "VALIDE";

  const mois = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(rapport.mois);

  return (
    <Page titre={`${rapport.brand.name} — ${mois}`} sousTitre="Bilan digital">
      <Link
        href="/rapports/digital"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden /> Tous les bilans
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge ton={TON[rapport.statut] ?? "neutre"}>
          {LIBELLE[rapport.statut] ?? rapport.statut}
        </Badge>
        {rapport.genereLe && (
          <span className="text-xs text-nuit-400">
            Chiffres arrêtés le {formaterDate(rapport.genereLe)}
          </span>
        )}
        {rapport.envoyeLe && (
          <span className="text-xs text-succes-700">
            Envoyé le {formaterDate(rapport.envoyeLe)}
          </span>
        )}
      </div>

      {avertissement && (
        <Card className="mb-4 border-attention-500/40">
          <CardBody>
            <p className="text-sm text-nuit-800">
              Les chiffres ont bien été calculés, mais le commentaire n&apos;a
              pas pu être rédigé : {avertissement} Écrivez-le vous-même
              ci-dessous.
            </p>
          </CardBody>
        </Card>
      )}

      <Card className="mb-5">
        <CardHeader
          titre="Les chiffres du mois"
          sousTitre="Agrégés depuis le calendrier éditorial et figés à la génération : ce bilan montrera toujours ce qu'il montre aujourd'hui."
        />
        <CardBody>
          <TableauBord chiffres={chiffres} />
        </CardBody>
      </Card>

      <Card className="mb-5">
        <CardHeader
          titre="L'analyse"
          sousTitre={
            rapport.modele
              ? "Proposée par l'assistant à partir des chiffres ci-dessus. Réécrivez-la : c'est vous qui la signez."
              : "À rédiger."
          }
        />
        <CardBody>
          {rapport.modele && (
            <p className="mb-3 inline-flex items-center gap-1 text-xs text-nuit-400">
              <Sparkles className="size-3.5" aria-hidden />
              Première version proposée par {rapport.modele}
            </p>
          )}
          <Commentaire
            id={rapport.id}
            synthese={rapport.synthese ?? ""}
            faitsMarquants={(rapport.faitsMarquants as string[]) ?? []}
            recommandations={(rapport.recommandations as string[]) ?? []}
            modifiable={peutEcrire}
          />
        </CardBody>
      </Card>

      {(peutValider || peutEnvoyer) && (
        <Card>
          <CardHeader
            titre="Suite"
            sousTitre="Marquer comme envoyé ne transmet rien : c'est vous qui envoyez, l'application en garde la trace."
          />
          <CardBody className="flex flex-wrap gap-2">
            {peutValider && (
              <form action={validerRapport}>
                <input type="hidden" name="id" value={rapport.id} />
                <Button type="submit">
                  <CheckCircle2 /> Valider le bilan
                </Button>
              </form>
            )}
            {peutEnvoyer && (
              <form action={marquerEnvoye}>
                <input type="hidden" name="id" value={rapport.id} />
                <Button type="submit" variante="secondaire">
                  <Send /> Marquer comme envoyé
                </Button>
              </form>
            )}
          </CardBody>
        </Card>
      )}

      {rapport.statut === "BROUILLON" && !rapport.synthese && (
        <p className="mt-3 text-sm text-nuit-500">
          La validation demande une synthèse : un bilan sans analyse n&apos;est
          qu&apos;un tableau de chiffres.
        </p>
      )}
    </Page>
  );
}
