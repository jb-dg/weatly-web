import { useMemo, useState } from "react";
import { FiPlus, FiSearch } from "react-icons/fi";
import { Link, useNavigate } from "react-router";

import { Button, buttonClassName, Chip, EmptyState, ErrorBanner, Spinner } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { RECIPE_FILTERS, filterRecipes, type RecipeFilter } from "@/features/recipes/search";
import type { Recipe } from "@/features/recipes/types";
import { difficultyLabel } from "@/lib/i18n/labels";
import { useT } from "@/lib/i18n/useT";
import { SYSTEM_BOOK_ID, type RecipeBook } from "@/lib/recipeBooks";
import { ConfirmModal } from "@/web/components/ConfirmModal";

import { AddRecipesToBookModal } from "./AddRecipesToBookModal";
import { AddToPlannerModal } from "./AddToPlannerModal";
import { BookHeader } from "./BookHeader";
import { CreateBookModal } from "./CreateBookModal";
import { MoveRecipeModal } from "./MoveRecipeModal";
import { BookIcon } from "./parts";
import { RecipeCard } from "./RecipeCard";
import { RecipeOptionsModal } from "./RecipeOptionsModal";
import type { RecipesData } from "./useRecipesData";

/** URL d'un livre : /recipes pour le livre du foyer, /recipes/books/:id sinon. */
export const bookPath = (bookId: string) =>
  bookId === SYSTEM_BOOK_ID ? "/recipes" : `/recipes/books/${encodeURIComponent(bookId)}`;

/** URL d'ajout d'une recette, dans le livre donné (le livre du foyer n'a pas de paramètre). */
export const newRecipePath = (bookId: string) =>
  bookId === SYSTEM_BOOK_ID ? "/recipes/new" : `/recipes/new?book=${encodeURIComponent(bookId)}`;

/**
 * Livres et recettes (RecipeBooksSplitView de l'app, version bureau ; sur petit
 * écran le menu des livres passe au-dessus de la grille). Le livre ouvert vient
 * de l'URL ; recherche et filtres s'appliquent aux recettes de ce livre.
 */
export function RecipeBooksView({
  data,
  userId,
  bookId,
}: {
  data: RecipesData;
  userId: string;
  /** Livre de l'URL (SYSTEM_BOOK_ID sur /recipes). */
  bookId: string;
}) {
  const { t } = useT();
  const navigate = useNavigate();
  const { books, recipes, loading, booksLoading } = data;

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RecipeFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [addRecipesOpen, setAddRecipesOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [optionsRecipeId, setOptionsRecipeId] = useState<string | null>(null);
  const [movingRecipeId, setMovingRecipeId] = useState<string | null>(null);
  const [planningRecipeId, setPlanningRecipeId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Recherche et filtre repartent de zéro à chaque livre (ajusté pendant le rendu).
  const [shownBookId, setShownBookId] = useState(bookId);
  if (bookId !== shownBookId) {
    setShownBookId(bookId);
    setQuery("");
    setFilter("all");
    setNotice(null);
  }

  const ready = !loading && !booksLoading;
  const selectedBook = books.find((book) => book.id === bookId) ?? null;
  const unknownBook = ready && !selectedBook;

  const recipesById = useMemo(() => new Map(recipes.map((recipe) => [recipe.id, recipe])), [recipes]);
  const inBook = useMemo(
    () =>
      selectedBook
        ? selectedBook.recipeIds.map((id) => recipesById.get(id)).filter((r): r is Recipe => !!r)
        : [],
    [selectedBook, recipesById],
  );
  const shown = useMemo(() => filterRecipes(inBook, query, filter), [inBook, query, filter]);
  const availableRecipes = useMemo(() => {
    if (!selectedBook || selectedBook.isSystem) return [];
    const ids = new Set(selectedBook.recipeIds);
    return recipes.filter((recipe) => !ids.has(recipe.id));
  }, [selectedBook, recipes]);

  const optionsRecipe = optionsRecipeId ? recipesById.get(optionsRecipeId) ?? null : null;
  const movingRecipe = movingRecipeId ? recipesById.get(movingRecipeId) ?? null : null;
  const planningRecipe = planningRecipeId ? recipesById.get(planningRecipeId) ?? null : null;
  const bookNameOf = (recipe: Recipe) =>
    books.find((book) => book.id === (recipe.bookId ?? SYSTEM_BOOK_ID))?.name ?? t("recipes:books.systemHousehold");

  const moveTo = async (recipeId: string, targetBookId: string) => {
    const result = await data.moveRecipe(recipeId, targetBookId);
    setNotice(result.ok ? null : result.error);
  };

  const filterLabel = (key: RecipeFilter) =>
    key === "all"
      ? t("recipes:list.filters.all")
      : key === "quick"
        ? t("recipes:list.filters.quick")
        : key === "favorites"
          ? t("recipes:list.favorites")
          : difficultyLabel(t, key);

  const filtering = !!query.trim() || filter !== "all";

  return (
    <div className="rb-layout">
      <aside className="rb-menu">
        <p className="rb-kicker">{t("common:tabs.recipes")}</p>
        <div className="rb-menu__heading">
          <h1>{t("recipes:splitView.menuHeading")}</h1>
          <Button size="sm" variant="secondary" onClick={() => setCreateOpen(true)}>
            <FiPlus aria-hidden="true" /> {t("recipes:splitView.createBook")}
          </Button>
        </div>
        <p className="rb-menu__total">{t("recipes:splitView.totalCount", { count: recipes.length })}</p>
        {!ready && !books.length ? (
          <div className="rb-center">
            <Spinner />
          </div>
        ) : (
          <nav aria-label={t("recipes:splitView.menuHeading")}>
            <ul className="rb-menu__list">
              {books.map((book) => (
                <li key={book.id}>
                  <Link
                    to={bookPath(book.id)}
                    className={cx("rb-menu__item", book.id === selectedBook?.id && "is-active")}
                    aria-current={book.id === selectedBook?.id ? "page" : undefined}
                  >
                    <BookIcon emoji={book.emoji} isSystem={book.isSystem} size="sm" />
                    <span className="rb-menu__name">{book.name}</span>
                    <span className="rb-menu__count">{book.recipeIds.length}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </aside>

      <section className="rb-content" aria-label={selectedBook?.name}>
        {data.error ? <ErrorBanner message={data.error} onRetry={() => void data.refresh()} /> : null}
        {notice ? <ErrorBanner message={notice} onDismiss={() => setNotice(null)} /> : null}

        {unknownBook ? (
          <EmptyState
            title={t("recipes:bookScreen.notFound")}
            description={t("recipes:bookScreen.notFoundSubtitle")}
            action={
              <Link to="/recipes" className={buttonClassName("secondary")}>
                {t("recipes:bookScreen.allBooks")}
              </Link>
            }
          />
        ) : null}

        {selectedBook ? (
          <>
            <BookHeader
              book={selectedBook}
              recipeCount={inBook.length}
              hasHousehold={data.hasHousehold}
              onRename={async (values) => {
                const result = await data.renameBook(selectedBook, values);
                return result;
              }}
              onSharingChange={async (shared) => {
                const result = await data.setBookSharing(selectedBook, shared);
                setNotice(result.ok ? null : result.error);
              }}
              onDelete={() => setDeleting(true)}
              onNewRecipe={() => navigate(newRecipePath(selectedBook.id))}
              onAddRecipes={() => setAddRecipesOpen(true)}
            />

            {inBook.length ? (
              <div className="rb-toolbar">
                <div className="rb-search">
                  <FiSearch aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("recipes:list.searchPlaceholder")}
                    aria-label={t("recipes:list.searchPlaceholder")}
                    autoComplete="off"
                  />
                </div>
                <div className="rb-filters" role="group" aria-label={t("web:recipes.filtersAria")}>
                  {RECIPE_FILTERS.map((key) => (
                    <Chip key={key} selected={filter === key} onClick={() => setFilter(key)}>
                      {filterLabel(key)}
                    </Chip>
                  ))}
                </div>
              </div>
            ) : null}

            {!ready ? (
              <div className="rb-center">
                <Spinner />
              </div>
            ) : shown.length ? (
              <ul className="rb-grid">
                {shown.map((recipe) => (
                  <li key={recipe.id}>
                    <RecipeCard
                      recipe={recipe}
                      fromBookId={selectedBook.id}
                      onToggleFavorite={(id) => void data.toggleFavorite(id)}
                      onOptions={(r) => setOptionsRecipeId(r.id)}
                    />
                  </li>
                ))}
              </ul>
            ) : inBook.length && filtering ? (
              <EmptyState
                title={t("recipes:list.emptyTitle")}
                description={t("recipes:list.emptySearch")}
              />
            ) : selectedBook.isSystem ? (
              <EmptyState
                title={t("recipes:list.emptyTitle")}
                description={t("recipes:list.emptyFirst")}
              />
            ) : (
              <EmptyState
                title={t("recipes:bookScreen.emptyTitle")}
                description={t("recipes:bookScreen.emptySubtitle")}
                action={
                  <Button variant="secondary" onClick={() => setAddRecipesOpen(true)}>
                    {t("recipes:bookScreen.addRecipes")}
                  </Button>
                }
              />
            )}
          </>
        ) : null}
      </section>

      <CreateBookModal
        open={createOpen}
        hasHousehold={data.hasHousehold}
        onClose={() => setCreateOpen(false)}
        onCreate={async (values) => {
          const result = await data.createBook(values);
          if (result.ok) navigate(bookPath(result.value.id));
          return result;
        }}
      />

      {selectedBook && !selectedBook.isSystem ? (
        <AddRecipesToBookModal
          open={addRecipesOpen}
          bookName={selectedBook.name}
          availableRecipes={availableRecipes}
          books={books}
          onAdd={(recipeId) => void moveTo(recipeId, selectedBook.id)}
          onClose={() => setAddRecipesOpen(false)}
        />
      ) : null}

      {deleting && selectedBook && !selectedBook.isSystem ? (
        <ConfirmModal
          title={t("recipes:bookScreen.deleteTitle")}
          message={t("recipes:bookScreen.deleteMessage", { name: selectedBook.name })}
          confirmLabel={t("common:actions.delete")}
          danger
          onCancel={() => setDeleting(false)}
          onConfirm={async () => {
            const result = await data.deleteBook(selectedBook);
            setDeleting(false);
            if (result.ok) navigate("/recipes");
            else setNotice(result.error);
          }}
        />
      ) : null}

      <RecipeOptionsModal
        open={!!optionsRecipe}
        title={optionsRecipe?.title ?? ""}
        canRemove={!!optionsRecipe?.bookId}
        onClose={() => setOptionsRecipeId(null)}
        onAddToPlanner={() => {
          setPlanningRecipeId(optionsRecipeId);
          setOptionsRecipeId(null);
        }}
        onMove={() => {
          setMovingRecipeId(optionsRecipeId);
          setOptionsRecipeId(null);
        }}
        onRemove={() => {
          if (optionsRecipeId) void moveTo(optionsRecipeId, SYSTEM_BOOK_ID);
          setOptionsRecipeId(null);
        }}
      />

      <MoveRecipeModal
        open={!!movingRecipe}
        recipeTitle={movingRecipe?.title ?? ""}
        currentBookName={movingRecipe ? bookNameOf(movingRecipe) : ""}
        targetBooks={books.filter((book) => !book.isSystem && book.id !== movingRecipe?.bookId)}
        onClose={() => setMovingRecipeId(null)}
        onSelectBook={(targetBookId) => {
          if (movingRecipeId) void moveTo(movingRecipeId, targetBookId);
          setMovingRecipeId(null);
        }}
      />

      <AddToPlannerModal
        open={!!planningRecipe}
        recipe={planningRecipe}
        userId={userId}
        onClose={() => setPlanningRecipeId(null)}
      />
    </div>
  );
}
