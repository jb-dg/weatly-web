// Lecture et écriture de la table `recipes`, portées de l'app :
// useRecipeBooksScreenState.ts (liste, favoris), app/(tabs)/recipes/[id].tsx
// (lecture d'une recette, modification, suppression) et create.tsx (insertion).
// Mêmes requêtes, mêmes repli sur une base sans les colonnes récentes (42703 =
// colonne absente : `is_favorite`, puis `image_urls` / `cover_image_url` / `book_id`).
import type { HouseholdScope } from "@/lib/households";
import { deleteRecipeWithMedia } from "@/lib/recipeMedia";
import { supabase } from "@/lib/supabase";

import { mapRecipe, type Recipe, type RecipeInput } from "./types";

type RecipeRow = Parameters<typeof mapRecipe>[0];

const COLUMN_MISSING = "42703";

const RECIPE_SELECT_WITH_FAVORITE =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,image_urls,cover_image_url,book_id,is_favorite";
const RECIPE_SELECT_WITH_IMAGES =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,image_urls,cover_image_url,book_id";
const RECIPE_SELECT_BASIC =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url";

const RECIPE_DETAIL_SELECT_WITH_IMAGES =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,image_urls,cover_image_url,user_id,household_id,book_id,is_favorite";
const RECIPE_DETAIL_SELECT_NO_FAVORITE =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,image_urls,cover_image_url,user_id,household_id,book_id";
const RECIPE_DETAIL_SELECT_BASIC =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,user_id,household_id";

/** Recettes du foyer (ou de l'utilisateur seul), les plus récentes d'abord. */
export const fetchRecipes = async (scope: HouseholdScope): Promise<Recipe[]> => {
  const query = (select: string) =>
    supabase
      .from("recipes")
      .select(select)
      .eq(scope.filterColumn, scope.filterValue)
      .order("created_at", { ascending: false });

  // is_favorite vient d'une migration plus récente que le reste du select.
  let { data, error } = await query(RECIPE_SELECT_WITH_FAVORITE);
  if (error?.code === COLUMN_MISSING) {
    ({ data, error } = await query(RECIPE_SELECT_WITH_IMAGES));
  }
  if (error?.code === COLUMN_MISSING) {
    ({ data, error } = await query(RECIPE_SELECT_BASIC));
  }
  if (error) throw error;
  return ((data ?? []) as unknown as RecipeRow[]).map(mapRecipe);
};

export class RecipeNotFoundError extends Error {
  constructor() {
    super("recipe-not-found");
    this.name = "RecipeNotFoundError";
  }
}

type RecipeDetailRow = RecipeRow & { user_id?: string | null; household_id?: string | null };

/**
 * Une recette par son identifiant (URL /recipes/:id). Introuvable, ou ni à
 * l'utilisateur ni à son foyer : RecipeNotFoundError (« Recette introuvable. »).
 */
export const fetchRecipe = async (
  id: string,
  userId: string,
  scope: HouseholdScope,
): Promise<Recipe> => {
  const query = (select: string) => supabase.from("recipes").select(select).eq("id", id).maybeSingle();

  let { data, error } = await query(RECIPE_DETAIL_SELECT_WITH_IMAGES);
  if (error?.code === COLUMN_MISSING) {
    ({ data, error } = await query(RECIPE_DETAIL_SELECT_NO_FAVORITE));
  }
  if (error?.code === COLUMN_MISSING) {
    ({ data, error } = await query(RECIPE_DETAIL_SELECT_BASIC));
  }
  if (error) throw error;

  const row = data as unknown as RecipeDetailRow | null;
  const belongsToOwner = row?.user_id === userId;
  const belongsToHousehold = !!scope.householdId && row?.household_id === scope.householdId;
  if (!row || (!belongsToOwner && !belongsToHousehold)) throw new RecipeNotFoundError();
  return mapRecipe(row);
};

/**
 * Enregistre une nouvelle recette, dans son livre (`book_id`) en une seule
 * écriture, comme l'app ; sur une base sans les colonnes d'images / de livre,
 * réécrit sans elles.
 */
export const insertRecipe = async ({
  userId,
  scope,
  input,
  bookId,
}: {
  userId: string;
  scope: HouseholdScope;
  input: RecipeInput;
  /** null = livre du foyer (pas de ligne `recipe_books`). */
  bookId: string | null;
}): Promise<string | null> => {
  const basePayload = {
    user_id: userId,
    household_id: scope.householdId,
    title: input.title,
    duration: input.duration,
    description: input.description,
    servings: input.servings,
    difficulty: input.difficulty,
    ingredients: input.ingredients,
    steps: input.steps,
    source_url: input.source_url,
  };

  let { data, error } = await supabase
    .from("recipes")
    .insert({
      ...basePayload,
      image_urls: input.image_urls,
      cover_image_url: input.cover_image_url,
      book_id: bookId,
    })
    .select("id")
    .single();

  if (error?.code === COLUMN_MISSING) {
    ({ data, error } = await supabase.from("recipes").insert(basePayload).select("id").single());
  }
  if (error) throw error;
  return data?.id ? String(data.id) : null;
};

/** Met à jour une recette (limitée à l'utilisateur ou à son foyer, comme l'app). */
export const updateRecipe = async ({
  id,
  userId,
  scope,
  input,
}: {
  id: string;
  userId: string;
  scope: HouseholdScope;
  input: RecipeInput;
}): Promise<void> => {
  const column = scope.householdId ? "household_id" : "user_id";
  const value = scope.householdId ?? userId;
  const basePayload = {
    title: input.title,
    duration: input.duration,
    description: input.description,
    servings: input.servings,
    difficulty: input.difficulty,
    ingredients: input.ingredients,
    steps: input.steps,
    source_url: input.source_url,
  };

  let { error } = await supabase
    .from("recipes")
    .update({ ...basePayload, image_urls: input.image_urls, cover_image_url: input.cover_image_url })
    .eq("id", id)
    .eq(column, value);

  if (error?.code === COLUMN_MISSING) {
    ({ error } = await supabase.from("recipes").update(basePayload).eq("id", id).eq(column, value));
  }
  if (error) throw error;
};

/**
 * Supprime une recette (limitée à l'utilisateur ou à son foyer, comme l'app) via
 * l'edge function `recipe-media`, qui retire aussi ses photos du stockage. Repli
 * sur la suppression directe de la ligne si la fonction n'est pas déployée (404).
 */
export const deleteRecipe = async ({
  id,
  userId,
  scope,
}: {
  id: string;
  userId: string;
  scope: HouseholdScope;
}): Promise<void> => {
  if (await deleteRecipeWithMedia(id)) return;
  const column = scope.householdId ? "household_id" : "user_id";
  const value = scope.householdId ?? userId;
  const { error } = await supabase.from("recipes").delete().eq("id", id).eq(column, value);
  if (error) throw error;
};

/** Favori : l'appelant met à jour son état tout de suite et annule si l'écriture échoue. */
export const setRecipeFavorite = async (id: string, isFavorite: boolean): Promise<void> => {
  const { error } = await supabase.from("recipes").update({ is_favorite: isFavorite }).eq("id", id);
  if (error) throw error;
};
