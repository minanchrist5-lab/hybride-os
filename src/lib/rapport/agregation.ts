import { prisma } from "@/lib/db";
import type { Plateforme } from "@/generated/prisma/enums";

/**
 * Agrégation d'un mois de publications pour une marque.
 *
 * Entièrement déterministe : aucun assistant n'intervient ici. Ce sont les
 * chiffres qu'on présentera au client, ils doivent être reproductibles et
 * vérifiables ligne à ligne. L'assistant ne rédigera que le commentaire,
 * plus tard, et sur la base de ces chiffres-là.
 *
 * Deux précautions de comptage :
 *
 *  - **Seules les publications réellement publiées** entrent dans le bilan.
 *    Une publication annulée ou encore en validation n'a rien produit ; la
 *    compter gonflerait le volume sans rien apporter au client.
 *  - **Les moyennes se calculent sur les publications mesurées**, pas sur
 *    toutes. Diviser par des publications dont personne n'a relevé les
 *    chiffres ferait mécaniquement chuter la moyenne et donnerait à lire une
 *    baisse qui n'a pas eu lieu.
 */

export type ChiffresPlateforme = {
  plateforme: Plateforme;
  publications: number;
  mesurees: number;
  impressions: number;
  portee: number;
  engagements: number;
  clics: number;
  /** Engagements rapportés à la portée, en centièmes de pourcent. */
  tauxEngagementCentiemes: number;
  sponsorisees: number;
  budgetDepense: number;
};

export type PublicationRemarquable = {
  titre: string;
  plateforme: Plateforme;
  date: string | null;
  engagements: number;
  portee: number;
  url: string | null;
};

export type Chiffres = {
  /** Mois couvert, au format AAAA-MM. */
  mois: string;
  publications: number;
  mesurees: number;
  impressions: number;
  portee: number;
  engagements: number;
  clics: number;
  tauxEngagementCentiemes: number;
  sponsorisees: number;
  budgetDepense: number;
  parPlateforme: ChiffresPlateforme[];
  meilleures: PublicationRemarquable[];
  /** Ce qui manque pour que le bilan soit complet. */
  lacunes: string[];
};

/** Taux en centièmes de pourcent, pour rester en entiers comme les montants. */
function taux(numerateur: number, denominateur: number): number {
  if (denominateur <= 0) return 0;
  return Math.round((numerateur / denominateur) * 10_000);
}

export async function agregerMois(
  brandId: string,
  mois: Date,
): Promise<Chiffres> {
  const debut = new Date(
    Date.UTC(mois.getUTCFullYear(), mois.getUTCMonth(), 1),
  );
  const fin = new Date(
    Date.UTC(mois.getUTCFullYear(), mois.getUTCMonth() + 1, 1),
  );

  const publications = await prisma.post.findMany({
    where: {
      brandId,
      statut: "PUBLIE",
      // On filtre sur le créneau du calendrier, toujours renseigné, plutôt
      // que sur la date de parution réelle qui ne l'est pas toujours : un
      // bilan qui perdrait les publications dont personne n'a saisi l'heure
      // exacte sous-estimerait le mois.
      publishAt: { gte: debut, lt: fin },
    },
    select: {
      accroche: true,
      angle: true,
      plateforme: true,
      publishAt: true,
      publishedAt: true,
      sponsorise: true,
      urlPublication: true,
      performance: {
        select: { impressions: true, portee: true, engagements: true, clics: true },
      },
      media: { select: { budgetDepense: true, budgetPrevu: true } },
    },
  });

  const parPlateforme = new Map<Plateforme, ChiffresPlateforme>();
  const remarquables: PublicationRemarquable[] = [];

  let impressions = 0;
  let portee = 0;
  let engagements = 0;
  let clics = 0;
  let mesurees = 0;
  let sponsorisees = 0;
  let budgetDepense = 0;

  for (const p of publications) {
    const ligne =
      parPlateforme.get(p.plateforme) ??
      ({
        plateforme: p.plateforme,
        publications: 0,
        mesurees: 0,
        impressions: 0,
        portee: 0,
        engagements: 0,
        clics: 0,
        tauxEngagementCentiemes: 0,
        sponsorisees: 0,
        budgetDepense: 0,
      } satisfies ChiffresPlateforme);

    ligne.publications += 1;
    if (p.sponsorise) {
      ligne.sponsorisees += 1;
      sponsorisees += 1;
    }

    // Le dépensé fait foi ; à défaut, le prévu, faute de mieux.
    for (const m of p.media) {
      const montant = m.budgetDepense ?? m.budgetPrevu ?? 0;
      ligne.budgetDepense += montant;
      budgetDepense += montant;
    }

    const perf = p.performance;
    if (perf) {
      const i = perf.impressions ?? 0;
      const po = perf.portee ?? 0;
      const e = perf.engagements ?? 0;
      const c = perf.clics ?? 0;

      ligne.mesurees += 1;
      ligne.impressions += i;
      ligne.portee += po;
      ligne.engagements += e;
      ligne.clics += c;

      mesurees += 1;
      impressions += i;
      portee += po;
      engagements += e;
      clics += c;

      remarquables.push({
        // Le modèle n'a pas de titre : l'accroche est ce qui identifie le
        // mieux une publication pour un lecteur qui la relit un mois après.
        titre:
          p.accroche?.trim() ||
          p.angle?.trim() ||
          `Publication ${p.plateforme}`,
        plateforme: p.plateforme,
        date: (p.publishedAt ?? p.publishAt).toISOString().slice(0, 10),
        engagements: e,
        portee: po,
        url: p.urlPublication,
      });
    }

    parPlateforme.set(p.plateforme, ligne);
  }

  for (const ligne of parPlateforme.values()) {
    ligne.tauxEngagementCentiemes = taux(ligne.engagements, ligne.portee);
  }

  // Ce qui manque, dit franchement : un bilan incomplet doit s'annoncer
  // comme tel plutôt que de laisser croire que le mois fut modeste.
  const lacunes: string[] = [];
  const sansMesure = publications.length - mesurees;
  if (publications.length === 0) {
    lacunes.push(
      "Aucune publication marquée « Publiée » sur ce mois : le bilan est vide.",
    );
  } else if (sansMesure > 0) {
    lacunes.push(
      `${sansMesure} publication(s) sur ${publications.length} n'ont pas de chiffres saisis. Les totaux ne couvrent qu'une partie du mois.`,
    );
  }
  if (sponsorisees > 0 && budgetDepense === 0) {
    lacunes.push(
      `${sponsorisees} publication(s) sponsorisée(s) sans budget renseigné : le coût du mois est inconnu.`,
    );
  }

  return {
    mois: `${debut.getUTCFullYear()}-${String(debut.getUTCMonth() + 1).padStart(2, "0")}`,
    publications: publications.length,
    mesurees,
    impressions,
    portee,
    engagements,
    clics,
    tauxEngagementCentiemes: taux(engagements, portee),
    sponsorisees,
    budgetDepense,
    parPlateforme: [...parPlateforme.values()].sort(
      (a, b) => b.publications - a.publications,
    ),
    meilleures: remarquables
      .sort((a, b) => b.engagements - a.engagements)
      .slice(0, 5),
    lacunes,
  };
}
