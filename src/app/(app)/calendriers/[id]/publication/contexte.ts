import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";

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

  const [piliers, campagnes, membres] = await Promise.all([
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
  ]);

  return { calendrier, piliers, campagnes, membres };
}
