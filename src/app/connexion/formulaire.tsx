"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";

export function FormulaireConnexion({ entraActif }: { entraActif: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function soumettre(evenement: FormEvent) {
    evenement.preventDefault();
    setErreur(null);
    setEnCours(true);

    // Message volontairement identique pour un email inconnu et un mot de
    // passe faux : ne pas permettre de découvrir quels comptes existent.
    const refuser = () => {
      setErreur("Identifiants incorrects.");
      setEnCours(false);
    };

    try {
      await signIn("credentials", {
        email,
        password: motDePasse,
        redirect: false,
      });
    } catch {
      setErreur("Connexion impossible. Réessayez dans un instant.");
      setEnCours(false);
      return;
    }

    // On ne se fie pas à la valeur de retour de signIn : sa forme a changé
    // entre les versions d'Auth.js, et un échec non détecté enverrait
    // l'utilisateur sur une page protégée qui le renverrait ici sans rien
    // expliquer. La seule preuve fiable est l'existence d'une session.
    let session: { user?: unknown } | null = null;
    try {
      const reponse = await fetch("/api/auth/session", {
        cache: "no-store",
      });
      session = await reponse.json();
    } catch {
      refuser();
      return;
    }

    if (!session?.user) {
      refuser();
      return;
    }

    router.push("/aujourdhui");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {entraActif && (
        <>
          <Button
            variante="secondaire"
            className="w-full"
            onClick={() => signIn("microsoft-entra-id", { redirectTo: "/aujourdhui" })}
          >
            Continuer avec Microsoft
          </Button>
          <div className="flex items-center gap-3 text-xs text-nuit-400">
            <span className="h-px flex-1 bg-border-subtle" />
            ou
            <span className="h-px flex-1 bg-border-subtle" />
          </div>
        </>
      )}

      <form onSubmit={soumettre} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-nuit-800"
          >
            Adresse email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none placeholder:text-nuit-400 focus:border-action-500"
            placeholder="prenom.nom@agencex.ci"
          />
        </div>

        <div>
          <label
            htmlFor="motdepasse"
            className="mb-1.5 block text-sm font-medium text-nuit-800"
          >
            Mot de passe
          </label>
          <input
            id="motdepasse"
            type="password"
            required
            autoComplete="current-password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            className="h-10 w-full rounded-[--radius-control] border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          />
        </div>

        {erreur && (
          <p role="alert" className="text-sm text-alerte-500">
            {erreur}
          </p>
        )}

        <Button type="submit" className="w-full" enCours={enCours}>
          Se connecter
        </Button>
      </form>
    </div>
  );
}
