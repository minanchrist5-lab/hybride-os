import { redirect } from "next/navigation";
import { acteurCourant } from "@/lib/auth/session";
import { FormulaireConnexion } from "./formulaire";

export const metadata = { title: "Connexion — Hybride OS" };

export default async function PageConnexion() {
  // Déjà connecté : inutile de repasser par le formulaire.
  if (await acteurCourant()) redirect("/aujourdhui");

  const entraActif = Boolean(
    process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
      process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
  );

  return (
    <main className="flex min-h-dvh items-center justify-center bg-nuit-900 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-action-500">
            Agence X
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-white">Hybride OS</h1>
          <p className="mt-1 text-sm text-nuit-300">
            Du brief reçu au livrable archivé.
          </p>
        </div>

        <div className="rounded-[--radius-card] bg-surface p-6 shadow-[--shadow-panneau]">
          <FormulaireConnexion entraActif={entraActif} />
        </div>

        {/* Rappel des identifiants de démonstration : développement local
            uniquement. Ne doit jamais s'afficher sur une URL publique. */}
        {process.env.NODE_ENV === "development" && (
          <p className="mt-6 text-center text-xs leading-relaxed text-nuit-400">
            Comptes de démonstration : <br />
            <span className="font-mono text-nuit-300">
              bu.manager@agencex.ci
            </span>
            {" · "}
            <span className="font-mono text-nuit-300">hybride2026</span>
          </p>
        )}
      </div>
    </main>
  );
}
