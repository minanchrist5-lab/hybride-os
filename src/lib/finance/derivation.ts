import type { CategorieBudget } from "@/generated/prisma/enums";

/**
 * Dérivation pure d'un budget à partir d'une recommandation.
 *
 * Isolée ici, sans accès base ni IA, pour être vérifiable par des tests : la
 * catégorisation d'un poste et l'estimation d'un montant sont des règles
 * métier qui doivent rester stables. `generation.ts` s'appuie dessus pour
 * remplir le scénario « Recommandé ».
 */

export type LigneDerivee = {
  categorie: CategorieBudget;
  code: string | null;
  description: string;
  quantite: number;
  unite: string;
  prixVente: number;
};

/** Devine la catégorie budgétaire d'un poste d'après son intitulé. */
export function categoriser(texte: string): CategorieBudget {
  const t = texte.toLowerCase();
  if (/vid[ée]o|tournage|shoot|film|montage|photo|captation|motion|production/.test(t))
    return "PRODUCTION";
  if (
    /m[ée]dia|sponsor|publicit|\bads?\b|display|diffusion|espace|boost|influence|\btv\b|t[ée]l[ée]|radio|presse/.test(
      t,
    )
  )
    return "ACHAT_MEDIA";
  if (/impress|print|flyer|affich|banderole|kakemono|roll ?up|b[âa]che|plv/.test(t))
    return "IMPRESSION";
  if (/honorair|conseil|strat[ée]gie|consult|accompagnement|pilotage/.test(t))
    return "HONORAIRES";
  if (/d[ée]placement|transport|voyage|logistique|h[ée]bergement/.test(t))
    return "DEPLACEMENT";
  if (/mat[ée]riel|[ée]quipement|location|r[ée]gie|d[ée]cor/.test(t))
    return "MATERIEL";
  if (/prestataire|freelance|agence externe|sous-?traitance|comédien|voix|mannequin/.test(t))
    return "PRESTATAIRE";
  if (/impr[ée]vu|al[ée]a|marge de s[ée]curit/.test(t)) return "IMPREVUS";
  return "AUTRE";
}

/**
 * Extrait un montant estimatif d'un texte libre (« 500 000 à 800 000 FCFA »,
 * « ~1,2M », « à chiffrer »). Une fourchette donne sa moyenne. Sans nombre
 * exploitable, on renvoie 0 : la ligne existe, son montant reste à saisir.
 */
export function estimerMontant(texte: string): number {
  const nombres: number[] = [];
  const motif = /(\d[\d\s.]*)\s*(m|k)?/gi;
  let m: RegExpExecArray | null;
  while ((m = motif.exec(texte)) !== null) {
    const brut = m[1].replace(/[\s.]/g, "");
    if (!brut) continue;
    let valeur = Number(brut);
    if (!Number.isFinite(valeur)) continue;
    const suffixe = m[2]?.toLowerCase();
    if (suffixe === "m") valeur *= 1_000_000;
    else if (suffixe === "k") valeur *= 1_000;
    if (valeur > 0) nombres.push(valeur);
  }
  if (nombres.length === 0) return 0;
  const moyenne = nombres.reduce((a, b) => a + b, 0) / nombres.length;
  return Math.round(moyenne / 1000) * 1000;
}

type ContenuReco = {
  budgetIndicatif?: { poste?: string; montant?: string }[];
  dispositif?: { canal?: string; role?: string; actions?: string[] }[];
};

/**
 * Traduit le contenu d'une reco en lignes budgétaires : le budget indicatif
 * d'abord (postes déjà pensés en dépense), le dispositif à défaut (un canal
 * par ligne, à chiffrer).
 */
export function lignesDepuisReco(contenu: unknown): LigneDerivee[] {
  const c = (contenu ?? {}) as ContenuReco;
  const lignes: LigneDerivee[] = [];

  for (const poste of c.budgetIndicatif ?? []) {
    const description = (poste.poste ?? "").trim();
    if (description.length < 2) continue;
    lignes.push({
      categorie: categoriser(description),
      code: null,
      description: description.slice(0, 300),
      quantite: 1,
      unite: "forfait",
      prixVente: estimerMontant(poste.montant ?? ""),
    });
  }

  if (lignes.length === 0) {
    for (const bloc of c.dispositif ?? []) {
      const canal = (bloc.canal ?? "").trim();
      if (canal.length < 2) continue;
      const actions = (bloc.actions ?? []).filter(Boolean).join(" ; ");
      const description = actions ? `${canal} — ${actions}` : canal;
      lignes.push({
        categorie: categoriser(`${canal} ${actions}`),
        code: null,
        description: description.slice(0, 300),
        quantite: 1,
        unite: "forfait",
        prixVente: 0,
      });
    }
  }

  return lignes.slice(0, 60);
}
