import ExcelJS from "exceljs";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { claude, MODELE_CLAUDE, IA_CONFIGUREE } from "@/lib/claude";
import { normaliserEntete } from "@/lib/import/lecture";

/**
 * Extraction de tâches depuis un fichier.
 *
 * Deux régimes, deux niveaux de confiance :
 *
 *  - **Tableur** : les colonnes disent ce qu'elles disent. Une échéance lue
 *    dans une cellule datée est un fait, pas une interprétation.
 *  - **PDF Loop** : le texte est libre, l'assistant doit deviner ce qui est
 *    une tâche et ce qui est du commentaire. Tout en ressort en hypothèse.
 *
 * Aucune des deux ne crée de tâche. Elles produisent des propositions.
 */

export type PropositionExtraite = {
  titre: string;
  description?: string;
  echeance?: Date;
  /** Clé stable de la ligne d'origine, pour ne pas reproposer deux fois. */
  origineRef: string;
  confiance: "CONFIRME" | "HYPOTHESE";
};

export type ResultatExtraction = {
  propositions: PropositionExtraite[];
  /** Lignes ou blocs examinés, propositions retenues comprises. */
  examines: number;
  /** Motif lisible quand rien n'a pu être extrait. */
  motif?: string;
};

/** Limite de sécurité : un fichier ne doit pas noyer le tableau d'équipe. */
const MAX_PROPOSITIONS = 200;

// ---------------------------------------------------------------------------
// Tableur
// ---------------------------------------------------------------------------

/** Entêtes acceptées, normalisées (sans accent, minuscules). */
const COLONNES = {
  titre: ["tache", "taches", "titre", "libelle", "action", "sujet", "task"],
  description: ["description", "detail", "details", "commentaire", "notes", "note"],
  echeance: ["echeance", "date", "date limite", "deadline", "due date", "livraison"],
};

function trouverColonne(entetes: string[], candidats: string[]): number {
  for (const [i, e] of entetes.entries()) {
    if (candidats.includes(e)) return i;
  }
  return -1;
}

function lireDate(valeur: unknown): Date | undefined {
  if (valeur instanceof Date && !Number.isNaN(valeur.getTime())) return valeur;
  if (typeof valeur === "string" && valeur.trim()) {
    const d = new Date(valeur.trim());
    if (!Number.isNaN(d.getTime())) return d;
  }
  return undefined;
}

function texteCellule(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "";
  if (typeof valeur === "object" && valeur !== null) {
    // ExcelJS rend parfois { richText: [...] } ou { text, hyperlink }.
    const o = valeur as { richText?: { text: string }[]; text?: string };
    if (Array.isArray(o.richText)) return o.richText.map((r) => r.text).join("");
    if (typeof o.text === "string") return o.text;
    return "";
  }
  return String(valeur);
}

export async function extraireDepuisExcel(
  contenu: Buffer,
  nomFichier: string,
): Promise<ResultatExtraction> {
  const classeur = new ExcelJS.Workbook();
  await classeur.xlsx.load(contenu as unknown as ArrayBuffer);

  const propositions: PropositionExtraite[] = [];
  let examines = 0;
  // Distingue « fichier vide » de « colonne de titre absente » : les deux
  // ne demandent pas la même correction à l'utilisateur.
  let feuilleExploitable = false;

  for (const feuille of classeur.worksheets) {
    const premiere = feuille.getRow(1);
    const entetes: string[] = [];
    premiere.eachCell({ includeEmpty: true }, (cellule, col) => {
      entetes[col - 1] = normaliserEntete(texteCellule(cellule.value));
    });

    const iTitre = trouverColonne(entetes, COLONNES.titre);
    // Sans colonne de titre, la feuille n'est pas une liste de tâches. On la
    // passe plutôt que d'inventer un titre à partir de la première colonne.
    if (iTitre === -1) continue;
    feuilleExploitable = true;

    const iDescription = trouverColonne(entetes, COLONNES.description);
    const iEcheance = trouverColonne(entetes, COLONNES.echeance);

    feuille.eachRow({ includeEmpty: false }, (ligne, numero) => {
      if (numero === 1) return;
      examines += 1;

      const titre = texteCellule(ligne.getCell(iTitre + 1).value).trim();
      if (titre.length < 3) return;
      if (propositions.length >= MAX_PROPOSITIONS) return;

      propositions.push({
        titre: titre.slice(0, 300),
        description:
          iDescription >= 0
            ? texteCellule(ligne.getCell(iDescription + 1).value).trim() || undefined
            : undefined,
        echeance:
          iEcheance >= 0 ? lireDate(ligne.getCell(iEcheance + 1).value) : undefined,
        origineRef: `${nomFichier}#${feuille.name}#${numero}`,
        // Lu tel quel dans une colonne nommée : c'est un fait.
        confiance: "CONFIRME",
      });
    });
  }

  if (propositions.length === 0) {
    return {
      propositions,
      examines,
      motif: feuilleExploitable
        ? "Colonne de tâches trouvée, mais aucune ligne remplie."
        : "Aucune colonne de tâches trouvée. Nommez une colonne « Tâche », « Titre » ou « Action ».",
    };
  }

  return { propositions, examines };
}

// ---------------------------------------------------------------------------
// PDF (export Microsoft Loop)
// ---------------------------------------------------------------------------

const SchemaTaches = z.object({
  taches: z
    .array(
      z.object({
        titre: z.string().describe("Intitulé de la tâche, à l'infinitif, court."),
        description: z
          .string()
          .describe("Précisions utiles trouvées dans le document. Vide si aucune."),
        echeance: z
          .string()
          .describe(
            "Échéance au format AAAA-MM-JJ si le document en donne une. Chaîne vide sinon — ne jamais inventer de date.",
          ),
      }),
    )
    .describe(
      "Tâches réellement présentes dans le document. Ne rien ajouter qui n'y figure pas.",
    ),
});

const SYSTEME_PDF = `Tu extrais des tâches d'un document de suivi exporté de Microsoft Loop.

Règles :
- Ne relève que ce qui est une tâche : une action à faire, attribuable, avec un verbe.
- Ignore les titres de section, les comptes rendus, les commentaires et les décisions déjà prises.
- N'invente jamais d'échéance. Si le document n'en donne pas, laisse le champ vide.
- Conserve la formulation du document ; ne reformule pas en jargon.
- Si le document ne contient aucune tâche, renvoie une liste vide.`;

export async function extraireDepuisPdf(
  contenu: Buffer,
  nomFichier: string,
): Promise<ResultatExtraction> {
  if (!IA_CONFIGUREE) {
    return {
      propositions: [],
      examines: 0,
      motif:
        "L'assistant n'est pas configuré : l'extraction depuis un PDF en dépend. Un fichier Excel fonctionne sans lui.",
    };
  }

  const pdf = await getDocumentProxy(new Uint8Array(contenu));
  const { text, totalPages } = await extractText(pdf, { mergePages: true });
  const texte = String(text).trim();

  if (texte.length < 40) {
    return {
      propositions: [],
      examines: totalPages ?? 0,
      motif:
        "Ce PDF ne contient pas de texte lisible — il s'agit probablement d'images numérisées.",
    };
  }

  const reponse = await claude().messages.parse({
    model: MODELE_CLAUDE,
    max_tokens: 8000,
    system: SYSTEME_PDF,
    output_config: { format: zodOutputFormat(SchemaTaches), effort: "medium" },
    messages: [
      {
        role: "user",
        content: `Document « ${nomFichier} » :\n\n"""\n${texte.slice(0, 120_000)}\n"""`,
      },
    ],
  });

  if (reponse.stop_reason === "refusal" || !reponse.parsed_output) {
    return {
      propositions: [],
      examines: totalPages ?? 0,
      motif: "L'assistant n'a pas pu lire ce document.",
    };
  }

  const propositions: PropositionExtraite[] = reponse.parsed_output.taches
    .filter((t) => t.titre.trim().length >= 3)
    .slice(0, MAX_PROPOSITIONS)
    .map((t, i) => {
      const d = t.echeance ? new Date(t.echeance) : undefined;
      return {
        titre: t.titre.trim().slice(0, 300),
        description: t.description?.trim() || undefined,
        echeance: d && !Number.isNaN(d.getTime()) ? d : undefined,
        origineRef: `${nomFichier}#${i + 1}`,
        // Déduit d'un texte libre : à confirmer, quoi qu'en dise l'assurance
        // du modèle.
        confiance: "HYPOTHESE",
      };
    });

  return {
    propositions,
    examines: totalPages ?? 0,
    motif:
      propositions.length === 0
        ? "Aucune tâche identifiée dans ce document."
        : undefined,
  };
}
