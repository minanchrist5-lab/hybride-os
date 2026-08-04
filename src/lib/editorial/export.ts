import { prisma } from "@/lib/db";
import { peut, type Acteur } from "@/lib/auth/permissions";
import {
  FORMAT_PUBLICATION,
  PLATEFORME,
  STATUT_PUBLICATION,
  OBJECTIF_PUBLICITAIRE,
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
      sponsorise: true,
      campaign: { select: { name: true } },
      pillar: { select: { label: true } },
      media: {
        orderBy: { plateforme: "asc" },
        select: {
          plateforme: true,
          budgetPrevu: true,
          dureeJours: true,
          audience: true,
          objectif: true,
        },
      },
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

// ---------------------------------------------------------------------------
// Fiche de publication
//
// Les PDF présentés aux clients par l'agence tiennent en une page par
// publication : un bloc d'étiquettes à gauche, l'emplacement du visuel à
// droite, la légende en dessous. C'est cette forme qui est reprise ici,
// plutôt qu'un tableau — un tableau sert à travailler, une fiche à montrer.
// ---------------------------------------------------------------------------

type Publication = NonNullable<DonneesExport>["publications"][number];

/** Étiquettes de la fiche, dans l'ordre des plannings de l'agence. */
function etiquettes(publication: Publication): [string, string][] {
  const cibles = publication.media
    .map((m) => m.audience)
    .filter((a): a is string => Boolean(a));

  const objectifsMedia = [
    ...new Set(
      publication.media
        .map((m) => m.objectif)
        .filter((o): o is NonNullable<typeof o> => Boolean(o)),
    ),
  ];

  return [
    ["THÉMATIQUE", publication.pillar?.label ?? "—"],
    ["PANIER & OBJECTIF", publication.campaign?.name ?? "—"],
    ["CIBLE", cibles.length > 0 ? cibles.join(" · ") : "—"],
    ["FORMAT", FORMAT_PUBLICATION[publication.format] ?? publication.format],
    ["PLATEFORME", PLATEFORME[publication.plateforme] ?? publication.plateforme],
    [
      "DATE",
      `${dateLongue.format(publication.publishAt)} — ${heureCourte.format(publication.publishAt)}`,
    ],
    ["SPONSORING", publication.sponsorise ? "OUI" : "NON"],
    [
      "OBJECTIF",
      objectifsMedia.length > 0
        ? objectifsMedia.map((o) => OBJECTIF_PUBLICITAIRE[o] ?? o).join(" · ")
        : (publication.objectif ?? "—"),
    ],
    ["STATUT", STATUT_PUBLICATION[publication.statut] ?? publication.statut],
  ];
}

/** Corps de la fiche : légende, appel à l'action, hashtags. */
function corps(publication: Publication): string[] {
  return [
    publication.caption ?? publication.accroche ?? "",
    publication.appelAction ?? "",
    publication.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" "),
  ].filter(Boolean);
}

// ---------------------------------------------------------------------------
// PowerPoint — une diapositive par publication
// ---------------------------------------------------------------------------

export async function genererPptx(donnees: NonNullable<DonneesExport>) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const deck = new PptxGenJS();
  deck.layout = "LAYOUT_16x9";
  deck.author = "Agence X";
  deck.title = `${donnees.calendrier.brand.name} — ${moisAnnee.format(donnees.calendrier.mois)}`;

  // Couverture.
  const couverture = deck.addSlide();
  couverture.background = { color: NUIT };
  couverture.addText("AGENCE X", {
    x: 0.6, y: 1.7, w: 8, h: 0.3,
    fontSize: 11, bold: true, color: ORANGE, charSpacing: 3,
  });
  couverture.addText(donnees.calendrier.brand.name, {
    x: 0.6, y: 2.1, w: 8.8, h: 0.9, fontSize: 40, bold: true, color: "FFFFFF",
  });
  couverture.addText(
    `Calendrier éditorial — ${moisAnnee.format(donnees.calendrier.mois)}`,
    { x: 0.6, y: 3.0, w: 8.8, h: 0.5, fontSize: 16, color: "94A9C9" },
  );
  if (donnees.calendrier.objectifMensuel) {
    couverture.addText(donnees.calendrier.objectifMensuel, {
      x: 0.6, y: 3.7, w: 8.8, h: 0.8, fontSize: 12, color: "C4D0E4", italic: true,
    });
  }

  for (const publication of donnees.publications) {
    const diapo = deck.addSlide();

    // Bandeau supérieur.
    diapo.addShape("rect", {
      x: 0, y: 0, w: "100%", h: 0.55, fill: { color: NUIT },
    });
    diapo.addText(
      `${donnees.calendrier.brand.name}  ·  ${moisAnnee.format(donnees.calendrier.mois)}`,
      { x: 0.4, y: 0.1, w: 6, h: 0.35, fontSize: 10, color: "94A9C9" },
    );
    diapo.addText(dateLongue.format(publication.publishAt).toUpperCase(), {
      x: 6.4, y: 0.1, w: 3.2, h: 0.35,
      fontSize: 10, bold: true, color: ORANGE, align: "right",
    });

    // Colonne d'étiquettes.
    let y = 0.95;
    for (const [etiquette, valeur] of etiquettes(publication)) {
      diapo.addText(etiquette, {
        x: 0.4, y, w: 1.7, h: 0.28,
        fontSize: 8, bold: true, color: "5D7AA6", charSpacing: 1,
      });
      diapo.addText(valeur, {
        x: 2.1, y, w: 3.3, h: 0.28, fontSize: 10, color: "0B1B33",
      });
      y += 0.34;
    }

    // Emplacement du visuel : réservé tant que le stockage de fichiers
    // n'est pas livré — le visuel se colle par-dessus, comme aujourd'hui.
    diapo.addShape("rect", {
      x: 5.8, y: 0.95, w: 3.8, h: 2.9,
      fill: { color: GRIS_CLAIR },
      line: { color: "CBD3E0", width: 1, dashType: "dash" },
    });
    diapo.addText("VISUEL", {
      x: 5.8, y: 2.25, w: 3.8, h: 0.3,
      fontSize: 10, color: "94A9C9", align: "center", charSpacing: 2,
    });

    // Légende et compléments.
    const textes = corps(publication);
    if (textes.length > 0) {
      diapo.addText("CAPTION", {
        x: 0.4, y: 4.0, w: 2, h: 0.25,
        fontSize: 8, bold: true, color: "5D7AA6", charSpacing: 1,
      });
      diapo.addText(textes.join("\n\n"), {
        x: 0.4, y: 4.3, w: 9.2, h: 1.0,
        fontSize: 11, color: "0B1B33", valign: "top",
      });
    }
  }

  return (await deck.write({ outputType: "nodebuffer" })) as Buffer;
}

// ---------------------------------------------------------------------------
// PDF — une page par publication
// ---------------------------------------------------------------------------

export async function genererPdf(donnees: NonNullable<DonneesExport>) {
  const { default: PDFDocument } = await import("pdfkit");

  return new Promise<Buffer>((resoudre, rejeter) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0 });
    const morceaux: Buffer[] = [];
    doc.on("data", (m: Buffer) => morceaux.push(m));
    doc.on("end", () => resoudre(Buffer.concat(morceaux)));
    doc.on("error", rejeter);

    const L = doc.page.width;
    const H = doc.page.height;
    const MARGE = 40;

    // -- Couverture ---------------------------------------------------------
    doc.rect(0, 0, L, H).fill(`#${NUIT}`);
    doc
      .fillColor(`#${ORANGE}`)
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("AGENCE X", MARGE, H / 2 - 60, { characterSpacing: 3 });
    doc
      .fillColor("#FFFFFF")
      .fontSize(34)
      .text(donnees.calendrier.brand.name, MARGE, H / 2 - 40);
    doc
      .fillColor("#94A9C9")
      .font("Helvetica")
      .fontSize(14)
      .text(
        `Calendrier éditorial — ${moisAnnee.format(donnees.calendrier.mois)}`,
        MARGE,
        H / 2 + 4,
      );
    if (donnees.calendrier.objectifMensuel) {
      doc
        .fillColor("#C4D0E4")
        .font("Helvetica-Oblique")
        .fontSize(11)
        .text(donnees.calendrier.objectifMensuel, MARGE, H / 2 + 32, {
          width: L - MARGE * 2,
        });
    }

    // -- Une page par publication ------------------------------------------
    for (const publication of donnees.publications) {
      doc.addPage();

      // Bandeau.
      doc.rect(0, 0, L, 40).fill(`#${NUIT}`);
      doc
        .fillColor("#94A9C9")
        .font("Helvetica")
        .fontSize(9)
        .text(
          `${donnees.calendrier.brand.name}  ·  ${moisAnnee.format(donnees.calendrier.mois)}`,
          MARGE,
          15,
        );
      doc
        .fillColor(`#${ORANGE}`)
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(
          dateLongue.format(publication.publishAt).toUpperCase(),
          L / 2,
          15,
          { width: L / 2 - MARGE, align: "right" },
        );

      // Colonne d'étiquettes.
      const largeurEtiquette = 105;
      const largeurValeur = 220;
      let y = 70;
      for (const [etiquette, valeur] of etiquettes(publication)) {
        doc
          .fillColor("#5D7AA6")
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .text(etiquette, MARGE, y + 2, {
            width: largeurEtiquette,
            characterSpacing: 1,
          });
        const hauteur = doc
          .fillColor("#0B1B33")
          .font("Helvetica")
          .fontSize(10)
          .heightOfString(valeur, { width: largeurValeur });
        doc.text(valeur, MARGE + largeurEtiquette, y, {
          width: largeurValeur,
        });
        y += Math.max(hauteur, 12) + 8;
      }

      // Emplacement réservé au visuel.
      const cadreX = MARGE + largeurEtiquette + largeurValeur + 30;
      const cadreL = L - cadreX - MARGE;
      doc
        .rect(cadreX, 70, cadreL, 230)
        .fillAndStroke(`#${GRIS_CLAIR}`, "#CBD3E0");
      doc
        .fillColor("#94A9C9")
        .font("Helvetica")
        .fontSize(9)
        .text("VISUEL", cadreX, 180, {
          width: cadreL,
          align: "center",
          characterSpacing: 2,
        });

      // Légende, appel à l'action, hashtags.
      const textes = corps(publication);
      if (textes.length > 0) {
        const yTexte = Math.max(y + 20, 320);
        doc
          .fillColor("#5D7AA6")
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .text("CAPTION", MARGE, yTexte, { characterSpacing: 1 });
        doc
          .fillColor("#0B1B33")
          .font("Helvetica")
          .fontSize(10.5)
          .text(textes.join("\n\n"), MARGE, yTexte + 14, {
            width: L - MARGE * 2,
          });
      }
    }

    if (donnees.publications.length === 0) {
      doc.addPage();
      doc
        .fillColor("#5D7AA6")
        .font("Helvetica-Oblique")
        .fontSize(11)
        .text("Aucune publication dans ce calendrier.", MARGE, 80);
    }

    doc.end();
  });
}
