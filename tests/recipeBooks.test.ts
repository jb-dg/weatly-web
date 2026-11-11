import { beforeEach, describe, expect, it, vi } from "vitest";

// Faux client Supabase : journal des requêtes `recipe_books` / `recipes`.
type Call = { table: string; op: string; payload?: unknown; filters: Record<string, unknown>; select?: string; order?: unknown };
const calls: Call[] = [];
let result: { data?: unknown; error?: { code?: string } | null } = { data: null, error: null };

const builder = (table: string, op: string, payload?: unknown, select?: string) => {
  const call: Call = { table, op, payload, filters: {}, select };
  const chain: Record<string, unknown> = {};
  const done = () => {
    calls.push(call);
    return Promise.resolve({ data: null, error: null, ...result });
  };
  chain.eq = (column: string, value: unknown) => {
    call.filters[column] = value;
    return chain;
  };
  chain.order = (column: string, options: unknown) => {
    call.order = [column, options];
    return chain;
  };
  chain.select = (columns: string) => {
    call.select = columns;
    return chain;
  };
  chain.single = done;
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

import { mapRecipe } from "@/features/recipes/types";
import {
  SYSTEM_BOOK_ID,
  buildRecipeBooks,
  createCustomBook,
  deleteCustomBook,
  fetchCustomBooks,
  moveRecipeToBook,
  renameCustomBook,
  updateCustomBookEmoji,
  updateCustomBookSharing,
} from "@/lib/recipeBooks";

beforeEach(() => {
  calls.length = 0;
  result = { data: null, error: null };
});

describe("livres en base (table recipe_books)", () => {
  it("lit les livres sans filtre (la RLS limite aux siens et à ceux du foyer)", async () => {
    result = { data: [{ id: "b-1", name: "Desserts", household_id: "h-1", emoji: "🍰" }, { id: "b-2", name: "Soupes", household_id: null }] };
    const books = await fetchCustomBooks();
    expect(books).toEqual([
      { id: "b-1", name: "Desserts", householdId: "h-1", emoji: "🍰" },
      { id: "b-2", name: "Soupes", householdId: null, emoji: null },
    ]);
    expect(calls[0]).toMatchObject({ table: "recipe_books", op: "select", filters: {} });
    expect(calls[0].select).toBe("id,name,household_id,emoji");
  });

  it("crée un livre avec son propriétaire, son foyer (partagé) et son emoji", async () => {
    result = { data: { id: "b-3", name: "Brunch", household_id: "h-1", emoji: "🥐" } };
    const created = await createCustomBook({ ownerId: "u-1", name: "Brunch", householdId: "h-1", emoji: "🥐" });
    expect(calls[0]).toMatchObject({
      table: "recipe_books",
      op: "insert",
      payload: { owner_id: "u-1", name: "Brunch", household_id: "h-1", emoji: "🥐" },
    });
    expect(created).toMatchObject({ id: "b-3", householdId: "h-1" });
  });

  it("un livre privé n'a pas de foyer, sans emoji il en a null", async () => {
    result = { data: { id: "b-4", name: "Perso", household_id: null, emoji: null } };
    await createCustomBook({ ownerId: "u-1", name: "Perso", householdId: null });
    expect(calls[0].payload).toMatchObject({ household_id: null, emoji: null });
  });

  it("renomme, change l'emoji et le partage d'un livre", async () => {
    await renameCustomBook("b-1", "Gâteaux");
    await updateCustomBookEmoji("b-1", null);
    await updateCustomBookSharing("b-1", "h-1");
    await updateCustomBookSharing("b-1", null);
    expect(calls.map((call) => [call.op, call.payload, call.filters])).toEqual([
      ["update", { name: "Gâteaux" }, { id: "b-1" }],
      ["update", { emoji: null }, { id: "b-1" }],
      ["update", { household_id: "h-1" }, { id: "b-1" }],
      ["update", { household_id: null }, { id: "b-1" }],
    ]);
  });

  it("supprime un livre", async () => {
    await deleteCustomBook("b-1");
    expect(calls[0]).toMatchObject({ table: "recipe_books", op: "delete", filters: { id: "b-1" } });
  });

  it("remonte les erreurs", async () => {
    result = { error: { code: "42501" } };
    await expect(renameCustomBook("b-1", "x")).rejects.toMatchObject({ code: "42501" });
    await expect(deleteCustomBook("b-1")).rejects.toMatchObject({ code: "42501" });
  });
});

describe("recettes dans les livres", () => {
  it("déplace une recette vers un livre (recipes.book_id)", async () => {
    await moveRecipeToBook("r-1", "b-2");
    expect(calls[0]).toMatchObject({ table: "recipes", op: "update", payload: { book_id: "b-2" }, filters: { id: "r-1" } });
  });

  it("la sortir d'un livre = revenir au livre du foyer (book_id null)", async () => {
    await moveRecipeToBook("r-1", SYSTEM_BOOK_ID);
    expect(calls[0].payload).toEqual({ book_id: null });
  });

  it("buildRecipeBooks : le livre du foyer contient tout, les livres leurs recettes", () => {
    const recipes = [
      mapRecipe({ id: "1", title: "A", difficulty: "Facile", book_id: "b-1" }),
      mapRecipe({ id: "2", title: "B", difficulty: "Facile", book_id: null }),
      mapRecipe({ id: "3", title: "C", difficulty: "Facile", book_id: "b-1" }),
    ];
    const books = buildRecipeBooks({
      recipes,
      customBooks: [
        { id: "b-1", name: "Desserts", householdId: "h-1", emoji: "🍰" },
        { id: "b-2", name: "Vide", householdId: null, emoji: null },
      ],
      householdId: "h-1",
      systemBookName: "Recettes du foyer",
    });
    expect(books.map((book) => [book.id, book.recipeIds, book.isSystem, book.isShared])).toEqual([
      [SYSTEM_BOOK_ID, ["1", "2", "3"], true, true],
      ["b-1", ["1", "3"], false, true],
      ["b-2", [], false, false],
    ]);
    expect(books[1].emoji).toBe("🍰");
  });

  it("sans foyer, le livre système est privé", () => {
    const [system] = buildRecipeBooks({ recipes: [], customBooks: [], householdId: null, systemBookName: "Toutes les recettes" });
    expect(system).toMatchObject({ name: "Toutes les recettes", isShared: false });
  });
});
