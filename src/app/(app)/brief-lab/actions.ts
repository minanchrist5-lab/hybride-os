"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";

/**
 * Brief Lab : qualification assistée d'un brief client.
 *
 * L'appel à Claude part du serveur (la clé ne touche jamais le navigateur) et
 * rejoue la portée marque de « brief.creer ». La sortie est contrainte par un
 * schéma : l'analyse revient toujours dans la même forme, prête à afficher.
 */

export type EtatBrief = { erreur?: string };

/** Forme imposée à l'analyse. Des listes de chaînes, lisibles telles quelles. */
const SchemaAnalyse = z.object({
  synthese: z
    .string()
    .describe("Résumé du brief en deux à quatre phrases, sans jargon."),
  objectifs: z
    .array(z.string())
    .describe("Objectifs marketing/communication déduits du brief."),
  cible: z
    .array(z.string())
    .describe("Segments d'audience visés, décrits concrètement."),
  messagesCles: z
    .array(z.string())
    .describe("Messages que la communication doit faire passer."),
  questionsClient: z
    .array(z.string())
    .describe(
      "Questions à poser au client pour lever les zones d'ombre du brief.",
    ),
  anglesCreatifs: z
    .array(z.string())
    .describe("Pistes créatives ou angles d'attaque possibles."),
  risques: z
    .array(z.string())
    .describe("Risques, angles morts ou contradictions repérés dans le brief."),
  kpis: z
    .array(z.string())
    .describe("Indicateurs proposés pour mesurer le succès."),
});

const SchemaFormulaire = z.object({
  brandId: z.string().min(1, "Choisissez une marque."),
  titre: z.string().trim().min(1, "Donnez un titre au brief.").max(160),
  // Facultatif : le brief peut arriver par texte collé OU par fichier importé.
  // La présence de l'un ou l'autre est vérifiée dans l'action.
  texteSource: z.string().trim().max(20000).optional(),
});

/** Taille maximale d'un fichier de brief importé. */
const TAILLE_MAX = 10_000_000; // 10 Mo

const SYSTEME = `Tu es planneur stratégique senior dans une agence de communication ivoirienne (Abidjan). On te confie le brief brut d'un client. Ton rôle : le qualifier avant que l'équipe ne s'engage.

Analyse le brief avec rigueur et esprit critique :
- Déduis les objectifs et la cible même quand le client ne les formule pas explicitement.
- Repère ce qui manque, ce qui est ambigu ou contradictoire, et transforme-le en questions précises à poser au client.
- Propose des angles créatifs adaptés au marché ivoirien et ouest-africain.
- Reste concret et actionnable. Pas de remplissage : si une rubrique n'a rien de solide, laisse-la courte plutôt que d'inventer.

Réponds en français.`;

export async function qualifierBrief(
  _etat: EtatBrief,
  formData: FormData,
): Promise<EtatBrief> {
  const acteur = await exigerActeur();

  const analyse = SchemaFormulaire.safeParse({
    brandId: formData.get("brandId"),
    titre: formData.get("titre"),
    texteSource: formData.get("texteSource"),
  });
  if (!analyse.success) {
    return { erreur: analyse.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const { brandId, titre, texteSource } = analyse.data;

  if (!peut(acteur, "brief.creer", { brandId })) {
    return { erreur: "Vous n'avez pas accès à cette marque." };
  }
  if (!IA_CONFIGUREE) {
    return {
      erreur:
        "L'assistant n'est pas configuré (ANTHROPIC_API_KEY absent). Le brief n'a pas été qualifié.",
    };
  }

  const marque = await prisma.brand.findFirst({
    where: { id: brandId, organizationId: acteur.organizationId },
    select: { id: true, name: true, client: { select: { sector: true } } },
  });
  if (!marque) return { erreur: "Marque introuvable." };

  const contexteMarque = `Marque : ${marque.name}${
    marque.client?.sector ? ` — secteur : ${marque.client.sector}` : ""
  }.`;

  // Le brief arrive par texte collé OU par fichier importé (PDF lu nativement
  // par Claude, ou fichier texte). On construit le contenu du message en
  // conséquence, et on retient une trace lisible pour l'affichage.
  const fichier = formData.get("fichier");
  let texteSourceStocke = (texteSource ?? "").trim();
  let contenuMessage:
    | string
    | Array<
        | { type: "text"; text: string }
        | {
            type: "document";
            source: { type: "base64"; media_type: "application/pdf"; data: string };
          }
      >;

  if (fichier instanceof File && fichier.size > 0) {
    if (fichier.size > TAILLE_MAX) {
      return { erreur: "Fichier trop volumineux (10 Mo maximum)." };
    }
    const octets = Buffer.from(await fichier.arrayBuffer());
    const estPdf =
      fichier.type === "application/pdf" ||
      fichier.name.toLowerCase().endsWith(".pdf");
    const estTexte =
      fichier.type.startsWith("text/") ||
      /\.(txt|md)$/i.test(fichier.name);

    if (estPdf) {
      texteSourceStocke = `Brief importé depuis le fichier « ${fichier.name} » (PDF).`;
      contenuMessage = [
        {
          type: "document",
          source: {
            type: "base64",
            media_type: "application/pdf",
            data: octets.toString("base64"),
          },
        },
        {
          type: "text",
          text: `${contexteMarque}\n\nLe brief du client est le document PDF joint. Qualifie-le.`,
        },
      ];
    } else if (estTexte) {
      texteSourceStocke = octets.toString("utf8").trim();
      if (texteSourceStocke.length < 30) {
        return { erreur: "Le fichier texte importé est trop court." };
      }
      contenuMessage = `${contexteMarque}\n\nVoici le brief du client à qualifier :\n\n"""\n${texteSourceStocke}\n"""`;
    } else {
      return {
        erreur:
          "Format non pris en charge. Importez un PDF ou un fichier texte (.txt), ou collez le brief.",
      };
    }
  } else {
    if (texteSourceStocke.length < 30) {
      return {
        erreur: "Collez le brief du client, ou importez un fichier.",
      };
    }
    contenuMessage = `${contexteMarque}\n\nVoici le brief du client à qualifier :\n\n"""\n${texteSourceStocke}\n"""`;
  }

  let resultat;
  try {
    const reponse = await claude().messages.parse({
      model: MODELE_CLAUDE,
      max_tokens: 8000,
      system: SYSTEME,
      output_config: { format: zodOutputFormat(SchemaAnalyse), effort: "medium" },
      messages: [{ role: "user", content: contenuMessage }],
    });

    if (reponse.stop_reason === "refusal" || !reponse.parsed_output) {
      return {
        erreur:
          "L'assistant n'a pas pu qualifier ce brief. Reformulez-le ou réessayez.",
      };
    }
    resultat = reponse.parsed_output;
  } catch (erreur) {
    console.error("Échec de la qualification du brief", erreur);
    return {
      erreur: messageErreurIA(erreur),
    };
  }

  const brief = await prisma.brief.create({
    data: {
      organizationId: acteur.organizationId,
      brandId,
      titre,
      texteSource: texteSourceStocke,
      synthese: resultat.synthese,
      analyse: resultat,
      modele: MODELE_CLAUDE,
      genereLe: new Date(),
      statut: "QUALIFIE",
      createdById: acteur.id,
    },
    select: { id: true },
  });

  revalidatePath("/brief-lab");
  redirect(`/brief-lab/${brief.id}`);
}

export async function supprimerBrief(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const brief = await prisma.brief.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: { id: true, brandId: true },
  });
  if (!brief || !peut(acteur, "brief.creer", { brandId: brief.brandId })) return;

  await prisma.brief.delete({ where: { id: brief.id } });

  revalidatePath("/brief-lab");
  redirect("/brief-lab");
}

/**
 * Lance un projet depuis un brief qualifié.
 *
 * C'est le passage de l'analyse au travail : le brief cesse d'être un
 * document et devient un dossier avec un code, un responsable et un
 * échéancier. Le lien est conservé dans les deux sens — on doit toujours
 * pouvoir remonter du projet au brief qui l'a déclenché.
 *
 * Un brief ne se lance qu'une fois. La contrainte d'unicité sur `briefId`
 * le garantit en base ; la vérification ci-dessous évite simplement de
 * présenter une erreur technique à qui double-clique.
 */
export async function lancerProjet(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const brief = await prisma.brief.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      id: true,
      titre: true,
      statut: true,
      synthese: true,
      brandId: true,
      brand: { select: { name: true } },
      projet: { select: { id: true } },
    },
  });

  if (!brief) return;
  if (!peut(acteur, "brief.qualifier", { brandId: brief.brandId })) return;

  // Déjà lancé : on renvoie vers le projet plutôt que d'en créer un second.
  if (brief.projet) redirect(`/projets/${brief.projet.id}`);

  // Un brief encore en brouillon n'a pas été analysé : le lancer
  // reviendrait à ouvrir un dossier sur une intention non qualifiée.
  if (brief.statut !== "QUALIFIE") return;

  // Code lisible : préfixe marque, année, numéro d'ordre dans l'année.
  const annee = new Date().getFullYear();
  const prefixe = brief.brand.name
    .toUpperCase()
    // NFD sépare la lettre de son accent ; le filtre suivant supprime
    // l'accent au même titre que tout caractère hors A-Z0-9.
    .normalize("NFD")
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6) || "PROJ";

  const deja = await prisma.project.count({
    where: {
      organizationId: acteur.organizationId,
      code: { startsWith: `${prefixe}-${annee}-` },
    },
  });

  let code = `${prefixe}-${annee}-${String(deja + 1).padStart(3, "0")}`;
  // Un projet supprimé laisse un trou dans le compteur : on avance jusqu'au
  // premier code réellement libre plutôt que d'échouer sur un doublon.
  for (let essai = deja + 1; essai < deja + 100; essai += 1) {
    const candidat = `${prefixe}-${annee}-${String(essai).padStart(3, "0")}`;
    const pris = await prisma.project.findFirst({
      where: { organizationId: acteur.organizationId, code: candidat },
      select: { id: true },
    });
    if (!pris) {
      code = candidat;
      break;
    }
  }

  const projet = await prisma.project.create({
    data: {
      organizationId: acteur.organizationId,
      brandId: brief.brandId,
      briefId: brief.id,
      code,
      name: brief.titre,
      description: brief.synthese,
      status: "A_QUALIFIER",
      // Celui qui lance le projet en devient responsable par défaut ;
      // cela se change ensuite depuis la fiche projet.
      ownerId: acteur.id,
      createdById: acteur.id,
    },
    select: { id: true },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: acteur.organizationId,
      actorType: "USER",
      actorId: acteur.id,
      action: "projet.lance_depuis_brief",
      entityType: "Project",
      entityId: projet.id,
      after: { code, briefId: brief.id, titre: brief.titre },
    },
  });

  // Événement de domaine : le moteur d'automatisation peut s'en saisir
  // (créer les tâches d'amorçage, prévenir le DA, poser une échéance).
  await prisma.domainEvent.create({
    data: {
      organizationId: acteur.organizationId,
      type: "projet.lance",
      entityType: "Project",
      entityId: projet.id,
      brandId: brief.brandId,
      projectId: projet.id,
      actorType: "USER",
      actorId: acteur.id,
      payload: { code, briefId: brief.id },
    },
  });

  revalidatePath("/projets");
  revalidatePath(`/brief-lab/${brief.id}`);
  redirect(`/projets/${projet.id}`);
}
