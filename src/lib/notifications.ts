/**
 * Notifications : envoi et préférences.
 *
 * Toute notification passe par `notifier`, qui vérifie d'abord la préférence
 * de la personne pour la « clé » concernée (un module, ou le récapitulatif
 * quotidien). Une clé sans préférence enregistrée suit son défaut : les
 * modules notifient, le to-do quotidien reste éteint tant qu'on ne l'active
 * pas — c'est pourquoi le cron ne cible que les lignes explicitement actives.
 */
import { prisma } from "@/lib/db";
import type { NotificationKind } from "@/generated/prisma/enums";

export const CLE_TODO_QUOTIDIEN = "todo-quotidien";

/**
 * Les canaux qu'une personne peut régler. Seuls figurent ici les modules qui
 * émettent réellement des notifications, plus le récapitulatif du matin —
 * proposer un interrupteur sans effet tromperait sur ce qui est notifié.
 */
export const CANAUX_NOTIFICATION: {
  cle: string;
  label: string;
  description: string;
  defautActif: boolean;
}[] = [
  {
    cle: CLE_TODO_QUOTIDIEN,
    label: "To-do quotidien — 7 h",
    description:
      "Chaque matin, un récapitulatif de vos tâches du jour et de celles en retard.",
    defautActif: false,
  },
  {
    cle: "/projets",
    label: "Projets et livrables",
    description:
      "Validations demandées, livrables à approuver, mentions dans les commentaires.",
    defautActif: true,
  },
  {
    cle: "/automatisations",
    label: "Automatisations",
    description: "Alertes et brouillons produits par vos règles automatiques.",
    defautActif: true,
  },
];

/**
 * Crée une notification si la personne ne l'a pas désactivée pour cette clé.
 * Renvoie null si la préférence l'a bloquée.
 */
export async function notifier(p: {
  userId: string;
  cle: string;
  kind: NotificationKind;
  title: string;
  body?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  href?: string | null;
}) {
  const pref = await prisma.notificationPreference.findUnique({
    where: { userId_cle: { userId: p.userId, cle: p.cle } },
    select: { actif: true },
  });
  if (pref && !pref.actif) return null;

  return prisma.notification.create({
    data: {
      userId: p.userId,
      kind: p.kind,
      title: p.title,
      body: p.body ?? null,
      entityType: p.entityType ?? null,
      entityId: p.entityId ?? null,
      href: p.href ?? null,
    },
  });
}

/**
 * État des canaux pour une personne : la valeur enregistrée, ou le défaut du
 * canal si rien n'a encore été choisi.
 */
export async function preferencesNotification(
  userId: string,
): Promise<Record<string, boolean>> {
  const lignes = await prisma.notificationPreference.findMany({
    where: { userId },
    select: { cle: true, actif: true },
  });
  const parCle = new Map(lignes.map((l) => [l.cle, l.actif]));
  const etat: Record<string, boolean> = {};
  for (const canal of CANAUX_NOTIFICATION) {
    etat[canal.cle] = parCle.get(canal.cle) ?? canal.defautActif;
  }
  return etat;
}
