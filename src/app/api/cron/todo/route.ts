import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { CLE_TODO_QUOTIDIEN, notifier } from "@/lib/notifications";

/**
 * Récapitulatif quotidien des tâches, poussé chaque matin à 7 h (heure
 * d'Abidjan = UTC). Ne concerne que les personnes qui l'ont activé, et se
 * protège par le secret partagé du cron, comme le balayage des boîtes mail.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Statuts qui ne demandent plus de travail. */
const STATUTS_TERMINES = ["APPROUVE", "LIVRE", "ARCHIVE"] as const;

export async function GET(requete: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { erreur: "CRON_SECRET absent : le récapitulatif reste fermé." },
      { status: 503 },
    );
  }
  if (requete.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ erreur: "Non autorisé." }, { status: 401 });
  }

  // Uniquement les personnes ayant explicitement activé le to-do quotidien.
  const abonnements = await prisma.notificationPreference.findMany({
    where: { cle: CLE_TODO_QUOTIDIEN, actif: true },
    select: { userId: true },
  });

  const finJournee = new Date();
  finJournee.setHours(23, 59, 59, 999);
  const debutJournee = new Date();
  debutJournee.setHours(0, 0, 0, 0);

  let envoyes = 0;
  for (const { userId } of abonnements) {
    const utilisateur = await prisma.user.findFirst({
      where: { id: userId, status: "ACTIF" },
      select: { id: true },
    });
    if (!utilisateur) continue;

    const [total, enRetard, aujourdhui] = await Promise.all([
      prisma.task.count({
        where: { assigneeId: userId, status: { notIn: [...STATUTS_TERMINES] } },
      }),
      prisma.task.count({
        where: {
          assigneeId: userId,
          status: { notIn: [...STATUTS_TERMINES] },
          dueDate: { lt: debutJournee },
        },
      }),
      prisma.task.count({
        where: {
          assigneeId: userId,
          status: { notIn: [...STATUTS_TERMINES] },
          dueDate: { gte: debutJournee, lte: finJournee },
        },
      }),
    ]);

    if (total === 0) continue; // Rien à faire : pas de notification vide.

    const morceaux = [`${total} tâche${total > 1 ? "s" : ""} en cours`];
    if (aujourdhui > 0) morceaux.push(`${aujourdhui} pour aujourd'hui`);
    if (enRetard > 0) morceaux.push(`${enRetard} en retard`);

    await notifier({
      userId,
      cle: CLE_TODO_QUOTIDIEN,
      kind: "SYSTEME",
      title: "Votre to-do du jour",
      body: morceaux.join(" · ") + ".",
      href: "/mon-espace",
    });
    envoyes += 1;
  }

  return NextResponse.json({ abonnes: abonnements.length, envoyes });
}
