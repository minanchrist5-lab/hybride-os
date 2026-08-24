"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { accepterInvitation, type EtatInvitation } from "./actions";
import { VALIDITE_JOURS } from "@/lib/invitations";
import { AVATARS } from "@/lib/avatars";

/**
 * Le jeton voyage dans un champ caché plutôt que d'être relu de l'URL côté
 * serveur : l'action reste appelable sans dépendre du routeur, et la valeur
 * est celle que la page a validée.
 */
export function FormulaireInvitation({ jeton }: { jeton: string }) {
  const [etat, action, enCours] = useActionState<EtatInvitation, FormData>(
    accepterInvitation,
    {},
  );
  const [avatar, setAvatar] = useState<string>(AVATARS[0]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="jeton" value={jeton} />
      <input type="hidden" name="avatar" value={avatar} />

      <div>
        <span className="mb-1.5 block text-sm font-medium text-nuit-800">
          Choisissez votre avatar
        </span>
        <div className="grid grid-cols-6 gap-1.5">
          {AVATARS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setAvatar(emoji)}
              aria-pressed={avatar === emoji}
              aria-label={`Avatar ${emoji}`}
              className={`flex aspect-square items-center justify-center rounded-control border text-xl transition-colors ${
                avatar === emoji
                  ? "border-action-500 bg-action-500/15"
                  : "border-border-subtle hover:border-border-strong hover:bg-white/[0.05]"
              }`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label
          htmlFor="motDePasse"
          className="mb-1.5 block text-sm font-medium text-nuit-800"
        >
          Choisissez votre mot de passe
        </label>
        <input
          id="motDePasse"
          name="motDePasse"
          type="password"
          required
          autoComplete="new-password"
          className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
        />
        <p className="mt-1.5 text-xs text-nuit-400">
          Au moins 12 caractères, avec majuscules, minuscules et un chiffre.
        </p>
      </div>

      <div>
        <label
          htmlFor="confirmation"
          className="mb-1.5 block text-sm font-medium text-nuit-800"
        >
          Confirmez
        </label>
        <input
          id="confirmation"
          name="confirmation"
          type="password"
          required
          autoComplete="new-password"
          className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
        />
      </div>

      {etat.erreur && (
        <p role="alert" className="text-sm text-alerte-500">
          {etat.erreur}
        </p>
      )}

      <Button type="submit" className="w-full" enCours={enCours}>
        Activer mon compte
      </Button>

      <p className="text-center text-xs text-nuit-400">
        Ce lien vous est personnel et vaut {VALIDITE_JOURS} jours. Personne
        d&apos;autre — pas même un administrateur — ne connaîtra ce mot de passe.
      </p>
    </form>
  );
}
