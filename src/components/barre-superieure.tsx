"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Bell, Plus } from "lucide-react";
import { LogoTuile } from "@/components/logo";
import { Avatar } from "@/components/ui/avatar";
import { BasculeTheme } from "@/components/bascule-theme";
import { PaletteRecherche } from "@/components/palette-recherche";

/**
 * Barre supérieure flottante.
 *
 * Elle réunit ce qu'on cherche partout : revenir en arrière, chercher,
 * relever ses notifications, atteindre son compte, lancer l'action du jour.
 *
 * Les flèches de navigation utilisent l'historique du navigateur, pas une
 * pile maison : c'est le seul comportement qui coïncide avec le geste
 * « précédent » du système et avec le clic milieu.
 */
export function BarreSuperieure({
  nom,
  avatar,
  theme,
  fonction,
  notifications,
  actionPrincipale,
  entrees,
}: {
  nom: string;
  /** Avatar choisi (emoji ou URL), ou null pour les initiales. */
  avatar?: string | null;
  /** Thème courant, pour l'état initial de la bascule. */
  theme: "light" | "dark";
  fonction: string;
  notifications: number;
  /** L'action attendue à cet instant, s'il y en a une. */
  actionPrincipale?: { libelle: string; href: string };
  /** Entrées de navigation visibles, transmises à la palette de commande. */
  entrees: {
    libelle: string;
    href: string;
    icone: string;
    externe?: boolean;
  }[];
}) {
  const routeur = useRouter();

  return (
    <header className="sticky top-0 z-30 px-3 pt-3 lg:px-4 lg:pt-4">
      <div className="verre flex items-center gap-2 rounded-card px-2 py-2 lg:gap-3 lg:px-3">
        <Link
          href="/aujourdhui"
          aria-label="Accueil — Hybride OS"
          className="flex shrink-0 items-center rounded-control transition-transform duration-150 hover:scale-105"
        >
          <LogoTuile className="size-9" />
        </Link>

        <div className="hidden shrink-0 items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => routeur.back()}
            aria-label="Page précédente"
            className="flex size-9 items-center justify-center rounded-control text-nuit-500 transition-colors hover:bg-white/[0.06] hover:text-nuit-900"
          >
            <ArrowLeft className="size-[18px]" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => routeur.forward()}
            aria-label="Page suivante"
            className="flex size-9 items-center justify-center rounded-control text-nuit-500 transition-colors hover:bg-white/[0.06] hover:text-nuit-900"
          >
            <ArrowRight className="size-[18px]" aria-hidden />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <PaletteRecherche entrees={entrees} />
        </div>

        {actionPrincipale && (
          <Link
            href={actionPrincipale.href}
            className="lustre-action hidden h-9 shrink-0 items-center gap-1.5 rounded-control px-3 text-sm font-medium text-white transition-[filter] duration-150 hover:brightness-110 md:inline-flex"
          >
            <Plus className="size-4" aria-hidden />
            {actionPrincipale.libelle}
          </Link>
        )}

        <BasculeTheme initial={theme} />

        <Link
          href="/notifications"
          aria-label={
            notifications > 0
              ? `Notifications, ${notifications} non lues`
              : "Notifications"
          }
          className="relative flex size-9 shrink-0 items-center justify-center rounded-control text-nuit-500 transition-colors hover:bg-white/[0.06] hover:text-nuit-900"
        >
          <Bell className="size-[18px]" aria-hidden />
          {notifications > 0 && (
            <span className="absolute right-1.5 top-1.5 flex size-2 items-center justify-center">
              <span className="size-2 rounded-full bg-action-500 ring-2 ring-panneau" />
            </span>
          )}
        </Link>

        {/* Sous « lg », le nom est masqué et le lien ne contient plus que
            l'avatar, décoratif : sans ce libellé, un lecteur d'écran
            annoncerait un lien sans nom. */}
        <Link
          href="/mon-compte"
          aria-label={`Mon compte — ${nom}`}
          className="flex shrink-0 items-center gap-2 rounded-control py-1 pl-1 pr-1 transition-colors hover:bg-white/[0.06] lg:pr-2"
        >
          <Avatar nom={nom} image={avatar} taille="sm" />
          <span className="hidden min-w-0 lg:block">
            <span className="block truncate text-xs font-medium text-nuit-900">
              {nom}
            </span>
            <span className="block truncate text-[11px] text-nuit-500">
              {fonction}
            </span>
          </span>
        </Link>
      </div>
    </header>
  );
}
