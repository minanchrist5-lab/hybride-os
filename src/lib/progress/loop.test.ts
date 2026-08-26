import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { lireExportLoop } from "./loop";

const ENTETE = "Tâche Attribué à Date d'échéance Compartiment";

describe("lireExportLoop — cas nominal", () => {
  const texte = [
    "BOCK",
    ENTETE,
    "1 Faire les visuels lun. 3 août 2026 A faire",
    "GSA",
    ENTETE,
    "1 Préparer le brief mer. 5 août 2026 A faire",
  ].join("\n");

  const lignes = lireExportLoop(texte);

  test("détecte les deux sections", () => {
    const sections = [...new Set(lignes.map((l) => l.section))];
    assert.deepEqual(sections.sort(), ["BOCK", "GSA"]);
  });

  test("lit le titre et l'échéance", () => {
    const bock = lignes.find((l) => l.section === "BOCK");
    assert.ok(bock);
    assert.match(bock!.titre, /Faire les visuels/);
    assert.equal(bock!.echeance?.toISOString().slice(0, 10), "2026-08-03");
    assert.equal(bock!.statut, "A faire");
  });
});

describe("lireExportLoop — fausse section datée", () => {
  // Une ligne « attributaire + date » orpheline juste avant un entête ne doit
  // pas être prise pour une section (régression corrigée).
  const texte = [
    "BOCK",
    ENTETE,
    "1 Faire les visuels lun. 3 août 2026 A faire",
    "AA mar. 18 août 2026",
    ENTETE,
    "1 Autre tâche mer. 5 août 2026 A faire",
  ].join("\n");

  const lignes = lireExportLoop(texte);

  test("aucune section ne contient de date", () => {
    assert.equal(
      lignes.some((l) => /\d{4}/.test(l.section)),
      false,
    );
    assert.equal(
      lignes.some((l) => l.section.startsWith("AA ")),
      false,
    );
  });

  test("la vraie section BOCK reste lue", () => {
    assert.ok(lignes.some((l) => l.section === "BOCK"));
  });
});

describe("lireExportLoop — texte vide", () => {
  test("rend une liste vide sans planter", () => {
    assert.deepEqual(lireExportLoop(""), []);
    assert.deepEqual(lireExportLoop("du texte sans tableau"), []);
  });
});
