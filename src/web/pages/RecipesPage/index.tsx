import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { FiBookOpen, FiEdit2, FiPlus } from "react-icons/fi";

import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";
import { SYSTEM_BOOK_ID, RECIPE_SELECT } from "@/web/constants";
import type { CustomBook, Recipe, RecipeBook, RecipeDraft } from "@/web/types";
import { buildBooksStorageKey, parseStoredBooks } from "@/web/utils/books";
import { emptyDraft, mapRecipe, parseIngredients, parseSteps } from "@/web/utils/recipes";
import { LoadingCard } from "@/web/components/LoadingCard";
import { BookCreatorModal } from "./BookCreatorModal";
import { BookEditorModal } from "./BookEditorModal";
import { RecipeEditorPage } from "./RecipeEditorPage";
import { RecipeReader } from "./RecipeReader";

export function RecipesPage({ session }: { session: Session }) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [scope, setScope] = useState<HouseholdScope | null>(null);
  const [customBooks, setCustomBooks] = useState<CustomBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [booksLoading, setBooksLoading] = useState(true);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [isCreatingRecipe, setIsCreatingRecipe] = useState(false);
  const [openedRecipe, setOpenedRecipe] = useState<Recipe | null>(null);
  const [draft, setDraft] = useState<RecipeDraft>(emptyDraft);
  const [selectedBookId, setSelectedBookId] = useState(SYSTEM_BOOK_ID);
  const [bookName, setBookName] = useState("");
  const [bookError, setBookError] = useState("");
  const [bookCreatorOpen, setBookCreatorOpen] = useState(false);
  const [bookEditorOpen, setBookEditorOpen] = useState(false);
  const [bookEditorName, setBookEditorName] = useState("");
  const [bookEditorError, setBookEditorError] = useState("");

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

  const booksStorageKey = useMemo(
    () => (scope ? buildBooksStorageKey(session.user.id, scope.householdId) : null),
    [scope, session.user.id],
  );

  useEffect(() => {
    if (!booksStorageKey) {
      setCustomBooks([]);
      setBooksLoading(false);
      return;
    }

    setBooksLoading(true);
    setCustomBooks(parseStoredBooks(localStorage.getItem(booksStorageKey)));
    setBooksLoading(false);
  }, [booksStorageKey]);

  useEffect(() => {
    if (!booksStorageKey || booksLoading) return;
    localStorage.setItem(booksStorageKey, JSON.stringify(customBooks));
  }, [booksStorageKey, booksLoading, customBooks]);

  const books = useMemo<RecipeBook[]>(() => {
    const recipeIds = new Set(recipes.map((recipe) => recipe.id));
    const systemBook: RecipeBook = {
      id: SYSTEM_BOOK_ID,
      name: scope?.householdId ? "Recettes du foyer" : "Toutes les recettes",
      recipeIds: recipes.map((recipe) => recipe.id),
      isSystem: true,
    };
    const sanitizedBooks = customBooks.map((book) => ({
      ...book,
      recipeIds: book.recipeIds.filter((recipeId) => recipeIds.has(recipeId)),
      isSystem: false,
    }));

    return [systemBook, ...sanitizedBooks];
  }, [customBooks, recipes, scope?.householdId]);

  useEffect(() => {
    if (!books.length) return;
    if (books.some((book) => book.id === selectedBookId)) return;
    setSelectedBookId(books[0].id);
  }, [books, selectedBookId]);

  const selectedBook = useMemo(
    () => books.find((book) => book.id === selectedBookId) ?? books[0] ?? null,
    [books, selectedBookId],
  );

  const recipesById = useMemo(
    () => new Map(recipes.map((recipe) => [recipe.id, recipe])),
    [recipes],
  );

  const displayedRecipes = useMemo(() => {
    if (!selectedBook) return [];
    return selectedBook.recipeIds
      .map((recipeId) => recipesById.get(recipeId))
      .filter((recipe): recipe is Recipe => !!recipe);
  }, [recipesById, selectedBook]);

  const createBook = (event: FormEvent) => {
    event.preventDefault();
    const name = bookName.trim();
    if (!name) {
      setBookError("Donne un nom au livre.");
      return;
    }
    if (books.some((book) => book.name.toLowerCase() === name.toLowerCase())) {
      setBookError("Ce livre existe déjà.");
      return;
    }

    const id = `book-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    setCustomBooks((current) => [{ id, name, recipeIds: [] }, ...current]);
    setSelectedBookId(id);
    setBookName("");
    setBookError("");
    setBookCreatorOpen(false);
  };

  const openBookCreator = () => {
    setBookName("");
    setBookError("");
    setBookCreatorOpen(true);
  };

  const deleteBook = (book: RecipeBook) => {
    if (book.isSystem) return;
    setCustomBooks((current) => current.filter((item) => item.id !== book.id));
    if (selectedBookId === book.id) {
      setSelectedBookId(SYSTEM_BOOK_ID);
    }
    setBookEditorOpen(false);
    setBookEditorName("");
    setBookEditorError("");
  };

  const openBookEditor = () => {
    if (!selectedBook || selectedBook.isSystem) return;
    setBookEditorName(selectedBook.name);
    setBookEditorError("");
    setBookEditorOpen(true);
  };

  const saveBookEditor = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedBook || selectedBook.isSystem) return;
    const name = bookEditorName.trim();
    if (!name) {
      setBookEditorError("Donne un nom au livre.");
      return;
    }
    const duplicate = books.some(
      (book) =>
        book.id !== selectedBook.id && book.name.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      setBookEditorError("Ce nom de livre existe déjà.");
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

  const startEdit = (recipe?: Recipe) => {
    if (!recipe) {
      setEditing(null);
      setOpenedRecipe(null);
      setIsCreatingRecipe(true);
      setDraft(emptyDraft);
      return;
    }
    setEditing(recipe);
    setOpenedRecipe(null);
    setIsCreatingRecipe(false);
    setDraft({
      title: recipe.title,
      duration: recipe.duration,
      difficulty: recipe.difficulty,
      servings: String(recipe.servings),
      description: recipe.description,
      ingredientsText: recipe.ingredients
        .map((item) => `${item.quantity || ""}${item.quantity ? " - " : ""}${item.name}`)
        .join("\n"),
      stepsText: recipe.steps.map((step) => step.text).join("\n"),
      sourceUrl: recipe.source_url ?? "",
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const scope = await fetchHouseholdScope(session.user.id);
    const payload = {
      user_id: session.user.id,
      household_id: scope.householdId,
      title: draft.title.trim(),
      duration: draft.duration.trim(),
      difficulty: draft.difficulty,
      servings: Number(draft.servings) || 4,
      description: draft.description.trim(),
      ingredients: parseIngredients(draft.ingredientsText),
      steps: parseSteps(draft.stepsText),
      source_url: draft.sourceUrl.trim() || null,
    };

    if (editing) {
      await supabase.from("recipes").update(payload).eq("id", editing.id);
    } else {
      const { data, error } = await supabase
        .from("recipes")
        .insert(payload)
        .select(RECIPE_SELECT)
        .single();
      if (error) throw error;
      const createdRecipe = mapRecipe(data);
      if (selectedBook && !selectedBook.isSystem) {
        setCustomBooks((current) =>
          current.map((book) =>
            book.id === selectedBook.id
              ? { ...book, recipeIds: [createdRecipe.id, ...book.recipeIds] }
              : book,
          ),
        );
      }
    }

    setDraft(emptyDraft);
    setEditing(null);
    setIsCreatingRecipe(false);
    await load();
  };

  const closeEditor = () => {
    setEditing(null);
    setIsCreatingRecipe(false);
    setDraft(emptyDraft);
  };

  if (openedRecipe) {
    return (
      <RecipeReader
        recipe={openedRecipe}
        bookName={selectedBook?.name ?? "ce livre"}
        onBack={() => setOpenedRecipe(null)}
        onEdit={() => startEdit(openedRecipe)}
      />
    );
  }

  if (isCreatingRecipe || editing) {
    return (
      <RecipeEditorPage
        mode={editing ? "edit" : "create"}
        bookName={selectedBook?.name ?? "ce livre"}
        draft={draft}
        setDraft={setDraft}
        onSubmit={submit}
        onBack={closeEditor}
      />
    );
  }

  return (
    <section className="recipes-layout">
      <aside className="recipe-books-menu">
        <section className="hero-surface recipe-books-hero">
          <div>
            <p className="eyebrow">Carnets</p>
            <h1>Livres de recettes</h1>
            <p>
              Choisis un livre pour afficher ses recettes à droite. Le livre du
              foyer regroupe tout.
            </p>
          </div>
          <div className="books-meta-row">
            <span className="count-chip">
              {books.length} livre{books.length > 1 ? "s" : ""}
            </span>
            <span>{recipes.length} recette{recipes.length > 1 ? "s" : ""}</span>
          </div>
          <button className="primary-button compact book-create-button" type="button" onClick={openBookCreator}>
            <FiBookOpen /> Créer un livre
          </button>
        </section>

        <nav className="books-list" aria-label="Livres de recettes">
          {booksLoading || loading ? <LoadingCard /> : null}
          {books.map((book) => (
            <button
              key={book.id}
              type="button"
              className={`book-menu-item ${selectedBook?.id === book.id ? "is-active" : ""}`}
              onClick={() => setSelectedBookId(book.id)}
            >
              <span>
                <span className="book-menu-eyebrow">
                  {book.isSystem ? "Système" : "Livre"}
                </span>
                <strong>{book.name}</strong>
              </span>
              <em>
                {book.recipeIds.length} recette{book.recipeIds.length > 1 ? "s" : ""}
              </em>
            </button>
          ))}
        </nav>
      </aside>

      <div className="page-stack recipes-content">
        <header className="section-header">
          <div>
            <p className="kicker">Recettes du livre</p>
            <h1>{selectedBook?.name ?? "Recettes"}</h1>
          </div>
          <div className="section-actions">
            {!selectedBook?.isSystem ? (
              <button className="secondary-button" type="button" onClick={openBookEditor}>
                <FiEdit2 /> Modifier le livre
              </button>
            ) : null}
            <button className="primary-button compact" type="button" onClick={() => startEdit()}>
              <FiPlus /> Nouvelle recette
            </button>
          </div>
        </header>
        {loading ? <LoadingCard /> : null}
        {!loading && !displayedRecipes.length ? (
          <article className="soft-panel empty-recipes">
            <FiBookOpen />
            <div>
              <h2>Aucune recette dans ce livre</h2>
              <p>
                Crée une recette pendant que ce livre est sélectionné pour
                l'ajouter directement ici.
              </p>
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
                {recipe.cover_image_url ? <img src={recipe.cover_image_url} alt="" /> : <FiBookOpen />}
              </div>
              <div>
                <span className="eyebrow">{recipe.difficulty}</span>
                <h2>{recipe.title}</h2>
              </div>
              <div className="chip-row">
                <span>{recipe.servings} pers.</span>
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
          onSubmit={saveBookEditor}
          onDelete={() => deleteBook(selectedBook)}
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
          onSubmit={createBook}
        />
      ) : null}
    </section>
  );
}
