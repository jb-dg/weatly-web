import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { differenceInCalendarDays, startOfDay, startOfWeek } from "date-fns";

import { usePlannerData } from "@/features/planner/hooks/usePlannerData";
import { nextMissingSlot, weekProgress } from "@/features/planner/meals";
import { mapRecipe, type Recipe } from "@/features/recipes/types";
import { fetchHouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";
import { RECIPE_SELECT } from "@/web/constants";

const RECENT_RECIPES_LIMIT = 10;

/**
 * Données de l'accueil (useHomeScreenState.ts de l'app), en lecture seule : la
 * semaine en cours, le nombre d'articles restant à acheter et les recettes
 * récentes. Tout est rechargé au retour sur l'onglet, et le jour suit l'horloge.
 */
export function useHomeData(session: Session) {
  const userId = session.user.id;

  // Début du jour (ms) : une primitive garde les chargements stables tant que le jour ne change pas.
  const [dayStamp, setDayStamp] = useState(() => startOfDay(new Date()).getTime());
  const weekStart = useMemo(() => startOfWeek(new Date(dayStamp), { weekStartsOn: 1 }), [dayStamp]);
  const todayIndex = Math.min(6, Math.max(0, differenceInCalendarDays(new Date(dayStamp), weekStart)));

  const planner = usePlannerData(session, weekStart);
  const { days, status, refresh } = planner;

  const [shoppingRemaining, setShoppingRemaining] = useState(0);
  const [shoppingLoading, setShoppingLoading] = useState(true);
  const [recentRecipes, setRecentRecipes] = useState<Recipe[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(true);

  const loadShopping = useCallback(async () => {
    try {
      const scope = await fetchHouseholdScope(userId);
      const { count, error } = await supabase
        .from("shopping_list_items")
        .select("id", { count: "exact", head: true })
        .eq(scope.filterColumn, scope.filterValue)
        .eq("is_checked", false);
      if (error) throw error;
      setShoppingRemaining(count ?? 0);
    } catch (error) {
      console.error("home fetch shopping remaining", error);
    } finally {
      setShoppingLoading(false);
    }
  }, [userId]);

  const loadRecipes = useCallback(async () => {
    try {
      const scope = await fetchHouseholdScope(userId);
      const { data, error } = await supabase
        .from("recipes")
        .select(RECIPE_SELECT)
        .eq(scope.filterColumn, scope.filterValue)
        .order("created_at", { ascending: false })
        .limit(RECENT_RECIPES_LIMIT);
      if (error) throw error;
      setRecentRecipes((data ?? []).map(mapRecipe));
    } catch (error) {
      console.error("home fetch recent recipes", error);
    } finally {
      setRecipesLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadShopping();
    void loadRecipes();
  }, [loadShopping, loadRecipes]);

  // Retour sur l'onglet : le jour a pu changer et les données ont pu évoluer ailleurs.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);
  useEffect(() => {
    const onWake = () => {
      if (document.visibilityState === "hidden") return;
      setDayStamp(startOfDay(new Date()).getTime());
      void refreshRef.current(() => true);
      void loadShopping();
      void loadRecipes();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [loadShopping, loadRecipes]);

  const progress = useMemo(() => weekProgress(days), [days]);
  const missingMeals = Math.max(progress.total - progress.filled, 0);
  const missing = useMemo(() => nextMissingSlot(days, todayIndex), [days, todayIndex]);

  return {
    weekStart,
    todayIndex,
    today: days[todayIndex],
    weekLoading: status === "loading",
    weekError: status === "error",
    retryWeek: planner.retry,
    progress,
    missingMeals,
    nextMissing: status === "ready" ? missing : null,
    shoppingRemaining,
    shoppingLoading,
    recentRecipes,
    recipesLoading,
  };
}
