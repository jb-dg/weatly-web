import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = { table: string; op: string; payload?: unknown; filters: Record<string, unknown>; select?: string };
const calls: Call[] = [];
let responses: Array<{ data?: unknown; error?: { code?: string } | null }> = [];

const builder = (table: string, op: string, payload?: unknown, select?: string) => {
  const call: Call = { table, op, payload, filters: {}, select };
  const chain: Record<string, unknown> = {};
  const done = () => {
    calls.push(call);
    return Promise.resolve({ data: null, error: null, ...(responses.shift() ?? {}) });
  };
  chain.eq = (column: string, value: unknown) => {
    call.filters[column] = value;
    return chain;
  };
  chain.order = () => chain;
  chain.limit = () => chain;
  chain.select = (columns: string) => {
    call.select = columns;
    return chain;
  };
  chain.single = done;
  chain.maybeSingle = done;
  chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => done().then(resolve, reject);
  return chain;
};

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      select: (columns: string) => builder(table, "select", undefined, columns),
      insert: (payload: unknown) => builder(table, "insert", payload),
      update: (payload: unknown) => builder(table, "update", payload),
      delete: () => builder(table, "delete"),
    }),
  },
}));

const household = { householdId: "h-1", filterColumn: "household_id" as const, filterValue: "h-1" };
vi.mock("@/lib/households", () => ({ fetchHouseholdScope: async () => household }));

import {
  ITEMS_SELECT,
  applyMergePlan,
  deleteCheckedItems,
  fetchShoppingList,
  fetchWeekRecipes,
  insertManualItem,
  updateChecked,
} from "@/features/shoppingList/api";
import { planIngredientMerge } from "@/features/shoppingList/mergeIngredients";
import { mapRecipe } from "@/features/recipes/types";
import type { ShoppingListItem } from "@/features/shoppingList/types";
import { defaultDays } from "@/web/utils/planDays";

beforeEach(() => {
  calls.length = 0;
  responses = [];
});

const item = (over: Partial<ShoppingListItem> = {}): ShoppingListItem => ({
  id: "i-1",
  name: "Farine",
  quantity: "200",
  unit: "g",
  isChecked: false,
  source: "manual",
  recipeId: null,
  createdAt: "2026-10-01T10:00:00Z",
  category: null,
  ...over,
});

describe("lecture de la liste", () => {
  it("lit les colonnes de l'app, dont category, pour le foyer", async () => {
    responses = [
      { data: [{ id: "i-1", name: "Lait", quantity: null, unit: null, is_checked: true, source: "manual", recipe_id: null, created_at: "t", category: "Frais" }] },
    ];
    const { scope, items } = await fetchShoppingList("u-1");
    expect(scope).toEqual(household);
    expect(items[0]).toMatchObject({ id: "i-1", isChecked: true, category: "Frais" });
    expect(calls[0].select).toBe(ITEMS_SELECT);
    expect(ITEMS_SELECT).toContain("category");
    expect(calls[0].filters).toEqual({ household_id: "h-1" });
  });

  it("propage l'erreur de chargement", async () => {
    responses = [{ error: { code: "XX000" } }];
    await expect(fetchShoppingList("u-1")).rejects.toMatchObject({ code: "XX000" });
  });
});

describe("ajout à la main", () => {
  it("écrit le rayon choisi, nettoie les champs et marque la source manuelle", async () => {
    responses = [{ data: { id: "i-2", name: "Lait", quantity: "1", unit: "L", is_checked: false, source: "manual", recipe_id: null, created_at: "t", category: "Frais" } }];
    const created = await insertManualItem(household, "u-1", { name: " Lait ", quantity: " 1 ", unit: "L", category: "Frais" });
    expect(calls[0].payload).toEqual({
      household_id: "h-1",
      user_id: "u-1",
      name: "Lait",
      quantity: "1",
      unit: "L",
      source: "manual",
      category: "Frais",
    });
    expect(calls[0].select).toBe(ITEMS_SELECT);
    expect(created.category).toBe("Frais");
  });

  it("enregistre null pour une quantité ou une unité vide", async () => {
    responses = [{ data: { id: "i-3", name: "Sel", is_checked: false, source: "manual", created_at: "t" } }];
    await insertManualItem(household, "u-1", { name: "Sel", quantity: "  ", unit: "", category: "Épicerie" });
    expect(calls[0].payload).toMatchObject({ quantity: null, unit: null });
  });
});

describe("cocher, vider", () => {
  it("coche par id", async () => {
    await updateChecked("i-1", true);
    expect(calls[0]).toMatchObject({ op: "update", payload: { is_checked: true }, filters: { id: "i-1" } });
  });

  it("vide les cochés du foyer seulement", async () => {
    await deleteCheckedItems(household);
    expect(calls[0]).toMatchObject({ op: "delete", filters: { household_id: "h-1", is_checked: true } });
  });
});

describe("fusion appliquée à la base", () => {
  it("met à jour les quantités puis insère les nouveaux articles rangés par rayon", async () => {
    const plan = planIngredientMerge(
      [item({ id: "i-9", name: "Farine", quantity: "200", unit: "g" })],
      [
        { name: "Farine", quantity: "300", unit: "g" },
        { name: "Tomates", quantity: "4", unit: null },
        { name: "Lait", quantity: "1", unit: "L" },
        { name: "Papier toilette", quantity: null, unit: null },
      ],
    );
    const count = await applyMergePlan(household, "u-1", plan, "planner", null);
    expect(count).toBe(4);
    expect(calls[0]).toMatchObject({ op: "update", payload: { quantity: "500" }, filters: { id: "i-9" } });
    const rows = calls[1].payload as Array<Record<string, unknown>>;
    expect(rows.map((row) => [row.name, row.category])).toEqual([
      ["Tomates", "Fruits & légumes"],
      ["Lait", "Frais"],
      ["Papier toilette", "Autres"],
    ]);
    expect(rows[0]).toMatchObject({ household_id: "h-1", user_id: "u-1", source: "planner", recipe_id: null });
  });

  it("depuis une recette, garde recipe_id sur les nouvelles lignes", async () => {
    const plan = planIngredientMerge([], [{ name: "Beurre", quantity: "50", unit: "g" }]);
    await applyMergePlan(household, "u-1", plan, "recipe", "r-1");
    expect((calls[0].payload as Array<Record<string, unknown>>)[0]).toMatchObject({ source: "recipe", recipe_id: "r-1", category: "Frais" });
  });

  it("n'écrit rien quand le plan est vide", async () => {
    expect(await applyMergePlan(household, "u-1", { updates: [], inserts: [] }, "planner", null)).toBe(0);
    expect(calls).toEqual([]);
  });

  it("s'arrête sur la première erreur d'écriture", async () => {
    const plan = planIngredientMerge([], [{ name: "Beurre", quantity: "50", unit: "g" }]);
    responses = [{ error: { code: "XX000" } }];
    await expect(applyMergePlan(household, "u-1", plan, "recipe", "r-1")).rejects.toBeTruthy();
  });
});

describe("génération depuis la semaine", () => {
  const recipes = [mapRecipe({ id: "r-1", title: "Gratin", difficulty: "Facile", ingredients: [] })];

  it("lit la semaine ISO d'aujourd'hui sans filtre sur le mois", async () => {
    const days = defaultDays();
    days[0].lunch = { recipe: "Gratin", recipeId: "r-1" };
    responses = [{ data: { days } }];
    // 28 octobre 2026 : semaine ISO 44.
    const matched = await fetchWeekRecipes("u-1", recipes, new Date(2026, 9, 28));
    expect(matched.map((r) => r.id)).toEqual(["r-1"]);
    expect(calls[0].table).toBe("weekly_menus");
    expect(calls[0].filters).toEqual({ household_id: "h-1", year: 2026, week_number: 44 });
    expect(calls[0].filters).not.toHaveProperty("month");
  });

  it("une semaine à cheval sur deux mois est trouvée (lundi 26 → dimanche 1er)", async () => {
    responses = [{ data: { days: defaultDays() } }];
    await fetchWeekRecipes("u-1", recipes, new Date(2026, 10, 1));
    expect(calls[0].filters).toMatchObject({ year: 2026, week_number: 44 });
  });

  it("semaine absente : aucune recette", async () => {
    responses = [{ data: null }];
    expect(await fetchWeekRecipes("u-1", recipes, new Date(2026, 9, 28))).toEqual([]);
  });
});
