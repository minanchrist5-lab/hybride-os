import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  calculerLigne,
  calculerScenario,
  lireMontant,
  lirePourcentage,
  formaterPourcentage,
  numeroDevis,
} from "./finance";

const norm = (s: string) => s.replace(/[  ]/g, " ");

describe("lireMontant", () => {
  test("tolère espaces et séparateurs de milliers", () => {
    assert.equal(lireMontant("1 000 000"), 1_000_000);
    assert.equal(lireMontant("1.000.000"), 1_000_000);
    assert.equal(lireMontant("500000"), 500_000);
  });
  test("vide vaut 0, non-nombre vaut null", () => {
    assert.equal(lireMontant(""), 0);
    assert.equal(lireMontant("   "), 0);
    assert.equal(lireMontant("abc"), null);
    assert.equal(lireMontant("12x"), null);
  });
});

describe("lirePourcentage", () => {
  test("lit en centièmes, tolère virgule et %", () => {
    assert.equal(lirePourcentage("18"), 1800);
    assert.equal(lirePourcentage("18,5"), 1850);
    assert.equal(lirePourcentage("7.5"), 750);
    assert.equal(lirePourcentage("15 %"), 1500);
  });
  test("vide vaut 0, négatif/non-nombre vaut null", () => {
    assert.equal(lirePourcentage(""), 0);
    assert.equal(lirePourcentage("-1"), null);
    assert.equal(lirePourcentage("abc"), null);
  });
});

describe("formaterPourcentage", () => {
  test("rend un pourcentage lisible", () => {
    assert.equal(norm(formaterPourcentage(1800)), "18 %");
    assert.equal(norm(formaterPourcentage(1850)), "18,50 %");
  });
});

describe("calculerLigne", () => {
  test("marge = vente nette - coût, sans taxe", () => {
    const l = calculerLigne({
      quantite: 2,
      coutUnitaire: 1000,
      prixVente: 2000,
      remiseCentiemes: 0,
      tauxTaxeCentiemes: null,
    });
    assert.equal(l.coutTotal, 2000);
    assert.equal(l.venteBrute, 4000);
    assert.equal(l.remise, 0);
    assert.equal(l.venteNette, 4000);
    assert.equal(l.marge, 2000);
    assert.equal(l.taxes, 0);
    assert.equal(l.totalTTC, 4000);
  });

  test("remise 10 % et TVA 18 %", () => {
    const l = calculerLigne({
      quantite: 2,
      coutUnitaire: 1000,
      prixVente: 2000,
      remiseCentiemes: 1000, // 10 %
      tauxTaxeCentiemes: 1800, // 18 %
    });
    assert.equal(l.venteBrute, 4000);
    assert.equal(l.remise, 400);
    assert.equal(l.venteNette, 3600);
    assert.equal(l.taxes, 648); // 3600 * 18 %
    assert.equal(l.totalTTC, 4248);
  });

  test("quantité négative est ramenée à 0", () => {
    const l = calculerLigne({
      quantite: -5,
      coutUnitaire: 1000,
      prixVente: 2000,
      remiseCentiemes: 0,
      tauxTaxeCentiemes: null,
    });
    assert.equal(l.venteBrute, 0);
    assert.equal(l.venteNette, 0);
  });
});

describe("calculerScenario", () => {
  test("agrège les lignes et recalcule le taux de marge sur les totaux", () => {
    const t = calculerScenario([
      { quantite: 1, coutUnitaire: 1000, prixVente: 2000, remiseCentiemes: 0, tauxTaxeCentiemes: null },
      { quantite: 1, coutUnitaire: 0, prixVente: 2000, remiseCentiemes: 0, tauxTaxeCentiemes: null },
    ]);
    assert.equal(t.nombreLignes, 2);
    assert.equal(t.venteNette, 4000);
    assert.equal(t.coutTotal, 1000);
    assert.equal(t.marge, 3000);
    // 3000 / 4000 = 75 %
    assert.equal(t.tauxMargeCentiemes, 7500);
  });

  test("scénario vide est neutre", () => {
    const t = calculerScenario([]);
    assert.equal(t.nombreLignes, 0);
    assert.equal(t.venteNette, 0);
    assert.equal(t.tauxMargeCentiemes, 0);
  });
});

describe("numeroDevis", () => {
  test("format DEV-AAAA-NNN", () => {
    assert.equal(numeroDevis(2026, 7), "DEV-2026-007");
    assert.equal(numeroDevis(2026, 123), "DEV-2026-123");
  });
});
