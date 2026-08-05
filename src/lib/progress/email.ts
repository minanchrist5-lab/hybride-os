import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { prisma } from "@/lib/db";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE } from "@/lib/claude";
import { messagesCandidats } from "@/lib/microsoft/operations";
import { etatIntegration } from "@/lib/microsoft/graph";
import { enregistrerPropositions } from "./ingestion";
import type { PropositionExtraite } from "./extraction";

/**
 * Détection quotidienne de tâches dans la boîte mail.
 *
 * Le balayage lit la boîte de la personne, jamais celle des autres : les
 * jetons Graph sont personnels, et l'application agit en son nom. Rien n'est
 * envoyé, rien n'est marqué comme lu, rien n'est déplacé — on lit.
 *
 * Ce qui en sort est une proposition, jamais une tâche. Un mail qui dit
 * « il faudrait penser à relancer Wave » n'est pas une commande ; c'est à un
 * humain de décider si cela devient du travail.
 *
 * Deux dépendances, et l'absence de chacune est dite explicitement plutôt
 * que traitée comme une panne : l'App Registration Azure AD, et la clé de
 * l'assistant.
 */

/** Tournures qui accompagnent une demande de travail dans un mail. */
const INDICES = [
  "peux-tu",
  "pouvez-vous",
  "merci de",
  "il faut",
  "il faudrait",
  "à faire",
  "a faire",
  "relance",
  "avant le",
  "deadline",
  "échéance",
  "livrer",
  "envoyer",
  "préparer",
  "valider",
];

const SchemaExtraction = z.object({
  taches: z
    .array(
      z.object({
        titre: z.string().describe("La tâche demandée, à l'infinitif, courte."),
        echeance: z
          .string()
          .describe(
            "Échéance au format AAAA-MM-JJ si le message en donne une explicitement. Chaîne vide sinon — ne jamais déduire une date d'une formulation vague.",
          ),
      }),
    )
    .describe(
      "Tâches réellement demandées dans ce message. Liste vide si le message n'en contient aucune.",
    ),
});

const SYSTEME = `Tu repères les demandes de travail dans des emails professionnels d'une agence de communication.

Une tâche, c'est une action attendue de la personne qui reçoit le message.

Ne relève PAS :
- les informations, comptes rendus et confirmations,
- les remerciements et formules de politesse,
- ce qui est déjà fait,
- les signatures et mentions légales,
- ce que l'expéditeur annonce faire lui-même.

N'invente jamais d'échéance. En cas de doute sur la nature d'une phrase, ne la relève pas : une liste courte et juste vaut mieux qu'une liste longue et fausse.`;

export type ResultatBalayage = {
  ok: boolean;
  proposes: number;
  examines: number;
  motif?: string;
};

export async function balayerBoiteMail(options: {
  organizationId: string;
  userId: string;
  lanceParId?: string | null;
}): Promise<ResultatBalayage> {
  const { organizationId, userId, lanceParId = null } = options;
  const debut = Date.now();

  const etat = etatIntegration();
  if (!etat.configuree) {
    const motif = `Boîte mail non reliée : ${etat.manquant.join(", ")} manquant(s). L'App Registration Azure AD n'a pas encore été créée.`;
    await tracer(organizationId, lanceParId, motif, debut);
    return { ok: false, proposes: 0, examines: 0, motif };
  }

  if (!IA_CONFIGUREE) {
    const motif =
      "La détection de tâches dans les emails demande l'assistant, qui n'est pas configuré.";
    await tracer(organizationId, lanceParId, motif, debut);
    return { ok: false, proposes: 0, examines: 0, motif };
  }

  const messages = await messagesCandidats(userId, INDICES);
  if (!messages.ok) {
    await tracer(organizationId, lanceParId, messages.motif, debut);
    return { ok: false, proposes: 0, examines: 0, motif: messages.motif };
  }

  const propositions: PropositionExtraite[] = [];

  for (const message of messages.donnees) {
    // Le message a peut-être déjà été examiné lors d'un passage précédent.
    const dejaVu = await prisma.taskProposal.findFirst({
      where: {
        organizationId,
        source: "EMAIL",
        origineRef: { startsWith: `${message.id}#` },
      },
      select: { id: true },
    });
    if (dejaVu) continue;

    const expediteur =
      message.from?.emailAddress?.name ??
      message.from?.emailAddress?.address ??
      "expéditeur inconnu";

    const reponse = await claude().messages.parse({
      model: MODELE_CLAUDE,
      max_tokens: 2000,
      system: SYSTEME,
      output_config: { format: zodOutputFormat(SchemaExtraction), effort: "low" },
      messages: [
        {
          role: "user",
          content: `De : ${expediteur}\nObjet : ${message.subject}\n\n"""\n${message.bodyPreview}\n"""`,
        },
      ],
    });

    if (reponse.stop_reason === "refusal" || !reponse.parsed_output) continue;

    for (const [i, t] of reponse.parsed_output.taches.entries()) {
      const titre = t.titre.trim();
      if (titre.length < 3) continue;
      const d = t.echeance ? new Date(t.echeance) : undefined;
      propositions.push({
        titre: titre.slice(0, 300),
        description: `Repéré dans l'email « ${message.subject} », de ${expediteur}.`,
        echeance: d && !Number.isNaN(d.getTime()) ? d : undefined,
        origineRef: `${message.id}#${i + 1}`,
        // Déduit du corps d'un message : toujours à confirmer.
        confiance: "HYPOTHESE",
      });
    }
  }

  const resultat = await enregistrerPropositions({
    organizationId,
    source: "EMAIL",
    origine: "Boîte Outlook",
    lanceParId,
    extraction: {
      propositions,
      examines: messages.donnees.length,
      motif:
        propositions.length === 0 && messages.donnees.length > 0
          ? "Aucune demande de travail repérée dans les messages examinés."
          : undefined,
    },
    debutMs: debut,
  });

  return {
    ok: true,
    proposes: resultat.proposes,
    examines: resultat.examines,
    motif: resultat.motif,
  };
}

/** Trace un balayage qui n'a pas pu avoir lieu. */
async function tracer(
  organizationId: string,
  lanceParId: string | null,
  motif: string,
  debut: number,
): Promise<void> {
  await prisma.progressScan.create({
    data: {
      organizationId,
      source: "EMAIL",
      origine: "Boîte Outlook",
      lanceParId,
      erreur: motif,
      dureeMs: Date.now() - debut,
    },
  });
}
