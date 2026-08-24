/**
 * Génération du devis PDF « L'Agence X ».
 *
 * Reproduit la mise en page des devis de référence : en-tête d'identité
 * (agence et annonceur), tableau CODE / DÉSIGNATION / QUANTITÉ / P.U HT /
 * P.T HT, bloc de totaux (sous-total, honoraires d'agence en %, total HT,
 * TVA, total TTC), conditions, signatures et mention « vaut Bon de Commande ».
 *
 * Tourne en Node (pdfkit manipule des flux binaires). N'embarque que les
 * polices standard Helvetica pour éviter toute résolution de fichier de
 * police au moment du build.
 */

/** Identité de l'agence, constante — reprise telle quelle des devis émis. */
const AGENCE = {
  nom: "L'AGENCE X",
  rccm: "RCCM n°CI-ABJ-2018-B-28878",
  adresse:
    "Immeuble The Office — Rue des Bambous — Cocody DANGA — Abidjan — Côte d'Ivoire",
  tel: "+225 27 22 44 17 10",
  email: "info@lagencex.com",
} as const;

const MENTION_LEGALE =
  "La signature du Devis par l'Annonceur vaut Bon de Commande pour les Prestations et acceptation des Conditions Générales de Vente en Annexe, dont l'Annonceur déclare avoir pris connaissance.";

export type LigneDevis = {
  code: string;
  designation: string;
  quantite: number;
  unite?: string | null;
  puHT: number;
  ptHT: number;
};

export type DonneesDevis = {
  numeroAffiche: string;
  date: Date;
  objet: string;
  annonceur: {
    nom: string;
    adresse?: string | null;
    contact?: string | null;
    ncc?: string | null;
    tel?: string | null;
    email?: string | null;
  };
  emetteur: { nom: string; tel?: string | null; email?: string | null };
  lignes: LigneDevis[];
  sousTotalHT: number;
  honorairesCentiemes: number;
  honoraires: number;
  totalHT: number;
  tvaCentiemes: number;
  tva: number;
  totalTTC: number;
  validiteJours: number;
  paiement: string;
  conditions?: string | null;
  /** Texte des Conditions Générales de Vente, ajouté en annexe si fourni. */
  cgv?: string | null;
};

/** Montant en francs CFA, séparateur d'espace : « 1 500 000 FCFA ». */
function fcfa(n: number): string {
  return `${Math.round(n).toLocaleString("fr-FR").replace(/ /g, " ")} FCFA`;
}

function pourcent(centiemes: number): string {
  const v = centiemes / 100;
  return `${v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;
}

const DATE_FR = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Africa/Abidjan",
});

// Géométrie A4 portrait.
const PAGE = { largeur: 595.28, hauteur: 841.89 };
const MARGE = 40;
const CONTENU = { x: MARGE, largeur: PAGE.largeur - MARGE * 2 };
const BAS = PAGE.hauteur - 64; // limite basse avant le pied de page

// Colonnes du tableau.
const COL = {
  code: { x: MARGE, l: 52 },
  designation: { x: MARGE + 52, l: 255 },
  quantite: { x: MARGE + 307, l: 44 },
  pu: { x: MARGE + 351, l: 82 },
  pt: { x: MARGE + 433, l: PAGE.largeur - MARGE - (MARGE + 433) },
} as const;

const ENCRE = "#111318";
const GRIS = "#5b6472";
const GRIS_CLAIR = "#8b93a1";
const TRAIT = "#d7dbe2";
const ACCENT = "#2f5bff";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Doc = any;

export async function genererDevisPdf(d: DonneesDevis): Promise<Buffer> {
  const { default: PDFDocument } = await import("pdfkit");

  return new Promise<Buffer>((resoudre, rejeter) => {
    const doc: Doc = new PDFDocument({
      size: "A4",
      margin: MARGE,
      bufferPages: true,
    });
    const morceaux: Buffer[] = [];
    doc.on("data", (m: Buffer) => morceaux.push(m));
    doc.on("end", () => resoudre(Buffer.concat(morceaux)));
    doc.on("error", rejeter);

    try {
      dessinerEntete(doc, d);
      const yTable = dessinerIdentite(doc, d);
      doc.y = yTable;
      dessinerTableau(doc, d);
      dessinerTotaux(doc, d);
      dessinerConditions(doc, d);
      dessinerSignatures(doc, d);
      if (d.cgv && d.cgv.trim()) dessinerCGV(doc, d.cgv);
      dessinerPiedsDePage(doc, d);
      doc.end();
    } catch (e) {
      rejeter(e as Error);
    }
  });
}

/** Bandeau d'en-tête : marque à gauche, coordonnées agence à droite. */
function dessinerEntete(doc: Doc, d: DonneesDevis) {
  const yHaut = MARGE;

  // Pastille logo (trois barres) + nom de l'agence.
  const t = yHaut + 4;
  doc.roundedRect(MARGE, t, 30, 30, 7).fill(ACCENT);
  doc.fill("#ffffff");
  [0, 8, 16].forEach((dy) =>
    doc.roundedRect(MARGE + 7, t + 7 + dy, 16, 3, 1.5).fill("#ffffff"),
  );
  doc
    .fillColor(ENCRE)
    .font("Helvetica-Bold")
    .fontSize(15)
    .text(AGENCE.nom, MARGE + 40, yHaut + 6);
  doc
    .font("Helvetica")
    .fontSize(7.5)
    .fillColor(GRIS)
    .text(AGENCE.rccm, MARGE + 40, yHaut + 24);

  // Coordonnées à droite.
  doc
    .font("Helvetica")
    .fontSize(7.5)
    .fillColor(GRIS)
    .text(
      `${AGENCE.adresse}\nTél : ${AGENCE.tel}   ·   ${AGENCE.email}`,
      MARGE + CONTENU.largeur - 240,
      yHaut + 6,
      { width: 240, align: "right", lineGap: 1.5 },
    );

  // Filet.
  const yFilet = yHaut + 44;
  doc
    .moveTo(MARGE, yFilet)
    .lineTo(MARGE + CONTENU.largeur, yFilet)
    .lineWidth(0.8)
    .strokeColor(TRAIT)
    .stroke();

  // Titre de l'objet + numéro/date.
  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .fillColor(ENCRE)
    .text(d.objet.toUpperCase(), MARGE, yFilet + 12, {
      width: CONTENU.largeur,
    });

  const yMeta = doc.y + 4;
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(ACCENT)
    .text(`DEVIS N° ${d.numeroAffiche}`, MARGE, yMeta, {
      width: CONTENU.largeur * 0.6,
      continued: false,
    });
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(GRIS)
    .text(`Date : ${DATE_FR.format(d.date)}`, MARGE + CONTENU.largeur - 200, yMeta, {
      width: 200,
      align: "right",
    });
  doc.y = yMeta + 18;
}

/** Grille d'identité : offre de (agence) à gauche, annonceur à droite. */
function dessinerIdentite(doc: Doc, d: DonneesDevis): number {
  const yHaut = doc.y + 4;
  const colL = CONTENU.largeur / 2 - 8;
  const gauche = MARGE;
  const droite = MARGE + CONTENU.largeur / 2 + 8;

  const LARG_ETIQ = 52;
  const bloc = (
    x: number,
    titre: string,
    valeur: string,
    lignes: [string, string][],
  ) => {
    let y = yHaut;
    doc
      .font("Helvetica")
      .fontSize(7.5)
      .fillColor(GRIS_CLAIR)
      .text(titre, x, y, { width: colL });
    y = doc.y;
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(ENCRE)
      .text(valeur, x, y, { width: colL });
    y = doc.y + 3;
    for (const [k, v] of lignes) {
      if (!v) continue;
      // Étiquette et valeur sur la même ligne, sans `continued` (qui coince
      // la largeur de la valeur et la fait retomber mot à mot).
      const largVal = colL - LARG_ETIQ;
      const hVal = doc
        .font("Helvetica")
        .fontSize(8)
        .heightOfString(v, { width: largVal, lineGap: 1 });
      doc.fillColor(GRIS_CLAIR).text(k, x, y, { width: LARG_ETIQ - 4 });
      doc
        .fillColor(ENCRE)
        .text(v, x + LARG_ETIQ, y, { width: largVal, lineGap: 1 });
      y += Math.max(hVal, 11) + 2.5;
    }
    return y;
  };

  const bas1 = bloc(gauche, "Offre de", AGENCE.nom, [
    ["Adresse", AGENCE.adresse],
    ["Émetteur", d.emetteur.nom],
    ["Tél", d.emetteur.tel ?? AGENCE.tel],
    ["E-mail", d.emetteur.email ?? AGENCE.email],
  ]);
  const bas2 = bloc(droite, "Pour l'Annonceur", d.annonceur.nom, [
    ["Adresse", d.annonceur.adresse ?? ""],
    ["Contact", d.annonceur.contact ?? ""],
    ["N°CC", d.annonceur.ncc ?? ""],
    ["Tél", d.annonceur.tel ?? ""],
    ["E-mail", d.annonceur.email ?? ""],
  ]);

  return Math.max(bas1, bas2) + 14;
}

/** En-tête de colonnes du tableau, répété à chaque page. */
function dessinerEnteteTableau(doc: Doc, y: number): number {
  doc.rect(MARGE, y, CONTENU.largeur, 20).fill("#f2f4f8");
  doc.fillColor(GRIS).font("Helvetica-Bold").fontSize(7.5);
  const ty = y + 6.5;
  doc.text("CODE", COL.code.x + 4, ty, { width: COL.code.l - 8 });
  doc.text("DÉSIGNATION DES PRESTATIONS", COL.designation.x + 4, ty, {
    width: COL.designation.l - 8,
  });
  doc.text("QUANTITÉ", COL.quantite.x, ty, {
    width: COL.quantite.l - 4,
    align: "right",
  });
  doc.text("P.U HT", COL.pu.x, ty, { width: COL.pu.l - 4, align: "right" });
  doc.text("P.T HT", COL.pt.x, ty, { width: COL.pt.l - 4, align: "right" });
  return y + 20;
}

function nouvellePageTableau(doc: Doc): number {
  doc.addPage();
  return dessinerEnteteTableau(doc, MARGE + 10);
}

/** Corps du tableau, avec titre de section et pagination automatique. */
function dessinerTableau(doc: Doc, d: DonneesDevis) {
  let y = dessinerEnteteTableau(doc, doc.y);

  // Titre de section (l'objet), sur toute la largeur.
  doc.rect(MARGE, y, CONTENU.largeur, 18).fill("#eef1fb");
  doc
    .fillColor(ACCENT)
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text(d.objet.toUpperCase(), COL.designation.x + 4, y + 5.5, {
      width: CONTENU.largeur - 120,
    });
  y += 18;

  for (const ligne of d.lignes) {
    doc.font("Helvetica").fontSize(8);
    const hDesig = doc.heightOfString(ligne.designation, {
      width: COL.designation.l - 8,
      lineGap: 1.5,
    });
    const hLigne = Math.max(hDesig + 12, 24);

    if (y + hLigne > BAS) y = nouvellePageTableau(doc);

    const ty = y + 6;
    doc
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .fillColor(GRIS)
      .text(ligne.code, COL.code.x + 4, ty, { width: COL.code.l - 8 });
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(ENCRE)
      .text(ligne.designation, COL.designation.x + 4, ty, {
        width: COL.designation.l - 8,
        lineGap: 1.5,
      });
    doc
      .fillColor(GRIS)
      .text(
        `${ligne.quantite}${ligne.unite ? ` ${ligne.unite}` : ""}`,
        COL.quantite.x,
        ty,
        { width: COL.quantite.l - 4, align: "right" },
      );
    doc.text(fcfa(ligne.puHT), COL.pu.x, ty, {
      width: COL.pu.l - 4,
      align: "right",
    });
    doc
      .font("Helvetica-Bold")
      .fillColor(ENCRE)
      .text(fcfa(ligne.ptHT), COL.pt.x, ty, {
        width: COL.pt.l - 4,
        align: "right",
      });

    y += hLigne;
    doc
      .moveTo(MARGE, y)
      .lineTo(MARGE + CONTENU.largeur, y)
      .lineWidth(0.5)
      .strokeColor(TRAIT)
      .stroke();
  }
  doc.y = y;
}

/** Bloc des totaux, aligné à droite. */
function dessinerTotaux(doc: Doc, d: DonneesDevis) {
  let y = doc.y + 10;
  const xEtiq = MARGE + CONTENU.largeur - 300;
  const xVal = MARGE + CONTENU.largeur - 130;

  if (y + 110 > BAS) {
    doc.addPage();
    y = MARGE + 10;
  }

  const ligne = (etiquette: string, valeur: string, fort = false) => {
    doc
      .font(fort ? "Helvetica-Bold" : "Helvetica")
      .fontSize(fort ? 10 : 9)
      .fillColor(fort ? ENCRE : GRIS)
      .text(etiquette, xEtiq, y, { width: 165, align: "right" });
    doc
      .font("Helvetica-Bold")
      .fontSize(fort ? 10 : 9)
      .fillColor(fort ? ENCRE : ENCRE)
      .text(valeur, xVal, y, { width: 130, align: "right" });
    y += fort ? 18 : 15;
  };

  ligne("SOUS-TOTAL HT", fcfa(d.sousTotalHT));
  if (d.honorairesCentiemes > 0)
    ligne(
      `HONORAIRES D'AGENCE ${pourcent(d.honorairesCentiemes)}`,
      fcfa(d.honoraires),
    );
  doc
    .moveTo(xEtiq, y)
    .lineTo(MARGE + CONTENU.largeur, y)
    .lineWidth(0.6)
    .strokeColor(TRAIT)
    .stroke();
  y += 4;
  ligne("TOTAL HT", fcfa(d.totalHT), true);
  ligne(`TVA ${pourcent(d.tvaCentiemes)}`, fcfa(d.tva));

  // Total TTC mis en avant.
  doc.rect(xEtiq, y, CONTENU.largeur - (xEtiq - MARGE), 22).fill(ACCENT);
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#ffffff")
    .text("TOTAL TTC", xEtiq + 8, y + 6.5, { width: 150, align: "right" });
  doc.text(fcfa(d.totalTTC), xVal, y + 6.5, { width: 122, align: "right" });
  doc.y = y + 30;
  doc.fillColor(ENCRE);
}

/** Conditions de l'offre. */
function dessinerConditions(doc: Doc, d: DonneesDevis) {
  let y = doc.y + 6;
  if (y + 70 > BAS) {
    doc.addPage();
    y = MARGE + 10;
  }
  const item = (etiquette: string, valeur: string) => {
    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(GRIS)
      .text(etiquette, MARGE, y, { width: CONTENU.largeur, continued: true });
    doc.font("Helvetica").fillColor(ENCRE).text(` ${valeur}`);
    y = doc.y + 4;
  };
  item(
    "Validité de l'offre :",
    `${d.validiteJours} jours à compter de la date du devis.`,
  );
  item("Conditions de paiement :", d.paiement);
  if (d.conditions && d.conditions.trim()) {
    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(GRIS)
      .text("AUTRES CONDITIONS PARTICULIÈRES", MARGE, y, {
        width: CONTENU.largeur,
      });
    y = doc.y + 2;
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(ENCRE)
      .text(d.conditions, MARGE, y, { width: CONTENU.largeur, lineGap: 1.5 });
    y = doc.y + 4;
  }
  doc.y = y;
}

/** Bloc des signatures : agence à gauche, annonceur à droite. */
function dessinerSignatures(doc: Doc, d: DonneesDevis) {
  let y = doc.y + 12;
  if (y + 120 > BAS) {
    doc.addPage();
    y = MARGE + 10;
  }
  const colL = CONTENU.largeur / 2 - 10;
  const gauche = MARGE;
  const droite = MARGE + CONTENU.largeur / 2 + 10;

  const cartouche = (x: number, societe: string, fonction: string, nom: string) => {
    doc.roundedRect(x, y, colL, 96, 6).lineWidth(0.8).strokeColor(TRAIT).stroke();
    let yy = y + 8;
    const champ = (k: string, v: string) => {
      doc.font("Helvetica").fontSize(7.5).fillColor(GRIS_CLAIR).text(k, x + 8, yy);
      doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor(ENCRE)
        .text(v || " ", x + 8, doc.y, { width: colL - 16 });
      yy = doc.y + 5;
    };
    champ("Société", societe);
    champ("Fonction", fonction);
    champ("Nom", nom);
    doc.font("Helvetica").fontSize(7.5).fillColor(GRIS_CLAIR).text("Signature", x + 8, yy);
  };

  cartouche(gauche, AGENCE.nom, "Direction", "");
  cartouche(droite, d.annonceur.nom, d.annonceur.contact ?? "Direction", "");
  doc.y = y + 96 + 12;

  // Mention légale.
  if (doc.y + 30 > BAS) doc.addPage();
  doc
    .font("Helvetica-Oblique")
    .fontSize(7.5)
    .fillColor(GRIS)
    .text(MENTION_LEGALE, MARGE, doc.y, { width: CONTENU.largeur, lineGap: 1.5 });
}

/** Annexe : Conditions Générales de Vente, si le texte est fourni. */
function dessinerCGV(doc: Doc, cgv: string) {
  doc.addPage();
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor(ENCRE)
    .text("CONDITIONS GÉNÉRALES DE VENTE", MARGE, MARGE + 10, {
      width: CONTENU.largeur,
    });
  doc.moveDown(0.5);
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#333a45")
    .text(cgv, { width: CONTENU.largeur, lineGap: 2, align: "justify" });
}

/** Pied de page sur chaque page : identité agence et numérotation. */
function dessinerPiedsDePage(doc: Doc, d: DonneesDevis) {
  const plage = doc.bufferedPageRange();
  for (let i = 0; i < plage.count; i++) {
    doc.switchToPage(plage.start + i);
    // Le pied de page s'écrit sous la marge basse et l'en-tête de rappel au-
    // dessus de la marge haute : sans neutraliser les marges, pdfkit voit un
    // dépassement et insère des pages fantômes pendant cette boucle.
    doc.page.margins.bottom = 0;
    doc.page.margins.top = 0;

    const y = PAGE.hauteur - 42;
    doc
      .moveTo(MARGE, y)
      .lineTo(MARGE + CONTENU.largeur, y)
      .lineWidth(0.6)
      .strokeColor(TRAIT)
      .stroke();
    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(GRIS_CLAIR)
      .text(
        `${AGENCE.nom}  ·  ${AGENCE.rccm}  ·  ${AGENCE.tel}  ·  ${AGENCE.email}`,
        MARGE,
        y + 6,
        { width: CONTENU.largeur - 60, lineBreak: false },
      );
    doc.text(
      `Page ${i + 1}/${plage.count}`,
      MARGE + CONTENU.largeur - 60,
      y + 6,
      { width: 60, align: "right", lineBreak: false },
    );
    // Numéro de devis discret, en haut des pages suivantes.
    if (i > 0) {
      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor(GRIS_CLAIR)
        .text(`Devis N° ${d.numeroAffiche}`, MARGE, 22, {
          width: CONTENU.largeur,
          align: "right",
          lineBreak: false,
        });
    }
  }
}
