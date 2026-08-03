import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { exiger, exigerActeur } from "@/lib/auth/session";
import { COLONNES_MARQUE, COLONNES_PROJET } from "@/lib/import/modeles";
import { FormulaireImport } from "./formulaire";

export const metadata = { title: "Import — Hybride OS" };

export default async function PageImport() {
  const acteur = await exigerActeur();
  exiger(acteur, "marque.gerer");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
      <Link
        href="/administration"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-nuit-500 hover:text-nuit-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Administration
      </Link>

      <header className="mb-6">
        <h1 className="text-xl font-semibold text-nuit-900">
          Importer vos données
        </h1>
        <p className="mt-1 text-sm text-nuit-500">
          Reprenez vos marques et l&apos;historique de vos projets depuis un
          fichier Excel ou CSV. Rien n&apos;est écrit avant que vous
          n&apos;ayez relu le récapitulatif.
        </p>
      </header>

      <FormulaireImport
        colonnesMarque={COLONNES_MARQUE}
        colonnesProjet={COLONNES_PROJET}
      />
    </div>
  );
}
