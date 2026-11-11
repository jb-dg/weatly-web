// Recherche et filtres de la liste de recettes, portés de l'app
// (RecipeBooksList.tsx : filtres + recherche ; [bookId].tsx et
// AddRecipesToBookModal.tsx : recherche par titre). Fonctions pures.
import type { Difficulty, Recipe } from "./types";

export type RecipeFilter = "all" | Difficulty | "quick" | "favorites";

export const RECIPE_FILTERS: RecipeFilter[] = ["all", "Facile", "Moyen", "Expert", "quick", "favorites"];

// Lecture au mieux d'une durée en texte libre (« 30 min », « 1h », « 45 ») : sert
// seulement au filtre « Rapide » ; un échec exclut la recette du filtre sans erreur.
export const parseMinutes = (duration: string): number | null => {
  const trimmed = duration.trim().toLowerCase();
  if (!trimmed) return null;
  const hourMatch = trimmed.match(/(\d+)\s*h/);
  if (hourMatch) return parseInt(hourMatch[1], 10) * 60;
  const numberMatch = trimmed.match(/\d+/);
  return numberMatch ? parseInt(numberMatch[0], 10) : null;
};

/** Recherche par titre, sans tenir compte de la casse ; vide = tout. */
export const searchByTitle = (recipes: Recipe[], query: string): Recipe[] => {
  const q = query.trim().toLowerCase();
  if (!q) return recipes;
  return recipes.filter((recipe) => recipe.title.toLowerCase().includes(q));
};

/** Recherche par titre + filtre (Tous, difficulté, Rapide < 20 min, Favoris). */
export const filterRecipes = (recipes: Recipe[], query: string, filter: RecipeFilter): Recipe[] =>
  searchByTitle(recipes, query).filter((recipe) => {
    if (filter === "all") return true;
    if (filter === "quick") {
      const minutes = parseMinutes(recipe.duration);
      return minutes !== null && minutes < 20;
    }
    if (filter === "favorites") return recipe.isFavorite;
    return recipe.difficulty === filter;
  });
