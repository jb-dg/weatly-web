import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { mapRecipe, type Recipe } from "@/features/recipes/types";
import { fetchHouseholdScope } from "@/lib/households";
import { useT } from "@/lib/i18n/useT";
import { supabase } from "@/lib/supabase";

/**
 * Recettes du foyer pour le sélecteur et les cartes (port de useRecipes.ts de
 * l'app). Rechargées au retour sur l'onglet : une recette créée ou modifiée
 * dans « Recettes » doit apparaître sans recharger la page.
 */
export const useRecipes = (session: Session | null) => {
  const { t } = useT();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [recipesError, setRecipesError] = useState<string | null>(null);
  const userId = session?.user.id ?? null;

  const loadRecipes = useCallback(async () => {
    if (!userId) {
      setRecipes([]);
      setRecipesError(null);
      setRecipesLoading(false);
      return;
    }
    setRecipesLoading(true);
    setRecipesError(null);
    try {
      const scope = await fetchHouseholdScope(userId);
      const { data, error } = await supabase
        .from("recipes")
        // Lignes complètes : la vignette et la recette (ingrédients, étapes) viennent de là.
        .select("*")
        .eq(scope.filterColumn, scope.filterValue)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRecipes((data ?? []).map(mapRecipe));
    } catch (error) {
      console.error("fetch recipes planner", error);
      setRecipesError(t("planner:errors.recipesLoadFailed"));
    } finally {
      setRecipesLoading(false);
    }
  }, [userId, t]);

  useEffect(() => {
    void loadRecipes();
  }, [loadRecipes]);

  useEffect(() => {
    const onWake = () => {
      if (document.visibilityState !== "hidden") void loadRecipes();
    };
    document.addEventListener("visibilitychange", onWake);
    return () => document.removeEventListener("visibilitychange", onWake);
  }, [loadRecipes]);

  return { recipes, recipesLoading, recipesError, refreshRecipes: loadRecipes };
};
