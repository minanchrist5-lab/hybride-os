import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { acteurCourant } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { NAVIGATION } from "@/lib/navigation";
import { NavigationLaterale, NavigationMobile } from "@/components/navigation";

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

  const utilisateur = await prisma.user.findUnique({
    where: { id: acteur.id },
    select: { name: true, jobTitle: true, metier: true },
  });

  // La navigation est filtrée par permission côté serveur : une entrée
  // invisible ici reste de toute façon refusée par la page elle-même.
  const entrees = NAVIGATION.filter(
    (entree) => !entree.permission || peut(acteur, entree.permission),
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-60 shrink-0 flex-col bg-nuit-900 lg:flex">
        <div className="px-5 py-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-action-500">
            Agence X
          </p>
          <p className="mt-1 text-base font-semibold text-white">Hybride OS</p>
        </div>

        <div className="flex-1 overflow-y-auto px-3 defilement-discret">
          <NavigationLaterale entrees={entrees} />
        </div>

        <div className="border-t border-nuit-800 px-3 py-3">
          <div className="px-2 pb-2">
            <p className="truncate text-sm font-medium text-white">
              {utilisateur?.name}
            </p>
            <p className="truncate text-xs text-nuit-400">
              {utilisateur?.jobTitle ??
                LIBELLES_METIER[utilisateur?.metier ?? ""] ??
                ""}
            </p>
          </div>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/connexion" });
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-[--radius-control] px-2 py-2 text-sm text-nuit-300 transition-colors hover:bg-nuit-800 hover:text-white"
            >
              <LogOut className="size-4" aria-hidden />
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        <header className="flex items-center gap-3 bg-nuit-900 px-4 py-3 lg:hidden">
          <p className="text-sm font-semibold text-white">Hybride OS</p>
          <span className="ml-auto truncate text-xs text-nuit-400">
            {utilisateur?.name}
          </span>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <NavigationMobile entrees={entrees} />
    </div>
  );
}
