// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  fetchRecipes: vi.fn(),
  setRecipeFavorite: vi.fn(),
}));
const books = vi.hoisted(() => ({
  fetchCustomBooks: vi.fn(),
  createCustomBook: vi.fn(),
  renameCustomBook: vi.fn(),
  updateCustomBookEmoji: vi.fn(),
  updateCustomBookSharing: vi.fn(),
  deleteCustomBook: vi.fn(),
  moveRecipeToBook: vi.fn(),
}));

vi.mock("@/features/recipes/api", () => api);
vi.mock("@/lib/recipeBooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/recipeBooks")>()),
  ...books,
}));
vi.mock("@/lib/households", () => ({
  fetchHouseholdScope: async () => ({ householdId: "h-1", filterColumn: "household_id", filterValue: "h-1" }),
}));

import { mapRecipe } from "@/features/recipes/types";
import i18n from "@/lib/i18n";
import { SYSTEM_BOOK_ID } from "@/lib/recipeBooks";
import { useRecipesData } from "@/web/pages/RecipesPage/useRecipesData";

const recipe = (id: string, extra: Record<string, unknown> = {}) =>
  mapRecipe({ id, title: `Recette ${id}`, difficulty: "Facile", ...extra });

const setup = async () => {
  const hook = renderHook(() => useRecipesData("u-1"));
  await waitFor(() => expect(hook.result.current.loading || hook.result.current.booksLoading).toBe(false));
  return hook;
};

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage("fr");
  api.fetchRecipes.mockResolvedValue([recipe("1", { book_id: "b-1" }), recipe("2")]);
  api.setRecipeFavorite.mockResolvedValue(undefined);
  books.fetchCustomBooks.mockResolvedValue([
    { id: "b-1", name: "Desserts", householdId: "h-1", emoji: "🍰" },
    { id: "b-2", name: "Soupes", householdId: null, emoji: null },
  ]);
  books.createCustomBook.mockImplementation(async ({ name, householdId, emoji }) => ({
    id: "b-new",
    name,
    householdId,
    emoji,
  }));
  for (const name of ["renameCustomBook", "updateCustomBookEmoji", "updateCustomBookSharing", "deleteCustomBook", "moveRecipeToBook"] as const) {
    books[name].mockResolvedValue(undefined);
  }
});

describe("chargement", () => {
  it("assemble le livre du foyer (nom selon le foyer) et les livres de la base", async () => {
    const { result } = await setup();
    expect(result.current.books.map((book) => [book.name, book.recipeIds.length])).toEqual([
      ["Recettes du foyer", 2],
      ["Desserts", 1],
      ["Soupes", 0],
    ]);
    expect(result.current.hasHousehold).toBe(true);
  });

  it("échec de lecture des recettes : message de l'app, pas de plantage", async () => {
    api.fetchRecipes.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = await setup();
    expect(result.current.error).toBe("Impossible de charger tes recettes. Réessaie plus tard.");
  });
});

describe("créer un livre", () => {
  it("refuse un nom vide ou déjà pris (sans tenir compte de la casse, livre du foyer compris)", async () => {
    const { result } = await setup();
    await expect(act(() => result.current.createBook({ name: "  ", emoji: "", shared: false }))).resolves.toEqual({
      ok: false,
      error: "Donne un nom au livre.",
    });
    await expect(
      act(() => result.current.createBook({ name: "desserts", emoji: "", shared: false })),
    ).resolves.toEqual({ ok: false, error: "Ce nom de livre existe déjà." });
    await expect(
      act(() => result.current.createBook({ name: "RECETTES DU FOYER", emoji: "", shared: false })),
    ).resolves.toMatchObject({ ok: false });
    expect(books.createCustomBook).not.toHaveBeenCalled();
  });

  it("crée un livre partagé avec le foyer, emoji nettoyé, et l'ajoute en tête", async () => {
    const { result } = await setup();
    let created: unknown;
    await act(async () => {
      created = await result.current.createBook({ name: " Brunch ", emoji: " 🥐 ", shared: true });
    });
    expect(books.createCustomBook).toHaveBeenCalledWith({ ownerId: "u-1", name: "Brunch", householdId: "h-1", emoji: "🥐" });
    expect(created).toMatchObject({ ok: true });
    expect(result.current.books[1]).toMatchObject({ id: "b-new", name: "Brunch", isShared: true, emoji: "🥐" });
  });

  it("un livre privé n'a pas de foyer", async () => {
    const { result } = await setup();
    await act(() => result.current.createBook({ name: "Perso", emoji: "", shared: false }));
    expect(books.createCustomBook).toHaveBeenCalledWith(expect.objectContaining({ householdId: null, emoji: null }));
  });

  it("échec d'écriture : message de l'app", async () => {
    books.createCustomBook.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = await setup();
    await expect(act(() => result.current.createBook({ name: "Neuf", emoji: "", shared: false }))).resolves.toEqual({
      ok: false,
      error: "Impossible de créer le livre. Réessaie plus tard.",
    });
  });
});

describe("renommer, partager, supprimer", () => {
  it("renomme et change l'emoji (deux écritures seulement si l'emoji change)", async () => {
    const { result } = await setup();
    const desserts = result.current.books[1];
    await act(() => result.current.renameBook(desserts, { name: " Gâteaux ", emoji: "🍰" }));
    expect(books.renameCustomBook).toHaveBeenCalledWith("b-1", "Gâteaux");
    expect(books.updateCustomBookEmoji).not.toHaveBeenCalled();

    await act(() => result.current.renameBook(result.current.books[1], { name: "Gâteaux", emoji: "" }));
    expect(books.updateCustomBookEmoji).toHaveBeenCalledWith("b-1", null);
    expect(result.current.books[1]).toMatchObject({ name: "Gâteaux", emoji: null });
  });

  it("garde son propre nom, refuse celui d'un autre livre", async () => {
    const { result } = await setup();
    const desserts = result.current.books[1];
    await expect(act(() => result.current.renameBook(desserts, { name: "DESSERTS", emoji: "🍰" }))).resolves.toMatchObject({ ok: true });
    await expect(act(() => result.current.renameBook(desserts, { name: "Soupes", emoji: "🍰" }))).resolves.toEqual({
      ok: false,
      error: "Ce nom de livre existe déjà.",
    });
  });

  it("le livre du foyer ne se renomme pas", async () => {
    const { result } = await setup();
    await act(() => result.current.renameBook(result.current.books[0], { name: "Autre", emoji: "" }));
    expect(books.renameCustomBook).not.toHaveBeenCalled();
  });

  it("partage avec le foyer / repasse en privé", async () => {
    const { result } = await setup();
    await act(() => result.current.setBookSharing(result.current.books[2], true));
    expect(books.updateCustomBookSharing).toHaveBeenLastCalledWith("b-2", "h-1");
    expect(result.current.books[2].isShared).toBe(true);
    await act(() => result.current.setBookSharing(result.current.books[2], false));
    expect(books.updateCustomBookSharing).toHaveBeenLastCalledWith("b-2", null);
  });

  it("supprime le livre puis relit les recettes (book_id remis à null par la base)", async () => {
    const { result } = await setup();
    api.fetchRecipes.mockResolvedValue([recipe("1"), recipe("2")]);
    await act(() => result.current.deleteBook(result.current.books[1]));
    expect(books.deleteCustomBook).toHaveBeenCalledWith("b-1");
    await waitFor(() => expect(result.current.books.map((book) => book.id)).toEqual([SYSTEM_BOOK_ID, "b-2"]));
    expect(api.fetchRecipes).toHaveBeenCalledTimes(2);
  });

  it("échec de suppression : message de l'app (recipes:bookScreen.deleteFailed), livre conservé", async () => {
    books.deleteCustomBook.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = await setup();
    await expect(act(() => result.current.deleteBook(result.current.books[1]))).resolves.toEqual({
      ok: false,
      error: "Impossible de supprimer le livre. Réessaie plus tard.",
    });
    expect(result.current.books).toHaveLength(3);
  });
});

describe("recettes dans les livres et favoris", () => {
  it("déplace une recette vers un livre, ou la sort de son livre", async () => {
    const { result } = await setup();
    await act(() => result.current.moveRecipe("2", "b-2"));
    expect(books.moveRecipeToBook).toHaveBeenLastCalledWith("2", "b-2");
    expect(result.current.books[2].recipeIds).toEqual(["2"]);
    await act(() => result.current.moveRecipe("1", SYSTEM_BOOK_ID));
    expect(result.current.books[1].recipeIds).toEqual([]);
  });

  it("échec du déplacement : message de l'app, recette inchangée", async () => {
    books.moveRecipeToBook.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = await setup();
    await expect(act(() => result.current.moveRecipe("2", "b-2"))).resolves.toEqual({
      ok: false,
      error: "Impossible de déplacer la recette. Réessaie plus tard.",
    });
    expect(result.current.books[2].recipeIds).toEqual([]);
  });

  it("favori : mis à jour tout de suite, écrit en base", async () => {
    const { result } = await setup();
    await act(() => result.current.toggleFavorite("2"));
    expect(api.setRecipeFavorite).toHaveBeenCalledWith("2", true);
    expect(result.current.recipes.find((entry) => entry.id === "2")?.isFavorite).toBe(true);
    await act(() => result.current.toggleFavorite("2"));
    expect(api.setRecipeFavorite).toHaveBeenLastCalledWith("2", false);
  });

  it("favori : annulé si l'écriture échoue", async () => {
    api.setRecipeFavorite.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = await setup();
    await act(() => result.current.toggleFavorite("2"));
    expect(result.current.recipes.find((entry) => entry.id === "2")?.isFavorite).toBe(false);
  });
});
