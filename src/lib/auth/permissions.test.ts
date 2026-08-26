import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  peut,
  peutVoirMarque,
  filtreMarquesVisibles,
  type Acteur,
} from "./permissions";

function acteur(partiel: Partial<Acteur> = {}): Acteur {
  return {
    id: "u1",
    organizationId: "org1",
    metier: "DIRECTION",
    permissions: new Set(),
    brandIds: new Set(),
    ...partiel,
  };
}

describe("peut — permission non détenue", () => {
  test("refuse ce qui n'est pas dans les permissions", () => {
    assert.equal(peut(acteur(), "budget.creer", { brandId: "b1" }), false);
  });
});

describe("peut — permission globale (hors portée marque)", () => {
  test("accordée sans condition de marque", () => {
    const a = acteur({ permissions: new Set(["admin.roles"]) });
    assert.equal(peut(a, "admin.roles"), true);
    assert.equal(peut(a, "admin.roles", { brandId: "b1" }), true);
  });
});

describe("peut — permission à portée marque", () => {
  test("portefeuille.voir dispense de l'affectation", () => {
    const a = acteur({ permissions: new Set(["budget.creer", "portefeuille.voir"]) });
    assert.equal(peut(a, "budget.creer", { brandId: "peu-importe" }), true);
  });

  test("sans portefeuille.voir : exige l'affectation à la marque", () => {
    const a = acteur({
      permissions: new Set(["budget.creer"]),
      brandIds: new Set(["b1"]),
    });
    assert.equal(peut(a, "budget.creer", { brandId: "b1" }), true);
    assert.equal(peut(a, "budget.creer", { brandId: "b2" }), false);
    assert.equal(peut(a, "budget.creer"), false); // aucune marque en portée
  });
});

describe("peut — cloisonnement de l'organisation", () => {
  test("refuse une ressource d'une autre organisation", () => {
    const a = acteur({ permissions: new Set(["admin.roles"]) });
    assert.equal(peut(a, "admin.roles", { organizationId: "autre-org" }), false);
    assert.equal(peut(a, "admin.roles", { organizationId: "org1" }), true);
  });
});

describe("peutVoirMarque", () => {
  test("vrai via portefeuille.voir ou via l'affectation", () => {
    assert.equal(
      peutVoirMarque(acteur({ permissions: new Set(["portefeuille.voir"]) }), "b9"),
      true,
    );
    assert.equal(
      peutVoirMarque(acteur({ brandIds: new Set(["b1"]) }), "b1"),
      true,
    );
    assert.equal(peutVoirMarque(acteur({ brandIds: new Set(["b1"]) }), "b2"), false);
  });
});

describe("filtreMarquesVisibles", () => {
  test("portefeuille.voir : borne à l'organisation seule", () => {
    const f = filtreMarquesVisibles(
      acteur({ permissions: new Set(["portefeuille.voir"]) }),
    );
    assert.deepEqual(f, { organizationId: "org1" });
  });

  test("sinon : borne aux marques affectées", () => {
    const f = filtreMarquesVisibles(acteur({ brandIds: new Set(["b1", "b2"]) }));
    assert.deepEqual(f, {
      organizationId: "org1",
      brandId: { in: ["b1", "b2"] },
    });
  });
});
