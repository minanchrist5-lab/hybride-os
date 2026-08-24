/**
 * Chargement d'un devis pour sa génération PDF.
 *
 * La source de vérité est `lignesFigees` : le devis est recomposé à partir
 * de la copie figée à l'émission, jamais du budget vivant. Les totaux sont
 * recalculés depuis ces lignes et les taux (honoraires, TVA) portés par le
 * devis, pour rester cohérents même sur un devis émis avant l'ajout des
 * taux.
 */
import { prisma } from "@/lib/db";
import { peutVoirMarque, type Acteur } from "@/lib/auth/permissions";
import type { DonneesDevis, LigneDevis } from "./devis-pdf";

/** Code court par catégorie, pour la colonne CODE du tableau. */
const CODE_CATEGORIE: Record<string, string> = {
  HONORAIRES: "HONO",
  PRODUCTION: "PROD",
  ACHAT_MEDIA: "MEDIA",
  PRESTATAIRE: "PREST",
  DEPLACEMENT: "DEPL",
  MATERIEL: "MAT",
  IMPRESSION: "IMPR",
  IMPREVUS: "ALEA",
  AUTRE: "DIV",
};

const PAIEMENT_DEFAUT = "100 % à 20 jours fin de mois.";

type LigneFigee = {
  categorie?: string;
  code?: string | null;
  description?: string;
  quantite?: number;
  unite?: string | null;
  prixVente?: number;
  remiseCentiemes?: number;
};

function auFranc(n: number): number {
  return Math.round(n);
}

/** Numéro affiché « 001/CLIENT/AX/2026 », dérivé du numéro stocké. */
function numeroAffiche(numero: string, client: string, annee: number): string {
  const seq = numero.match(/(\d+)\s*$/)?.[1] ?? numero;
  const code = client
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 16);
  return `${seq}/${code}/AX/${annee}`;
}

/**
 * Renvoie les données du devis, ou null si le devis n'existe pas ou si
 * l'acteur n'a pas le droit de voir la marque concernée — même réponse dans
 * les deux cas, pour ne pas révéler l'existence d'un devis hors portée.
 */
export async function chargerDevisPourPdf(
  acteur: Acteur,
  id: string,
): Promise<DonneesDevis | null> {
  const devis = await prisma.quote.findFirst({
    where: { id, organizationId: acteur.organizationId },
    select: {
      numero: true,
      objet: true,
      conditions: true,
      validJusquau: true,
      lignesFigees: true,
      honorairesCentiemes: true,
      tvaCentiemes: true,
      createdAt: true,
      createdById: true,
      budget: { select: { brandId: true } },
    },
  });
  if (!devis) return null;
  if (!peutVoirMarque(acteur, devis.budget.brandId)) return null;

  // `Budget` ne porte pas de relation `brand` (seulement `brandId`) : la
  // marque et son client se chargent à part.
  const marque = await prisma.brand.findUnique({
    where: { id: devis.budget.brandId },
    select: { name: true, client: { select: { name: true } } },
  });

  const emetteur = devis.createdById
    ? await prisma.user.findUnique({
        where: { id: devis.createdById },
        select: { name: true, email: true },
      })
    : null;

  const brutes = Array.isArray(devis.lignesFigees)
    ? (devis.lignesFigees as unknown as LigneFigee[])
    : [];

  const lignes: LigneDevis[] = brutes.map((l) => {
    const quantite = Math.max(0, l.quantite ?? 1);
    const puHT = l.prixVente ?? 0;
    const brut = auFranc(puHT * quantite);
    const remise = auFranc((brut * (l.remiseCentiemes ?? 0)) / 10_000);
    return {
      // Code libre de la ligne s'il existe, sinon dérivé de la catégorie.
      code: l.code?.trim() || CODE_CATEGORIE[l.categorie ?? "AUTRE"] || "DIV",
      designation: l.description ?? "",
      quantite,
      unite: l.unite ?? null,
      puHT,
      ptHT: brut - remise,
    };
  });

  const sousTotalHT = lignes.reduce((s, l) => s + l.ptHT, 0);
  const honorairesCentiemes = devis.honorairesCentiemes ?? 0;
  const honoraires = auFranc((sousTotalHT * honorairesCentiemes) / 10_000);
  const totalHT = sousTotalHT + honoraires;
  const tvaCentiemes = devis.tvaCentiemes ?? 1800;
  const tva = auFranc((totalHT * tvaCentiemes) / 10_000);
  const totalTTC = totalHT + tva;

  const annee = devis.createdAt.getFullYear();
  const client = marque?.client.name || marque?.name || "Annonceur";

  const validiteJours = devis.validJusquau
    ? Math.max(
        1,
        Math.round(
          (devis.validJusquau.getTime() - devis.createdAt.getTime()) /
            86_400_000,
        ),
      )
    : 30;

  return {
    numeroAffiche: numeroAffiche(devis.numero, client, annee),
    date: devis.createdAt,
    objet: devis.objet ?? "Devis",
    annonceur: { nom: client },
    emetteur: {
      nom: emetteur?.name ?? "L'Agence X",
      email: emetteur?.email ?? null,
    },
    lignes,
    sousTotalHT,
    honorairesCentiemes,
    honoraires,
    totalHT,
    tvaCentiemes,
    tva,
    totalTTC,
    validiteJours,
    paiement: PAIEMENT_DEFAUT,
    conditions: devis.conditions,
    cgv: null,
  };
}
