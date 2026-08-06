import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { Page } from "@/components/ui/page";
import { formaterMois } from "@/lib/editorial";
import { chargerContexteEdition } from "../contexte";
import { EditeurPublication } from "../editeur";

export const metadata = { title: "Nouvelle publication — Hybride OS" };

export default async function PageNouvellePublication({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const acteur = await exigerActeur();

  const contexte = await chargerContexteEdition(acteur, id);
  if (!contexte) notFound();

  const { calendrier, piliers, campagnes, membres } = contexte;
  const retourHref = `/calendriers/${calendrier.id}`;

  return (
    <Page
      titre="Nouvelle publication"
      sousTitre={`${calendrier.brand.name} · ${formaterMois(calendrier.mois)}`}
    >
      <Link
        href={retourHref}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" /> Retour au calendrier
      </Link>

      <EditeurPublication
        calendarId={calendrier.id}
        retourHref={retourHref}
        piliers={piliers}
        campagnes={campagnes}
        membres={membres}
        regles={contexte.regles}
        valeurs={{
          date: new Date(calendrier.mois).toISOString().slice(0, 10),
          heure: "09:00",
          plateforme: "INSTAGRAM",
          format: "IMAGE",
          statut: "IDEE",
          campaignId: "",
          pillarId: "",
          thematique: "",
          panier: "",
          cible: "",
          objectif: "",
          angle: "",
          accroche: "",
          texteVisuel: "",
          caption: "",
          appelAction: "",
          hashtags: "",
          responsableTexteId: "",
          responsableVisuelId: "",
          urlPublication: "",
        }}
      />
    </Page>
  );
}
