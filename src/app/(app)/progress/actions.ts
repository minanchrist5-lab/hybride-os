"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { peut, peutVoirMarque, type Acteur } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import type { TaskStatus } from "@/generated/prisma/enums";
import { extraireDepuisExcel, extraireDepuisPdf } from "@/lib/progress/extraction";
import {
  enregistrerPropositions,
  appliquerExportLoop,
} from "@/lib/progress/ingestion";
import { lireExportLoop } from "@/lib/progress/loop";
import { extractText, getDocumentProxy } from "unpdf";
import { balayerBoiteMail } from "@/lib/progress/email";

/**
 * Progress : suivi et actualisation des tâches.
 *
 * C'est le seul endroit de l'application où une tâche se modifie. Le reste
 * l'affiche ; ici on la fait avancer.
 *
 * Règle d'accès, unique et volontairement simple : on peut agir sur une tâche
 * si elle nous est affectée, ou si l'on a la main sur sa marque. Une tâche
 * sans marque appartient à qui l'a créée. Toute autre combinaison est traitée
 * comme une tâche inexistante — jamais comme un refus, qui révélerait son
 * existence.
 */

export type EtatProgress = { erreur?: string; succes?: string };

const STATUTS: TaskStatus[] = [
  "A_QUALIFIER",
  "A_PLANIFIER",
  "A_FAIRE",
  "EN_COURS",
  "BLOQUE",
  "VALIDATION_INTERNE",
  "VALIDATION_CLIENT",
  "CORRECTIONS",
  "APPROUVE",
  "LIVRE",
  "ARCHIVE",
];

/** Statuts considérés comme « terminé » pour la case à cocher. */
const TERMINES: TaskStatus[] = ["APPROUVE", "LIVRE", "ARCHIVE"];

type TachePortee = {
  id: string;
  brandId: string | null;
  assigneeId: string | null;
  createdById: string | null;
  status: TaskStatus;
};

function peutAgirSur(acteur: Acteur, tache: TachePortee): boolean {
  if (tache.assigneeId === acteur.id) return true;
  if (tache.brandId) {
    return (
      peutVoirMarque(acteur, tache.brandId) &&
      peut(acteur, "tache.affecter", { brandId: tache.brandId })
    );
  }
  // Tâche sans marque : son auteur, ou quiconque affecte des tâches.
  return tache.createdById === acteur.id || peut(acteur, "tache.affecter");
}

async function tacheAutorisee(id: string, acteur: Acteur) {
  const tache = await prisma.task.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      brandId: true,
      assigneeId: true,
      createdById: true,
      status: true,
    },
  });
  if (!tache || !peutAgirSur(acteur, tache)) return null;
  return tache;
}

// ---------------------------------------------------------------------------
// Actualisation
// ---------------------------------------------------------------------------

export async function changerStatut(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");
  const statutBrut = String(data.get("statut") ?? "");
  if (!STATUTS.includes(statutBrut as TaskStatus)) return;
  const statut = statutBrut as TaskStatus;

  const tache = await tacheAutorisee(id, acteur);
  if (!tache) return;

  await prisma.task.update({
    where: { id },
    data: {
      status: statut,
      // La date d'achèvement suit le statut : la poser à la main serait une
      // source d'incohérence entre ce que dit la colonne et ce que dit la date.
      completedAt: TERMINES.includes(statut) ? new Date() : null,
    },
  });

  revalidatePath("/progress");
  revalidatePath("/mon-espace");
  revalidatePath("/aujourdhui");
}

/** Coche ou décoche : bascule entre « à faire » et « approuvé ». */
export async function basculerTerminee(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");

  const tache = await tacheAutorisee(id, acteur);
  if (!tache) return;

  const termine = TERMINES.includes(tache.status);
  await prisma.task.update({
    where: { id },
    data: {
      status: termine ? "A_FAIRE" : "APPROUVE",
      completedAt: termine ? null : new Date(),
    },
  });

  revalidatePath("/progress");
  revalidatePath("/mon-espace");
  revalidatePath("/aujourdhui");
}

export async function affecter(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");
  const assigneeId = String(data.get("assigneeId") ?? "") || null;

  const tache = await tacheAutorisee(id, acteur);
  if (!tache) return;

  // On n'affecte qu'à quelqu'un de l'organisation : un identifiant venu
  // d'ailleurs ne doit pas pouvoir se glisser dans le formulaire.
  if (assigneeId) {
    const cible = await prisma.user.findFirst({
      where: { id: assigneeId, organizationId: acteur.organizationId },
      select: { id: true },
    });
    if (!cible) return;
  }

  await prisma.task.update({ where: { id }, data: { assigneeId } });
  revalidatePath("/progress");
}

export async function daterEcheance(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");
  const brut = String(data.get("echeance") ?? "").trim();

  const tache = await tacheAutorisee(id, acteur);
  if (!tache) return;

  let dueDate: Date | null = null;
  if (brut) {
    const d = new Date(brut);
    if (Number.isNaN(d.getTime())) return;
    dueDate = d;
  }

  await prisma.task.update({ where: { id }, data: { dueDate } });
  revalidatePath("/progress");
}

export async function supprimerTache(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");

  const tache = await tacheAutorisee(id, acteur);
  if (!tache) return;

  await prisma.task.delete({ where: { id } });
  revalidatePath("/progress");
}

// ---------------------------------------------------------------------------
// Saisie directe
// ---------------------------------------------------------------------------

export async function creerTache(
  _precedent: EtatProgress,
  data: FormData,
): Promise<EtatProgress> {
  const acteur = await exigerActeur();

  const titre = String(data.get("titre") ?? "").trim();
  if (titre.length < 3) return { erreur: "Donnez un titre à la tâche." };
  if (titre.length > 300) return { erreur: "Titre trop long (300 caractères)." };

  const brandIdBrut = String(data.get("brandId") ?? "") || null;
  const echeanceBrut = String(data.get("echeance") ?? "").trim();

  // Une tâche ne se pose sur une marque que si l'acteur y a accès.
  let brandId: string | null = null;
  if (brandIdBrut) {
    if (!peutVoirMarque(acteur, brandIdBrut)) {
      return { erreur: "Marque inconnue." };
    }
    brandId = brandIdBrut;
  }

  let dueDate: Date | null = null;
  if (echeanceBrut) {
    const d = new Date(echeanceBrut);
    if (!Number.isNaN(d.getTime())) dueDate = d;
  }

  await prisma.task.create({
    data: {
      organizationId: acteur.organizationId,
      title: titre,
      brandId,
      dueDate,
      status: "A_FAIRE",
      assigneeId: acteur.id,
      createdById: acteur.id,
    },
  });

  revalidatePath("/progress");
  return { succes: "Tâche ajoutée." };
}

// ---------------------------------------------------------------------------
// Propositions
// ---------------------------------------------------------------------------

/**
 * Transforme une proposition en tâche réelle.
 *
 * C'est le seul point où une extraction devient du travail. La proposition
 * est conservée, marquée acceptée et reliée à la tâche : on doit pouvoir
 * remonter d'une tâche au mail ou au fichier qui l'a suggérée.
 */
export async function accepterProposition(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");
  if (!peut(acteur, "tache.affecter")) return;

  const proposition = await prisma.taskProposal.findFirst({
    where: { id, organizationId: acteur.organizationId, statut: "EN_ATTENTE" },
  });
  if (!proposition) return;

  // Rattachements repris seulement s'ils restent valides pour cet acteur.
  const brandId =
    proposition.brandId && peutVoirMarque(acteur, proposition.brandId)
      ? proposition.brandId
      : null;

  const tache = await prisma.task.create({
    data: {
      organizationId: acteur.organizationId,
      title: proposition.titre,
      description: proposition.description,
      dueDate: proposition.echeance,
      priority: proposition.priorite,
      brandId,
      projectId: proposition.projectId,
      assigneeId: proposition.assigneeId ?? acteur.id,
      status: "A_FAIRE",
      createdById: acteur.id,
    },
    select: { id: true },
  });

  await prisma.taskProposal.update({
    where: { id },
    data: {
      statut: "ACCEPTEE",
      taskId: tache.id,
      decidedById: acteur.id,
      decidedAt: new Date(),
    },
  });

  revalidatePath("/progress");
}

/**
 * Rattache (ou détache) une proposition à une marque avant décision.
 *
 * Sert aux tâches lues sous une section qui ne correspondait à aucune marque
 * connue (« PARIS EXPRESS », un tableau interne…) : on les range sur la bonne
 * marque, puis « Accepter » les fait entrer au bon endroit. On ne peut viser
 * qu'une marque que l'acteur a le droit de voir.
 */
export async function rattacherPropositionMarque(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "tache.affecter")) return;

  const id = String(data.get("id") ?? "");
  const brut = String(data.get("brandId") ?? "");
  const brandId = brut === "" ? null : brut;

  // Une marque visée doit exister dans l'organisation et rester visible pour
  // l'acteur — sinon on refuse plutôt que de ranger à l'aveugle.
  if (brandId) {
    const marque = await prisma.brand.findFirst({
      where: { id: brandId, organizationId: acteur.organizationId },
      select: { id: true },
    });
    if (!marque || !peutVoirMarque(acteur, brandId)) return;
  }

  await prisma.taskProposal.updateMany({
    where: { id, organizationId: acteur.organizationId, statut: "EN_ATTENTE" },
    data: { brandId },
  });

  revalidatePath("/progress");
}

export async function ecarterProposition(data: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(data.get("id") ?? "");
  if (!peut(acteur, "tache.affecter")) return;

  await prisma.taskProposal.updateMany({
    where: { id, organizationId: acteur.organizationId, statut: "EN_ATTENTE" },
    data: { statut: "ECARTEE", decidedById: acteur.id, decidedAt: new Date() },
  });

  revalidatePath("/progress");
}

/**
 * Vide d'un coup l'import en attente : toutes les propositions non encore
 * arbitrées sont écartées. Sert à supprimer un import (upload) raté ou en
 * double sans devoir les rejeter une à une.
 */
export async function ecarterToutesPropositions(): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "tache.affecter")) return;

  await prisma.taskProposal.updateMany({
    where: { organizationId: acteur.organizationId, statut: "EN_ATTENTE" },
    data: { statut: "ECARTEE", decidedById: acteur.id, decidedAt: new Date() },
  });

  revalidatePath("/progress");
}

/**
 * Accepte d'un coup tout l'import en attente : chaque proposition non encore
 * arbitrée devient une tâche. Pensé pour reprendre un tableau interne entier
 * — un board Loop « BU HYBRIDE » qui n'est pas une marque cliente, par
 * exemple — sans valider ligne à ligne. Chaque tâche reprend la marque de la
 * proposition si elle reste visible pour l'acteur, sinon aucune.
 */
export async function accepterToutesPropositions(): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "tache.affecter")) return;

  const propositions = await prisma.taskProposal.findMany({
    where: { organizationId: acteur.organizationId, statut: "EN_ATTENTE" },
  });

  for (const proposition of propositions) {
    const brandId =
      proposition.brandId && peutVoirMarque(acteur, proposition.brandId)
        ? proposition.brandId
        : null;

    const tache = await prisma.task.create({
      data: {
        organizationId: acteur.organizationId,
        title: proposition.titre,
        description: proposition.description,
        dueDate: proposition.echeance,
        priority: proposition.priorite,
        brandId,
        projectId: proposition.projectId,
        assigneeId: proposition.assigneeId ?? acteur.id,
        status: "A_FAIRE",
        createdById: acteur.id,
      },
      select: { id: true },
    });

    await prisma.taskProposal.update({
      where: { id: proposition.id },
      data: {
        statut: "ACCEPTEE",
        taskId: tache.id,
        decidedById: acteur.id,
        decidedAt: new Date(),
      },
    });
  }

  revalidatePath("/progress");
  revalidatePath("/mon-espace");
}

// ---------------------------------------------------------------------------
// Import d'un fichier
// ---------------------------------------------------------------------------

/** 12 Mo : au-delà, ce n'est plus une liste de tâches. */
const TAILLE_MAX = 12 * 1024 * 1024;

const TYPES_EXCEL = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
]);

export async function importerFichier(
  _precedent: EtatProgress,
  data: FormData,
): Promise<EtatProgress> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "tache.affecter")) {
    return { erreur: "Vous n'avez pas la main sur les tâches de l'équipe." };
  }

  const fichier = data.get("fichier");
  if (!(fichier instanceof File) || fichier.size === 0) {
    return { erreur: "Choisissez un fichier." };
  }
  if (fichier.size > TAILLE_MAX) {
    return { erreur: "Fichier trop lourd (12 Mo maximum)." };
  }

  const contenu = Buffer.from(await fichier.arrayBuffer());
  return traiterImport(acteur, contenu, fichier.name, fichier.type);
}

/**
 * Import d'un fichier déjà déposé dans le stockage objet (Vercel Blob).
 *
 * Pourquoi ce détour : sur Vercel, une action serveur ne reçoit qu'environ
 * 4,5 Mo de corps de requête. Un export Loop d'une agence entière dépasse
 * vite ce plafond — et n'atteignait donc jamais le serveur, quelle que soit
 * la limite fixée dans le code. Le navigateur téléverse alors le fichier
 * directement dans le Blob (sans passer par l'action), puis nous transmet
 * seulement son URL. Le serveur va le chercher lui-même, sans plafond, le
 * lit, puis le supprime : ce n'était qu'un tampon de transfert.
 */
export async function importerDepuisBlob(entree: {
  url: string;
  nomFichier: string;
}): Promise<EtatProgress> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "tache.affecter")) {
    return { erreur: "Vous n'avez pas la main sur les tâches de l'équipe." };
  }

  // Anti-SSRF : on ne récupère que dans le stockage Blob de Vercel, jamais une
  // URL arbitraire fournie par le client.
  let hote: string;
  try {
    hote = new URL(entree.url).hostname;
  } catch {
    return { erreur: "Lien de fichier invalide." };
  }
  if (!hote.endsWith(".public.blob.vercel-storage.com")) {
    return { erreur: "Lien de fichier non autorisé." };
  }

  let contenu: Buffer;
  try {
    const reponse = await fetch(entree.url);
    if (!reponse.ok) throw new Error(`statut ${reponse.status}`);
    contenu = Buffer.from(await reponse.arrayBuffer());
  } catch {
    return {
      erreur: "Le fichier téléversé n'a pas pu être récupéré. Réessayez.",
    };
  }

  try {
    return await traiterImport(acteur, contenu, entree.nomFichier);
  } finally {
    // Le Blob n'était qu'un tampon : on le retire une fois lu.
    try {
      const { del } = await import("@vercel/blob");
      await del(entree.url);
    } catch {
      // Suppression best-effort : un Blob orphelin n'empêche rien.
    }
  }
}

/**
 * Cœur de l'import, partagé par les deux voies — fichier direct pour les
 * petits fichiers, Blob pour les gros. Détecte le format, lit littéralement
 * un export Loop, et bascule sinon sur l'extraction assistée.
 */
async function traiterImport(
  acteur: Acteur,
  contenu: Buffer,
  nom: string,
  type?: string,
): Promise<EtatProgress> {
  const debut = Date.now();

  const estExcel =
    (type ? TYPES_EXCEL.has(type) : false) || /\.xlsx?$/i.test(nom);
  const estPdf = type === "application/pdf" || /\.pdf$/i.test(nom);

  if (!estExcel && !estPdf) {
    return {
      erreur: "Formats acceptés : PDF exporté de Loop, ou tableur Excel (.xlsx).",
    };
  }

  try {
    // Un PDF Loop se lit littéralement, sans assistant : c'est plus fiable,
    // gratuit, et reproductible. On ne bascule sur l'extraction assistée que
    // si le fichier ne suit pas ce format.
    if (estPdf) {
      const pdf = await getDocumentProxy(new Uint8Array(contenu));
      const { text } = await extractText(pdf, { mergePages: true });
      const lignes = lireExportLoop(String(text));

      if (lignes.length > 0) {
        const marques = await prisma.brand.findMany({
          where: { organizationId: acteur.organizationId },
          select: { id: true, name: true, client: { select: { name: true } } },
        });

        const r = await appliquerExportLoop({
          organizationId: acteur.organizationId,
          acteurId: acteur.id,
          mesMarques: acteur.brandIds,
          nomFichier: nom,
          lignes,
          candidats: marques.map((m) => ({
            id: m.id,
            nom: m.name,
            client: m.client?.name ?? null,
          })),
          debutMs: debut,
        });

        revalidatePath("/progress");
        revalidatePath("/mon-espace");

        const parts: string[] = [];
        if (r.ajoutees > 0) parts.push(`${r.ajoutees} ajoutée(s) directement à votre espace`);
        if (r.actualisees > 0) parts.push(`${r.actualisees} actualisée(s)`);
        if (r.proposees > 0) parts.push(`${r.proposees} à valider ci-dessous`);
        if (r.ignorees > 0) parts.push(`${r.ignorees} déjà connue(s)`);

        const detail = parts.length > 0 ? ` : ${parts.join(", ")}` : "";

        // Une section hors portefeuille (ex. un tableau interne « BU HYBRIDE »)
        // n'est pas un échec : ses tâches sont proposées sans marque. On le dit
        // comme une suite à donner, pas comme un avertissement.
        const inconnues =
          r.sectionsInconnues.length > 0
            ? ` La ou les section(s) ${r.sectionsInconnues
                .map((s) => `« ${s} »`)
                .join(", ")} ne correspondent à aucune marque : leurs tâches vous sont proposées sans marque, à accepter ci-dessous.`
            : "";

        return {
          succes: `${lignes.length} tâche(s) lue(s) dans « ${nom} »${detail}.${inconnues}`,
        };
      }
    }

    const extraction = estExcel
      ? await extraireDepuisExcel(contenu, nom)
      : await extraireDepuisPdf(contenu, nom);

    const resultat = await enregistrerPropositions({
      organizationId: acteur.organizationId,
      source: estExcel ? "EXCEL" : "LOOP_PDF",
      origine: nom,
      lanceParId: acteur.id,
      extraction,
      debutMs: debut,
    });

    revalidatePath("/progress");

    if (resultat.proposes === 0) {
      return {
        erreur:
          resultat.ignores > 0
            ? `Rien de nouveau : les ${resultat.ignores} tâche(s) de ce fichier ont déjà été proposées.`
            : (resultat.motif ?? "Aucune tâche trouvée dans ce fichier."),
      };
    }

    const dejaVues =
      resultat.ignores > 0 ? ` ${resultat.ignores} déjà connue(s), ignorée(s).` : "";
    return {
      succes: `${resultat.proposes} tâche(s) proposée(s) à partir de « ${nom} ».${dejaVues}`,
    };
  } catch (erreur) {
    console.error("Échec de l'import de tâches", erreur);
    await prisma.progressScan.create({
      data: {
        organizationId: acteur.organizationId,
        source: estExcel ? "EXCEL" : "LOOP_PDF",
        origine: nom,
        lanceParId: acteur.id,
        erreur: erreur instanceof Error ? erreur.message : "Erreur inconnue",
        dureeMs: Date.now() - debut,
      },
    });
    return {
      erreur:
        "Ce fichier n'a pas pu être lu. Vérifiez qu'il s'agit bien d'un .xlsx ou d'un PDF non protégé.",
    };
  }
}

/** Lance à la demande le balayage de la boîte mail de l'acteur. */
export async function balayerMaintenant(): Promise<void> {
  const acteur = await exigerActeur();
  if (!peut(acteur, "tache.affecter")) return;

  await balayerBoiteMail({
    organizationId: acteur.organizationId,
    userId: acteur.id,
    lanceParId: acteur.id,
  });

  revalidatePath("/progress");
}
