/**
 * Calculs budgétaires.
 *
 * Fonctions pures, sans accès base : elles servent au rendu comme au
 * figeage d'un devis, et sont vérifiables sans monter de données.
 *
 * Deux conventions, tenues partout :
 *  - Les montants sont des entiers en francs CFA. Le XOF n'a pas de
 *    subdivision, et l'entier écarte les erreurs d'arrondi qui font qu'un
 *    devis ne tombe pas juste.
 *  - Les pourcentages sont en centièmes : 1800 = 18,00 %. Un taux de TVA
 *    à 18 % et une remise à 7,5 % s'expriment sans virgule flottante.
 */

export type LigneCalculable = {
  quantite: number;
  coutUnitaire: number;
  prixVente: number;
  remiseCentiemes: number;
  tauxTaxeCentiemes: number | null;
};

export type TotauxLigne = {
  coutTotal: number;
  venteBrute: number;
  remise: number;
  venteNette: number;
  marge: number;
  tauxMargeCentiemes: number;
  taxes: number;
  totalTTC: number;
};

/** Arrondi au franc le plus proche : la demi-unité monte. */
function auFranc(valeur: number): number {
  return Math.round(valeur);
}

export function calculerLigne(ligne: LigneCalculable): TotauxLigne {
  const quantite = Math.max(0, ligne.quantite);
  const coutTotal = auFranc(ligne.coutUnitaire * quantite);
  const venteBrute = auFranc(ligne.prixVente * quantite);

  const remise = auFranc((venteBrute * ligne.remiseCentiemes) / 10_000);
  const venteNette = venteBrute - remise;

  // La marge se déduit du coût et du prix : elle n'est jamais saisie, pour
  // qu'elle ne puisse pas contredire les deux autres.
  const marge = venteNette - coutTotal;
  const tauxMargeCentiemes =
    venteNette > 0 ? auFranc((marge / venteNette) * 10_000) : 0;

  const taxes = auFranc(
    (venteNette * (ligne.tauxTaxeCentiemes ?? 0)) / 10_000,
  );

  return {
    coutTotal,
    venteBrute,
    remise,
    venteNette,
    marge,
    tauxMargeCentiemes,
    taxes,
    totalTTC: venteNette + taxes,
  };
}

export type TotauxScenario = TotauxLigne & { nombreLignes: number };

export function calculerScenario(lignes: LigneCalculable[]): TotauxScenario {
  const cumul = lignes.reduce<TotauxLigne>(
    (total, ligne) => {
      const l = calculerLigne(ligne);
      return {
        coutTotal: total.coutTotal + l.coutTotal,
        venteBrute: total.venteBrute + l.venteBrute,
        remise: total.remise + l.remise,
        venteNette: total.venteNette + l.venteNette,
        marge: total.marge + l.marge,
        tauxMargeCentiemes: 0,
        taxes: total.taxes + l.taxes,
        totalTTC: total.totalTTC + l.totalTTC,
      };
    },
    {
      coutTotal: 0,
      venteBrute: 0,
      remise: 0,
      venteNette: 0,
      marge: 0,
      tauxMargeCentiemes: 0,
      taxes: 0,
      totalTTC: 0,
    },
  );

  // Le taux global se recalcule sur les totaux : additionner des taux de
  // ligne donnerait un résultat faux.
  cumul.tauxMargeCentiemes =
    cumul.venteNette > 0
      ? auFranc((cumul.marge / cumul.venteNette) * 10_000)
      : 0;

  return { ...cumul, nombreLignes: lignes.length };
}

/** « 18,00 % » à partir de 1800. */
export function formaterPourcentage(centiemes: number): string {
  return `${(centiemes / 100).toLocaleString("fr-FR", {
    minimumFractionDigits: centiemes % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} %`;
}

/**
 * Lit un pourcentage saisi (« 18 », « 18,5 », « 7.5 ») en centièmes.
 * Renvoie null si la saisie n'est pas un nombre.
 */
export function lirePourcentage(saisie: string): number | null {
  const propre = saisie.trim().replace(",", ".").replace("%", "").trim();
  if (!propre) return 0;
  const valeur = Number(propre);
  if (!Number.isFinite(valeur) || valeur < 0) return null;
  return Math.round(valeur * 100);
}

/** Lit un montant saisi, en tolérant espaces et séparateurs de milliers. */
export function lireMontant(saisie: string): number | null {
  const propre = saisie.trim().replace(/[\s.]/g, "");
  if (!propre) return 0;
  if (!/^\d+$/.test(propre)) return null;
  return Number(propre);
}

/** Numéro de devis : DEV-AAAA-NNN, séquentiel par année. */
export function numeroDevis(annee: number, rang: number): string {
  return `DEV-${annee}-${String(rang).padStart(3, "0")}`;
}
