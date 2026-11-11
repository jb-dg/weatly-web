import { useMemo, useRef, useState } from "react";
import { FiPlus, FiRepeat, FiSearch } from "react-icons/fi";

import { Button, EmptyState, Modal } from "@/components/ui";
import { searchByTitle } from "@/features/recipes/search";
import type { Recipe } from "@/features/recipes/types";
import { useT } from "@/lib/i18n/useT";
import type { RecipeBook } from "@/lib/recipeBooks";

/**
 * « Ajouter des recettes » à un livre (AddRecipesToBookModal de l'app). Une
 * recette n'est que dans un livre à la fois : celle qui est déjà rangée ailleurs
 * affiche son livre et un bouton « Déplacer » au lieu d'« Ajouter ».
 */
export function AddRecipesToBookModal({
  open,
  bookName,
  availableRecipes,
  books,
  onAdd,
  onClose,
}: {
  open: boolean;
  bookName: string;
  availableRecipes: Recipe[];
  books: RecipeBook[];
  onAdd: (recipeId: string) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setQuery("");
  }

  const bookNameById = useMemo(
    () => new Map(books.filter((book) => !book.isSystem).map((book) => [book.id, book.name])),
    [books],
  );
  const filtered = useMemo(() => searchByTitle(availableRecipes, query), [availableRecipes, query]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="sheet"
      title={t("recipes:books.addRecipes.title")}
      initialFocusRef={inputRef}
    >
      <p className="rb-hint">{t("recipes:books.addRecipes.subtitle", { book: bookName })}</p>
      <div className="rb-search">
        <FiSearch aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("recipes:books.addRecipes.searchPlaceholder")}
          aria-label={t("recipes:books.addRecipes.searchPlaceholder")}
          autoComplete="off"
        />
      </div>
      {filtered.length ? (
        <ul className="rb-list">
          {filtered.map((recipe) => {
            const currentBook = recipe.bookId ? bookNameById.get(recipe.bookId) : undefined;
            return (
              <li key={recipe.id} className="rb-row rb-row--static">
                <span className="rb-row__text">
                  <span className="rb-row__title">{recipe.title}</span>
                  {currentBook ? (
                    <span className="rb-row__sub">{t("recipes:books.move.subtitle", { book: currentBook })}</span>
                  ) : null}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onAdd(recipe.id)}
                  aria-label={`${currentBook ? t("recipes:books.addRecipes.move") : t("recipes:books.addRecipes.add")}, ${recipe.title}`}
                >
                  {currentBook ? <FiRepeat aria-hidden="true" /> : <FiPlus aria-hidden="true" />}
                  {currentBook ? t("recipes:books.addRecipes.move") : t("recipes:books.addRecipes.add")}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          headingLevel={3}
          title={availableRecipes.length ? t("recipes:books.addRecipes.noMatch") : t("recipes:books.addRecipes.allInBook")}
        />
      )}
    </Modal>
  );
}
