import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fetchRecipes, setRecipeFavorite } from "@/features/recipes/api";
import type { Recipe } from "@/features/recipes/types";
import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { useT } from "@/lib/i18n/useT";
import {
  buildRecipeBooks,
  createCustomBook,
  deleteCustomBook,
  fetchCustomBooks,
  moveRecipeToBook,
  renameCustomBook,
  SYSTEM_BOOK_ID,
  updateCustomBookEmoji,
  updateCustomBookSharing,
  type CustomBook,
  type RecipeBook,
} from "@/lib/recipeBooks";

export type BookFormValues = { name: string; emoji: string; shared: boolean };

/** Résultat d'une action sur un livre : `error` = texte à afficher (clés de l'app). */
export type BookResult<T = void> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Recettes, livres et actions de l'écran « Recettes » (port de
 * useRecipeBooksScreenState.ts de l'app). Les livres viennent de la table
 * `recipe_books`, jamais du navigateur. Recettes et livres sont relus au retour
 * sur l'onglet : un livre créé dans l'app, ou par un autre membre du foyer,
 * apparaît sans recharger la page.
 */
export const useRecipesData = (userId: string) => {
  const { t } = useT();
  const [scope, setScope] = useState<HouseholdScope | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [customBooks, setCustomBooks] = useState<CustomBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [booksLoading, setBooksLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const recipesRequest = useRef(0);
  const booksRequest = useRef(0);

  const loadRecipes = useCallback(async () => {
    const request = ++recipesRequest.current;
    try {
      const nextScope = await fetchHouseholdScope(userId);
      const next = await fetchRecipes(nextScope);
      if (request !== recipesRequest.current) return;
      setScope(nextScope);
      setError(null);
      setRecipes(next);
    } catch (err) {
      console.error("fetch recipes", err);
      if (request === recipesRequest.current) setError(t("recipes:bookScreen.loadFailed"));
    } finally {
      if (request === recipesRequest.current) setLoading(false);
    }
  }, [userId, t]);

  const loadBooks = useCallback(async () => {
    const request = ++booksRequest.current;
    try {
      const next = await fetchCustomBooks();
      if (request === booksRequest.current) setCustomBooks(next);
    } catch (err) {
      console.error("load recipe books", err);
      // Comme l'app : en cas d'échec de lecture, la liste de livres est vide.
      if (request === booksRequest.current) setCustomBooks([]);
    } finally {
      if (request === booksRequest.current) setBooksLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecipes();
    void loadBooks();
  }, [loadRecipes, loadBooks]);

  useEffect(() => {
    const onWake = () => {
      if (document.visibilityState === "hidden") return;
      void loadRecipes();
      void loadBooks();
    };
    document.addEventListener("visibilitychange", onWake);
    return () => document.removeEventListener("visibilitychange", onWake);
  }, [loadRecipes, loadBooks]);

  const householdId = scope?.householdId ?? null;
  const hasHousehold = !!householdId;

  const books = useMemo<RecipeBook[]>(
    () =>
      buildRecipeBooks({
        recipes,
        customBooks,
        householdId,
        systemBookName: householdId ? t("recipes:books.systemHousehold") : t("recipes:books.systemAll"),
      }),
    [recipes, customBooks, householdId, t],
  );

  const patchRecipe = useCallback((recipeId: string, patch: Partial<Recipe>) => {
    setRecipes((current) =>
      current.map((recipe) => (recipe.id === recipeId ? { ...recipe, ...patch } : recipe)),
    );
  }, []);

  // ---- Livres ----

  const validateName = (rawName: string, exceptBookId?: string): string | null => {
    const name = rawName.trim();
    if (!name) return t("recipes:books.errors.nameRequired");
    const taken = books.some(
      (book) => book.id !== exceptBookId && book.name.toLowerCase() === name.toLowerCase(),
    );
    return taken ? t("recipes:books.errors.nameTaken") : null;
  };

  const createBook = async (values: BookFormValues): Promise<BookResult<CustomBook>> => {
    const invalid = validateName(values.name);
    if (invalid) return { ok: false, error: invalid };
    try {
      const created = await createCustomBook({
        ownerId: userId,
        name: values.name.trim(),
        householdId: values.shared ? householdId : null,
        emoji: values.emoji.trim() || null,
      });
      setCustomBooks((current) => [created, ...current]);
      return { ok: true, value: created };
    } catch (err) {
      console.error("create recipe book", err);
      return { ok: false, error: t("recipes:books.errors.createFailed") };
    }
  };

  const renameBook = async (book: RecipeBook, values: { name: string; emoji: string }): Promise<BookResult> => {
    if (book.isSystem) return { ok: true, value: undefined };
    const invalid = validateName(values.name, book.id);
    if (invalid) return { ok: false, error: invalid };
    const name = values.name.trim();
    const emoji = values.emoji.trim() || null;
    try {
      await renameCustomBook(book.id, name);
      if (emoji !== book.emoji) await updateCustomBookEmoji(book.id, emoji);
      setCustomBooks((current) =>
        current.map((entry) => (entry.id === book.id ? { ...entry, name, emoji } : entry)),
      );
      return { ok: true, value: undefined };
    } catch (err) {
      console.error("rename recipe book", err);
      return { ok: false, error: t("recipes:bookScreen.renameFailed") };
    }
  };

  const setBookSharing = async (book: RecipeBook, shared: boolean): Promise<BookResult> => {
    if (book.isSystem) return { ok: true, value: undefined };
    const target = shared ? householdId : null;
    try {
      await updateCustomBookSharing(book.id, target);
      setCustomBooks((current) =>
        current.map((entry) => (entry.id === book.id ? { ...entry, householdId: target } : entry)),
      );
      return { ok: true, value: undefined };
    } catch (err) {
      console.error("update book sharing", err);
      return { ok: false, error: t("recipes:bookScreen.sharingFailed") };
    }
  };

  const deleteBook = async (book: RecipeBook): Promise<BookResult> => {
    if (book.isSystem) return { ok: true, value: undefined };
    try {
      await deleteCustomBook(book.id);
    } catch (err) {
      console.error("delete recipe book", err);
      return { ok: false, error: t("recipes:bookScreen.deleteFailed") };
    }
    setCustomBooks((current) => current.filter((entry) => entry.id !== book.id));
    // Les recettes du livre supprimé ont leur book_id remis à null par la base
    // (ON DELETE SET NULL) : on relit pour que l'état local suive.
    void loadRecipes();
    return { ok: true, value: undefined };
  };

  // ---- Recettes dans les livres ----

  /** Déplace une recette vers un livre (SYSTEM_BOOK_ID = la sortir de son livre). */
  const moveRecipe = async (recipeId: string, targetBookId: string): Promise<BookResult> => {
    try {
      await moveRecipeToBook(recipeId, targetBookId);
      patchRecipe(recipeId, { bookId: targetBookId === SYSTEM_BOOK_ID ? null : targetBookId });
      return { ok: true, value: undefined };
    } catch (err) {
      console.error("move recipe to book", err);
      return { ok: false, error: t("recipes:detail.moveFailed") };
    }
  };

  /** Favori : mis à jour tout de suite, annulé si l'écriture échoue (comme l'app). */
  const toggleFavorite = async (recipeId: string) => {
    const recipe = recipes.find((entry) => entry.id === recipeId);
    if (!recipe) return;
    const next = !recipe.isFavorite;
    patchRecipe(recipeId, { isFavorite: next });
    try {
      await setRecipeFavorite(recipeId, next);
    } catch (err) {
      console.error("toggle recipe favorite", err);
      patchRecipe(recipeId, { isFavorite: !next });
    }
  };

  return {
    scope,
    hasHousehold,
    recipes,
    customBooks,
    books,
    loading,
    booksLoading,
    error,
    refresh: loadRecipes,
    refreshBooks: loadBooks,
    createBook,
    renameBook,
    setBookSharing,
    deleteBook,
    moveRecipe,
    toggleFavorite,
    validateBookName: validateName,
  };
};

export type RecipesData = ReturnType<typeof useRecipesData>;
