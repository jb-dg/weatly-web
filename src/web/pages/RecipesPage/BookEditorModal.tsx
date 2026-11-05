import type { FormEvent } from "react";
import { useT } from "@/lib/i18n/useT";
import { FiTrash2 } from "react-icons/fi";

import type { RecipeBook } from "@/lib/recipeBooks";

export function BookEditorModal({
  book,
  name,
  error,
  onNameChange,
  onClose,
  onSubmit,
  onDelete,
}: {
  book: RecipeBook;
  name: string;
  error: string;
  onNameChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  onDelete: () => void;
}) {
  const { t } = useT();
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="book-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-editor-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <p className="kicker">{t("recipes:bookScreen.fallbackName")}</p>
            <h2 id="book-editor-title">{t("web:recipes.editBook")}</h2>
          </div>
          <button
            className="icon-button modal-close-button"
            type="button"
            onClick={onClose}
            aria-label={t("common:actions.close")}
          >
            ×
          </button>
        </header>
        <form className="form-stack" onSubmit={onSubmit}>
          <label>
            {t("recipes:books.create.namePlaceholder")}
            <input
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              autoFocus
            />
          </label>
          {error ? <p className="form-message">{error}</p> : null}
          <div className="book-editor-actions">
            <button className="primary-button compact" type="submit">
              {t("common:actions.save")}
            </button>
            <button className="danger-button" type="button" onClick={onDelete}>
              <FiTrash2 aria-hidden="true" /> {t("common:actions.delete")}
            </button>
          </div>
        </form>
        <p className="book-editor-hint">{t("web:recipes.deleteBookHint", { name: book.name })}</p>
      </section>
    </div>
  );
}
