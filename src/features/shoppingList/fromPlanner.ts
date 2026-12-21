// « Ajouter les ingrédients aux courses » depuis le Planning : même chaîne que
// « Depuis la semaine » de l'écran Courses (recettes liées → ingrédients →
// fusion avec la liste), mais sur la semaine affichée, sans passer par l'écran.
import { planIngredientMerge } from "./mergeIngredients";
import { applyMergePlan, fetchRecipesForPicker, fetchShoppingList } from "./api";
import { recipesFromWeek } from "./fromWeek";
import { ingredientsFromRecipe } from "./types";
import type { DayPlan } from "@/web/types";

export type AddWeekResult = { status: "none" } | { status: "already" } | { status: "added"; count: number };

export const addWeekToShoppingList = async (userId: string, days: DayPlan[]): Promise<AddWeekResult> => {
  const recipes = await fetchRecipesForPicker(userId);
  const matched = recipesFromWeek(days, recipes);
  if (!matched.length) return { status: "none" };
  const { scope, items } = await fetchShoppingList(userId);
  const plan = planIngredientMerge(items, matched.flatMap(ingredientsFromRecipe));
  const count = await applyMergePlan(scope, userId, plan, "planner", null);
  return count ? { status: "added", count } : { status: "already" };
};
