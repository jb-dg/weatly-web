import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { useLocation, useNavigate } from "react-router";
import { useT } from "@/lib/i18n/useT";
import { FiArrowLeft, FiBookOpen, FiEdit2, FiPlus } from "react-icons/fi";

import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { difficultyLabel } from "@/lib/i18n/labels";
import { supabase } from "@/lib/supabase";
import {
  buildRecipeBooks,
  createCustomBook,
  deleteCustomBook,
  fetchCustomBooks,
  moveRecipeToBook,
  renameCustomBook,
  SYSTEM_BOOK_ID,
  type CustomBook,
  type RecipeBook,
} from "@/lib/recipeBooks";
import { mapRecipe, recipeToFormState, type Recipe, type RecipeInput } from "@/features/recipes/types";
import { RECIPE_SELECT } from "@/web/constants";
import { ConfirmModal } from "@/web/components/ConfirmModal";
import { LoadingCard } from "@/web/components/LoadingCard";
import { AddRecipeFlow } from "./AddRecipeFlow";
import { BookCreatorModal } from "./BookCreatorModal";
import { BookEditorModal } from "./BookEditorModal";
import { RecipeEditorPage } from "./RecipeEditorPage";
import { RecipeReader } from "./RecipeReader";

const buildDraftStorageKey = (userId: string, householdId: string | null) =>
  `recipe-add-flow:${householdId ?? `user-${userId}`}`;

/** URL d'un livre : /recipes pour le livre du foyer, /recipes/books/:id sinon. */
export const bookPath = (bookId: string) =>
  bookId === SYSTEM_BOOK_ID ? "/recipes" : `/recipes/books/${encodeURIComponent(bookId)}`;

type RecipesLocationState = { bookId?: string } | null;

// L'URL porte le livre affiché, la recette ouverte et l'ajout en cours
// (routes/app/recipes.tsx) ; la modification d'une recette reste un état local.
export function RecipesPage({
  session,
  routeBookId,
  routeRecipeId,
  creating,
}: {
  session: Session;
  routeBookId: string | null;
  routeRecipeId: string | null;
  creating: boolean;
}) {
  const { t } = useT();
  const navigate = useNavigate();
  const location = useLocation();
  // Livre d'où l'on vient (ouverture d'une recette, ajout) : pour le retour.
  const contextBookId =
    routeBookId ?? (location.state as RecipesLocationState)?.bookId ?? SYSTEM_BOOK_ID;
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [scope, setScope] = useState<HouseholdScope | null>(null);
  const [customBooks, setCustomBooks] = useState<CustomBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [booksLoading, setBooksLoading] = useState(true);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const selectedBookId = contextBookId;
  const setSelectedBookId = useCallback(
    (bookId: string, options?: { replace?: boolean }) => navigate(bookPath(bookId), options),
    [navigate],
  );
  const [bookName, setBookName] = useState("");
  const [bookShared, setBookShared] = useState(false);
  const [bookError, setBookError] = useState("");
  const [bookCreatorOpen, setBookCreatorOpen] = useState(false);
  const [bookEditorOpen, setBookEditorOpen] = useState(false);
  const [bookEditorName, setBookEditorName] = useState("");
  const [bookPendingDeletion, setBookPendingDeletion] = useState<RecipeBook | null>(null);
  const [bookEditorError, setBookEditorError] = useState("");
  const [recipePendingDeletion, setRecipePendingDeletion] = useState<Recipe | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const nextScope = await fetchHouseholdScope(session.user.id);
      setScope(nextScope);
      const { data, error } = await supabase
        .from("recipes")
        .select(RECIPE_SELECT)
        .eq(nextScope.filterColumn, nextScope.filterValue)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRecipes((data ?? []).map(mapRecipe));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [session.user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const draftStorageKey = useMemo(
    () => (scope ? buildDraftStorageKey(session.user.id, scope.householdId) : null),
    [scope, session.user.id],
  );

  // Livres : uniquement ceux de la base (table recipe_books), comme l'app.
  // Changement d'URL (autre recette, autre livre, ajout) : on quitte la modification.
  useEffect(() => {
    setEditing(null);
  }, [routeRecipeId, routeBookId, creating]);

  const loadBooks = useCallback(async () => {
    setBooksLoading(true);
    try {
      setCustomBooks(await fetchCustomBooks());
    } catch (error) {
      console.error("load recipe books", error);
    } finally {
      setBooksLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  const books = useMemo<RecipeBook[]>(
    () =>
      buildRecipeBooks({
        recipes,
        customBooks,
        householdId: scope?.householdId ?? null,
        systemBookName: scope?.householdId
          ? t("recipes:books.systemHousehold")
          : t("recipes:books.systemAll"),
      }),
    [customBooks, recipes, scope?.householdId, t],
  );

  // Livre inconnu dans l'URL (supprimé, autre compte) : retour au livre du foyer.
  useEffect(() => {
    if (booksLoading || loading || !books.length) return;
    if (books.some((book) => book.id === selectedBookId)) return;
    if (routeBookId) setSelectedBookId(SYSTEM_BOOK_ID, { replace: true });
  }, [books, booksLoading, loading, routeBookId, selectedBookId, setSelectedBookId]);

  const selectedBook = useMemo(
    () => books.find((book) => book.id === selectedBookId) ?? books[0] ?? null,
    [books, selectedBookId],
  );

  const recipesById = useMemo(
    () => new Map(recipes.map((recipe) => [recipe.id, recipe])),
    [recipes],
  );

  const openedRecipe = routeRecipeId ? recipesById.get(routeRecipeId) ?? null : null;
  const isCreatingRecipe = creating;
  const setOpenedRecipe = (recipe: Recipe | null) => {
    if (recipe) {
      navigate(`/recipes/${encodeURIComponent(recipe.id)}`, {
        state: { bookId: selectedBook?.id ?? SYSTEM_BOOK_ID },
      });
    } else {
      setSelectedBookId(contextBookId);
    }
  };

  const displayedRecipes = useMemo(() => {
    if (!selectedBook) return [];
    return selectedBook.recipeIds
      .map((recipeId) => recipesById.get(recipeId))
      .filter((recipe): recipe is Recipe => !!recipe);
  }, [recipesById, selectedBook]);

  const createBook = async (event: FormEvent) => {
    event.preventDefault();
    const name = bookName.trim();
    if (!name) {
      setBookError(t("recipes:books.errors.nameRequired"));
      return;
    }
    if (books.some((book) => book.name.toLowerCase() === name.toLowerCase())) {
      setBookError(t("recipes:books.errors.nameTaken"));
      return;
    }

    try {
      const created = await createCustomBook({
        ownerId: session.user.id,
        name,
        householdId: bookShared ? scope?.householdId ?? null : null,
        emoji: null,
      });
      setCustomBooks((current) => [created, ...current]);
      setSelectedBookId(created.id);
      setBookName("");
      setBookShared(false);
      setBookError("");
      setBookCreatorOpen(false);
    } catch (error) {
      console.error("create recipe book", error);
      setBookError(t("recipes:books.errors.createFailed"));
    }
  };

  const openBookCreator = () => {
    setBookName("");
    setBookShared(false);
    setBookError("");
    setBookCreatorOpen(true);
  };

  const requestDeleteBook = (book: RecipeBook) => {
    if (book.isSystem) return;
    setBookPendingDeletion(book);
  };

  const confirmDeleteBook = async () => {
    const book = bookPendingDeletion;
    if (!book) return;
    try {
      await deleteCustomBook(book.id);
    } catch (error) {
      console.error("delete recipe book", error);
      // Texte validé par marketing, clé pas encore dans l'app (docs/demandes-contenu.md §3).
      setBookEditorError(t("web:recipes.bookDeleteFailed"));
      setBookPendingDeletion(null);
      return;
    }
    setCustomBooks((current) => current.filter((item) => item.id !== book.id));
    if (selectedBookId === book.id) {
      setSelectedBookId(SYSTEM_BOOK_ID);
    }
    setBookPendingDeletion(null);
    setBookEditorOpen(false);
    setBookEditorName("");
    setBookEditorError("");
    // Les recettes du livre supprimé retournent dans le livre du foyer.
    await load();
  };

  const openBookEditor = () => {
    if (!selectedBook || selectedBook.isSystem) return;
    setBookEditorName(selectedBook.name);
    setBookEditorError("");
    setBookEditorOpen(true);
  };

  const saveBookEditor = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedBook || selectedBook.isSystem) return;
    const name = bookEditorName.trim();
    if (!name) {
      setBookEditorError(t("recipes:books.errors.nameRequired"));
      return;
    }
    const duplicate = books.some(
      (book) =>
        book.id !== selectedBook.id && book.name.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      setBookEditorError(t("recipes:books.errors.nameTaken"));
      return;
    }
    try {
      await renameCustomBook(selectedBook.id, name);
    } catch (error) {
      console.error("rename recipe book", error);
      setBookEditorError(t("recipes:bookScreen.renameFailed"));
      return;
    }
    setCustomBooks((current) =>
      current.map((book) =>
        book.id === selectedBook.id ? { ...book, name } : book,
      ),
    );
    setBookEditorOpen(false);
    setBookEditorError("");
  };

  const startEdit = (recipe: Recipe) => {
    setEditing(recipe);
  };

  const startCreate = () => {
    setEditing(null);
    navigate("/recipes/new", { state: { bookId: selectedBook?.id ?? SYSTEM_BOOK_ID } });
  };

  // Fin de modification : retour à la recette ; fin d'ajout : retour au livre.
  const closeEditor = () => {
    setEditing(null);
    if (isCreatingRecipe) setSelectedBookId(contextBookId);
  };

  const submitEdit = async (values: RecipeInput) => {
    if (!editing) return;
    await supabase
      .from("recipes")
      .update({
        title: values.title,
        duration: values.duration,
        difficulty: values.difficulty,
        servings: values.servings,
        description: values.description,
        ingredients: values.ingredients,
        steps: values.steps,
        source_url: values.source_url,
        image_urls: values.image_urls,
        cover_image_url: values.cover_image_url,
      })
      .eq("id", editing.id);

    closeEditor();
    await load();
  };

  const requestDeleteRecipe = (recipe: Recipe) => {
    setRecipePendingDeletion(recipe);
  };

  const confirmDeleteRecipe = async () => {
    const recipe = recipePendingDeletion;
    if (!recipe) return;
    const { error } = await supabase.from("recipes").delete().eq("id", recipe.id);
    if (error) {
      console.error("delete recipe", error);
      return;
    }

    setRecipePendingDeletion(null);
    setEditing(null);
    setSelectedBookId(contextBookId);
    await load();
  };

  const submitCreate = async (input: RecipeInput, bookId: string) => {
    const activeScope = scope ?? (await fetchHouseholdScope(session.user.id));
    const { data, error } = await supabase
      .from("recipes")
      .insert({
        user_id: session.user.id,
        household_id: activeScope.householdId,
        title: input.title,
        duration: input.duration,
        difficulty: input.difficulty,
        servings: input.servings,
        description: input.description,
        ingredients: input.ingredients,
        steps: input.steps,
        source_url: input.source_url,
        image_urls: input.image_urls,
        cover_image_url: input.cover_image_url,
      })
      .select(RECIPE_SELECT)
      .single();
    if (error) throw error;

    const createdRecipe = mapRecipe(data);
    if (bookId !== SYSTEM_BOOK_ID) {
      await moveRecipeToBook(createdRecipe.id, bookId);
    }

    setSelectedBookId(bookId);
    await load();
  };

  // Recette de l'URL pas encore chargée, ou introuvable (supprimée, autre compte).
  if (routeRecipeId && !openedRecipe && !editing) {
    return (
      <section className="recipe-reader-page">
        <button className="reader-back-button" type="button" onClick={() => setOpenedRecipe(null)}>
          <FiArrowLeft aria-hidden="true" />{" "}
          {t("web:recipes.backTo", { book: selectedBook?.name ?? t("web:recipes.thisBook") })}
        </button>
        {loading ? <LoadingCard /> : <p className="muted-line">{t("recipes:detail.notFound")}</p>}
      </section>
    );
  }

  if (openedRecipe && !editing) {
    return (
      <RecipeReader
        recipe={openedRecipe}
        bookName={selectedBook?.name ?? t("web:recipes.thisBook")}
        onBack={() => setOpenedRecipe(null)}
        onEdit={() => startEdit(openedRecipe)}
      />
    );
  }

  if (isCreatingRecipe) {
    return (
      <AddRecipeFlow
        session={session}
        books={books}
        initialBookId={selectedBook?.id ?? SYSTEM_BOOK_ID}
        draftStorageKey={draftStorageKey}
        onCancel={closeEditor}
        onSubmit={submitCreate}
      />
    );
  }

  if (editing) {
    return (
      <>
        <RecipeEditorPage
          bookName={selectedBook?.name ?? t("web:recipes.thisBook")}
          initialValues={recipeToFormState(editing)}
          uploadPathPrefix={`recipes/${session.user.id}`}
          onSubmit={submitEdit}
          onBack={closeEditor}
          onRequestDelete={() => requestDeleteRecipe(editing)}
        />
        {recipePendingDeletion ? (
          <ConfirmModal
            title={t("recipes:detail.deleteTitle")}
            message={t("recipes:detail.deleteMessage")}
            confirmLabel={t("common:actions.delete")}
            danger
            onConfirm={() => void confirmDeleteRecipe()}
            onCancel={() => setRecipePendingDeletion(null)}
          />
        ) : null}
      </>
    );
  }

  return (
    <section className="recipes-layout">
      <aside className="recipe-books-menu">
        <section className="hero-surface recipe-books-hero">
          <div>
            <p className="eyebrow">{t("web:recipes.booksKicker")}</p>
            <h1>{t("recipes:splitView.menuHeading")}</h1>
            <p>{t("web:recipes.booksIntro")}</p>
          </div>
          <div className="books-meta-row">
            <span className="count-chip">
              {t("recipes:bookScreen.booksCount", { count: books.length })}
            </span>
            <span>{t("recipes:count", { count: recipes.length })}</span>
          </div>
          <button className="primary-button compact book-create-button" type="button" onClick={openBookCreator}>
            <FiBookOpen aria-hidden="true" /> {t("recipes:splitView.createBook")}
          </button>
        </section>

        <nav className="books-list" aria-label={t("recipes:splitView.menuHeading")}>
          {booksLoading || loading ? <LoadingCard /> : null}
          {books.map((book) => (
            <button
              key={book.id}
              type="button"
              className={`book-menu-item ${selectedBook?.id === book.id ? "is-active" : ""}`}
              onClick={() => setSelectedBookId(book.id)}
              aria-current={selectedBook?.id === book.id ? "page" : undefined}
            >
              <span>
                <span className="book-menu-eyebrow">
                  {book.isSystem
                    ? t("web:recipes.systemEyebrow")
                    : t("recipes:bookScreen.fallbackName")}
                </span>
                <strong>{book.name}</strong>
              </span>
              <em>
                {t("recipes:count", { count: book.recipeIds.length })}
              </em>
            </button>
          ))}
        </nav>
      </aside>

      <div className="page-stack recipes-content">
        <header className="section-header">
          <div>
            <p className="kicker">{t("web:recipes.bookRecipesKicker")}</p>
            <h1>{selectedBook?.name ?? t("common:tabs.recipes")}</h1>
          </div>
          <div className="section-actions">
            {!selectedBook?.isSystem ? (
              <button className="secondary-button" type="button" onClick={openBookEditor}>
                <FiEdit2 aria-hidden="true" /> {t("web:recipes.editBook")}
              </button>
            ) : null}
            <button className="primary-button compact" type="button" onClick={startCreate}>
              <FiPlus aria-hidden="true" /> {t("recipes:list.newRecipe")}
            </button>
          </div>
        </header>
        {loading ? <LoadingCard /> : null}
        {!loading && !displayedRecipes.length ? (
          <article className="soft-panel empty-recipes">
            <FiBookOpen />
            <div>
              <h2>{t("recipes:bookScreen.emptyTitle")}</h2>
              <p>{t("web:recipes.emptyBookText")}</p>
            </div>
          </article>
        ) : null}
        <div className="recipe-grid compact-recipes">
          {displayedRecipes.map((recipe) => (
            <article
              className="recipe-card recipe-card-button"
              key={recipe.id}
              role="button"
              tabIndex={0}
              onClick={() => setOpenedRecipe(recipe)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setOpenedRecipe(recipe);
                }
              }}
            >
              <div className="recipe-cover">
                {recipe.coverImageUrl ? <img src={recipe.coverImageUrl} alt="" /> : <FiBookOpen />}
              </div>
              <div>
                <span className="eyebrow">{difficultyLabel(t, recipe.difficulty)}</span>
                <h2>{recipe.title}</h2>
              </div>
              <div className="chip-row">
                <span>{t("recipes:card.servings", { count: recipe.servings })}</span>
                {recipe.duration ? <span>{recipe.duration}</span> : null}
              </div>
            </article>
          ))}
        </div>

      </div>
      {bookEditorOpen && selectedBook && !selectedBook.isSystem ? (
        <BookEditorModal
          book={selectedBook}
          name={bookEditorName}
          error={bookEditorError}
          onNameChange={(value) => {
            setBookEditorName(value);
            if (bookEditorError) setBookEditorError("");
          }}
          onClose={() => setBookEditorOpen(false)}
          onSubmit={(event) => void saveBookEditor(event)}
          onDelete={() => requestDeleteBook(selectedBook)}
        />
      ) : null}
      {bookPendingDeletion ? (
        <ConfirmModal
          title={t("recipes:bookScreen.deleteTitle")}
          message={t("recipes:bookScreen.deleteMessage", { name: bookPendingDeletion.name })}
          confirmLabel={t("common:actions.delete")}
          danger
          onConfirm={() => void confirmDeleteBook()}
          onCancel={() => setBookPendingDeletion(null)}
        />
      ) : null}
      {bookCreatorOpen ? (
        <BookCreatorModal
          name={bookName}
          error={bookError}
          onNameChange={(value) => {
            setBookName(value);
            if (bookError) setBookError("");
          }}
          onClose={() => {
            setBookCreatorOpen(false);
            setBookError("");
          }}
          onSubmit={(event) => void createBook(event)}
          shared={bookShared}
          onSharedChange={setBookShared}
          hasHousehold={!!scope?.householdId}
        />
      ) : null}
    </section>
  );
}
