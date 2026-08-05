import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RUBRIQUES_INTENTION, tauxCompletion } from "@/lib/creation";
import { Rubrique } from "./rubrique";

export const dynamic = "force-dynamic";

export default async function PageNoteIntention({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const note = await prisma.intentNote.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      titre: true,
      statut: true,
      brandId: true,
      project: {
        select: { id: true, name: true, code: true, brand: { select: { name: true } } },
      },
      sections: { select: { rubrique: true, contenu: true, origine: true } },
    },
  });
  if (!note || !peutVoirMarque(acteur, note.brandId)) notFound();

  const modifiable = peut(acteur, "creation.produire", {
    brandId: note.brandId,
  });
  const parRubrique = new Map(note.sections.map((s) => [s.rubrique, s]));
  const taux = tauxCompletion(note.sections);

  return (
    <Page
      titre={note.titre}
      sousTitre={`${note.project.brand.name} · ${note.project.code} · ${note.project.name}`}
    >
      <Link
        href="/creation"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Toutes les créations
      </Link>

      <Card className="mb-5">
        <CardBody className="flex flex-wrap items-center gap-3">
          <Badge ton={taux === 100 ? "succes" : "attention"}>
            {taux} % rempli
          </Badge>
          <span className="text-sm text-nuit-600">
            {note.sections.filter((s) => s.contenu.trim().length >= 20).length}{" "}
            rubrique(s) sur {RUBRIQUES_INTENTION.length}
          </span>
          <div className="ml-auto h-2 w-40 overflow-hidden rounded-full bg-surface-sunken">
            <div
              className="h-full bg-action-500"
              style={{ width: `${taux}%` }}
            />
          </div>
        </CardBody>
      </Card>

      <div className="space-y-4">
        {RUBRIQUES_INTENTION.map((rubrique) => (
          <Rubrique
            key={rubrique.clef}
            noteId={note.id}
            clef={rubrique.clef}
            libelle={rubrique.libelle}
            aide={rubrique.aide}
            contenu={parRubrique.get(rubrique.clef)?.contenu ?? ""}
            origine={parRubrique.get(rubrique.clef)?.origine ?? "HUMAIN"}
            modifiable={modifiable}
          />
        ))}
      </div>
    </Page>
  );
}
