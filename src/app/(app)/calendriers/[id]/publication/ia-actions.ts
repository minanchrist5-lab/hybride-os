"use server";

import { revalidatePath } from "next/cache";
import { exigerActeur } from "@/lib/auth/session";
import { peut } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE, messageErreurIA } from "@/lib/claude";
import { autoriserAction } from "@/lib/limite";

/**
 * Retouches IA d'une légende, à la demande (« plus court », « ajoute un
 * hook », « change l'angle », « adapte pour LinkedIn »). L'assistant renvoie
 * uniquement la nouvelle légende ; l'utilisateur voit le résultat avant de
 * l'enregistrer. Rien n'est écrit tant qu'il n'a pas validé.
 */

export type EtatRetouche = { erreur?: string; caption?: string };

export async function retoucherCaption(
  _precedent: EtatRetouche,
  formData: FormData,
): Promise<EtatRetouche> {
  const acteur = await exigerActeur();
  const postId = String(formData.get("postId") ?? "");
  const instruction = String(formData.get("instruction") ?? "").trim();
  const captionActuelle = String(formData.get("caption") ?? "");

  if (!instruction) return { erreur: "Dis-moi ce que tu veux changer." };

  const post = await prisma.post.findFirst({
    where: { id: postId, organizationId: acteur.organizationId },
    select: { brandId: true, plateforme: true, brand: { select: { name: true } } },
  });
  if (!post) return { erreur: "Publication introuvable." };
  if (!peut(acteur, "editorial.produire", { brandId: post.brandId })) {
    return { erreur: "Vous n'avez pas la main sur cette marque." };
  }
  if (!IA_CONFIGUREE) return { erreur: "L'assistant n'est pas configuré." };
  if (!autoriserAction(`retouche:${acteur.id}`, 30, 5 * 60 * 1000)) {
    return { erreur: "Trop de retouches d'affilée. Réessayez dans un instant." };
  }

  try {
    const reponse = await claude().messages.create({
      model: MODELE_CLAUDE,
      max_tokens: 1500,
      system: `Tu retouches la légende d'un post ${post.plateforme} pour la marque « ${post.brand.name} ». Applique la consigne en gardant le ton propre au réseau. Réponds UNIQUEMENT avec la nouvelle légende, sans guillemets, sans préambule, sans commentaire.`,
      messages: [
        {
          role: "user",
          content: `Légende actuelle :\n"""\n${captionActuelle}\n"""\n\nConsigne : ${instruction}`,
        },
      ],
    });
    const texte = reponse.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    return { caption: texte || captionActuelle };
  } catch (erreur) {
    return { erreur: messageErreurIA(erreur) };
  }
}

/** Enregistre la légende retouchée sur le post. */
export async function enregistrerCaption(formData: FormData): Promise<void> {
  const acteur = await exigerActeur();
  const postId = String(formData.get("postId") ?? "");
  const caption = String(formData.get("caption") ?? "");
  const calendarId = String(formData.get("calendarId") ?? "");

  const post = await prisma.post.findFirst({
    where: { id: postId, organizationId: acteur.organizationId },
    select: { brandId: true },
  });
  if (!post || !peut(acteur, "editorial.produire", { brandId: post.brandId })) return;

  await prisma.post.update({ where: { id: postId }, data: { caption } });
  if (calendarId) {
    revalidatePath(`/calendriers/${calendarId}/publication/${postId}`);
  }
}
