import { describe, expect, it } from "vitest";

import { filterRecipes, parseMinutes, searchByTitle } from "@/features/recipes/search";
import { mapRecipe } from "@/features/recipes/types";

const make = (id: string, title: string, extra: Record<string, unknown> = {}) =>
  mapRecipe({ id, title, difficulty: "Facile", ...extra });

const recipes = [
  make("1", "Gratin dauphinois", { duration: "1 h 30 min", difficulty: "Moyen" }),
  make("2", "Soupe à l'oignon", { duration: "15 min", is_favorite: true }),
  make("3", "Tarte aux pommes", { duration: "45", difficulty: "Expert", is_favorite: true }),
  make("4", "Salade", { duration: "" }),
];

const titles = (list: ReturnType<typeof make>[]) => list.map((recipe) => recipe.title);

describe("recherche dans ses recettes", () => {
  it("cherche dans le titre sans tenir compte de la casse", () => {
    expect(titles(searchByTitle(recipes, "GRATIN"))).toEqual(["Gratin dauphinois"]);
    expect(titles(searchByTitle(recipes, "  tarte "))).toEqual(["Tarte aux pommes"]);
  });

  it("une recherche vide renvoie tout, une recherche sans résultat renvoie rien", () => {
    expect(searchByTitle(recipes, "   ")).toHaveLength(4);
    expect(searchByTitle(recipes, "pizza")).toEqual([]);
  });
});

describe("filtres de la liste", () => {
  it("Tous", () => {
    expect(filterRecipes(recipes, "", "all")).toHaveLength(4);
  });

  it("par difficulté", () => {
    expect(titles(filterRecipes(recipes, "", "Moyen"))).toEqual(["Gratin dauphinois"]);
    expect(titles(filterRecipes(recipes, "", "Expert"))).toEqual(["Tarte aux pommes"]);
    expect(titles(filterRecipes(recipes, "", "Facile"))).toEqual(["Soupe à l'oignon", "Salade"]);
  });

  it("Rapide < 20 min : durée lisible et strictement inférieure à 20", () => {
    expect(titles(filterRecipes(recipes, "", "quick"))).toEqual(["Soupe à l'oignon"]);
  });

  it("Favoris", () => {
    expect(titles(filterRecipes(recipes, "", "favorites"))).toEqual(["Soupe à l'oignon", "Tarte aux pommes"]);
  });

  it("combine la recherche et le filtre", () => {
    expect(titles(filterRecipes(recipes, "tarte", "favorites"))).toEqual(["Tarte aux pommes"]);
    expect(filterRecipes(recipes, "tarte", "Moyen")).toEqual([]);
  });
});

describe("parseMinutes (filtre Rapide)", () => {
  it("lit les durées en texte libre comme l'app", () => {
    expect(parseMinutes("30 min")).toBe(30);
    expect(parseMinutes("1h")).toBe(60);
    expect(parseMinutes("45")).toBe(45);
    expect(parseMinutes("1 h 30 min")).toBe(60); // comme l'app : seules les heures comptent
    expect(parseMinutes("")).toBeNull();
    expect(parseMinutes("rapide")).toBeNull();
  });
});
