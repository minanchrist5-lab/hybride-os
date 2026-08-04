"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE } from "@/lib/claude";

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
      erreur: "L'assistant est momentanément indisponible. Réessayez.",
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
