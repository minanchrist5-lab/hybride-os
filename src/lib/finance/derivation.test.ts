import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { estimerMontant, categoriser, lignesDepuisReco } from "./derivation";

describe("estimerMontant", () => {
  test("fourchette → moyenne arrondie au millier", () => {
    assert.equal(estimerMontant("3 000 000 à 5 000 000 FCFA"), 4_000_000);
  });
  test("suffixes M et k", () => {
    assert.equal(estimerMontant("8M FCFA"), 8_000_000);
    assert.equal(estimerMontant("500k"), 500_000);
  });
  test("montant simple avec séparateurs", () => {
    assert.equal(estimerMontant("1 200 000"), 1_200_000);
  });
  test("« à chiffrer » ou vide → 0", () => {
    assert.equal(estimerMontant("à chiffrer"), 0);
    assert.equal(estimerMontant(""), 0);
  });
});

describe("categoriser", () => {
  test("associe des postes courants à leur catégorie", () => {
    assert.equal(categoriser("Production vidéo (spot 30s)"), "PRODUCTION");
    assert.equal(categoriser("Achat d'espace média TV"), "ACHAT_MEDIA");
    assert.equal(categoriser("Impression affiches 4x3"), "IMPRESSION");
    assert.equal(categoriser("Honoraires de conseil stratégique"), "HONORAIRES");
    assert.equal(categoriser("Un poste sans mot-clé connu"), "AUTRE");
  });
});

describe("lignesDepuisReco", () => {
  test("privilégie le budget indicatif", () => {
    const lignes = lignesDepuisReco({
      budgetIndicatif: [
        { poste: "Production vidéo", montant: "3 000 000 à 5 000 000" },
        { poste: "Community management", montant: "à chiffrer" },
      ],
      dispositif: [{ canal: "Instagram", actions: ["Reels"] }],
    });
    assert.equal(lignes.length, 2);
    assert.equal(lignes[0].categorie, "PRODUCTION");
    assert.equal(lignes[0].prixVente, 4_000_000);
    assert.equal(lignes[1].prixVente, 0);
  });

  test("retombe sur le dispositif à défaut de budget indicatif", () => {
    const lignes = lignesDepuisReco({
      dispositif: [
        { canal: "Instagram", actions: ["Reels", "Stories"] },
        { canal: "TV", actions: ["Spot 30s"] },
      ],
    });
    assert.equal(lignes.length, 2);
    assert.match(lignes[0].description, /Instagram/);
    assert.equal(lignes[0].prixVente, 0);
    assert.equal(lignes[1].categorie, "ACHAT_MEDIA"); // canal « TV » → achat média
  });

  test("contenu vide ou nul → aucune ligne", () => {
    assert.deepEqual(lignesDepuisReco(null), []);
    assert.deepEqual(lignesDepuisReco({}), []);
  });
});
