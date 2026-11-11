import { FiChevronRight } from "react-icons/fi";

import { EmptyState, Modal } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { RecipeBook } from "@/lib/recipeBooks";

import { BookIcon } from "./parts";

/** « Déplacer vers un autre livre » (MoveRecipeToBookModal de l'app) : seulement les livres personnalisés. */
export function MoveRecipeModal({
  open,
  recipeTitle,
  currentBookName,
  targetBooks,
  onSelectBook,
  onClose,
}: {
  open: boolean;
  recipeTitle: string;
  currentBookName: string;
  targetBooks: RecipeBook[];
  onSelectBook: (bookId: string) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  return (
    <Modal open={open} onClose={onClose} variant="sheet" title={t("recipes:books.move.title", { title: recipeTitle })}>
      <p className="rb-hint">{t("recipes:books.move.subtitle", { book: currentBookName })}</p>
      {targetBooks.length ? (
        <ul className="rb-list">
          {targetBooks.map((book) => (
            <li key={book.id}>
              <button type="button" className="rb-row" onClick={() => onSelectBook(book.id)}>
                <BookIcon emoji={book.emoji} isSystem={false} size="sm" />
                <span className="rb-row__title">{book.name}</span>
                <FiChevronRight aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          headingLevel={3}
          title={t("recipes:books.move.emptyTitle")}
          description={t("recipes:books.move.emptySubtitle")}
        />
      )}
    </Modal>
  );
}
