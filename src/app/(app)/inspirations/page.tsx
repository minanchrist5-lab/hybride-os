import { notFound } from "next/navigation";
import { exigerActeur } from "@/lib/auth/session";
import { Page } from "@/components/ui/page";
import { Bibliotheque } from "./bibliotheque";

export const metadata = { title: "Inspirations — Hybride OS" };

/**
 * Bibliothèque d'inspirations : des modèles de posts par catégorie, à copier
 * comme point de départ pour l'agent social. Ouverte à qui produit l'éditorial.
 */
export default async function PageInspirations() {
  const acteur = await exigerActeur();
  if (!acteur.permissions.has("editorial.produire")) notFound();

  return (
    <Page
      titre="Inspirations"
      sousTitre="Des modèles de posts à copier comme point de départ pour l'agent."
    >
      <Bibliotheque />
    </Page>
  );
}
