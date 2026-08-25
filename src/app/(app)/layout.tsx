import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { acteurCourant } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { NAVIGATION } from "@/lib/navigation";
import { NavigationLaterale, NavigationMobile } from "@/components/navigation";
import { BarreSuperieure } from "@/components/barre-superieure";
import { BoutonAction } from "@/components/bouton-action";
import { Mascotte } from "@/components/mascotte";
import { MiniLecteur } from "./mon-temps/mini-lecteur";

const LIBELLES_METIER: Record<string, string> = {
  DIRECTION: "Direction",
  CHEF_DE_PUBLICITE: "Chef de publicité",
  DIRECTION_ARTISTIQUE: "Direction artistique",
  COMMUNITY_MANAGEMENT: "Community Management",
  PRODUCTION: "Production",
  ADMINISTRATION: "Administration",
};

/**
 * L'action principale proposée dans la barre, selon le métier.
 *
 * Une seule par écran, et celle que la personne fait le plus souvent. Un
 * community manager construit des calendriers, un chef de publicité qualifie
 * des briefs : leur proposer le même bouton reviendrait à n'en proposer aucun.
 */
const ACTION_PRINCIPALE: Record<string, { libelle: string; href: string }> = {
  CHEF_DE_PUBLICITE: { libelle: "Brief", href: "/brief-lab" },
  COMMUNITY_MANAGEMENT: { libelle: "Calendrier", href: "/calendriers" },
  DIRECTION_ARTISTIQUE: { libelle: "Création", href: "/creation" },
  DIRECTION: { libelle: "Tâche", href: "/progress" },
  PRODUCTION: { libelle: "Dossier", href: "/production" },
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
      select: { name: true, jobTitle: true, metier: true, image: true },
    }),
    prisma.notification.count({ where: { userId: acteur.id, readAt: null } }),
  ]);

  // La navigation est filtrée par permission côté serveur : une entrée
  // invisible ici reste de toute façon refusée par la page elle-même.
  const entrees = NAVIGATION.filter(
    (entree) => !entree.permission || peut(acteur, entree.permission),
  );

  const fonction =
    utilisateur?.jobTitle ?? LIBELLES_METIER[utilisateur?.metier ?? ""] ?? "";

  const theme =
    (await cookies()).get("theme")?.value === "light" ? "light" : "dark";

  return (
    <div className="relative flex min-h-dvh flex-col">
      <BarreSuperieure
        nom={utilisateur?.name ?? ""}
        avatar={utilisateur?.image ?? null}
        theme={theme}
        fonction={fonction}
        notifications={notificationsNonLues}
        actionPrincipale={ACTION_PRINCIPALE[utilisateur?.metier ?? ""]}
        entrees={entrees
          // La palette ne propose que ce qui est réellement cliquable :
          // même règle d'ouverture que le rail (livrée, ou de phase 1).
          .filter((e) => e.disponible ?? e.phase === 1)
          .map((e) => ({
            libelle: e.libelle,
            href: e.href,
            icone: e.icone,
            externe: e.externe,
          }))}
      />

      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3 pt-3 lg:gap-4 lg:px-4 lg:pb-4">
        {/* Rail flottant : ancré sous la barre, il ne défile pas avec la page. */}
        <aside className="sticky top-[5.5rem] hidden h-fit shrink-0 lg:block">
          <div className="verre flex flex-col items-center gap-1 rounded-card p-2">
            <NavigationLaterale entrees={entrees} />

            <span aria-hidden className="my-1 h-px w-6 bg-border-subtle" />

            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/connexion" });
              }}
            >
              <button
                type="submit"
                aria-label="Se déconnecter"
                className="group relative flex size-11 items-center justify-center rounded-control border border-transparent text-nuit-400 transition-colors duration-150 hover:bg-white/[0.06] hover:text-nuit-900"
              >
                <LogOut className="size-[18px]" aria-hidden />
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-[calc(100%+0.5rem)] z-50 origin-left scale-95 whitespace-nowrap rounded-control border border-border-subtle bg-panneau-clair px-2.5 py-1.5 text-xs font-medium text-nuit-900 opacity-0 shadow-panneau transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                >
                  Se déconnecter
                </span>
              </button>
            </form>
          </div>
        </aside>

        <main className="apparition min-w-0 flex-1 pb-16 lg:pb-0">{children}</main>
      </div>

      <BoutonAction
        modules={entrees
          .filter((e) => (e.disponible ?? e.phase === 1) && !e.externe)
          .map((e) => e.href)}
      />

      <Mascotte />
      <MiniLecteur />

      <NavigationMobile entrees={entrees} />
    </div>
  );
}
