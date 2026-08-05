import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { filtreMarquesVisibles } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import {
  avancement,
  STATUTS_PRODUCTION,
  TYPES_PRODUCTION,
} from "@/lib/production";
import { formaterDate } from "@/lib/utils";
import { NouveauDossier } from "./nouveau";

export const metadata = { title: "Production — Hybride OS" };
export const dynamic = "force-dynamic";

function ton(statut: string) {
  if (statut === "EN_TOURNAGE") return "attention" as const;
  if (statut === "LIVRE") return "succes" as const;
  if (statut === "PRET_A_TOURNER") return "info" as const;
  return "neutre" as const;
}

export default async function PageProduction() {
  const acteur = await exigerActeur();
  exiger(acteur, "production.gerer");

  const portee = filtreMarquesVisibles(acteur);

  const [dossiers, projets] = await Promise.all([
    prisma.productionDossier.findMany({
      where: portee,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        titre: true,
        type: true,
        statut: true,
        dateTournage: true,
        updatedAt: true,
        project: { select: { name: true, brand: { select: { name: true } } } },
        checklist: { select: { fait: true } },
        _count: { select: { scenes: true, castings: true, lieux: true } },
      },
    }),
    prisma.project.findMany({
      where: { ...portee, status: { notIn: ["ARCHIVE", "ANNULE"] } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true },
    }),
  ]);

  return (
    <Page
      titre="Production"
      sousTitre="Dossiers de tournage photo et vidéo"
    >
      <div className="mb-5">
        <NouveauDossier projets={projets} />
      </div>

      {dossiers.length === 0 ? (
        <Card>
          <EtatVide
            icone={<Clapperboard className="size-5" />}
            titre="Aucun dossier de production"
            message="Un dossier se crée à partir d'un projet, et sa checklist s'adapte au type de tournage."
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {dossiers.map((dossier) => {
            const taux = avancement(dossier.checklist);
            return (
              <Link key={dossier.id} href={`/production/${dossier.id}`}>
                <Card className="h-full transition-shadow hover:shadow-[--shadow-carte-active]">
                  <CardBody className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge ton={ton(dossier.statut)}>
                        {STATUTS_PRODUCTION[dossier.statut] ?? dossier.statut}
                      </Badge>
                      <span className="text-xs text-nuit-500">
                        {TYPES_PRODUCTION[dossier.type] ?? dossier.type}
                      </span>
                    </div>

                    <div>
                      <p className="font-medium text-nuit-900">
                        {dossier.titre}
                      </p>
                      <p className="mt-0.5 text-xs text-nuit-500">
                        {dossier.project.brand.name} · {dossier.project.name}
                      </p>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs text-nuit-500">
                        <span>Préparation</span>
                        <span>{taux} %</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
                        <div
                          className={
                            taux === 100
                              ? "h-full bg-succes-500"
                              : "h-full bg-action-500"
                          }
                          style={{ width: `${taux}%` }}
                        />
                      </div>
                    </div>

                    <p className="text-xs text-nuit-500">
                      {dossier._count.scenes} scène
                      {dossier._count.scenes > 1 ? "s" : ""} ·{" "}
                      {dossier._count.castings} casting ·{" "}
                      {dossier._count.lieux} lieu
                      {dossier._count.lieux > 1 ? "x" : ""}
                      {dossier.dateTournage &&
                        ` · ${formaterDate(dossier.dateTournage)}`}
                    </p>
                  </CardBody>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </Page>
  );
}
