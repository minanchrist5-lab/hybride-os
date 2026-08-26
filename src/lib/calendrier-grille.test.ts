import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { grilleMois, semaineDe, decalerSemaine } from "./calendrier-grille";

describe("grilleMois", () => {
  const g = grilleMois("2026-08-01"); // août 2026 : le 1er est un samedi

  test("42 cellules, lundi d'abord", () => {
    assert.equal(g.length, 42);
    // La grille commence au lundi précédant le 1er (lun 27 juil 2026).
    assert.equal(g[0].date, "2026-07-27");
    assert.equal(g[0].dansLeMois, false);
  });

  test("marque correctement l'appartenance au mois", () => {
    const premierAout = g.find((c) => c.date === "2026-08-01");
    assert.ok(premierAout);
    assert.equal(premierAout!.dansLeMois, true);
    assert.equal(premierAout!.jour, 1);
    assert.equal(g.filter((c) => c.dansLeMois).length, 31); // août = 31 jours
  });
});

describe("semaineDe", () => {
  test("7 jours, du lundi au dimanche", () => {
    const s = semaineDe("2026-08-26"); // un mercredi
    assert.equal(s.length, 7);
    assert.equal(s[0].date, "2026-08-24"); // lundi
    assert.equal(s[6].date, "2026-08-30"); // dimanche
  });
});

describe("decalerSemaine", () => {
  test("avance et recule d'une semaine", () => {
    assert.equal(decalerSemaine("2026-08-24", 1), "2026-08-31");
    assert.equal(decalerSemaine("2026-08-24", -1), "2026-08-17");
  });
});
