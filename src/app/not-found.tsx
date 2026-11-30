import Link from "next/link";
import { Compass } from "lucide-react";

/**
 * Page 404 de l'application.
 *
 * Sobre et rassurante : on ne culpabilise pas, on ramène vers un point sûr.
 * Elle sert aussi pour toutes les ressources qu'on refuse de confirmer (une
 * marque non affectée renvoie ici, pas un 403 qui trahirait son existence).
 */
export default function Introuvable() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-surface-sunken text-nuit-500">
        <Compass className="size-7" aria-hidden />
      </span>
      <p className="text-sm font-medium uppercase tracking-wide text-nuit-400">
        Erreur 404
      </p>
      <h1 className="mt-1 text-2xl font-semibold text-nuit-900">
        Cette page n&apos;existe pas
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-nuit-600">
        Le lien est peut-être ancien, ou la ressource ne vous est pas
        accessible. Revenez à un point de départ sûr.
      </p>
      <Link
        href="/aujourdhui"
        className="mt-6 inline-flex items-center gap-1.5 rounded-control bg-action-plein px-4 py-2 text-sm font-medium text-white hover:bg-action-plein-survol"
      >
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
