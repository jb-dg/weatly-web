import { describe, expect, it } from "vitest";

import {
  formatNumericQuantity,
  normalizeIngredientKey,
  parseNumericQuantity,
  planIngredientMerge,
} from "@/features/shoppingList/mergeIngredients";
import { ingredientsFromRecipe } from "@/features/shoppingList/types";

type Existing = { id: string; name: string; quantity: string | null; unit: string | null };
const existing = (id: string, name: string, quantity: string | null, unit: string | null = null): Existing => ({
  id,
  name,
  quantity,
  unit,
});

describe("quantités", () => {
  it("lit les nombres, virgules et fractions, rien d'autre", () => {
    expect(parseNumericQuantity("2")).toBe(2);
    expect(parseNumericQuantity("1,5")).toBe(1.5);
    expect(parseNumericQuantity("1/2")).toBe(0.5);
    expect(parseNumericQuantity("1/0")).toBeNull();
    expect(parseNumericQuantity("un peu")).toBeNull();
    expect(parseNumericQuantity("")).toBeNull();
    expect(parseNumericQuantity(null)).toBeNull();
  });

  it("formate avec une virgule et deux décimales au plus", () => {
    expect(formatNumericQuantity(1.5)).toBe("1,5");
    expect(formatNumericQuantity(0.3333)).toBe("0,33");
    expect(formatNumericQuantity(3)).toBe("3");
  });

  it("la clé ignore la casse, les espaces en trop et l'unité en majuscules", () => {
    expect(normalizeIngredientKey("  Pommes   de terre ", "KG")).toBe(normalizeIngredientKey("pommes de terre", "kg"));
    expect(normalizeIngredientKey("Farine", "g")).not.toBe(normalizeIngredientKey("Farine", "kg"));
  });
});

describe("planIngredientMerge (fusion d'ingrédients comme l'app)", () => {
  it("additionne la quantité d'une ligne existante de même nom et même unité", () => {
    const plan = planIngredientMerge(
      [existing("1", "Farine", "200", "g")],
      [{ name: "farine", quantity: "300", unit: "g" }],
    );
    expect(plan.inserts).toEqual([]);
    expect(plan.updates).toEqual([{ existing: expect.objectContaining({ id: "1" }), nextQuantity: "500" }]);
  });

  it("ne fusionne pas deux unités différentes", () => {
    const plan = planIngredientMerge(
      [existing("1", "Farine", "200", "g")],
      [{ name: "Farine", quantity: "1", unit: "kg" }],
    );
    expect(plan.updates).toEqual([]);
    expect(plan.inserts).toEqual([{ name: "Farine", quantity: "1", unit: "kg" }]);
  });

  it("additionne deux recettes du même ingrédient avant l'insertion", () => {
    const plan = planIngredientMerge(
      [],
      [
        { name: "Oignon", quantity: "1", unit: null },
        { name: "oignon", quantity: "2", unit: null },
        { name: "Ail", quantity: null, unit: null },
      ],
    );
    expect(plan.inserts).toEqual([
      { name: "Oignon", quantity: "3", unit: null },
      { name: "Ail", quantity: null, unit: null },
    ]);
  });

  it("concatène les quantités non numériques, sans répéter deux textes identiques", () => {
    const concat = planIngredientMerge(
      [existing("1", "Sel", "une pincée")],
      [{ name: "Sel", quantity: "au goût", unit: null }],
    );
    expect(concat.updates[0].nextQuantity).toBe("une pincée + au goût");
    const same = planIngredientMerge(
      [existing("1", "Sel", "au goût")],
      [{ name: "Sel", quantity: "au goût", unit: null }],
    );
    expect(same.updates).toEqual([]);
  });

  it("ne renvoie pas de mise à jour quand la quantité ne change pas, ignore les noms vides", () => {
    const plan = planIngredientMerge(
      [existing("1", "Sel", "pincée")],
      [
        { name: "Sel", quantity: "pincée", unit: null },
        { name: "   ", quantity: "1", unit: null },
      ],
    );
    expect(plan).toEqual({ updates: [], inserts: [] });
  });

  it("deux fois la même recette double les quantités (cas de la semaine)", () => {
    const recipe = { ingredients: [{ id: "1", name: "Crème", quantity: "20", unit: "ml" as const }] };
    const incoming = [recipe, recipe].flatMap(ingredientsFromRecipe);
    expect(planIngredientMerge([], incoming).inserts).toEqual([{ name: "Crème", quantity: "40", unit: "ml" }]);
  });
});

describe("ingredientsFromRecipe", () => {
  it("nettoie les noms, vide les quantités blanches et écarte les lignes sans nom", () => {
    expect(
      ingredientsFromRecipe({
        ingredients: [
          { id: "1", name: "  Beurre ", quantity: " 50 ", unit: "gr" as const },
          { id: "2", name: "Sel", quantity: "  ", unit: "pincée" as const },
          { id: "3", name: "  ", quantity: "1", unit: "pièce" as const },
        ],
      }),
    ).toEqual([
      { name: "Beurre", quantity: "50", unit: "gr" },
      { name: "Sel", quantity: null, unit: "pincée" },
    ]);
  });
});
