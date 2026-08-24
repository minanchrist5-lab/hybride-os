"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { METIER } from "@/lib/libelles";
import { genererInvitation, type EtatGeneration } from "./actions";

type Membre = { nom: string; email: string; metier: string; roleKey: string };

/**
 * Émission d'un lien.
 *
 * Deux entrées possibles : reprendre une personne déjà connue de l'équipe
 * (le cas courant — on ne retape pas une adresse qu'on a déjà), ou saisir
 * quelqu'un de nouveau.
 *
 * Le lien s'affiche une fois, ici, et disparaît au rechargement. Ce n'est pas
 * une contrainte technique mais le point du dispositif : rien de ce qui
 * ouvrirait un compte ne doit dormir dans une base ou un journal.
 */
export function Generateur({
  roles,
  suggestions,
}: {
  roles: { key: string; label: string }[];
  suggestions: Membre[];
}) {
  const [etat, action, enCours] = useActionState<EtatGeneration, FormData>(
    genererInvitation,
    {},
  );
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [metier, setMetier] = useState("CHEF_DE_PUBLICITE");
  const [roleKey, setRoleKey] = useState(roles[0]?.key ?? "");
  const [copie, setCopie] = useState(false);

  function prendre(m: Membre) {
    setNom(m.nom);
    setEmail(m.email);
    setMetier(m.metier);
    if (roles.some((r) => r.key === m.roleKey)) setRoleKey(m.roleKey);
  }

  return (
    <div className="space-y-4">
      {suggestions.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-nuit-500">
            Membres de l&apos;équipe
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((m) => (
              <button
                key={m.email}
                type="button"
                onClick={() => prendre(m)}
                className="rounded-control border border-border-subtle px-2.5 py-1 text-xs text-nuit-600 transition-colors hover:border-action-500 hover:text-nuit-900"
              >
                {m.nom}
              </button>
            ))}
          </div>
        </div>
      )}

      <form action={action} className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="inv-nom" className="mb-1.5 block text-sm font-medium text-nuit-800">
            Nom
          </label>
          <input
            id="inv-nom"
            name="nom"
            required
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          />
        </div>

        <div>
          <label htmlFor="inv-email" className="mb-1.5 block text-sm font-medium text-nuit-800">
            Adresse email
          </label>
          <input
            id="inv-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          />
        </div>

        <div>
          <label htmlFor="inv-metier" className="mb-1.5 block text-sm font-medium text-nuit-800">
            Métier
          </label>
          <select
            id="inv-metier"
            name="metier"
            value={metier}
            onChange={(e) => setMetier(e.target.value)}
            className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          >
            {Object.entries(METIER).map(([clef, libelle]) => (
              <option key={clef} value={clef}>
                {libelle}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="inv-role" className="mb-1.5 block text-sm font-medium text-nuit-800">
            Rôle
          </label>
          <select
            id="inv-role"
            name="roleKey"
            value={roleKey}
            onChange={(e) => setRoleKey(e.target.value)}
            className="h-10 w-full rounded-control border border-border-strong bg-surface px-3 text-sm text-nuit-900 outline-none focus:border-action-500"
          >
            {roles.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          {etat.erreur && (
            <p role="alert" className="mb-2 text-sm text-alerte-500">
              {etat.erreur}
            </p>
          )}
          <Button type="submit" enCours={enCours}>
            <Link2 aria-hidden />
            Générer le lien
          </Button>
        </div>
      </form>

      {etat.lien && (
        <div className="apparition rounded-card border border-l-2 border-border-subtle border-l-domaine-suivi bg-white/[0.035] p-4">
          <p className="text-sm font-medium text-nuit-900">
            Lien pour {etat.pour}
          </p>
          <p className="mt-0.5 text-xs text-nuit-500">
            Copiez-le maintenant : il ne sera plus affiché. En cas de perte,
            regénérez-en un — l&apos;ancien sera automatiquement révoqué.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-control border border-border-subtle bg-surface-sunken px-3 py-2 font-mono text-xs text-nuit-700">
              {etat.lien}
            </code>
            <Button
              type="button"
              variante="contour"
              taille="sm"
              onClick={() => {
                navigator.clipboard.writeText(etat.lien!);
                setCopie(true);
                setTimeout(() => setCopie(false), 2000);
              }}
            >
              {copie ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copie ? "Copié" : "Copier"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
