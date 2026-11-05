import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { format, getISOWeek, getYear } from "date-fns";
import { fr } from "date-fns/locale";
import { useT } from "@/lib/i18n/useT";
import { FiBookOpen, FiCheck, FiPlus, FiRefreshCw, FiShoppingCart, FiTrash2 } from "react-icons/fi";

import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { unitLabel } from "@/lib/i18n/labels";
import { supabase } from "@/lib/supabase";
import {
  planIngredientMerge,
  type MergeResult,
} from "@/features/shoppingList/mergeIngredients";
import { mapRecipe, type Recipe } from "@/features/recipes/types";
import { SHOPPING_ITEMS_SELECT, SHOPPING_RECIPE_SELECT } from "@/web/constants";
import type { MealKey, ShoppingItem } from "@/web/types";
import { normalizeDays } from "@/web/utils/planner";
import { ingredientsFromRecipe } from "@/web/utils/recipes";
import { mapShoppingItem } from "@/web/utils/shopping";
import { ConfirmModal } from "@/web/components/ConfirmModal";
import { LoadingCard } from "@/web/components/LoadingCard";
import { RecipePickerModal } from "./RecipePickerModal";

export function ShoppingListPage({ session }: { session: Session }) {
  const { t } = useT();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [scope, setScope] = useState<HouseholdScope | null>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [loading, setLoading] = useState(true);
  const [recipesLoading, setRecipesLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [recipePickerOpen, setRecipePickerOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const nextScope = await fetchHouseholdScope(session.user.id);
      setScope(nextScope);
      const { data, error: fetchError } = await supabase
        .from("shopping_list_items")
        .select(SHOPPING_ITEMS_SELECT)
        .eq(nextScope.filterColumn, nextScope.filterValue)
        .order("is_checked", { ascending: true })
        .order("created_at", { ascending: true });
      if (fetchError) throw fetchError;
      setItems((data ?? []).map(mapShoppingItem));
    } catch (loadError) {
      console.error("fetch shopping list items", loadError);
      setError(t("shopping:errors.loadFailed"));
    }
  }, [session.user.id, t]);

  const loadRecipes = useCallback(async () => {
    try {
      const nextScope = await fetchHouseholdScope(session.user.id);
      const { data, error: fetchError } = await supabase
        .from("recipes")
        .select(SHOPPING_RECIPE_SELECT)
        .eq(nextScope.filterColumn, nextScope.filterValue)
        .order("title", { ascending: true });
      if (fetchError) throw fetchError;
      setRecipes((data ?? []).map(mapRecipe));
    } catch (loadError) {
      console.error("fetch recipes for shopping list", loadError);
    }
  }, [session.user.id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRecipesLoading(true);
    Promise.all([load(), loadRecipes()]).finally(() => {
      if (!cancelled) {
        setLoading(false);
        setRecipesLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load, loadRecipes]);

  useEffect(() => {
    if (!scope) return;
    const channelName = `shopping_list_web_${scope.filterColumn}_${scope.filterValue}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shopping_list_items" },
        (payload) => {
          const record = (payload.new ?? payload.old) as Record<string, any> | null;
          if (!record) return;
          if (scope.householdId) {
            if (record.household_id !== scope.householdId) return;
          } else if (record.user_id !== scope.filterValue) {
            return;
          }

          if (payload.eventType === "DELETE") {
            setItems((current) => current.filter((item) => item.id !== record.id));
            return;
          }

          const mapped = mapShoppingItem(record);
          setItems((current) =>
            current.some((item) => item.id === mapped.id)
              ? current.map((item) => (item.id === mapped.id ? mapped : item))
              : [...current, mapped],
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [scope]);

  const sortedItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.isChecked !== b.isChecked) return a.isChecked ? 1 : -1;
        return a.createdAt.localeCompare(b.createdAt);
      }),
    [items],
  );
  const checkedCount = items.filter((item) => item.isChecked).length;

  const addItem = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !scope) return;
    setMessage("");
    setError("");
    try {
      const { data, error: insertError } = await supabase
        .from("shopping_list_items")
        .insert({
          user_id: session.user.id,
          household_id: scope.householdId,
          name: name.trim(),
          quantity: quantity.trim() || null,
          unit: unit.trim() || null,
          source: "manual",
        })
        .select(SHOPPING_ITEMS_SELECT)
        .single();
      if (insertError) throw insertError;
      setItems((current) => [...current, mapShoppingItem(data)]);
      setName("");
      setQuantity("");
      setUnit("");
    } catch (addError) {
      console.error("add manual shopping list item", addError);
      setError(t("shopping:errors.addFailed"));
    }
  };

  const toggle = async (item: ShoppingItem) => {
    const nextChecked = !item.isChecked;
    setItems((current) =>
      current.map((currentItem) =>
        currentItem.id === item.id ? { ...currentItem, isChecked: nextChecked } : currentItem,
      ),
    );
    const { error: updateError } = await supabase
      .from("shopping_list_items")
      .update({ is_checked: nextChecked })
      .eq("id", item.id);
    if (updateError) {
      console.error("toggle shopping list item", updateError);
      setItems((current) =>
        current.map((currentItem) =>
          currentItem.id === item.id ? { ...currentItem, isChecked: item.isChecked } : currentItem,
        ),
      );
      setError(t("shopping:errors.updateFailed"));
    }
  };

  const remove = async (id: string) => {
    const previous = items;
    setItems((current) => current.filter((item) => item.id !== id));
    const { error: deleteError } = await supabase
      .from("shopping_list_items")
      .delete()
      .eq("id", id);
    if (deleteError) {
      console.error("delete shopping list item", deleteError);
      setItems(previous);
      setError(t("shopping:errors.deleteFailed"));
    }
  };

  const requestClearChecked = () => {
    if (!scope || !checkedCount) return;
    setConfirmClearOpen(true);
  };

  const clearChecked = async () => {
    setConfirmClearOpen(false);
    if (!scope || !checkedCount) return;
    const previous = items;
    setItems((current) => current.filter((item) => !item.isChecked));
    const { error: deleteError } = await supabase
      .from("shopping_list_items")
      .delete()
      .eq(scope.filterColumn, scope.filterValue)
      .eq("is_checked", true);
    if (deleteError) {
      console.error("clear checked shopping list items", deleteError);
      setItems(previous);
      setError(t("shopping:errors.clearFailed"));
    }
  };

  const applyMergePlan = async (
    plan: MergeResult<ShoppingItem>,
    source: "recipe" | "planner",
    recipeId: string | null,
  ) => {
    if (!scope) return 0;
    for (const update of plan.updates) {
      const { error: updateError } = await supabase
        .from("shopping_list_items")
        .update({ quantity: update.nextQuantity })
        .eq("id", update.existing.id);
      if (updateError) throw updateError;
    }
    if (plan.inserts.length) {
      const { error: insertError } = await supabase.from("shopping_list_items").insert(
        plan.inserts.map((ingredient) => ({
          household_id: scope.householdId,
          user_id: session.user.id,
          name: ingredient.name,
          quantity: ingredient.quantity,
          unit: ingredient.unit,
          source,
          recipe_id: recipeId,
        })),
      );
      if (insertError) throw insertError;
    }
    await load();
    return plan.updates.length + plan.inserts.length;
  };

  const addIngredientsFromRecipe = async (recipe: Recipe) => {
    const incoming = ingredientsFromRecipe(recipe);
    if (!incoming.length) {
      setMessage(t("shopping:toasts.noIngredients"));
      setRecipePickerOpen(false);
      return;
    }
    try {
      const count = await applyMergePlan(planIngredientMerge(items, incoming), "recipe", recipe.id);
      setRecipePickerOpen(false);
      setMessage(
        count
          ? t("shopping:toasts.ingredientsAdded", { title: recipe.title })
          : t("shopping:toasts.alreadyAll"),
      );
    } catch (mergeError) {
      console.error("add ingredients from recipe", mergeError);
      setError(t("shopping:errors.addIngredientsFailed"));
    }
  };

  const generateFromWeek = async () => {
    if (!scope || generating) return;
    setGenerating(true);
    setMessage("");
    setError("");
    try {
      const referenceDate = new Date();
      const weekNumber = getISOWeek(referenceDate);
      const month = format(referenceDate, "MMMM", { locale: fr });
      const year = getYear(referenceDate);
      const { data, error: weekError } = await supabase
        .from("weekly_menus")
        .select("days")
        .eq(scope.filterColumn, scope.filterValue)
        .eq("year", year)
        .eq("week_number", weekNumber)
        .eq("month", month)
        .limit(1)
        .maybeSingle();
      if (weekError) throw weekError;

      const days = normalizeDays(data?.days);
      const recipesByTitle = new Map<string, Recipe>();
      recipes.forEach((recipe) => {
        const key = recipe.title.trim().toLowerCase();
        if (key && !recipesByTitle.has(key)) recipesByTitle.set(key, recipe);
      });
      const matchedRecipes = days.flatMap((day) =>
        (["lunch", "dinner"] as MealKey[])
          .map((meal) => recipesByTitle.get(day[meal].recipe.trim().toLowerCase()))
          .filter((recipe): recipe is Recipe => !!recipe),
      );

      if (!matchedRecipes.length) {
        setMessage(t("web:shopping.noMatchingRecipes"));
        return;
      }

      const incoming = matchedRecipes.flatMap(ingredientsFromRecipe);
      const count = await applyMergePlan(planIngredientMerge(items, incoming), "planner", null);
      setMessage(
        count
          ? t("shopping:toasts.addedFromWeek", { count })
          : t("shopping:toasts.alreadyAll"),
      );
    } catch (generateError) {
      console.error("generate shopping list from week", generateError);
      setError(t("shopping:errors.generateFailed"));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <section className="page-stack narrow">
      <header className="section-header">
        <div>
          <p className="kicker">{t("web:shopping.kicker")}</p>
          <h1>{t("common:tabs.shopping")}</h1>
          <p className="shopping-subtitle">
            {items.length
              ? t("shopping:summary", {
                  items: t("shopping:itemsCount", { count: items.length }),
                  checked: t("shopping:checkedCount", { count: checkedCount }),
                })
              : t("shopping:emptySubtitle")}
          </p>
        </div>
        <div className="section-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={generateFromWeek}
            disabled={generating}
            title={t("shopping:fromWeekLabel")}
          >
            <FiRefreshCw aria-hidden="true" /> {generating ? t("shopping:generating") : t("shopping:fromWeek")}
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={() => setRecipePickerOpen(true)}
            title={t("shopping:fromRecipeLabel")}
          >
            <FiBookOpen aria-hidden="true" /> {t("shopping:fromRecipe")}
          </button>
        </div>
      </header>
      <form className="add-bar" onSubmit={addItem}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("shopping:addBar.namePlaceholder")}
          aria-label={t("shopping:addBar.namePlaceholder")}
        />
        <input
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          placeholder={t("shopping:addBar.quantityPlaceholder")}
          aria-label={t("recipes:editor.quantity")}
        />
        <input
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          placeholder={t("shopping:addBar.unitPlaceholder")}
          aria-label={t("shopping:addBar.unitPlaceholder")}
        />
        <button className="primary-button compact" type="submit">
          <FiPlus aria-hidden="true" /> {t("shopping:addBar.add")}
        </button>
      </form>
      {error ? <p className="form-message">{error}</p> : null}
      {message ? <p className="status-line">{message}</p> : null}
      {loading ? <LoadingCard /> : null}
      <div className="shopping-list">
        {!loading && !sortedItems.length ? (
          <article className="soft-panel empty-recipes">
            <FiShoppingCart />
            <div>
              <h2>{t("shopping:emptyTitle")}</h2>
              <p>{t("shopping:emptyText")}</p>
            </div>
          </article>
        ) : null}
        {sortedItems.map((item) => (
          <article className={`shopping-row ${item.isChecked ? "is-checked" : ""}`} key={item.id}>
            <button
              type="button"
              className="check-button"
              onClick={() => toggle(item)}
              aria-pressed={item.isChecked}
              aria-label={t("shopping:row.check", { name: item.name })}
            >
              {item.isChecked ? <FiCheck /> : null}
            </button>
            <div>
              <strong>{item.name}</strong>
              <span>
                {[item.quantity, item.unit ? unitLabel(t, item.unit) : null].filter(Boolean).join(" ") ||
                  t("web:shopping.toMeasure")}
              </span>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => remove(item.id)}
              aria-label={t("shopping:row.delete", { name: item.name })}
            >
              <FiTrash2 aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>
      {checkedCount > 0 ? (
        <button className="secondary-button clear-checked-button" type="button" onClick={requestClearChecked}>
          {t("shopping:clearChecked")}
        </button>
      ) : null}
      {recipePickerOpen ? (
        <RecipePickerModal
          recipes={recipes}
          loading={recipesLoading}
          onClose={() => setRecipePickerOpen(false)}
          onSelectRecipe={addIngredientsFromRecipe}
        />
      ) : null}
      {confirmClearOpen ? (
        <ConfirmModal
          title={t("shopping:clearConfirm.title")}
          message={t("shopping:clearConfirm.message")}
          confirmLabel={t("shopping:clearConfirm.confirm")}
          danger
          onConfirm={clearChecked}
          onCancel={() => setConfirmClearOpen(false)}
        />
      ) : null}
    </section>
  );
}
