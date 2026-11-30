import Link from "next/link";
import { Palette } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { filtreMarquesVisibles } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { LienBouton } from "@/components/ui/button";
import { tauxCompletion } from "@/lib/creation";
import { formaterDate } from "@/lib/utils";
import { NouvelleCreation } from "./nouvelle";

export const metadata = { title: "Création — Hybride OS" };
export const dynamic = "force-dynamic";

const STATUT: Record<string, string> = {
  BROUILLON: "Brouillon",
  EN_RELECTURE: "En relecture",
  VALIDEE: "Validée",
  ARCHIVEE: "Archivée",
};

export default async function PageCreation() {
  const acteur = await exigerActeur();
  exiger(acteur, "creation.produire");

  const portee = filtreMarquesVisibles(acteur);

  const [notes, directions, projets] = await Promise.all([
    prisma.intentNote.findMany({
      where: portee,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        titre: true,
        statut: true,
        updatedAt: true,
        project: { select: { name: true, brand: { select: { name: true } } } },
        sections: { select: { rubrique: true, contenu: true } },
      },
    }),
    prisma.artDirection.findMany({
      where: portee,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        titre: true,
        statut: true,
        territoireRetenuId: true,
        updatedAt: true,
        project: { select: { name: true, brand: { select: { name: true } } } },
        _count: { select: { territoires: true } },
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
      titre="Création"
      sousTitre="Notes d'intention et directions artistiques"
    >
      <div className="mb-5">
        <NouvelleCreation projets={projets} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            titre="Notes d'intention"
            sousTitre="Treize rubriques, de la vision à la justification"
          />
          <CardBody className="p-0">
            {notes.length === 0 ? (
              <EtatVide
                icone={<Palette className="size-5" />}
                titre="Aucune note"
                message="Créez une note d'intention depuis un projet."
                action={
                  <LienBouton href="/projets" taille="sm" variante="contour">
                    Voir les projets
                  </LienBouton>
                }
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {notes.map((note) => {
                  const taux = tauxCompletion(note.sections);
                  return (
                    <li key={note.id} className="px-5 py-3">
                      <Link
                        href={`/creation/notes/${note.id}`}
                        className="block"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-nuit-900 hover:text-action-600">
                            {note.titre}
                          </span>
                          <Badge
                            ton={
                              note.statut === "VALIDEE" ? "succes" : "neutre"
                            }
                          >
                            {STATUT[note.statut] ?? note.statut}
                          </Badge>
                          <span className="ml-auto text-xs text-nuit-500">
                            {taux} % rempli
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-nuit-500">
                          {note.project.brand.name} · {note.project.name} ·{" "}
                          {formaterDate(note.updatedAt)}
                        </p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
                          <div
                            className="h-full bg-action-500"
                            style={{ width: `${taux}%` }}
                          />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            titre="Directions artistiques"
            sousTitre="Territoires visuels entre lesquels le client tranche"
          />
          <CardBody className="p-0">
            {directions.length === 0 ? (
              <EtatVide
                icone={<Palette className="size-5" />}
                titre="Aucune direction"
                message="Créez une direction artistique depuis un projet."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {directions.map((da) => (
                  <li key={da.id} className="px-5 py-3">
                    <Link href={`/creation/directions/${da.id}`} className="block">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-nuit-900 hover:text-action-600">
                          {da.titre}
                        </span>
                        {da.territoireRetenuId ? (
                          <Badge ton="succes">Territoire retenu</Badge>
                        ) : (
                          <Badge>{STATUT[da.statut] ?? da.statut}</Badge>
                        )}
                        <span className="ml-auto text-xs text-nuit-500">
                          {da._count.territoires} territoire
                          {da._count.territoires > 1 ? "s" : ""}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-nuit-500">
                        {da.project.brand.name} · {da.project.name} ·{" "}
                        {formaterDate(da.updatedAt)}
                      </p>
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
