// Lecture et écriture de `shopping_list_items` et des recettes du sélecteur,
// portées de useShoppingListScreenState.ts de l'app (cook-planner/features/
// shoppingList/hooks). Mêmes requêtes, mêmes colonnes, même charge utile
// (dont `category`). Aucun changement de schéma.
import { getISOWeek, getYear } from "date-fns";

import { fetchWeekDays } from "@/features/planner/api";
import { mapRecipe, type Recipe } from "@/features/recipes/types";
import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";
import type { DayPlan } from "@/web/types";

import { categorizeItem } from "./categorizeItem";
import type { MergeResult } from "./mergeIngredients";
import {
  mapShoppingListItem,
  type ShoppingListItem,
  type ShoppingListItemRow,
} from "./types";
import { recipesFromWeek } from "./fromWeek";

export const ITEMS_SELECT =
  "id,name,quantity,unit,is_checked,source,recipe_id,created_at,category";
export const RECIPE_SELECT_FOR_PICKER =
  "id,title,duration,difficulty,servings,description,ingredients";

/** Foyer (ou utilisateur seul) et lignes de la liste, cochés en dernier puis par ancienneté. */
export const fetchShoppingList = async (
  userId: string,
): Promise<{ scope: HouseholdScope; items: ShoppingListItem[] }> => {
  const scope = await fetchHouseholdScope(userId);
  const { data, error } = await supabase
    .from("shopping_list_items")
    .select(ITEMS_SELECT)
    .eq(scope.filterColumn, scope.filterValue)
    .order("is_checked", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return { scope, items: ((data ?? []) as ShoppingListItemRow[]).map(mapShoppingListItem) };
};

export const fetchRecipesForPicker = async (userId: string): Promise<Recipe[]> => {
  const scope = await fetchHouseholdScope(userId);
  const { data, error } = await supabase
    .from("recipes")
    .select(RECIPE_SELECT_FOR_PICKER)
    .eq(scope.filterColumn, scope.filterValue)
    .order("title", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapRecipe);
};

/** Ajout à la main : le rayon est celui choisi dans la barre d'ajout (deviné du nom par défaut). */
export const insertManualItem = async (
  scope: HouseholdScope,
  userId: string,
  input: { name: string; quantity: string; unit: string; category: string },
): Promise<ShoppingListItem> => {
  const { data, error } = await supabase
    .from("shopping_list_items")
    .insert({
      household_id: scope.householdId,
      user_id: userId,
      name: input.name.trim(),
      quantity: input.quantity.trim() || null,
      unit: input.unit.trim() || null,
      source: "manual",
      category: input.category,
    })
    .select(ITEMS_SELECT)
    .single();
  if (error) throw error;
  return mapShoppingListItem(data as ShoppingListItemRow);
};

export const updateChecked = async (id: string, isChecked: boolean) => {
  const { error } = await supabase.from("shopping_list_items").update({ is_checked: isChecked }).eq("id", id);
  if (error) throw error;
};

export const deleteItem = async (id: string) => {
  const { error } = await supabase.from("shopping_list_items").delete().eq("id", id);
  if (error) throw error;
};

export const deleteCheckedItems = async (scope: HouseholdScope) => {
  const { error } = await supabase
    .from("shopping_list_items")
    .delete()
    .eq(scope.filterColumn, scope.filterValue)
    .eq("is_checked", true);
  if (error) throw error;
};

/**
 * Applique un plan de fusion : met à jour les quantités des lignes existantes,
 * puis insère les nouvelles (rayon deviné du nom : pas de sélecteur dans ce flux,
 * comme dans l'app). Renvoie le nombre de lignes touchées.
 */
export const applyMergePlan = async (
  scope: HouseholdScope,
  userId: string,
  plan: MergeResult<ShoppingListItem>,
  source: "recipe" | "planner",
  recipeId: string | null,
): Promise<number> => {
  for (const update of plan.updates) {
    const { error } = await supabase
      .from("shopping_list_items")
      .update({ quantity: update.nextQuantity })
      .eq("id", update.existing.id);
    if (error) throw error;
  }

  if (plan.inserts.length) {
    const { error } = await supabase.from("shopping_list_items").insert(
      plan.inserts.map((ingredient) => ({
        household_id: scope.householdId,
        user_id: userId,
        name: ingredient.name,
        quantity: ingredient.quantity,
        unit: ingredient.unit,
        source,
        recipe_id: recipeId,
        category: categorizeItem(ingredient.name),
      })),
    );
    if (error) throw error;
  }

  return plan.updates.length + plan.inserts.length;
};

/**
 * Recettes liées à la semaine en cours (celle d'aujourd'hui, année et semaine
 * ISO comme l'app et le planning web ; aucun filtre sur le mois).
 */
export const fetchWeekRecipes = async (
  userId: string,
  recipes: Recipe[],
  today: Date = new Date(),
): Promise<Recipe[]> => {
  const days: DayPlan[] = await fetchWeekDays(userId, getYear(today), getISOWeek(today));
  return recipesFromWeek(days, recipes);
};
