import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = { table: string; op: string; payload?: unknown; filters: Record<string, unknown>; select?: string };
const calls: Call[] = [];
// Réponse scriptée par appel (dans l'ordre) : permet de simuler 42703 puis un succès.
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
  chain.select = (columns: string) => {
    call.select = columns;
    return chain;
  };
  chain.single = done;
  chain.maybeSingle = done;
  chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => done().then(resolve, reject);
  return chain;
};

// Edge function `recipe-media` simulée : jamais de vrai appel.
const invoke = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    from: (table: string) => ({
      select: (columns: string) => builder(table, "select", undefined, columns),
      insert: (payload: unknown) => builder(table, "insert", payload),
      update: (payload: unknown) => builder(table, "update", payload),
      delete: () => builder(table, "delete"),
    }),
  },
}));

import {
  RecipeNotFoundError,
  deleteRecipe,
  fetchRecipe,
  fetchRecipes,
  insertRecipe,
  setRecipeFavorite,
  updateRecipe,
} from "@/features/recipes/api";
import type { RecipeInput } from "@/features/recipes/types";

const household = { householdId: "h-1", filterColumn: "household_id" as const, filterValue: "h-1" };
const solo = { householdId: null, filterColumn: "user_id" as const, filterValue: "u-1" };

const input: RecipeInput = {
  title: "Soupe",
  duration: "20 min",
  description: "",
  servings: 2,
  difficulty: "Facile",
  ingredients: [{ id: "1", name: "Poireau", quantity: "2", unit: "pièce" }],
  steps: [{ id: "1", order: 1, text: "Cuire" }],
  source_url: null,
  image_urls: ["u1"],
  cover_image_url: "u1",
};

beforeEach(() => {
  calls.length = 0;
  responses = [];
});

describe("fetchRecipes", () => {
  it("lit les recettes du foyer avec les favoris et les livres", async () => {
    responses = [{ data: [{ id: "1", title: "A", difficulty: "Facile", is_favorite: true, book_id: "b-1" }] }];
    const recipes = await fetchRecipes(household);
    expect(recipes[0]).toMatchObject({ id: "1", isFavorite: true, bookId: "b-1" });
    expect(calls[0].select).toContain("is_favorite");
    expect(calls[0].filters).toEqual({ household_id: "h-1" });
  });

  it("sans foyer, lit les recettes de l'utilisateur", async () => {
    responses = [{ data: [] }];
    await fetchRecipes(solo);
    expect(calls[0].filters).toEqual({ user_id: "u-1" });
  });

  it("base sans is_favorite (42703) : relit sans cette colonne, puis sans les images", async () => {
    responses = [{ error: { code: "42703" } }, { error: { code: "42703" } }, { data: [{ id: "1", title: "A", difficulty: "Facile" }] }];
    const recipes = await fetchRecipes(household);
    expect(recipes).toHaveLength(1);
    expect(calls.map((call) => call.select?.includes("is_favorite"))).toEqual([true, false, false]);
    expect(calls[2].select).not.toContain("image_urls");
  });

  it("toute autre erreur est remontée", async () => {
    responses = [{ error: { code: "500" } }];
    await expect(fetchRecipes(household)).rejects.toMatchObject({ code: "500" });
  });
});

describe("fetchRecipe (URL /recipes/:id)", () => {
  it("renvoie une recette de l'utilisateur ou de son foyer", async () => {
    responses = [{ data: { id: "r-1", title: "A", difficulty: "Facile", user_id: "u-1", household_id: null } }];
    await expect(fetchRecipe("r-1", "u-1", solo)).resolves.toMatchObject({ id: "r-1" });
    responses = [{ data: { id: "r-1", title: "A", difficulty: "Facile", user_id: "u-2", household_id: "h-1" } }];
    await expect(fetchRecipe("r-1", "u-1", household)).resolves.toMatchObject({ id: "r-1" });
  });

  it("introuvable, ou à quelqu'un d'autre : RecipeNotFoundError", async () => {
    responses = [{ data: null }];
    await expect(fetchRecipe("r-1", "u-1", solo)).rejects.toBeInstanceOf(RecipeNotFoundError);
    responses = [{ data: { id: "r-1", title: "A", difficulty: "Facile", user_id: "u-2", household_id: "h-9" } }];
    await expect(fetchRecipe("r-1", "u-1", household)).rejects.toBeInstanceOf(RecipeNotFoundError);
  });
});

describe("insertRecipe", () => {
  it("écrit la recette dans son livre en une seule requête", async () => {
    responses = [{ data: { id: "new-1" } }];
    const id = await insertRecipe({ userId: "u-1", scope: household, input, bookId: "b-2" });
    expect(id).toBe("new-1");
    expect(calls).toHaveLength(1);
    expect(calls[0].payload).toMatchObject({
      user_id: "u-1",
      household_id: "h-1",
      title: "Soupe",
      book_id: "b-2",
      image_urls: ["u1"],
      cover_image_url: "u1",
    });
  });

  it("livre du foyer : book_id null", async () => {
    responses = [{ data: { id: "new-1" } }];
    await insertRecipe({ userId: "u-1", scope: solo, input, bookId: null });
    expect(calls[0].payload).toMatchObject({ household_id: null, book_id: null });
  });

  it("base sans les colonnes d'images / de livre (42703) : réécrit sans elles", async () => {
    responses = [{ error: { code: "42703" } }, { data: { id: "new-2" } }];
    const id = await insertRecipe({ userId: "u-1", scope: solo, input, bookId: null });
    expect(id).toBe("new-2");
    expect(calls[1].payload).not.toHaveProperty("book_id");
    expect(calls[1].payload).not.toHaveProperty("image_urls");
  });
});

describe("updateRecipe / deleteRecipe / favori", () => {
  it("modifie la recette, limitée au foyer (ou à l'utilisateur seul)", async () => {
    await updateRecipe({ id: "r-1", userId: "u-1", scope: household, input });
    await updateRecipe({ id: "r-1", userId: "u-1", scope: solo, input });
    expect(calls[0].filters).toEqual({ id: "r-1", household_id: "h-1" });
    expect(calls[1].filters).toEqual({ id: "r-1", user_id: "u-1" });
    expect(calls[0].payload).toMatchObject({ title: "Soupe", image_urls: ["u1"] });
  });

  it("repli 42703 : modifie sans les images", async () => {
    responses = [{ error: { code: "42703" } }, { error: null }];
    await updateRecipe({ id: "r-1", userId: "u-1", scope: solo, input });
    expect(calls[1].payload).not.toHaveProperty("image_urls");
  });

  it("supprime la recette via recipe-media (JWT de l'utilisateur), sans toucher à la table", async () => {
    invoke.mockResolvedValueOnce({ data: { deleted: 1, removed: 2 }, error: null });
    await deleteRecipe({ id: "r-1", userId: "u-1", scope: household });
    expect(invoke).toHaveBeenCalledWith("recipe-media", { body: { action: "deleteRecipe", recipeId: "r-1" } });
    expect(calls).toHaveLength(0);
  });

  it("repli 404 (fonction non déployée) : supprime la ligne, limitée au foyer ; l'erreur est remontée", async () => {
    invoke.mockResolvedValue({ data: null, error: { context: { status: 404 } } });
    await deleteRecipe({ id: "r-1", userId: "u-1", scope: household });
    expect(calls[0]).toMatchObject({ op: "delete", filters: { id: "r-1", household_id: "h-1" } });
    await deleteRecipe({ id: "r-2", userId: "u-1", scope: solo });
    expect(calls[1]).toMatchObject({ op: "delete", filters: { id: "r-2", user_id: "u-1" } });
    responses = [{ error: { code: "42501" } }];
    await expect(deleteRecipe({ id: "r-1", userId: "u-1", scope: household })).rejects.toMatchObject({ code: "42501" });
  });

  it("une autre erreur de la fonction est remontée, sans repli", async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { context: { status: 500 } } });
    await expect(deleteRecipe({ id: "r-1", userId: "u-1", scope: household })).rejects.toMatchObject({
      context: { status: 500 },
    });
    expect(calls).toHaveLength(0);
  });

  it("écrit le favori ; l'erreur est remontée pour que l'écran annule", async () => {
    await setRecipeFavorite("r-1", true);
    expect(calls[0]).toMatchObject({ op: "update", payload: { is_favorite: true }, filters: { id: "r-1" } });
    responses = [{ error: { code: "500" } }];
    await expect(setRecipeFavorite("r-1", false)).rejects.toMatchObject({ code: "500" });
  });
});
