import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { rattacherMarque, clefOrigine, type Candidat } from "./rattachement";

const candidats: Candidat[] = [
  { id: "bock", nom: "BOCK" },
  { id: "gsa", nom: "GSA", client: "GREY SEARCH AFRICA" },
  { id: "beaufort", nom: "BEAUFORT" },
];

describe("rattacherMarque", () => {
  test("égalité stricte sur le nom", () => {
    assert.equal(rattacherMarque("BOCK", candidats), "bock");
    assert.equal(rattacherMarque("bock", candidats), "bock"); // insensible à la casse
  });

  test("égalité sur le nom du client", () => {
    assert.equal(rattacherMarque("GREY SEARCH AFRICA", candidats), "gsa");
  });

  test("préfixe sur mot entier (BEAUFORT LAGER → BEAUFORT)", () => {
    assert.equal(rattacherMarque("BEAUFORT LAGER", candidats), "beaufort");
  });

  test("section inconnue reste non rattachée", () => {
    assert.equal(rattacherMarque("UGECI", candidats), null);
    assert.equal(rattacherMarque("PARIS EXPRESS", candidats), null);
    assert.equal(rattacherMarque("", candidats), null);
  });

  test("préfixe ambigu : on ne tranche pas au hasard", () => {
    const ambigu: Candidat[] = [
      { id: "s1", nom: "SOLIBRA" },
      { id: "s2", nom: "SOLIBRA GROUPE" },
    ];
    assert.equal(rattacherMarque("SOLIBRA GROUPE PROMO", ambigu), null);
  });
});

describe("clefOrigine", () => {
  test("stable pour une même section + titre", () => {
    assert.equal(
      clefOrigine("BOCK", "Faire les visuels"),
      clefOrigine("BOCK", "Faire les visuels"),
    );
  });

  test("insensible à la casse et aux accents", () => {
    assert.equal(clefOrigine("BOCK", "Éditer"), clefOrigine("bock", "editer"));
  });

  test("diffère quand le titre change, et préfixée loop:", () => {
    const a = clefOrigine("BOCK", "Tâche A");
    const b = clefOrigine("BOCK", "Tâche B");
    assert.notEqual(a, b);
    assert.match(a, /^loop:/);
  });
});
