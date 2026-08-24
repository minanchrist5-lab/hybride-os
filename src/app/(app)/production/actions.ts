"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { deposerFichier } from "@/lib/fichiers";
import { checklistPourType } from "@/lib/production";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  claude,
  MODELE_CLAUDE,
  IA_CONFIGUREE,
  messageErreurIA,
} from "@/lib/claude";
import {
  StatutCasting,
  StatutProduction,
  TypeProduction,
} from "@/generated/prisma/enums";

export type EtatFormulaire = { erreur?: string; message?: string };

/** Tout le module passe par « production.gerer », borné à la marque. */
async function dossierAutorise(
  acteur: Awaited<ReturnType<typeof exigerActeur>>,
  dossierId: string,
) {
  const dossier = await prisma.productionDossier.findFirst({
    where: { id: dossierId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!dossier) return null;
  return peut(acteur, "production.gerer", { brandId: dossier.brandId })
    ? dossier
    : null;
}

const SchemaDossier = z.object({
  projectId: z.string().min(1),
  titre: z.string().trim().min(1, "Le titre est obligatoire.").max(200),
  type: z.nativeEnum(TypeProduction),
  resume: z.string().max(5000).optional(),
});

/**
 * Crée un dossier et instancie sa checklist selon le type.
 * Une checklist générique ne serait cochée par personne.
 */
export async function creerDossier(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const analyse = SchemaDossier.safeParse(Object.fromEntries(formData));
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Saisie invalide." };
  }
  const d = analyse.data;

  const projet = await prisma.project.findFirst({
    where: { id: d.projectId, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!projet || !peut(acteur, "production.gerer", { brandId: projet.brandId })) {
    return { erreur: "Droit insuffisant." };
  }

  const points = checklistPourType(d.type);

  await prisma.productionDossier.create({
    data: {
      organizationId: acteur.organizationId,
      projectId: projet.id,
      brandId: projet.brandId,
      titre: d.titre,
      type: d.type,
      resume: d.resume || null,
      responsableId: acteur.id,
      createdById: acteur.id,
      checklist: {
        create: points.map((p, index) => ({
          rubrique: p.rubrique,
          libelle: p.libelle,
          position: index,
        })),
      },
    },
  });

  revalidatePath("/production");
  return { message: "Dossier créé." };
}

export async function changerStatutDossier(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const statut = String(formData.get("statut") ?? "");

  if (!(await dossierAutorise(acteur, id))) return;
  if (!(statut in StatutProduction)) return;

  await prisma.productionDossier.update({
    where: { id },
    data: { statut: statut as StatutProduction },
  });
  revalidatePath(`/production/${id}`);
}

/** Coche ou décoche un point de checklist. */
export async function basculerPoint(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const point = await prisma.productionChecklistItem.findFirst({
    where: { id },
    select: { id: true, fait: true, dossierId: true },
  });
  if (!point) return;
  if (!(await dossierAutorise(acteur, point.dossierId))) return;

  await prisma.productionChecklistItem.update({
    where: { id },
    data: {
      fait: !point.fait,
      faitLe: point.fait ? null : new Date(),
      faitParId: point.fait ? null : acteur.id,
    },
  });
  revalidatePath(`/production/${point.dossierId}`);
}

// ---------------------------------------------------------------------------
// Storyboard et shot list
// ---------------------------------------------------------------------------

export async function ajouterScene(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const titre = String(formData.get("titre") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const lieu = String(formData.get("lieu") ?? "").trim();

  if (!(await dossierAutorise(acteur, dossierId))) {
    return { erreur: "Droit insuffisant." };
  }
  if (!titre) return { erreur: "Le titre de la scène est obligatoire." };

  const derniere = await prisma.productionScene.findFirst({
    where: { dossierId },
    orderBy: { numero: "desc" },
    select: { numero: true },
  });
  const numero = (derniere?.numero ?? 0) + 1;

  await prisma.productionScene.create({
    data: {
      dossierId,
      numero,
      titre,
      description: description || null,
      lieu: lieu || null,
      position: numero,
    },
  });

  revalidatePath(`/production/${dossierId}`);
  return { message: `Scène ${numero} ajoutée.` };
}

export async function ajouterPlan(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const sceneId = String(formData.get("sceneId") ?? "");

  const scene = await prisma.productionScene.findFirst({
    where: { id: sceneId },
    select: { id: true, numero: true, dossierId: true },
  });
  if (!scene) return { erreur: "Scène introuvable." };
  if (!(await dossierAutorise(acteur, scene.dossierId))) {
    return { erreur: "Droit insuffisant." };
  }

  const dernier = await prisma.productionShot.count({
    where: { sceneId: scene.id },
  });

  await prisma.productionShot.create({
    data: {
      sceneId: scene.id,
      numero: `${scene.numero}.${dernier + 1}`,
      valeurPlan: String(formData.get("valeurPlan") ?? "").trim() || null,
      mouvement: String(formData.get("mouvement") ?? "").trim() || null,
      duree: String(formData.get("duree") ?? "").trim() || null,
      description: String(formData.get("description") ?? "").trim() || null,
      position: dernier + 1,
    },
  });

  revalidatePath(`/production/${scene.dossierId}`);
  return { message: "Plan ajouté." };
}

export async function basculerPlanTourne(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const plan = await prisma.productionShot.findFirst({
    where: { id },
    select: { id: true, tourne: true, scene: { select: { dossierId: true } } },
  });
  if (!plan) return;
  if (!(await dossierAutorise(acteur, plan.scene.dossierId))) return;

  await prisma.productionShot.update({
    where: { id },
    data: { tourne: !plan.tourne },
  });
  revalidatePath(`/production/${plan.scene.dossierId}`);
}

// ---------------------------------------------------------------------------
// Casting, lieux, équipe, matériel
// ---------------------------------------------------------------------------

export async function ajouterCasting(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  if (!nom || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.castingCandidate.create({
    data: {
      dossierId,
      nom,
      role: String(formData.get("role") ?? "").trim() || null,
      contact: String(formData.get("contact") ?? "").trim() || null,
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function changerStatutCasting(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const statut = String(formData.get("statut") ?? "");

  const candidat = await prisma.castingCandidate.findFirst({
    where: { id },
    select: { id: true, dossierId: true },
  });
  if (!candidat) return;
  if (!(await dossierAutorise(acteur, candidat.dossierId))) return;
  if (!(statut in StatutCasting)) return;

  await prisma.castingCandidate.update({
    where: { id },
    data: { statut: statut as StatutCasting },
  });
  revalidatePath(`/production/${candidat.dossierId}`);
}

export async function ajouterLieu(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  if (!nom || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.productionLocation.create({
    data: {
      dossierId,
      nom,
      adresse: String(formData.get("adresse") ?? "").trim() || null,
      autorisationRequise: formData.get("autorisationRequise") === "on",
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function basculerAutorisationLieu(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const lieu = await prisma.productionLocation.findFirst({
    where: { id },
    select: { id: true, autorisationObtenue: true, dossierId: true },
  });
  if (!lieu) return;
  if (!(await dossierAutorise(acteur, lieu.dossierId))) return;

  await prisma.productionLocation.update({
    where: { id },
    data: { autorisationObtenue: !lieu.autorisationObtenue },
  });
  revalidatePath(`/production/${lieu.dossierId}`);
}

export async function ajouterMembreEquipe(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  const poste = String(formData.get("poste") ?? "").trim();
  if (!nom || !poste || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.crewAssignment.create({
    data: {
      dossierId,
      nom,
      poste,
      contact: String(formData.get("contact") ?? "").trim() || null,
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function ajouterMateriel(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const libelle = String(formData.get("libelle") ?? "").trim();
  if (!libelle || !(await dossierAutorise(acteur, dossierId))) return;

  const quantite = Number(formData.get("quantite") ?? 1);

  await prisma.equipmentItem.create({
    data: {
      dossierId,
      libelle,
      quantite: Number.isFinite(quantite) && quantite > 0 ? quantite : 1,
      fournisseur: String(formData.get("fournisseur") ?? "").trim() || null,
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function basculerMaterielConfirme(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const item = await prisma.equipmentItem.findFirst({
    where: { id },
    select: { id: true, confirme: true, dossierId: true },
  });
  if (!item) return;
  if (!(await dossierAutorise(acteur, item.dossierId))) return;

  await prisma.equipmentItem.update({
    where: { id },
    data: { confirme: !item.confirme },
  });
  revalidatePath(`/production/${item.dossierId}`);
}

// ---------------------------------------------------------------------------
// Feuille de service et droits à l'image
// ---------------------------------------------------------------------------

export async function enregistrerFeuilleService(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const jour = String(formData.get("jour") ?? "");

  if (!(await dossierAutorise(acteur, dossierId))) {
    return { erreur: "Droit insuffisant." };
  }
  if (!jour) return { erreur: "La date du jour de tournage est obligatoire." };

  const donnees = {
    lieuPrincipal: String(formData.get("lieuPrincipal") ?? "").trim() || null,
    heureAppel: String(formData.get("heureAppel") ?? "").trim() || null,
    heureFin: String(formData.get("heureFin") ?? "").trim() || null,
    meteo: String(formData.get("meteo") ?? "").trim() || null,
    transport: String(formData.get("transport") ?? "").trim() || null,
    restauration: String(formData.get("restauration") ?? "").trim() || null,
    hebergement: String(formData.get("hebergement") ?? "").trim() || null,
    contactUrgence: String(formData.get("contactUrgence") ?? "").trim() || null,
    consignes: String(formData.get("consignes") ?? "").trim() || null,
  };

  await prisma.callSheet.upsert({
    where: { dossierId_jour: { dossierId, jour: new Date(jour) } },
    update: donnees,
    create: { dossierId, jour: new Date(jour), ...donnees },
  });

  revalidatePath(`/production/${dossierId}`);
  return { message: "Feuille de service enregistrée." };
}

export async function ajouterAutorisation(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const sujet = String(formData.get("sujet") ?? "").trim();
  if (!sujet || !(await dossierAutorise(acteur, dossierId))) return;

  await prisma.imageRelease.create({
    data: {
      dossierId,
      sujet,
      type: String(formData.get("type") ?? "PERSONNE"),
    },
  });
  revalidatePath(`/production/${dossierId}`);
}

export async function basculerAutorisationSignee(
  formData: FormData,
): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const release = await prisma.imageRelease.findFirst({
    where: { id },
    select: { id: true, signe: true, dossierId: true },
  });
  if (!release) return;
  if (!(await dossierAutorise(acteur, release.dossierId))) return;

  await prisma.imageRelease.update({
    where: { id },
    data: {
      signe: !release.signe,
      signeLe: release.signe ? null : new Date(),
    },
  });
  revalidatePath(`/production/${release.dossierId}`);
}

// ---------------------------------------------------------------------------
// Dossier rédigé
//
// Distinct de la mécanique scènes/plans/casting, qui outille un tournage.
// Un dossier de production est d'abord un document : il cadre l'intention,
// pose la vision, découpe les séquences et fixe les spécifications. C'est ce
// qu'on présente au client et ce qu'on transmet au prestataire.
// ---------------------------------------------------------------------------

const SchemaContenuDossier = z.object({
  cadrage: z.object({
    objectif: z
      .string()
      .describe("Ce que le film doit faire comprendre, et en combien de temps."),
    cible: z.string().describe("À qui il s'adresse, précisément."),
    format: z.string().describe("Nature et ton du film, contexte de diffusion."),
    pointsAValider: z
      .array(z.string())
      .describe(
        "Ce qui reste à trancher avec le client et qui conditionne la production — durée finale, sous-titrage, contexte de diffusion.",
      ),
  }),

  vision: z.object({
    visionClient: z
      .string()
      .describe("Comment le client se définit, dans ses propres termes."),
    bigIdea: z
      .string()
      .describe("L'accroche qui sert de fil rouge, courte et mémorisable."),
    justification: z
      .string()
      .describe("Pourquoi cette accroche traduit la mission du client."),
  }),

  messagesCles: z
    .array(z.object({ titre: z.string(), description: z.string() }))
    .describe("Les trois à quatre messages à faire ressortir impérativement."),

  rolesAValoriser: z
    .array(z.object({ titre: z.string(), description: z.string() }))
    .describe("Les fonctions du client à mettre en avant dans le film."),

  // Une seule liste de séquences, lue de trois façons : arc narratif, script
  // et storyboard. Les tenir séparées les ferait diverger dès la première
  // correction.
  sequences: z
    .array(
      z.object({
        numero: z.number().describe("Numéro d'ordre, à partir de 1."),
        temps: z.string().describe("Créneau, ex. « 0-12s »."),
        titre: z.string().describe("Nom court de la séquence."),
        visuel: z.string().describe("Ce qu'on voit à l'écran."),
        voixOff: z.string().describe("Le texte dit, mot pour mot."),
        mouvement: z
          .string()
          .describe("Direction et mouvement : zoom, morphing, fondu, timing."),
      }),
    )
    .describe("Le découpage complet, séquence par séquence."),

  logiqueNarrative: z
    .string()
    .describe("Ce qui fait tenir l'enchaînement — la logique de progression."),

  directionArtistique: z.object({
    styleGraphique: z.string().describe("Style d'image et références."),
    langageAnimation: z.string().describe("Transitions, rythme, type de mouvement."),
    sonRythme: z.string().describe("Musique, voix off, respirations."),
    palette: z
      .array(
        z.object({
          nom: z.string().describe("Nom de la couleur."),
          hex: z
            .string()
            .describe("Code hexadécimal, ex. « #0A0A0A ». Vide si non arrêté."),
        }),
      )
      .describe("La palette retenue."),
  }),

  specifications: z.object({
    duree: z.string().describe("Durée visée."),
    formatsSortie: z
      .array(z.string())
      .describe("Formats livrés, ex. « 16:9 », « 9:16 », « 1:1 »."),
    langue: z.string().describe("Langue de la voix off et versions prévues."),
    sousTitres: z.string().describe("Ce qui est livré côté sous-titrage."),
    musique: z.string().describe("Origine de la piste et arbitrage éventuel."),
    livrables: z.array(z.string()).describe("La liste des fichiers livrés."),
  }),

  planning: z
    .array(z.object({ periode: z.string(), jalon: z.string() }))
    .describe("Le planning par semaine ou par phase."),
});

const SYSTEME_DOSSIER = `Tu es directeur de production dans une agence de communication ivoirienne. Tu rédiges le dossier de production d'un film, destiné à être présenté au client puis transmis au prestataire.

Un dossier utile tient en trois qualités :

1. IL CADRE. Objectif, cible, format, et surtout ce qui reste à valider. Un dossier qui passe sous silence les zones d'ombre les fait ressurgir en tournage, quand elles coûtent cher.

2. IL SE TOURNE. Le découpage donne pour chaque séquence un créneau de temps, ce qu'on voit, ce qui se dit mot pour mot, et le mouvement. Un storyboard qu'on ne peut pas exécuter tel quel n'est pas un storyboard.

3. IL SE CHIFFRE. Durée, formats, langues, livrables. Ce sont ces lignes qui permettent au prestataire de répondre.

Règles :
- Le total des créneaux doit correspondre à la durée annoncée. Vérifie l'addition.
- La voix off s'écrit telle qu'elle sera dite : phrases courtes, dicibles à voix haute, sans jargon.
- N'invente ni budget, ni prestataire, ni date de diffusion. Ce qui n'est pas connu va dans « points à valider ».
- Ancre les visuels dans le réel ouest-africain quand le film montre des personnes ou des lieux.

Réponds en français.`;

/**
 * Rédige le dossier à partir du contexte disponible.
 *
 * Le contenu reste entièrement modifiable : ce que produit l'assistant est
 * une première version, pas un livrable. Un dossier déjà rédigé n'est jamais
 * écrasé sans que la demande soit explicite.
 */
export async function genererDossier(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  const consignes = String(formData.get("consignes") ?? "").trim();
  const remplacer = formData.get("remplacer") === "1";

  const dossier = await dossierAutorise(acteur, id);
  if (!dossier) return { erreur: "Dossier introuvable." };

  if (!IA_CONFIGUREE) {
    return {
      erreur:
        "L'assistant n'est pas configuré. Le dossier peut être rédigé à la main.",
    };
  }

  // `brandId` et `projectId` sont portés sans relation Prisma sur ce modèle :
  // les deux se résolvent séparément.
  const complet = await prisma.productionDossier.findUnique({
    where: { id },
    select: {
      titre: true,
      type: true,
      resume: true,
      contenu: true,
      brandId: true,
      projectId: true,
    },
  });
  if (!complet) return { erreur: "Dossier introuvable." };

  const [marque, projet] = await Promise.all([
    prisma.brand.findUnique({
      where: { id: complet.brandId },
      select: { name: true, client: { select: { sector: true } } },
    }),
    complet.projectId
      ? prisma.project.findUnique({
          where: { id: complet.projectId },
          select: { name: true, description: true },
        })
      : null,
  ]);

  if (complet.contenu && !remplacer) {
    return {
      erreur:
        "Ce dossier est déjà rédigé. Cochez « remplacer » pour en produire une nouvelle version — l'actuelle sera perdue.",
    };
  }

  const contexte = [
    `Marque : ${marque?.name ?? "inconnue"}${marque?.client?.sector ? ` — secteur : ${marque.client.sector}` : ""}.`,
    `Type de production : ${complet.type}.`,
    `Titre : ${complet.titre}.`,
    projet?.name ? `Projet : ${projet.name}.` : "",
    projet?.description ? `Contexte : ${projet.description}` : "",
    complet.resume ? `Résumé fourni par l'équipe : ${complet.resume}` : "",
    consignes ? `Consignes : ${consignes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const reponse = await claude().messages.parse({
      model: MODELE_CLAUDE,
      max_tokens: 16000,
      system: SYSTEME_DOSSIER,
      output_config: { format: zodOutputFormat(SchemaContenuDossier), effort: "high" },
      messages: [
        { role: "user", content: `${contexte}\n\nRédige le dossier de production.` },
      ],
    });

    if (reponse.stop_reason === "refusal" || !reponse.parsed_output) {
      return { erreur: "L'assistant n'a pas pu rédiger ce dossier. Réessayez." };
    }

    await prisma.productionDossier.update({
      where: { id },
      data: {
        contenu: reponse.parsed_output as never,
        modele: MODELE_CLAUDE,
        genereLe: new Date(),
      },
    });
  } catch (erreur) {
    console.error("Échec de la rédaction du dossier de production", erreur);
    return { erreur: messageErreurIA(erreur) };
  }

  revalidatePath(`/production/${id}`);
  return { message: "Dossier rédigé. Relisez-le : c'est une première version." };
}

/** Joint une vidéo par lien externe : pour les masters lourds (Drive, Vimeo…). */
export async function joindreVideoLien(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const legende = String(formData.get("legende") ?? "").trim();
  const saisie = String(formData.get("url") ?? "").trim();

  const dossier = await dossierAutorise(acteur, dossierId);
  if (!dossier) return { erreur: "Dossier introuvable ou droit insuffisant." };
  if (!saisie) return { erreur: "L'adresse du lien est obligatoire." };

  const brut = /^https?:\/\//i.test(saisie) ? saisie : `https://${saisie}`;
  let url: string;
  try {
    url = new URL(brut).toString();
  } catch {
    return { erreur: "Lien invalide : vérifiez l'adresse (https://…)." };
  }

  const dernier = await prisma.productionAttachment.findFirst({
    where: { dossierId: dossier.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  await prisma.productionAttachment.create({
    data: {
      dossierId: dossier.id,
      url,
      legende: legende || null,
      position: (dernier?.position ?? 0) + 1,
    },
  });

  revalidatePath(`/production/${dossier.id}`);
  return { message: "Vidéo jointe." };
}

/** Téléverse une vidéo ou une image (rushes, clips légers). */
export async function televerserVideo(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acteur = await exigerActeur();
  const dossierId = String(formData.get("dossierId") ?? "");
  const legende = String(formData.get("legende") ?? "").trim();

  const dossier = await dossierAutorise(acteur, dossierId);
  if (!dossier) return { erreur: "Dossier introuvable ou droit insuffisant." };

  const depot = await deposerFichier(acteur, formData.get("fichier"), {
    entityType: "ProductionDossier",
    entityId: dossier.id,
  });
  if (!depot.ok) return { erreur: depot.message };

  const dernier = await prisma.productionAttachment.findFirst({
    where: { dossierId: dossier.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  await prisma.productionAttachment.create({
    data: {
      dossierId: dossier.id,
      assetId: depot.assetId,
      legende: legende || null,
      position: (dernier?.position ?? 0) + 1,
    },
  });

  revalidatePath(`/production/${dossier.id}`);
  return { message: "Vidéo ajoutée." };
}

export async function supprimerPieceProduction(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");

  const piece = await prisma.productionAttachment.findFirst({
    where: { id },
    select: { id: true, dossierId: true },
  });
  if (!piece) return;
  const dossier = await dossierAutorise(acteur, piece.dossierId);
  if (!dossier) return;

  await prisma.productionAttachment.delete({ where: { id: piece.id } });
  revalidatePath(`/production/${dossier.id}`);
}
