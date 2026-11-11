import { describe, expect, it } from "vitest";

import { recipesFromWeek } from "@/features/shoppingList/fromWeek";
import { mapRecipe } from "@/features/recipes/types";
import { defaultDays } from "@/web/utils/planDays";

const recipe = (id: string, title: string) => mapRecipe({ id, title, difficulty: "Facile", ingredients: [] });
const RECIPES = [recipe("r-1", "Gratin dauphinois"), recipe("r-2", "Soupe à l'oignon")];

describe("recipesFromWeek", () => {
  it("rapproche par recipeId, déjeuner puis dîner, jour après jour", () => {
    const days = defaultDays();
    days[0].dinner = { recipe: "Soupe à l'oignon", recipeId: "r-2" };
    days[0].lunch = { recipe: "Gratin dauphinois", recipeId: "r-1" };
    days[3].lunch = { recipe: "Gratin dauphinois", recipeId: "r-1" };
    expect(recipesFromWeek(days, RECIPES).map((r) => r.id)).toEqual(["r-1", "r-2", "r-1"]);
  });

  it("ne rapproche pas une note libre qui porte le titre d'une recette", () => {
    const days = defaultDays();
    days[1].lunch = { recipe: "Gratin dauphinois" };
    expect(recipesFromWeek(days, RECIPES)).toEqual([]);
  });

  it("ignore un recipeId dont la recette n'existe plus, même si le titre existe encore", () => {
    const days = defaultDays();
    days[1].lunch = { recipe: "Gratin dauphinois", recipeId: "supprimee" };
    expect(recipesFromWeek(days, RECIPES)).toEqual([]);
  });

  it("garde la recette d'un repas à confirmer (le statut ne change rien)", () => {
    const days = defaultDays();
    days[2].dinner = { recipe: "Soupe à l'oignon", recipeId: "r-2", status: "tentative" };
    expect(recipesFromWeek(days, RECIPES).map((r) => r.id)).toEqual(["r-2"]);
  });

  it("une semaine vide ne donne rien", () => {
    expect(recipesFromWeek(defaultDays(), RECIPES)).toEqual([]);
  });
});
