import { useMemo, useRef, useState } from "react";
import { FiChevronRight, FiPlus, FiSearch } from "react-icons/fi";

import { Modal } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { useT } from "@/lib/i18n/useT";
import type { RecipeBook } from "@/lib/recipeBooks";

import { BookIcon } from "./parts";

// Au-delà de cette taille de liste, un champ de recherche se justifie (comme l'app).
const SEARCH_THRESHOLD = 5;

/**
 * « Livre de destination » (BookPickerField de l'app) : un champ résumé qui ouvre
 * une liste cherchable, le livre courant en évidence, et « Nouveau livre ».
 * `onCreateBook` est appelé après la fermeture de la liste : l'appelant ouvre sa
 * propre modale de création (deux modales ne s'empilent pas).
 */
export function BookPickerField({
  books,
  selectedBookId,
  onSelect,
  onCreateBook,
  disabled = false,
}: {
  books: RecipeBook[];
  selectedBookId: string;
  onSelect: (bookId: string) => void;
  onCreateBook?: () => void;
  disabled?: boolean;
}) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = books.find((book) => book.id === selectedBookId) ?? books[0];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? books.filter((book) => book.name.toLowerCase().includes(needle)) : books;
  }, [books, query]);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <button
        type="button"
        className="rb-pickerfield"
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={t("recipes:books.picker.fieldLabel", { book: selected?.name ?? "" })}
      >
        {selected ? <BookIcon emoji={selected.emoji} isSystem={selected.isSystem} size="sm" /> : null}
        <span className="rb-pickerfield__name">{selected?.name}</span>
        <FiChevronRight aria-hidden="true" />
      </button>

      <Modal
        open={open}
        onClose={close}
        variant="sheet"
        title={t("recipes:books.picker.title")}
        initialFocusRef={books.length > SEARCH_THRESHOLD ? inputRef : undefined}
      >
        {books.length > SEARCH_THRESHOLD ? (
          <div className="rb-search">
            <FiSearch aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("recipes:books.picker.searchPlaceholder")}
              aria-label={t("recipes:books.picker.searchPlaceholder")}
              autoComplete="off"
            />
          </div>
        ) : null}
        {filtered.length ? (
          <ul className="rb-list">
            {filtered.map((book) => {
              const isSelected = book.id === selected?.id;
              return (
                <li key={book.id}>
                  <button
                    type="button"
                    className={cx("rb-row", isSelected && "is-selected")}
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => {
                      onSelect(book.id);
                      close();
                    }}
                  >
                    <BookIcon emoji={book.emoji} isSystem={book.isSystem} size="sm" />
                    <span className="rb-row__title">{book.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rb-hint">{t("recipes:books.picker.noMatch", { query: query.trim() })}</p>
        )}
        {onCreateBook ? (
          <button
            type="button"
            className="rb-row rb-row--new"
            onClick={() => {
              close();
              onCreateBook();
            }}
          >
            <FiPlus aria-hidden="true" />
            <span className="rb-row__title">{t("recipes:books.picker.newBook")}</span>
          </button>
        ) : null}
      </Modal>
    </>
  );
}
