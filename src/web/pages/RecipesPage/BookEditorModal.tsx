import type { FormEvent } from "react";
import { FiTrash2 } from "react-icons/fi";

import type { RecipeBook } from "@/features/recipes/books";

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
            <p className="kicker">Livre</p>
            <h2 id="book-editor-title">Modifier le livre</h2>
          </div>
          <button className="icon-button modal-close-button" type="button" onClick={onClose}>
            ×
          </button>
        </header>
        <form className="form-stack" onSubmit={onSubmit}>
          <label>
            Nom du livre
            <input
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              autoFocus
            />
          </label>
          {error ? <p className="form-message">{error}</p> : null}
          <div className="book-editor-actions">
            <button className="primary-button compact" type="submit">
              Enregistrer
            </button>
            <button className="danger-button" type="button" onClick={onDelete}>
              <FiTrash2 /> Supprimer
            </button>
          </div>
        </form>
        <p className="book-editor-hint">
          Supprimer "{book.name}" retire seulement le livre. Les recettes restent
          dans le livre du foyer.
        </p>
      </section>
    </div>
  );
}
