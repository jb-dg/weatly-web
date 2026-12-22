import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import type { Recipe } from "@/features/recipes/types";
import type { HouseholdScope } from "@/lib/households";
import i18n from "@/lib/i18n";

import * as api from "../api";
import {
  beginToggleWrite,
  createEchoes,
  endToggleWrite,
  expectToggle,
  forgetToggle,
  keepLocalChecked,
  markDeleted,
  reloadMark,
  unmarkDeleted,
} from "../echo";
import { planIngredientMerge } from "../mergeIngredients";
import { ingredientsFromRecipe, type ShoppingListItem } from "../types";
import { useShoppingListRealtime } from "./useShoppingListRealtime";

const TOAST_MS = 3000;

export type ShoppingToast = { id: number; message: string; tone: "info" | "success" | "error" };

/**
 * État et actions de l'écran des courses (useShoppingListScreenState.ts de
 * l'app) : chargement, ajout, bascule, suppression, « vider les cochés », ajout
 * des ingrédients d'une recette, génération depuis la semaine, temps réel.
 * Les messages sont ceux de `shopping:*`.
 */
export const useShoppingList = (session: Session) => {
  const userId = session.user.id;

  const [scope, setScope] = useState<HouseholdScope | null>(null);
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [recipesLoading, setRecipesLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ShoppingToast | null>(null);

  const echoesRef = useRef(createEchoes());
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const scopeRef = useRef(scope);
  useEffect(() => {
    scopeRef.current = scope;
  }, [scope]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastSeq = useRef(0);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );
  const showToast = useCallback((message: string, tone: ShoppingToast["tone"]) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastSeq.current += 1;
    setToast({ id: toastSeq.current, message, tone });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const fetchItems = useCallback(async () => {
    setError(null);
    const mark = reloadMark(echoesRef.current);
    try {
      const next = await api.fetchShoppingList(userId);
      // Même objet tant que rien ne change : le canal temps réel n'est pas recréé à chaque rechargement.
      setScope((prev) =>
        prev &&
        prev.householdId === next.scope.householdId &&
        prev.filterColumn === next.scope.filterColumn &&
        prev.filterValue === next.scope.filterValue
          ? prev
          : next.scope,
      );
      // La réponse a pu être lue avant une bascule rapide : la case locale d'une ligne
      // dont l'écriture est en cours (ou récente) l'emporte sur celle du rechargement.
      setItems((prev) =>
        next.items.map((item) => {
          if (!keepLocalChecked(echoesRef.current, item.id, mark)) return item;
          const local = prev.find((candidate) => candidate.id === item.id);
          return local ? { ...item, isChecked: local.isChecked } : item;
        }),
      );
    } catch (err) {
      console.error("fetch shopping list items", err);
      setError(i18n.t("shopping:errors.loadFailed"));
    }
  }, [userId]);

  const loadRecipes = useCallback(async () => {
    try {
      setRecipes(await api.fetchRecipesForPicker(userId));
    } catch (err) {
      console.error("fetch recipes for shopping list", err);
    }
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRecipesLoading(true);
    void Promise.all([fetchItems(), loadRecipes()]).finally(() => {
      if (!cancelled) {
        setLoading(false);
        setRecipesLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchItems, loadRecipes]);

  // Retour sur l'onglet : une recette a pu être créée ou modifiée dans « Recettes ».
  useEffect(() => {
    const onWake = () => {
      if (document.visibilityState !== "hidden") void loadRecipes();
    };
    document.addEventListener("visibilitychange", onWake);
    return () => document.removeEventListener("visibilitychange", onWake);
  }, [loadRecipes]);

  useShoppingListRealtime(session, scope, setItems, fetchItems, echoesRef);

  // Non cochés d'abord, puis par ancienneté (comme l'app).
  const sortedItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.isChecked !== b.isChecked) return a.isChecked ? 1 : -1;
        return a.createdAt.localeCompare(b.createdAt);
      }),
    [items],
  );
  const checkedCount = useMemo(() => items.filter((item) => item.isChecked).length, [items]);

  const addManualItem = useCallback(
    async (name: string, quantity: string, unit: string, category: string): Promise<boolean> => {
      const current = scopeRef.current;
      if (!name.trim() || !current) return false;
      try {
        const created = await api.insertManualItem(current, userId, { name, quantity, unit, category });
        // L'événement temps réel a pu arriver avant la réponse : jamais de doublon.
        setItems((prev) => (prev.some((item) => item.id === created.id) ? prev : [...prev, created]));
        return true;
      } catch (err) {
        console.error("add manual shopping list item", err);
        showToast(i18n.t("shopping:errors.addFailed"), "error");
        return false;
      }
    },
    [userId, showToast],
  );

  const toggleChecked = useCallback(
    async (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      if (!target) return;
      const nextChecked = !target.isChecked;
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, isChecked: nextChecked } : item)));
      expectToggle(echoesRef.current, id, nextChecked);
      beginToggleWrite(echoesRef.current, id);
      try {
        await api.updateChecked(id, nextChecked);
      } catch (err) {
        console.error("toggle shopping list item", err);
        forgetToggle(echoesRef.current, id, nextChecked);
        setItems((prev) => prev.map((item) => (item.id === id ? { ...item, isChecked: target.isChecked } : item)));
        showToast(i18n.t("shopping:errors.updateFailed"), "error");
      } finally {
        endToggleWrite(echoesRef.current, id);
      }
    },
    [showToast],
  );

  const deleteItem = useCallback(
    async (id: string) => {
      const previous = itemsRef.current;
      markDeleted(echoesRef.current, [id]);
      setItems((prev) => prev.filter((item) => item.id !== id));
      try {
        await api.deleteItem(id);
      } catch (err) {
        console.error("delete shopping list item", err);
        unmarkDeleted(echoesRef.current, [id]);
        setItems(previous);
        showToast(i18n.t("shopping:errors.deleteFailed"), "error");
      }
    },
    [showToast],
  );

  /** La confirmation (« Vider les articles cochés ? ») est demandée par l'écran. */
  const clearCheckedItems = useCallback(async () => {
    const current = scopeRef.current;
    if (!current) return;
    const previous = itemsRef.current;
    const ids = previous.filter((item) => item.isChecked).map((item) => item.id);
    markDeleted(echoesRef.current, ids);
    setItems((prev) => prev.filter((item) => !item.isChecked));
    try {
      await api.deleteCheckedItems(current);
    } catch (err) {
      console.error("clear checked shopping list items", err);
      unmarkDeleted(echoesRef.current, ids);
      setItems(previous);
      showToast(i18n.t("shopping:errors.clearFailed"), "error");
    }
  }, [showToast]);

  const applyPlan = useCallback(
    async (incoming: ReturnType<typeof ingredientsFromRecipe>, source: "recipe" | "planner", recipeId: string | null) => {
      const current = scopeRef.current;
      if (!current) return 0;
      const plan = planIngredientMerge(itemsRef.current, incoming);
      const count = await api.applyMergePlan(current, userId, plan, source, recipeId);
      await fetchItems();
      return count;
    },
    [userId, fetchItems],
  );

  /** Vrai si la fenêtre du sélecteur peut se fermer. */
  const addIngredientsFromRecipe = useCallback(
    async (recipe: Recipe): Promise<boolean> => {
      const incoming = ingredientsFromRecipe(recipe);
      if (!incoming.length) {
        showToast(i18n.t("shopping:toasts.noIngredients"), "info");
        return true;
      }
      try {
        await applyPlan(incoming, "recipe", recipe.id);
        showToast(i18n.t("shopping:toasts.ingredientsAdded", { title: recipe.title }), "success");
        return true;
      } catch (err) {
        console.error("add ingredients from recipe", err);
        showToast(i18n.t("shopping:errors.addIngredientsFailed"), "error");
        return false;
      }
    },
    [applyPlan, showToast],
  );

  const generateFromWeek = useCallback(async () => {
    if (!scopeRef.current || generating) return;
    setGenerating(true);
    try {
      const matched = await api.fetchWeekRecipes(userId, recipes);
      if (!matched.length) {
        showToast(i18n.t("shopping:toasts.noLinkedMeals"), "info");
        return;
      }
      const count = await applyPlan(matched.flatMap(ingredientsFromRecipe), "planner", null);
      if (!count) showToast(i18n.t("shopping:toasts.alreadyAll"), "info");
      else showToast(i18n.t("shopping:toasts.addedFromWeek", { count }), "success");
    } catch (err) {
      console.error("generate shopping list from week", err);
      showToast(i18n.t("shopping:errors.generateFailed"), "error");
    } finally {
      setGenerating(false);
    }
  }, [generating, userId, recipes, applyPlan, showToast]);

  return {
    loading,
    recipesLoading,
    generating,
    error,
    retry: fetchItems,
    items: sortedItems,
    checkedCount,
    recipes,
    toast,
    addManualItem,
    toggleChecked,
    deleteItem,
    clearCheckedItems,
    addIngredientsFromRecipe,
    generateFromWeek,
  };
};
