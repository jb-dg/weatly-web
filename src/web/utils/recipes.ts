import type { MergeableIngredient } from "@/features/shoppingList/mergeIngredients";
import type { Recipe } from "@/features/recipes/types";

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
