import { redirect } from "next/navigation";
import { acteurCourant } from "@/lib/auth/session";
import { LogoTuile } from "@/components/logo";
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
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <LogoTuile className="mx-auto mb-5 size-16" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-action-500">
            Agence X
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-white">Hybride OS</h1>
          <p className="mt-1 text-sm text-nuit-300">
            Du brief reçu au livrable archivé.
          </p>
        </div>

        <div className="verre rounded-card p-6">
          <FormulaireConnexion entraActif={entraActif} />
        </div>

        {/* Aucun identifiant n'est rappelé ici, même en développement : les
            comptes de démonstration ont été retirés au profit du dispatching
            réel, et leurs mots de passe sont désormais propres à chacun. */}
      </div>
    </main>
  );
}
