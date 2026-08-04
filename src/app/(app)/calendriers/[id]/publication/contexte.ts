import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import {
  listeDepuisPasseport,
  type ReglesMarque,
} from "@/lib/editorial/conformite";

/**
 * Lit une règle du passeport en tolérant les deux conventions de nommage
 * qui coexistent : le jeu de démonstration écrit « expressionsInterdites »,
 * l'import de masse « expressions_interdites ». Plutôt que de migrer les
 * données existantes, on accepte les deux à la lecture.
 */
function lireRegle(
  section: Record<string, unknown> | null | undefined,
  ...clefs: string[]
): string[] {
  if (!section) return [];
  for (const clef of clefs) {
    const valeur = listeDepuisPasseport(section[clef]);
    if (valeur.length > 0) return valeur;
  }
  return [];
}

/**
 * Charge le calendrier et ce dont l'éditeur de publication a besoin :
 * piliers, campagnes et membres proposables comme responsables.
 *
 * Renvoie `null` si le calendrier n'existe pas dans l'organisation ou si
 * l'acteur n'a pas le droit d'y produire — l'appelant traduit ce null en
 * 404, sans distinguer les deux cas.
 */
export async function chargerContexteEdition(acteur: Acteur, calendarId: string) {
  const calendrier = await prisma.editorialCalendar.findFirst({
    where: { id: calendarId, organizationId: acteur.organizationId },
    select: {
      id: true,
      name: true,
      mois: true,
      brandId: true,
      brand: { select: { name: true } },
    },
  });

  if (
    !calendrier ||
    !peut(acteur, "editorial.produire", { brandId: calendrier.brandId })
  ) {
    return null;
  }

  const [piliers, campagnes, membres, sections] = await Promise.all([
    prisma.contentPillar.findMany({
      where: { brandId: calendrier.brandId, isActive: true },
      orderBy: { position: "asc" },
      select: { id: true, label: true },
    }),
    prisma.campaign.findMany({
      where: { brandId: calendrier.brandId },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { organizationId: acteur.organizationId, status: { not: "SUSPENDU" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.passportSection.findMany({
      where: {
        passport: { brandId: calendrier.brandId },
        kind: { in: ["EDITORIAL", "PRODUCTION"] },
      },
      select: { kind: true, data: true },
    }),
  ]);

  const parKind = new Map(
    sections.map((s) => [s.kind, s.data as Record<string, unknown>]),
  );
  const editorial = parKind.get("EDITORIAL");
  const production = parKind.get("PRODUCTION");

  const regles: ReglesMarque = {
    expressionsInterdites: lireRegle(
      editorial,
      "expressions_interdites",
      "expressionsInterdites",
    ),
    vocabulaireRecommande: lireRegle(
      editorial,
      "vocabulaire_recommande",
      "vocabulaireRecommande",
    ),
    hashtags: lireRegle(editorial, "hashtags"),
    plateformes: lireRegle(editorial, "plateformes"),
    mentionsObligatoires: lireRegle(
      production,
      "mentions_obligatoires",
      "mentionsObligatoires",
    ),
  };

  return { calendrier, piliers, campagnes, membres, regles };
}
