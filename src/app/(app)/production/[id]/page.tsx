import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  avancement,
  STATUTS_PRODUCTION,
  TYPES_PRODUCTION,
} from "@/lib/production";
import { Checklist } from "./checklist";
import { PiecesVideo } from "./pieces-video";
import { Dossier, type ContenuDossier } from "./dossier";
import { Storyboard } from "./storyboard";
import { Logistique } from "./logistique";
import { FeuilleService } from "./feuille-service";

export const dynamic = "force-dynamic";

export default async function PageDossierProduction({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const dossier = await prisma.productionDossier.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      titre: true,
      type: true,
      statut: true,
      resume: true,
      contenu: true,
      modele: true,
      brandId: true,
      dateTournage: true,
      project: {
        select: { name: true, code: true, brand: { select: { name: true } } },
      },
      checklist: {
        orderBy: { position: "asc" },
        select: { id: true, rubrique: true, libelle: true, fait: true },
      },
      scenes: {
        orderBy: { numero: "asc" },
        select: {
          id: true,
          numero: true,
          titre: true,
          description: true,
          lieu: true,
          plans: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              numero: true,
              valeurPlan: true,
              mouvement: true,
              duree: true,
              description: true,
              tourne: true,
            },
          },
        },
      },
      castings: {
        orderBy: { createdAt: "asc" },
        select: { id: true, nom: true, role: true, statut: true, contact: true },
      },
      lieux: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          nom: true,
          adresse: true,
          autorisationRequise: true,
          autorisationObtenue: true,
        },
      },
      equipe: {
        orderBy: { createdAt: "asc" },
        select: { id: true, nom: true, poste: true, contact: true },
      },
      materiel: {
        orderBy: { libelle: "asc" },
        select: { id: true, libelle: true, quantite: true, fournisseur: true, confirme: true },
      },
      releases: {
        orderBy: { createdAt: "asc" },
        select: { id: true, sujet: true, type: true, signe: true },
      },
      attachments: {
        orderBy: { position: "asc" },
        select: { id: true, url: true, assetId: true, legende: true },
      },
      feuilles: {
        orderBy: { jour: "asc" },
        select: {
          id: true,
          jour: true,
          lieuPrincipal: true,
          heureAppel: true,
          heureFin: true,
          meteo: true,
          transport: true,
          restauration: true,
          hebergement: true,
          contactUrgence: true,
          consignes: true,
        },
      },
    },
  });
  if (!dossier || !peutVoirMarque(acteur, dossier.brandId)) notFound();

  const modifiable = peut(acteur, "production.gerer", {
    brandId: dossier.brandId,
  });
  const taux = avancement(dossier.checklist);

  return (
    <Page
      titre={dossier.titre}
      sousTitre={`${dossier.project.brand.name} · ${dossier.project.code} · ${TYPES_PRODUCTION[dossier.type] ?? dossier.type}`}
    >
      <Link
        href="/production"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Tous les dossiers
      </Link>

      <Card className="mb-5">
        <CardBody className="flex flex-wrap items-center gap-3">
          <Badge
            ton={
              dossier.statut === "LIVRE"
                ? "succes"
                : dossier.statut === "EN_TOURNAGE"
                  ? "attention"
                  : "neutre"
            }
          >
            {STATUTS_PRODUCTION[dossier.statut] ?? dossier.statut}
          </Badge>
          <span className="text-sm text-nuit-600">
            Préparation à {taux} %
          </span>
          <div className="ml-auto h-2 w-40 overflow-hidden rounded-full bg-surface-sunken">
            <div
              className={taux === 100 ? "h-full bg-succes-500" : "h-full bg-action-500"}
              style={{ width: `${taux}%` }}
            />
          </div>
        </CardBody>
      </Card>

      {dossier.resume && (
        <Card className="mb-5">
          <CardHeader titre="Résumé" />
          <CardBody>
            <p className="whitespace-pre-wrap text-sm text-nuit-700">
              {dossier.resume}
            </p>
          </CardBody>
        </Card>
      )}

      <Card className="mb-5">
        <CardHeader
          titre="Dossier de production"
          sousTitre="Cadrage, vision, découpage, direction artistique, spécifications. C'est ce qu'on présente au client et ce qu'on transmet au prestataire."
        />
        <CardBody>
          <Dossier
            id={dossier.id}
            contenu={(dossier.contenu ?? null) as ContenuDossier | null}
            modele={dossier.modele}
            peutEcrire={modifiable}
          />
        </CardBody>
      </Card>

      <div className="space-y-5">
        <PiecesVideo
          dossierId={dossier.id}
          pieces={dossier.attachments}
          modifiable={modifiable}
        />

        <Checklist
          points={dossier.checklist}
          type={dossier.type}
          modifiable={modifiable}
        />

        <Storyboard
          dossierId={dossier.id}
          scenes={dossier.scenes}
          modifiable={modifiable}
        />

        <Logistique
          dossierId={dossier.id}
          castings={dossier.castings}
          lieux={dossier.lieux}
          equipe={dossier.equipe}
          materiel={dossier.materiel}
          releases={dossier.releases}
          modifiable={modifiable}
        />

        <FeuilleService
          dossierId={dossier.id}
          feuilles={dossier.feuilles}
          modifiable={modifiable}
        />
      </div>
    </Page>
  );
}
