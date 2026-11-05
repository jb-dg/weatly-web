// Lancer : npm test (vitest)
import assert from "node:assert/strict";
import { test } from "vitest";

import {
  defaultDays,
  normalizeDays,
  sanitizeDays,
  withMealText,
} from "../src/web/utils/planDays.ts";

// Semaine au format de l'app, avec tous les champs que le web n'affiche pas.
const appWeek = () => [
  {
    day: "Lundi",
    lunch: { recipe: "Gratin", recipeId: "r-1" },
    dinner: { recipe: "Restes", status: "tentative" },
    notes: "Penser au pain",
  },
  { day: "Mardi", lunch: { recipe: "" }, dinner: { recipe: "Pâtes", recipeId: "r-2", status: "tentative" } },
  { day: "Mercredi", lunch: { recipe: "" }, dinner: { recipe: "" } },
  { day: "Jeudi", lunch: { recipe: "" }, dinner: { recipe: "" } },
  { day: "Vendredi", lunch: { recipe: "" }, dinner: { recipe: "" } },
  { day: "Samedi", lunch: { recipe: "" }, dinner: { recipe: "" } },
  { day: "Dimanche", lunch: { recipe: "" }, dinner: { recipe: "" }, champInconnu: 42 },
];

test("aller-retour : une semaine de l'app relue puis réécrite reste identique", () => {
  const week = appWeek();
  assert.deepEqual(sanitizeDays(normalizeDays(week)), week);
});

test("lecture tolérante : ancien format du web (clé label)", () => {
  const old = defaultDays().map(({ day, lunch, dinner }) => ({ label: day, lunch, dinner }));
  old[2] = { label: "Mercredi", lunch: { recipe: "Soupe" }, dinner: { recipe: "" } };
  const days = normalizeDays(old);
  assert.equal(days[2].day, "Mercredi");
  assert.equal(days[2].lunch.recipe, "Soupe");
  assert.equal("label" in days[2], false);
});

test("lecture tolérante : jours dans le désordre et clé name", () => {
  const days = normalizeDays([
    { name: "Mardi", lunch: { recipe: "A" }, dinner: { recipe: "B" } },
    { day: "Lundi", lunch: { recipe: "C" }, dinner: { recipe: "D" } },
  ]);
  assert.equal(days[0].lunch.recipe, "C");
  assert.equal(days[1].dinner.recipe, "B");
  assert.equal(days.length, 7);
});

test("lecture tolérante : repas en texte simple et ancien format recipe/prep", () => {
  const days = normalizeDays([
    { day: "Lundi", lunch: "Salade", dinner: { recipe: "Riz" } },
    { day: "Mardi", recipe: "Ancien plat", prep: "x" },
  ]);
  assert.equal(days[0].lunch.recipe, "Salade");
  assert.equal(days[1].dinner.recipe, "Ancien plat");
});

test("l'écriture utilise la clé day et ne garde pas label", () => {
  const written = sanitizeDays(normalizeDays([{ label: "Lundi", lunch: { recipe: " X " }, dinner: { recipe: "" } }]));
  assert.equal(written[0].day, "Lundi");
  assert.equal(written[0].lunch.recipe, "X");
  assert.equal("label" in written[0], false);
});

test("modifier le texte d'un repas lié retire le lien mais garde « à confirmer »", () => {
  assert.deepEqual(
    withMealText({ recipe: "Gratin", recipeId: "r-1", status: "tentative" }, "Resto"),
    { recipe: "Resto", status: "tentative" },
  );
  assert.deepEqual(withMealText({ recipe: "Gratin", recipeId: "r-1" }, "  "), { recipe: "" });
});
