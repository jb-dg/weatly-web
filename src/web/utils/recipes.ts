import type { MergeableIngredient } from "@/features/shoppingList/mergeIngredients";
import type { Ingredient, Recipe, RecipeDraft, RecipeStep } from "@/web/types";

export const emptyDraft: RecipeDraft = {
  title: "",
  duration: "",
  difficulty: "Facile",
  servings: "4",
  description: "",
  ingredientsText: "",
  stepsText: "",
  sourceUrl: "",
};

export const parseIngredients = (value: string): Ingredient[] =>
  value
    .split(/\r?\n/)
    .map((line, index) => {
      const [quantity = "", name = ""] = line.split(" - ");
      return {
        id: String(Date.now() + index),
        quantity: name ? quantity.trim() : "",
        name: (name || quantity).trim(),
        unit: "unité",
      };
    })
    .filter((item) => item.name);

export const parseSteps = (value: string): RecipeStep[] =>
  value
    .split(/\r?\n/)
    .map((text, index) => ({
      id: String(Date.now() + index),
      order: index + 1,
      text: text.replace(/^\s*\d+[.)]\s*/, "").trim(),
    }))
    .filter((step) => step.text);

export const mapRecipe = (row: Record<string, any>): Recipe => ({
  id: String(row.id),
  title: row.title ?? "Recette",
  duration: row.duration ?? "",
  difficulty: row.difficulty ?? "Facile",
  servings: Number(row.servings ?? 4),
  description: row.description ?? "",
  ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
  steps: Array.isArray(row.steps) ? row.steps : [],
  source_url: row.source_url ?? null,
  cover_image_url: row.cover_image_url ?? null,
});

export const ingredientsFromRecipe = (
  recipe: Pick<Recipe, "ingredients">,
): MergeableIngredient[] =>
  recipe.ingredients
    .map((ingredient) => ({
      name: ingredient.name.trim(),
      quantity: ingredient.quantity?.trim() || null,
      unit: ingredient.unit?.trim() || null,
    }))
    .filter((ingredient) => ingredient.name);
