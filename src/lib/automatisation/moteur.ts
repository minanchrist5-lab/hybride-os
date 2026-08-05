import { prisma } from "@/lib/db";
import {
  ACTIONS,
  type ActionConfiguree,
  type Condition,
} from "./catalogue";
import { evaluerConditions } from "./conditions";

/**
 * Moteur d'automatisation.
 *
 * Consomme les événements de domaine non encore traités, confronte chacun
 * aux règles qui l'écoutent, et exécute leurs actions. Chaque passage laisse
 * une trace, y compris quand rien n'a été fait — une règle qui ne se
 * déclenche pas est une information, pas un silence.
 *
 * Deux garde-fous tenus par construction :
 *  - une règle inactive n'exécute rien ;
 *  - une action à effet externe n'est jamais exécutée si la règle n'a pas
 *    été explicitement activée par un administrateur.
 */

type Evenement = {
  id: string;
  organizationId: string;
  type: string;
  entityType: string;
  entityId: string;
  brandId: string | null;
  projectId: string | null;
  actorId: string | null;
  payload: unknown;
};

type Regle = {
  id: string;
  organizationId: string;
  libelle: string;
  conditions: unknown;
  actions: unknown;
  responsableId: string | null;
  effetExterne: boolean;
  active: boolean;
};

export type ResultatMoteur = {
  evenementsTraites: number;
  executions: number;
  actionsProduites: number;
};

/** Charge utile enrichie : l'événement plus son contexte immédiat. */
async function construireCharge(evenement: Evenement) {
  const [projet, marque] = await Promise.all([
    evenement.projectId
      ? prisma.project.findUnique({
          where: { id: evenement.projectId },
          select: { id: true, code: true, name: true, status: true },
        })
      : null,
    evenement.brandId
      ? prisma.brand.findUnique({
          where: { id: evenement.brandId },
          select: { id: true, name: true },
        })
      : null,
  ]);

  return {
    ...(typeof evenement.payload === "object" && evenement.payload !== null
      ? (evenement.payload as Record<string, unknown>)
      : {}),
    evenement: {
      type: evenement.type,
      entite: evenement.entityType,
      entiteId: evenement.entityId,
    },
    projet,
    marque,
  };
}

/** Responsable à notifier : celui de la règle, sinon le référent de la marque. */
async function destinataire(
  regle: Regle,
  evenement: Evenement,
): Promise<string | null> {
  if (regle.responsableId) return regle.responsableId;
  if (!evenement.brandId) return null;

  const affectation = await prisma.brandAssignment.findFirst({
    where: { brandId: evenement.brandId, isLead: true },
    select: { userId: true },
  });
  return affectation?.userId ?? null;
}

function texte(
  valeur: unknown,
  defaut: string,
  charge: Record<string, unknown>,
): string {
  const brut = typeof valeur === "string" && valeur.trim() ? valeur : defaut;
  // Substitution simple : {marque.nom}, {projet.name}…
  return brut.replace(/\{([a-zA-Z0-9_.]+)\}/g, (_, chemin: string) => {
    const v = chemin
      .split(".")
      .reduce<unknown>(
        (acc, c) =>
          acc && typeof acc === "object"
            ? (acc as Record<string, unknown>)[c]
            : undefined,
        charge,
      );
    return v === undefined || v === null ? "" : String(v);
  });
}

/** Exécute une action et rend une description de ce qui a été produit. */
async function executerAction(
  action: ActionConfiguree,
  regle: Regle,
  evenement: Evenement,
  charge: Record<string, unknown>,
): Promise<string> {
  const p = action.parametres ?? {};

  switch (action.type) {
    case "notifier.responsable":
    case "notifier.utilisateur": {
      const userId = await destinataire(regle, evenement);
      if (!userId) return "Aucun destinataire : notification non envoyée.";
      await prisma.notification.create({
        data: {
          userId,
          kind: "AUTOMATISATION",
          title: texte(p.titre, regle.libelle, charge),
          body: texte(p.corps, "", charge) || null,
          entityType: evenement.entityType,
          entityId: evenement.entityId,
          href: evenement.projectId ? `/projets/${evenement.projectId}` : null,
        },
      });
      return `Notification envoyée à ${userId}.`;
    }

    case "tache.creer": {
      if (!evenement.projectId || !evenement.brandId) {
        return "Événement sans projet : tâche non créée.";
      }
      const delai = Number(p.delaiJours ?? 3);
      const echeance = new Date();
      echeance.setDate(echeance.getDate() + (Number.isFinite(delai) ? delai : 3));

      const tache = await prisma.task.create({
        data: {
          organizationId: evenement.organizationId,
          projectId: evenement.projectId,
          brandId: evenement.brandId,
          title: texte(p.titre, regle.libelle, charge),
          metier: (p.metier as never) ?? null,
          assigneeId: await destinataire(regle, evenement),
          dueDate: echeance,
          status: "A_FAIRE",
        },
        select: { id: true, title: true },
      });
      return `Tâche créée : « ${tache.title} ».`;
    }

    case "taches.pour_metier": {
      // La recommandation dit ce qu'il faut faire ; la création et la
      // production n'ont pas à la relire pour en extraire ce qui les
      // concerne. Chaque phase du déroulé devient une tâche, ouverte au
      // métier visé et affectée à la personne qui tient ce métier sur la
      // marque.
      if (evenement.entityType !== "Recommandation") {
        return "Action réservée à la validation d'une recommandation.";
      }

      const reco = await prisma.recommandation.findUnique({
        where: { id: evenement.entityId },
        select: { titre: true, brandId: true, contenu: true, briefId: true },
      });
      if (!reco) return "Recommandation introuvable : aucune tâche ouverte.";

      const corps = (reco.contenu ?? {}) as {
        phases?: { nom?: string; objectif?: string }[];
      };
      const phases = Array.isArray(corps.phases) ? corps.phases : [];
      if (phases.length === 0) {
        return "Recommandation sans phases : aucune tâche ouverte.";
      }

      const metiers = String(p.metiers ?? "DIRECTION_ARTISTIQUE,PRODUCTION")
        .split(",")
        .map((m) => m.trim().toUpperCase())
        .filter(Boolean);

      const delai = Number(p.delaiJours ?? 7);
      const projet = await prisma.project.findFirst({
        where: { brandId: reco.brandId, briefId: reco.briefId ?? undefined },
        select: { id: true },
      });

      let ouvertes = 0;
      for (const metier of metiers) {
        // Le titulaire du métier sur cette marque, s'il existe.
        const affectation = await prisma.brandAssignment.findFirst({
          where: { brandId: reco.brandId, metier: metier as never },
          select: { userId: true },
        });

        for (const [i, phase] of phases.entries()) {
          const nom = String(phase.nom ?? `Phase ${i + 1}`).slice(0, 120);
          const echeance = new Date();
          echeance.setDate(
            echeance.getDate() + (Number.isFinite(delai) ? delai : 7) * (i + 1),
          );

          // Clé stable : rejouer la règle sur la même reco ne recrée rien.
          const clef = `reco:${evenement.entityId}:${metier}:${i}`;
          const existante = await prisma.task.findFirst({
            where: { organizationId: evenement.organizationId, origineRef: clef },
            select: { id: true },
          });
          if (existante) continue;

          await prisma.task.create({
            data: {
              organizationId: evenement.organizationId,
              projectId: projet?.id ?? null,
              brandId: reco.brandId,
              title: `${reco.titre} — ${nom}`,
              description: phase.objectif ? String(phase.objectif) : null,
              metier: metier as never,
              assigneeId: affectation?.userId ?? null,
              dueDate: echeance,
              status: "A_FAIRE",
              origineRef: clef,
            },
          });
          ouvertes += 1;
        }
      }

      return ouvertes === 0
        ? "Tâches déjà ouvertes pour cette recommandation."
        : `${ouvertes} tâche(s) ouverte(s) pour ${metiers.join(" et ")}.`;
    }

    case "projet.changer_statut": {
      if (!evenement.projectId) return "Événement sans projet : statut inchangé.";
      const statut = String(p.statut ?? "");
      await prisma.project.update({
        where: { id: evenement.projectId },
        data: { status: statut as never },
      });
      return `Statut du projet passé à ${statut}.`;
    }

    case "passeport.proposer_maj": {
      if (!evenement.brandId) return "Événement sans marque : rien à proposer.";
      const passeport = await prisma.brandPassport.findUnique({
        where: { brandId: evenement.brandId },
        select: { id: true },
      });
      if (!passeport) return "Marque sans passeport : rien à proposer.";

      await prisma.passportChangeProposal.create({
        data: {
          passportId: passeport.id,
          section: (p.section as never) ?? "MEMOIRE",
          fieldPath: String(p.champ ?? "note"),
          newValue: texte(p.valeur, "", charge),
          rationale: texte(p.motif, `Produit par la règle « ${regle.libelle} »`, charge),
          sourceType: evenement.entityType,
          sourceId: evenement.entityId,
          origin: "IA",
          requiresApproval: true,
        },
      });
      // Le passeport n'est jamais modifié directement : une proposition
      // attend toujours une approbation humaine.
      return "Proposition de mise à jour du passeport déposée, en attente d'approbation.";
    }

    case "email.preparer": {
      const objet = texte(p.objet, "Message client", charge);
      // Le brouillon est matérialisé par une notification tant que
      // l'intégration Outlook n'est pas active : rien ne part tout seul.
      const userId = await destinataire(regle, evenement);
      if (userId) {
        await prisma.notification.create({
          data: {
            userId,
            kind: "AUTOMATISATION",
            title: `Brouillon prêt : ${objet}`,
            body: texte(p.corps, "", charge) || null,
            entityType: evenement.entityType,
            entityId: evenement.entityId,
          },
        });
      }
      return `Brouillon préparé : « ${objet} ». Aucun envoi.`;
    }

    case "email.envoyer":
    case "sharepoint.archiver":
      // Ces actions demandent Microsoft Graph. Tant que l'App Registration
      // n'est pas accordée, elles se signalent au lieu d'échouer en silence.
      return `Action « ${ACTIONS[action.type].libelle} » en attente : l'intégration Microsoft n'est pas encore active.`;

    case "rapport.hebdomadaire": {
      const [projetsActifs, tachesBloquees, validations] = await Promise.all([
        prisma.project.count({
          where: {
            organizationId: regle.organizationId,
            status: { notIn: ["LIVRE", "ARCHIVE", "ANNULE"] },
          },
        }),
        prisma.task.count({
          where: { organizationId: regle.organizationId, status: "BLOQUE" },
        }),
        prisma.approval.count({
          where: { organizationId: regle.organizationId, status: "EN_ATTENTE" },
        }),
      ]);

      const userId = regle.responsableId;
      if (!userId) return "Aucun destinataire configuré pour la revue.";

      await prisma.notification.create({
        data: {
          userId,
          kind: "AUTOMATISATION",
          title: "Revue hebdomadaire",
          body: `${projetsActifs} projet(s) actif(s) · ${tachesBloquees} tâche(s) bloquée(s) · ${validations} validation(s) en attente.`,
          href: "/aujourdhui",
        },
      });
      return `Revue produite : ${projetsActifs} projets, ${tachesBloquees} blocages, ${validations} validations.`;
    }

    case "taches.depuis_modele": {
      if (!evenement.projectId || !evenement.brandId) {
        return "Événement sans projet : aucune tâche créée.";
      }
      const modele = await prisma.taskTemplate.findFirst({
        where: {
          organizationId: regle.organizationId,
          key: String(p.modele ?? ""),
        },
        select: { label: true, payload: true },
      });
      if (!modele) return `Modèle « ${p.modele} » introuvable.`;

      const taches = Array.isArray(modele.payload)
        ? (modele.payload as { titre?: string; metier?: string; jours?: number }[])
        : [];
      let creees = 0;
      for (const [index, t] of taches.entries()) {
        const echeance = new Date();
        echeance.setDate(echeance.getDate() + (t.jours ?? 3));
        await prisma.task.create({
          data: {
            organizationId: evenement.organizationId,
            projectId: evenement.projectId,
            brandId: evenement.brandId,
            title: t.titre ?? `Tâche ${index + 1}`,
            metier: (t.metier as never) ?? null,
            dueDate: echeance,
            position: index,
            status: "A_FAIRE",
          },
        });
        creees += 1;
      }
      return `${creees} tâche(s) créée(s) depuis « ${modele.label} ».`;
    }

    default:
      return `Action inconnue : ${String(action.type)}.`;
  }
}

/**
 * Traite les événements en attente.
 *
 * `limite` borne un passage : le moteur est appelé régulièrement, il vaut
 * mieux plusieurs passages courts qu'un seul qui expire.
 */
export async function traiterEvenements(limite = 50): Promise<ResultatMoteur> {
  const evenements = await prisma.domainEvent.findMany({
    where: { processedAt: null },
    orderBy: { occurredAt: "asc" },
    take: limite,
    select: {
      id: true,
      organizationId: true,
      type: true,
      entityType: true,
      entityId: true,
      brandId: true,
      projectId: true,
      actorId: true,
      payload: true,
    },
  });

  let executions = 0;
  let actionsProduites = 0;

  for (const evenement of evenements) {
    const regles = await prisma.automationRule.findMany({
      where: {
        organizationId: evenement.organizationId,
        declencheur: evenement.type,
      },
      select: {
        id: true,
        organizationId: true,
        libelle: true,
        conditions: true,
        actions: true,
        responsableId: true,
        effetExterne: true,
        active: true,
      },
    });

    for (const regle of regles) {
      const debut = Date.now();

      // Une règle inactive laisse quand même une trace : on doit pouvoir
      // constater qu'elle aurait pu se déclencher.
      if (!regle.active) {
        await prisma.automationRun.create({
          data: {
            ruleId: regle.id,
            organizationId: regle.organizationId,
            eventId: evenement.id,
            statut: "IGNOREE",
            motif: "Règle inactive.",
            dureeMs: Date.now() - debut,
          },
        });
        continue;
      }

      const charge = await construireCharge(evenement);
      const conditions = Array.isArray(regle.conditions)
        ? (regle.conditions as Condition[])
        : [];
      const verdict = evaluerConditions(conditions, charge);

      if (!verdict.remplies) {
        await prisma.automationRun.create({
          data: {
            ruleId: regle.id,
            organizationId: regle.organizationId,
            eventId: evenement.id,
            statut: "IGNOREE",
            motif: verdict.motif,
            dureeMs: Date.now() - debut,
          },
        });
        continue;
      }

      const actions = Array.isArray(regle.actions)
        ? (regle.actions as ActionConfiguree[])
        : [];
      const produites: string[] = [];
      let erreur: string | null = null;

      for (const action of actions) {
        try {
          produites.push(await executerAction(action, regle, evenement, charge));
          actionsProduites += 1;
        } catch (e) {
          erreur = e instanceof Error ? e.message : String(e);
          break;
        }
      }

      await prisma.automationRun.create({
        data: {
          ruleId: regle.id,
          organizationId: regle.organizationId,
          eventId: evenement.id,
          statut: erreur ? "ECHEC" : "SUCCES",
          actionsProduites: produites,
          erreur,
          dureeMs: Date.now() - debut,
        },
      });

      await prisma.automationRule.update({
        where: { id: regle.id },
        data: { dernierLancement: new Date() },
      });

      executions += 1;
    }

    await prisma.domainEvent.update({
      where: { id: evenement.id },
      data: { processedAt: new Date() },
    });
  }

  return {
    evenementsTraites: evenements.length,
    executions,
    actionsProduites,
  };
}
