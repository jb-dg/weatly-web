import { describe, expect, it } from "vitest";

import {
  confirmedMeal,
  findMealRecipe,
  findRecipeByTitle,
  fold,
  hasPlannedMeal,
  linkedMeal,
  nextMissingSlot,
  noteMeal,
  plannedRecipeIds,
  recipeMeal,
  removedMeal,
  typedNoteMeal,
  unlinkedMeal,
  updateMealAt,
  weekProgress,
} from "@/features/planner/meals";
import type { Recipe } from "@/features/recipes/types";
import { defaultDays, sanitizeDays } from "@/web/utils/planDays";

const recipe = (id: string, title: string) => ({ id, title }) as Recipe;
const recipes = [recipe("r-1", "Gratin dauphinois"), recipe("r-2", "Soupe à l'oignon")];

describe("opérations sur un repas (règles de planner.tsx de l'app)", () => {
  it("une note libre garde le statut « à confirmer » et retire le lien", () => {
    expect(noteMeal({ recipe: "Gratin", recipeId: "r-1", status: "tentative" }, "Restes")).toEqual({
      recipe: "Restes",
      status: "tentative",
    });
  });

  it("confirmer retire le statut et garde le lien", () => {
    expect(confirmedMeal({ recipe: "Gratin", recipeId: "r-1", status: "tentative" })).toEqual({
      recipe: "Gratin",
      recipeId: "r-1",
    });
  });

  it("« Remplacer par une note » garde le texte et le statut, retire le lien", () => {
    expect(unlinkedMeal({ recipe: "Gratin", recipeId: "r-1", status: "tentative" })).toEqual({
      recipe: "Gratin",
      status: "tentative",
    });
    expect(unlinkedMeal({ recipe: "Gratin", recipeId: "r-1" })).toEqual({ recipe: "Gratin" });
  });

  it("« Lier à la recette » pose le lien et garde le statut", () => {
    expect(linkedMeal({ recipe: "gratin dauphinois", status: "tentative" }, "r-1", "Gratin dauphinois")).toEqual({
      recipe: "Gratin dauphinois",
      recipeId: "r-1",
      status: "tentative",
    });
  });

  it("choisir un repas dans le sélecteur est neuf et confirmé", () => {
    expect(recipeMeal(recipes[0])).toEqual({ recipe: "Gratin dauphinois", recipeId: "r-1" });
    expect(typedNoteMeal("Resto")).toEqual({ recipe: "Resto" });
  });

  it("retirer libère le créneau (lien et statut compris)", () => {
    expect(removedMeal()).toEqual({ recipe: "" });
  });

  it("les champs inconnus d'un repas survivent aux opérations", () => {
    const meal = { recipe: "A", recipeId: "r-1", futur: 7 };
    expect(noteMeal(meal, "B")).toEqual({ recipe: "B", futur: 7 });
    expect(confirmedMeal(meal)).toEqual({ recipe: "A", recipeId: "r-1", futur: 7 });
    expect(linkedMeal({ recipe: "x", futur: 7 }, "r-2", "Soupe")).toEqual({ recipe: "Soupe", recipeId: "r-2", futur: 7 });
  });

  it("updateMealAt ne modifie que le créneau visé, sans muter", () => {
    const days = defaultDays();
    const next = updateMealAt(days, 2, "dinner", () => ({ recipe: "Pâtes" }));
    expect(next[2].dinner.recipe).toBe("Pâtes");
    expect(next[2].lunch).toBe(days[2].lunch);
    expect(next[0]).toBe(days[0]);
    expect(days[2].dinner.recipe).toBe("");
  });

  it("une semaine modifiée reste au format de l'app une fois nettoyée", () => {
    const next = updateMealAt(defaultDays(), 0, "lunch", () => ({ recipe: "  Gratin  ", recipeId: "r-1" }));
    expect(sanitizeDays(next)[0].lunch).toEqual({ recipe: "Gratin", recipeId: "r-1" });
  });
});

describe("avancement et créneaux libres", () => {
  it("compte les repas remplis sur 14", () => {
    const days = defaultDays();
    days[0].lunch.recipe = "A";
    days[0].dinner.recipe = "  ";
    days[3].dinner.recipe = "B";
    expect(weekProgress(days)).toEqual({ filled: 2, total: 14, percent: 14 });
    expect(hasPlannedMeal(days[0])).toBe(true);
    expect(hasPlannedMeal(days[1])).toBe(false);
  });

  it("le prochain créneau libre part d'aujourd'hui et boucle sur la semaine", () => {
    const days = defaultDays();
    days.forEach((d, i) => {
      if (i !== 1) {
        d.lunch.recipe = "x";
        d.dinner.recipe = "x";
      }
    });
    expect(nextMissingSlot(days, 4)).toEqual({ dayIndex: 1, meal: "lunch" });
    days[1].lunch.recipe = "x";
    expect(nextMissingSlot(days, 4)).toEqual({ dayIndex: 1, meal: "dinner" });
    days[1].dinner.recipe = "x";
    expect(nextMissingSlot(days, 4)).toBeNull();
  });

  it("liste les recettes déjà planifiées", () => {
    const days = defaultDays();
    days[0].lunch.recipeId = "r-1";
    days[5].dinner.recipeId = "r-2";
    expect(plannedRecipeIds(days)).toEqual(["r-1", "r-2"]);
  });
});

describe("liens avec les recettes", () => {
  it("un repas ne pointe vers une recette que par recipeId", () => {
    expect(findMealRecipe({ recipe: "Gratin dauphinois" }, recipes)).toBeNull();
    expect(findMealRecipe({ recipe: "x", recipeId: "r-2" }, recipes)?.id).toBe("r-2");
    expect(findMealRecipe({ recipe: "x", recipeId: "supprimée" }, recipes)).toBeNull();
  });

  it("propose « Lier » sur le titre exact, sans casse ni espaces", () => {
    expect(findRecipeByTitle("  gratin DAUPHINOIS ", recipes)?.id).toBe("r-1");
    expect(findRecipeByTitle("gratin", recipes)).toBeNull();
    expect(findRecipeByTitle("", recipes)).toBeNull();
  });

  it("fold ignore casse et accents sans changer la longueur", () => {
    expect(fold("Crème BRÛLÉE")).toBe("creme brulee");
    expect(fold("Crème").length).toBe("Crème".length);
  });
});
