import { redirect } from "next/navigation";
import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { acteurCourant } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { NAVIGATION } from "@/lib/navigation";
import { NavigationLaterale, NavigationMobile } from "@/components/navigation";
import { PaletteRecherche } from "@/components/palette-recherche";

const LIBELLES_METIER: Record<string, string> = {
  DIRECTION: "Direction",
  CHEF_DE_PUBLICITE: "Chef de publicité",
  DIRECTION_ARTISTIQUE: "Direction artistique",
  COMMUNITY_MANAGEMENT: "Community Management",
  PRODUCTION: "Production",
  ADMINISTRATION: "Administration",
};

export default async function LayoutApplication({
  children,
}: {
  children: React.ReactNode;
}) {
  const acteur = await acteurCourant();
  if (!acteur) redirect("/connexion");

  const [utilisateur, notificationsNonLues] = await Promise.all([
    prisma.user.findUnique({
      where: { id: acteur.id },
      select: { name: true, jobTitle: true, metier: true },
    }),
    prisma.notification.count({ where: { userId: acteur.id, readAt: null } }),
  ]);

  // La navigation est filtrée par permission côté serveur : une entrée
  // invisible ici reste de toute façon refusée par la page elle-même.
  const entrees = NAVIGATION.filter(
    (entree) => !entree.permission || peut(acteur, entree.permission),
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-white/[0.07] bg-panneau/80 backdrop-blur-xl lg:flex">
        <div className="px-5 py-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-action-500">
            Agence X
          </p>
          <p className="mt-1 text-base font-semibold text-white">Hybride OS</p>
        </div>

        <div className="px-3 pb-3">
          <PaletteRecherche />
        </div>

        <div className="flex-1 overflow-y-auto px-3 defilement-discret">
          <NavigationLaterale entrees={entrees} />
        </div>

        <div className="border-t border-white/10 px-3 py-3">
          <Link
            href="/notifications"
            className="mb-2 flex items-center gap-2 rounded-[--radius-control] px-2 py-2 text-sm text-nuit-300 transition-colors hover:bg-panneau-clair hover:text-white"
          >
            <Bell className="size-4" aria-hidden />
            Notifications
            {notificationsNonLues > 0 && (
              <span className="ml-auto rounded-full bg-action-500 px-1.5 py-0.5 text-[11px] font-medium text-white">
                {notificationsNonLues}
              </span>
            )}
          </Link>
          {/* Le bloc identité mène au compte : c'est là qu'on cherche à
              changer son mot de passe, pas dans un menu Réglages. */}
          <Link
            href="/mon-compte"
            className="block rounded-[--radius-control] px-2 py-2 transition-colors hover:bg-panneau-clair"
          >
            <p className="truncate text-sm font-medium text-white">
              {utilisateur?.name}
            </p>
            <p className="truncate text-xs text-nuit-400">
              {utilisateur?.jobTitle ??
                LIBELLES_METIER[utilisateur?.metier ?? ""] ??
                ""}
            </p>
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/connexion" });
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-[--radius-control] px-2 py-2 text-sm text-nuit-300 transition-colors hover:bg-panneau-clair hover:text-white"
            >
              <LogOut className="size-4" aria-hidden />
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/[0.07] bg-panneau/80 px-4 py-3 backdrop-blur-xl lg:hidden">
          <p className="text-sm font-semibold text-white">Hybride OS</p>
          <Link
            href="/notifications"
            aria-label={`Notifications${notificationsNonLues > 0 ? ` (${notificationsNonLues} non lues)` : ""}`}
            className="relative ml-auto p-1 text-nuit-300"
          >
            <Bell className="size-5" aria-hidden />
            {notificationsNonLues > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-action-500 text-[10px] font-medium text-white">
                {notificationsNonLues > 9 ? "9+" : notificationsNonLues}
              </span>
            )}
          </Link>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <NavigationMobile entrees={entrees} />
    </div>
  );
}
