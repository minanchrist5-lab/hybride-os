import ExcelJS from "exceljs";

/**
 * Lecture d'un fichier tabulaire déposé par l'utilisateur.
 *
 * Accepte CSV, XLSX et XLS. La première ligne porte les en-têtes ; ils sont
 * normalisés (minuscules, accents retirés, espaces en tirets bas) pour que
 * « Expressions interdites », « expressions_interdites » et
 * « EXPRESSIONS INTERDITES » désignent la même colonne.
 */

export type Ligne = Record<string, string>;

export function normaliserEntete(brut: string): string {
  return brut
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // retire les accents
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * Analyse une ligne CSV en respectant les guillemets et les séparateurs
 * internes. Une implémentation maison évite une dépendance de plus pour
 * un besoin aussi borné.
 */
function analyserLigneCsv(ligne: string, separateur: string): string[] {
  const champs: string[] = [];
  let courant = "";
  let dansGuillemets = false;

  for (let i = 0; i < ligne.length; i++) {
    const caractere = ligne[i];

    if (caractere === '"') {
      if (dansGuillemets && ligne[i + 1] === '"') {
        courant += '"'; // guillemet échappé
        i++;
      } else {
        dansGuillemets = !dansGuillemets;
      }
      continue;
    }

    if (caractere === separateur && !dansGuillemets) {
      champs.push(courant.trim());
      courant = "";
      continue;
    }

    courant += caractere;
  }

  champs.push(courant.trim());
  return champs;
}

/** Devine le séparateur : Excel francophone exporte souvent en point-virgule. */
function devinerSeparateur(premiereLigne: string): string {
  const virgules = (premiereLigne.match(/,/g) ?? []).length;
  const pointsVirgules = (premiereLigne.match(/;/g) ?? []).length;
  const tabulations = (premiereLigne.match(/\t/g) ?? []).length;
  if (tabulations > virgules && tabulations > pointsVirgules) return "\t";
  return pointsVirgules > virgules ? ";" : ",";
}

function lireCsv(contenu: string): Ligne[] {
  // Retire le BOM que produit Excel, sinon le premier en-tête est corrompu.
  const texte = contenu.replace(/^\uFEFF/, "");
  const lignes = texte
    .split(/\r\n|\n|\r/)
    .filter((ligne) => ligne.trim().length > 0);

  if (lignes.length === 0) return [];

  const separateur = devinerSeparateur(lignes[0]);
  const entetes = analyserLigneCsv(lignes[0], separateur).map(normaliserEntete);

  return lignes.slice(1).map((ligne) => {
    const valeurs = analyserLigneCsv(ligne, separateur);
    const objet: Ligne = {};
    entetes.forEach((entete, index) => {
      if (entete) objet[entete] = valeurs[index] ?? "";
    });
    return objet;
  });
}

async function lireTableur(donnees: ArrayBuffer): Promise<Ligne[]> {
  const classeur = new ExcelJS.Workbook();
  await classeur.xlsx.load(donnees);

  const feuille = classeur.worksheets[0];
  if (!feuille) return [];

  const entetes: string[] = [];
  feuille.getRow(1).eachCell((cellule, colonne) => {
    entetes[colonne] = normaliserEntete(String(cellule.value ?? ""));
  });

  const lignes: Ligne[] = [];
  feuille.eachRow((rangee, numero) => {
    if (numero === 1) return; // en-têtes

    const objet: Ligne = {};
    let contientQuelqueChose = false;

    rangee.eachCell({ includeEmpty: true }, (cellule, colonne) => {
      const entete = entetes[colonne];
      if (!entete) return;

      const brut = cellule.value;
      let valeur = "";

      if (brut instanceof Date) {
        valeur = brut.toISOString().slice(0, 10);
      } else if (brut && typeof brut === "object" && "text" in brut) {
        valeur = String((brut as { text: unknown }).text ?? "");
      } else if (brut && typeof brut === "object" && "result" in brut) {
        valeur = String((brut as { result: unknown }).result ?? "");
      } else {
        valeur = String(brut ?? "");
      }

      valeur = valeur.trim();
      if (valeur) contientQuelqueChose = true;
      objet[entete] = valeur;
    });

    if (contientQuelqueChose) lignes.push(objet);
  });

  return lignes;
}

export async function lireFichier(fichier: File): Promise<Ligne[]> {
  const nom = fichier.name.toLowerCase();
  const donnees = await fichier.arrayBuffer();

  if (nom.endsWith(".csv") || nom.endsWith(".txt")) {
    return lireCsv(new TextDecoder("utf-8").decode(donnees));
  }

  if (nom.endsWith(".xlsx") || nom.endsWith(".xls")) {
    return lireTableur(donnees);
  }

  throw new Error(
    "Format non reconnu. Déposez un fichier .csv, .xlsx ou .xls.",
  );
}

/** Découpe une cellule multivaleur : « Facebook | Instagram | TikTok ». */
export function listeDepuisCellule(valeur: string | undefined): string[] {
  if (!valeur) return [];
  return valeur
    .split(/[;|]/)
    .map((element) => element.trim())
    .filter(Boolean);
}
