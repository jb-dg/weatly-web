// « Depuis la semaine » : recettes liées aux repas de la semaine (déjeuner puis
// dîner, jour après jour). Port de handleGenerateFromWeek de l'app
// (cook-planner/features/shoppingList/hooks/useShoppingListScreenState.ts), avec
// un écart voulu : le rapprochement se fait par `recipeId` (lien explicite du
// planning, comme findMealRecipe), pas par le titre du repas comme le fait
// encore l'app. Une note libre qui porte le titre d'une recette n'ajoute donc
// rien ; une recette présente deux fois est renvoyée deux fois (la fusion
// additionne alors les quantités, comme dans l'app).
import { MEAL_KEYS, findMealRecipe } from "@/features/planner/meals";
import type { Recipe } from "@/features/recipes/types";
import type { DayPlan } from "@/web/types";

export const recipesFromWeek = (days: DayPlan[], recipes: Recipe[]): Recipe[] => {
  const matched: Recipe[] = [];
  for (const day of days) {
    for (const meal of MEAL_KEYS) {
      const recipe = findMealRecipe(day[meal], recipes);
      if (recipe) matched.push(recipe);
    }
  }
  return matched;
};
