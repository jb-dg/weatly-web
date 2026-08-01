import type { FormEvent } from "react";
import { FiBookOpen } from "react-icons/fi";

export function BookCreatorModal({
  name,
  error,
  onNameChange,
  onClose,
  onSubmit,
}: {
  name: string;
  error: string;
  onNameChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="book-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-creator-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <p className="kicker">Livre</p>
            <h2 id="book-creator-title">Créer un livre</h2>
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
              placeholder="Ex. Recettes italiennes"
            />
          </label>
          {error ? <p className="form-message">{error}</p> : null}
          <button className="primary-button compact" type="submit">
            <FiBookOpen /> Créer le livre
          </button>
        </form>
      </section>
    </div>
  );
}
