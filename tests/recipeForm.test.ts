import { describe, expect, it } from "vitest";

import { formToRecipeInput, getFormMissingKeys } from "@/features/recipes/form";
import { createEmptyFormState, type RecipeFormState } from "@/features/recipes/types";

const filled = (): RecipeFormState => ({
  ...createEmptyFormState(),
  title: "  Soupe ",
  ingredients: [{ id: "1", name: " Poireau ", quantity: " 2 ", unit: "kg" }],
  steps: [{ id: "1", order: 5, text: " Cuire " }],
});

describe("formulaire de modification", () => {
  it("liste ce qui manque dans l'ordre des onglets", () => {
    expect(getFormMissingKeys(createEmptyFormState())).toEqual(["title", "ingredient", "step"]);
    expect(getFormMissingKeys({ ...createEmptyFormState(), servings: "0" })).toContain("servings");
  });

  it("exige un ingrédient avec nom ET quantité (plus strict que l'assistant d'ajout)", () => {
    const form = filled();
    form.ingredients = [{ id: "1", name: "Poireau", quantity: "", unit: "pièce" }];
    expect(getFormMissingKeys(form)).toEqual(["ingredient"]);
  });

  it("prêt à enregistrer quand tout est rempli", () => {
    expect(getFormMissingKeys(filled())).toEqual([]);
  });

  it("construit la charge utile : texte nettoyé, étapes renumérotées, couverture par défaut", () => {
    const input = formToRecipeInput({ ...filled(), imageUrls: ["u1", "u2"], sourceUrl: " " });
    expect(input).toMatchObject({
      title: "Soupe",
      servings: 2,
      source_url: null,
      image_urls: ["u1", "u2"],
      cover_image_url: "u1",
    });
    expect(input.ingredients).toEqual([{ id: "1", name: "Poireau", quantity: "2", unit: "kg" }]);
    expect(input.steps).toEqual([{ id: "1", order: 1, text: "Cuire" }]);
  });
});
