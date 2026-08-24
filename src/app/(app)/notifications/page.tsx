import Link from "next/link";
import { BellOff, Check } from "lucide-react";
import { exigerActeur } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Page } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EtatVide } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { CardHeader } from "@/components/ui/card";
import { formaterDate } from "@/lib/utils";
import {
  CANAUX_NOTIFICATION,
  preferencesNotification,
} from "@/lib/notifications";
import { marquerLue, marquerToutLu } from "./actions";
import { PreferencesNotification } from "./preferences";

export const metadata = { title: "Notifications — Hybride OS" };

const LIBELLE_TYPE: Record<string, string> = {
  AFFECTATION: "Affectation",
  MENTION: "Mention",
  VALIDATION_DEMANDEE: "Validation demandée",
  VALIDATION_DECIDEE: "Validation décidée",
  ECHEANCE_PROCHE: "Échéance proche",
  TACHE_BLOQUEE: "Tâche bloquée",
  BRIEF_RECU: "Brief reçu",
  DECISION_CLIENT: "Décision client",
  AUTOMATISATION: "Automatisation",
  SYSTEME: "Système",
};

/** Rouge pour ce qui bloque, ambre pour ce qui attend, neutre sinon. */
function ton(kind: string) {
  if (kind === "TACHE_BLOQUEE") return "alerte" as const;
  if (kind === "VALIDATION_DEMANDEE" || kind === "ECHEANCE_PROCHE") {
    return "attention" as const;
  }
  if (kind === "DECISION_CLIENT") return "succes" as const;
  return "neutre" as const;
}

export default async function PageNotifications() {
  const acteur = await exigerActeur();

  const notifications = await prisma.notification.findMany({
    where: { userId: acteur.id },
    orderBy: [{ readAt: "asc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      kind: true,
      title: true,
      body: true,
      href: true,
      readAt: true,
      createdAt: true,
    },
  });

  const nonLues = notifications.filter((n) => !n.readAt);
  const preferences = await preferencesNotification(acteur.id);

  return (
    <Page
      titre="Notifications"
      sousTitre={
        nonLues.length > 0
          ? `${nonLues.length} non lue${nonLues.length > 1 ? "s" : ""}`
          : "Tout est lu"
      }
      action={
        nonLues.length > 0 ? (
          <form action={marquerToutLu}>
            <Button type="submit" variante="contour" taille="sm">
              <Check className="size-4" aria-hidden />
              Tout marquer comme lu
            </Button>
          </form>
        ) : undefined
      }
    >
      {/* Préférences : quels canaux notifient, et le to-do du matin. */}
      <Card className="mb-6 overflow-hidden">
        <CardHeader
          titre="Préférences de notification"
          sousTitre="Choisissez ce qui vous prévient, et activez le récapitulatif de 7 h."
        />
        <PreferencesNotification
          canaux={CANAUX_NOTIFICATION.map((c) => ({
            cle: c.cle,
            label: c.label,
            description: c.description,
          }))}
          etat={preferences}
        />
      </Card>

      {notifications.length === 0 ? (
        <Card>
          <EtatVide
            icone={<BellOff className="size-5" />}
            titre="Aucune notification"
            message="Vous serez prévenu ici des validations, mentions et échéances qui vous concernent."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border-subtle">
            {notifications.map((notification) => {
              const contenu = (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge ton={ton(notification.kind)}>
                      {LIBELLE_TYPE[notification.kind] ?? notification.kind}
                    </Badge>
                    {!notification.readAt && (
                      <span
                        className="size-1.5 rounded-full bg-action-500"
                        aria-label="Non lue"
                      />
                    )}
                    <span className="ml-auto text-xs text-nuit-500">
                      {formaterDate(notification.createdAt)}
                    </span>
                  </div>
                  <p
                    className={
                      notification.readAt
                        ? "mt-1.5 text-sm text-nuit-600"
                        : "mt-1.5 text-sm font-medium text-nuit-900"
                    }
                  >
                    {notification.title}
                  </p>
                  {notification.body && (
                    <p className="mt-0.5 text-sm text-nuit-500">
                      {notification.body}
                    </p>
                  )}
                </>
              );

              return (
                <li
                  key={notification.id}
                  className={
                    notification.readAt
                      ? "px-5 py-3"
                      : "bg-action-50/40 px-5 py-3"
                  }
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      {notification.href ? (
                        <Link
                          href={notification.href}
                          className="block hover:opacity-80"
                        >
                          {contenu}
                        </Link>
                      ) : (
                        contenu
                      )}
                    </div>
                    {!notification.readAt && (
                      <form action={marquerLue} className="shrink-0 pt-1">
                        <input
                          type="hidden"
                          name="id"
                          value={notification.id}
                        />
                        <button
                          type="submit"
                          aria-label="Marquer comme lue"
                          className="rounded p-1.5 text-nuit-400 hover:bg-surface-sunken hover:text-nuit-900"
                        >
                          <Check className="size-4" aria-hidden />
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </Page>
  );
}
