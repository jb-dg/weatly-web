import { describe, expect, it } from "vitest";

import {
  DIFFICULTIES,
  INGREDIENT_UNITS,
  formatDurationFromMinutes,
  formatDurationLabel,
  mapRecipe,
  parseDurationToMinutes,
  recipeToFormState,
  sanitizeRecipeSteps,
} from "@/features/recipes/types";
import i18n from "@/lib/i18n";
import { difficultyKey, difficultyLabel, unitLabel } from "@/lib/i18n/labels";
import { NAMESPACES } from "@/lib/i18n/useT";

// Mêmes cas que cook-planner/tests/duration.test.ts.
describe("parseDurationToMinutes", () => {
  it("lit les libellés normalisés de l'import", () => {
    expect(parseDurationToMinutes("45 min")).toBe(45);
    expect(parseDurationToMinutes("2 h")).toBe(120);
    expect(parseDurationToMinutes("1 h 30 min")).toBe(90);
  });

  it("lit les variantes tapées à la main", () => {
    expect(parseDurationToMinutes("1 h 30")).toBe(90);
    expect(parseDurationToMinutes("1h30")).toBe(90);
    expect(parseDurationToMinutes("1 heure 15 minutes")).toBe(75);
    expect(parseDurationToMinutes("1 h et 5 min")).toBe(65);
    expect(parseDurationToMinutes("30")).toBe(30);
  });

  it("renvoie 0 quand il n'y a rien à lire", () => {
    expect(parseDurationToMinutes("")).toBe(0);
    expect(parseDurationToMinutes("rapide")).toBe(0);
  });
});

describe("formatDurationFromMinutes / formatDurationLabel", () => {
  it("écrit comme l'import d'un lien", () => {
    expect(formatDurationFromMinutes(15)).toBe("15 min");
    expect(formatDurationFromMinutes(60)).toBe("1 h");
    expect(formatDurationFromMinutes(95)).toBe("1 h 35 min");
    expect(formatDurationFromMinutes(0)).toBe("");
  });

  it("repasse par l'analyseur sans perte", () => {
    for (const minutes of [5, 45, 60, 90, 185]) {
      expect(parseDurationToMinutes(formatDurationFromMinutes(minutes))).toBe(minutes);
    }
  });

  it("ajoute « min » à un nombre nu, laisse une durée avec unité", () => {
    expect(formatDurationLabel("30")).toBe("30 min");
    expect(formatDurationLabel("1 h 30")).toBe("1 h 30");
    expect(formatDurationLabel("")).toBe("");
  });
});

describe("les 9 unités", () => {
  it("sont celles de l'app, dans le même ordre", () => {
    expect(INGREDIENT_UNITS).toEqual(["pièce", "unité", "gr", "kg", "ml", "l", "càs", "càc", "pincée"]);
  });

  it("ont toutes un libellé traduit, en français et en anglais", async () => {
    const fr = i18n.getFixedT("fr", NAMESPACES);
    const en = i18n.getFixedT("en", NAMESPACES);
    expect(INGREDIENT_UNITS.map((unit) => unitLabel(fr, unit))).toEqual([
      "pièce", "unité", "gr", "kg", "ml", "l", "càs", "càc", "pincée",
    ]);
    const english = INGREDIENT_UNITS.map((unit) => unitLabel(en, unit));
    expect(english).toEqual(["piece", "unit", "g", "kg", "ml", "L", "tbsp", "tsp", "pinch"]);
  });

  it("laisse passer une unité tapée à la main", () => {
    const fr = i18n.getFixedT("fr", NAMESPACES);
    expect(unitLabel(fr, "botte")).toBe("botte");
  });
});

describe("difficulté", () => {
  it("est enregistrée en français et traduite à l'affichage", () => {
    expect(DIFFICULTIES).toEqual(["Facile", "Moyen", "Expert"]);
    const fr = i18n.getFixedT("fr", NAMESPACES);
    const en = i18n.getFixedT("en", NAMESPACES);
    expect(DIFFICULTIES.map((item) => difficultyLabel(fr, item))).toEqual(["Facile", "Moyen", "Expert"]);
    expect(DIFFICULTIES.map((item) => difficultyLabel(en, item))).toEqual(["Easy", "Medium", "Expert"]);
    expect(DIFFICULTIES.map(difficultyKey)).toEqual(["easy", "medium", "expert"]);
  });
});

describe("mapRecipe", () => {
  const row = { id: 7, title: "Soupe", difficulty: "Moyen" };

  it("lit les favoris, le livre et la couverture (sinon la première photo)", () => {
    const recipe = mapRecipe({ ...row, is_favorite: true, book_id: "b-1", image_urls: ["a", "b"] });
    expect(recipe).toMatchObject({ id: "7", isFavorite: true, bookId: "b-1", coverImageUrl: "a" });
  });

  it("une base sans les colonnes récentes donne des valeurs neutres", () => {
    expect(mapRecipe(row)).toMatchObject({ isFavorite: false, bookId: null, imageUrls: [], coverImageUrl: "" });
  });

  it("ne perd pas l'unité des 9 : la modification les garde", () => {
    const recipe = mapRecipe({
      ...row,
      ingredients: [{ id: "1", name: "Sel", quantity: "1", unit: "pincée" }],
    });
    expect(recipeToFormState(recipe).ingredients[0].unit).toBe("pincée");
  });

  it("garde au moins une étape vide pour l'édition", () => {
    expect(sanitizeRecipeSteps([])).toHaveLength(1);
  });
});
