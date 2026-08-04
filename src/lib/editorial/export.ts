import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import {
  FORMAT_PUBLICATION,
  PLATEFORME,
  STATUT_PUBLICATION,
} from "@/lib/libelles";

/**
 * Exports du calendrier éditorial.
 *
 * Trois usages distincts, donc trois formats :
 *   Excel      — le CM retravaille, filtre, trie.
 *   PowerPoint — le chef de publicité présente au client.
 *   PDF        — la version qu'on imprime ou qu'on joint à un mail.
 *
 * La charte est reprise dans les trois : bleu nuit pour la structure,
 * orange pour ce qui appelle l'attention.
 */

const NUIT = "0B1B33";
const ORANGE = "F26522";
const GRIS_CLAIR = "F7F8FA";

const dateLongue = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Abidjan",
});

const heureCourte = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Abidjan",
});

const moisAnnee = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "Africa/Abidjan",
});

export type DonneesExport = Awaited<ReturnType<typeof chargerPourExport>>;

/**
 * Charge le calendrier et ses publications.
 * Renvoie `null` si l'acteur n'a pas le droit de le lire — l'appelant
 * traduit en 404 sans distinguer inexistant et interdit.
 */
export async function chargerPourExport(acteur: Acteur, calendarId: string) {
  const calendrier = await prisma.editorialCalendar.findFirst({
    where: { id: calendarId, organizationId: acteur.organizationId },
    select: {
      id: true,
      name: true,
      mois: true,
      objectifMensuel: true,
      brandId: true,
      brand: { select: { name: true } },
    },
  });

  if (
    !calendrier ||
    !peut(acteur, "editorial.produire", { brandId: calendrier.brandId })
  ) {
    return null;
  }

  const publications = await prisma.post.findMany({
    where: { calendarId },
    orderBy: { publishAt: "asc" },
    select: {
      publishAt: true,
      plateforme: true,
      format: true,
      statut: true,
      objectif: true,
      angle: true,
      accroche: true,
      texteVisuel: true,
      caption: true,
      appelAction: true,
      hashtags: true,
      urlPublication: true,
      validatedAt: true,
      responsableTexteId: true,
      responsableVisuelId: true,
      campaign: { select: { name: true } },
      pillar: { select: { label: true } },
      performance: {
        select: { impressions: true, portee: true, engagements: true, clics: true },
      },
    },
  });

  const idsResponsables = [
    ...new Set(
      publications
        .flatMap((p) => [p.responsableTexteId, p.responsableVisuelId])
        .filter(Boolean) as string[],
    ),
  ];
  const membres = await prisma.user.findMany({
    where: { id: { in: idsResponsables } },
    select: { id: true, name: true },
  });
  const nomParId = new Map(membres.map((m) => [m.id, m.name]));

  return { calendrier, publications, nomParId };
}

/** Nom de fichier sans accent ni espace : les navigateurs et les serveurs
 *  de fichiers s'en accommodent mieux. */
export function nomFichier(donnees: DonneesExport, extension: string) {
  if (!donnees) return `calendrier.${extension}`;
  const base = `${donnees.calendrier.brand.name}-${moisAnnee.format(donnees.calendrier.mois)}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `calendrier-${base}.${extension}`;
}

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

const COLONNES = [
  { entete: "Date", largeur: 22 },
  { entete: "Heure", largeur: 8 },
  { entete: "Plateforme", largeur: 14 },
  { entete: "Format", largeur: 12 },
  { entete: "Campagne", largeur: 22 },
  { entete: "Pilier", largeur: 18 },
  { entete: "Objectif", largeur: 30 },
  { entete: "Angle", largeur: 30 },
  { entete: "Accroche", largeur: 34 },
  { entete: "Texte du visuel", largeur: 30 },
  { entete: "Légende", largeur: 50 },
  { entete: "Appel à l'action", largeur: 20 },
  { entete: "Hashtags", largeur: 24 },
  { entete: "Responsable texte", largeur: 20 },
  { entete: "Responsable visuel", largeur: 20 },
  { entete: "Statut", largeur: 18 },
  { entete: "Validé le", largeur: 14 },
  { entete: "URL publiée", largeur: 30 },
  { entete: "Impressions", largeur: 12 },
  { entete: "Portée", largeur: 12 },
  { entete: "Engagements", largeur: 12 },
];

export async function genererXlsx(donnees: NonNullable<DonneesExport>) {
  const { default: ExcelJS } = await import("exceljs");
  const classeur = new ExcelJS.Workbook();
  classeur.creator = "Hybride OS — Agence X";
  classeur.created = new Date();

  const feuille = classeur.addWorksheet(
    moisAnnee.format(donnees.calendrier.mois),
    { views: [{ state: "frozen", ySplit: 3 }] },
  );

  // Bandeau de titre.
  feuille.mergeCells(1, 1, 1, COLONNES.length);
  const titre = feuille.getCell(1, 1);
  titre.value = `${donnees.calendrier.brand.name} — ${moisAnnee.format(donnees.calendrier.mois)}`;
  titre.font = { size: 14, bold: true, color: { argb: "FFFFFFFF" } };
  titre.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${NUIT}` } };
  titre.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  feuille.getRow(1).height = 28;

  feuille.mergeCells(2, 1, 2, COLONNES.length);
  const sousTitre = feuille.getCell(2, 1);
  sousTitre.value = donnees.calendrier.objectifMensuel ?? "";
  sousTitre.font = { size: 10, italic: true, color: { argb: "FF5D7AA6" } };
  sousTitre.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // En-têtes.
  const enTetes = feuille.getRow(3);
  COLONNES.forEach((colonne, index) => {
    const cellule = enTetes.getCell(index + 1);
    cellule.value = colonne.entete;
    cellule.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cellule.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${ORANGE}` },
    };
    cellule.alignment = { vertical: "middle", wrapText: true };
    feuille.getColumn(index + 1).width = colonne.largeur;
  });
  enTetes.height = 22;

  // Lignes.
  for (const publication of donnees.publications) {
    const ligne = feuille.addRow([
      dateLongue.format(publication.publishAt),
      heureCourte.format(publication.publishAt),
      PLATEFORME[publication.plateforme] ?? publication.plateforme,
      FORMAT_PUBLICATION[publication.format] ?? publication.format,
      publication.campaign?.name ?? "",
      publication.pillar?.label ?? "",
      publication.objectif ?? "",
      publication.angle ?? "",
      publication.accroche ?? "",
      publication.texteVisuel ?? "",
      publication.caption ?? "",
      publication.appelAction ?? "",
      publication.hashtags.join(" "),
      publication.responsableTexteId
        ? (donnees.nomParId.get(publication.responsableTexteId) ?? "")
        : "",
      publication.responsableVisuelId
        ? (donnees.nomParId.get(publication.responsableVisuelId) ?? "")
        : "",
      STATUT_PUBLICATION[publication.statut] ?? publication.statut,
      publication.validatedAt
        ? publication.validatedAt.toISOString().slice(0, 10)
        : "",
      publication.urlPublication ?? "",
      publication.performance?.impressions ?? "",
      publication.performance?.portee ?? "",
      publication.performance?.engagements ?? "",
    ]);
    ligne.alignment = { vertical: "top", wrapText: true };
    ligne.font = { size: 10 };
  }

  // Filtre automatique sur la ligne d'en-tête : le premier réflexe d'un CM
  // qui ouvre le fichier est de filtrer par plateforme ou par statut.
  feuille.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: 3 + donnees.publications.length, column: COLONNES.length },
  };

  return Buffer.from(await classeur.xlsx.writeBuffer());
}

// ---------------------------------------------------------------------------
// PowerPoint
// ---------------------------------------------------------------------------

export async function genererPptx(donnees: NonNullable<DonneesExport>) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  // Le typage publié par pptxgenjs n'exporte pas TableRow de façon
  // atteignable ; on décrit donc la forme réellement passée.
  type LigneTableau = {
    text: string;
    options?: { bold?: boolean; color?: string; fill?: { color: string } };
  }[];
  const deck = new PptxGenJS();
  deck.layout = "LAYOUT_16x9";
  deck.author = "Agence X";
  deck.title = `${donnees.calendrier.brand.name} — ${moisAnnee.format(donnees.calendrier.mois)}`;

  // Couverture.
  const couverture = deck.addSlide();
  couverture.background = { color: NUIT };
  couverture.addText("AGENCE X", {
    x: 0.6, y: 1.6, w: 8, h: 0.3,
    fontSize: 11, bold: true, color: ORANGE, charSpacing: 3,
  });
  couverture.addText(donnees.calendrier.brand.name, {
    x: 0.6, y: 2.0, w: 8.8, h: 0.9, fontSize: 36, bold: true, color: "FFFFFF",
  });
  couverture.addText(`Calendrier éditorial — ${moisAnnee.format(donnees.calendrier.mois)}`, {
    x: 0.6, y: 2.9, w: 8.8, h: 0.5, fontSize: 16, color: "94A9C9",
  });
  if (donnees.calendrier.objectifMensuel) {
    couverture.addText(donnees.calendrier.objectifMensuel, {
      x: 0.6, y: 3.6, w: 8.8, h: 0.8, fontSize: 12, color: "C4D0E4", italic: true,
    });
  }

  // Une diapositive par semaine : au-delà, le tableau devient illisible.
  const parSemaine = new Map<string, typeof donnees.publications>();
  for (const publication of donnees.publications) {
    const debut = new Date(publication.publishAt);
    debut.setDate(debut.getDate() - ((debut.getDay() + 6) % 7));
    const clef = debut.toISOString().slice(0, 10);
    if (!parSemaine.has(clef)) parSemaine.set(clef, []);
    parSemaine.get(clef)!.push(publication);
  }

  for (const [clef, publications] of [...parSemaine.entries()].sort()) {
    const diapo = deck.addSlide();
    diapo.addText(
      `Semaine du ${dateLongue.format(new Date(clef))}`,
      { x: 0.4, y: 0.3, w: 9.2, h: 0.4, fontSize: 16, bold: true, color: NUIT },
    );

    const lignes: LigneTableau[] = [
      [
        { text: "Date", options: { bold: true, color: "FFFFFF", fill: { color: NUIT } } },
        { text: "Plateforme", options: { bold: true, color: "FFFFFF", fill: { color: NUIT } } },
        { text: "Pilier", options: { bold: true, color: "FFFFFF", fill: { color: NUIT } } },
        { text: "Accroche", options: { bold: true, color: "FFFFFF", fill: { color: NUIT } } },
        { text: "Statut", options: { bold: true, color: "FFFFFF", fill: { color: NUIT } } },
      ],
      ...publications.map((p) => [
        { text: `${dateLongue.format(p.publishAt)}\n${heureCourte.format(p.publishAt)}` },
        { text: PLATEFORME[p.plateforme] ?? p.plateforme },
        { text: p.pillar?.label ?? "—" },
        { text: p.accroche ?? p.objectif ?? "—" },
        { text: STATUT_PUBLICATION[p.statut] ?? p.statut },
      ]),
    ];

    diapo.addTable(lignes, {
      x: 0.4, y: 0.9, w: 9.2,
      colW: [1.6, 1.3, 1.5, 3.6, 1.2],
      fontSize: 9,
      border: { type: "solid", color: "E4E8EF", pt: 1 },
      fill: { color: GRIS_CLAIR },
      valign: "top",
      autoPage: true,
      autoPageRepeatHeader: true,
    });
  }

  // pptxgenjs renvoie un ArrayBuffer/Uint8Array selon l'environnement.
  const sortie = (await deck.write({ outputType: "nodebuffer" })) as Buffer;
  return sortie;
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

export async function genererPdf(donnees: NonNullable<DonneesExport>) {
  const { default: PDFDocument } = await import("pdfkit");

  return new Promise<Buffer>((resoudre, rejeter) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const morceaux: Buffer[] = [];
    doc.on("data", (m: Buffer) => morceaux.push(m));
    doc.on("end", () => resoudre(Buffer.concat(morceaux)));
    doc.on("error", rejeter);

    // Bandeau de titre.
    doc.rect(0, 0, doc.page.width, 90).fill(`#${NUIT}`);
    doc
      .fillColor(`#${ORANGE}`)
      .fontSize(9)
      .font("Helvetica-Bold")
      .text("AGENCE X", 40, 24, { characterSpacing: 2 });
    doc
      .fillColor("#FFFFFF")
      .fontSize(20)
      .text(donnees.calendrier.brand.name, 40, 38);
    doc
      .fillColor("#94A9C9")
      .fontSize(11)
      .font("Helvetica")
      .text(
        `Calendrier éditorial — ${moisAnnee.format(donnees.calendrier.mois)}`,
        40,
        64,
      );

    doc.y = 110;
    doc.fillColor("#0B1B33");

    if (donnees.calendrier.objectifMensuel) {
      doc
        .fontSize(10)
        .font("Helvetica-Oblique")
        .fillColor("#3B5C8F")
        .text(donnees.calendrier.objectifMensuel, 40, doc.y, {
          width: doc.page.width - 80,
        })
        .moveDown(1);
    }

    let jourCourant = "";
    for (const publication of donnees.publications) {
      const jour = dateLongue.format(publication.publishAt);

      // Saut de page avant un bloc qui ne tiendrait pas.
      if (doc.y > doc.page.height - 130) doc.addPage();

      if (jour !== jourCourant) {
        jourCourant = jour;
        doc
          .moveDown(0.6)
          .fontSize(11)
          .font("Helvetica-Bold")
          .fillColor("#0B1B33")
          .text(jour.charAt(0).toUpperCase() + jour.slice(1));
        doc
          .moveTo(40, doc.y + 2)
          .lineTo(doc.page.width - 40, doc.y + 2)
          .strokeColor("#E4E8EF")
          .stroke();
        doc.moveDown(0.4);
      }

      const entete = [
        heureCourte.format(publication.publishAt),
        PLATEFORME[publication.plateforme] ?? publication.plateforme,
        FORMAT_PUBLICATION[publication.format] ?? publication.format,
        publication.pillar?.label,
        STATUT_PUBLICATION[publication.statut] ?? publication.statut,
      ]
        .filter(Boolean)
        .join("  ·  ");

      doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .fillColor("#F26522")
        .text(entete, { width: doc.page.width - 80 });

      if (publication.accroche) {
        doc
          .fontSize(10)
          .font("Helvetica")
          .fillColor("#0B1B33")
          .text(publication.accroche, { width: doc.page.width - 80 });
      }
      if (publication.caption) {
        doc
          .fontSize(9)
          .fillColor("#3B5C8F")
          .text(publication.caption, { width: doc.page.width - 80 });
      }

      const responsables = [
        publication.responsableTexteId &&
          `Texte : ${donnees.nomParId.get(publication.responsableTexteId) ?? "—"}`,
        publication.responsableVisuelId &&
          `Visuel : ${donnees.nomParId.get(publication.responsableVisuelId) ?? "—"}`,
      ].filter(Boolean);

      if (responsables.length > 0) {
        doc
          .fontSize(8)
          .fillColor("#5D7AA6")
          .text(responsables.join("  ·  "), { width: doc.page.width - 80 });
      }

      doc.moveDown(0.5);
    }

    if (donnees.publications.length === 0) {
      doc
        .fontSize(10)
        .font("Helvetica-Oblique")
        .fillColor("#5D7AA6")
        .text("Aucune publication dans ce calendrier.");
    }

    doc.end();
  });
}
