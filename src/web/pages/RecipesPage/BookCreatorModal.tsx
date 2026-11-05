import type { FormEvent } from "react";
import { useT } from "@/lib/i18n/useT";
import { FiBookOpen } from "react-icons/fi";

export function BookCreatorModal({
  name,
  error,
  onNameChange,
  onClose,
  onSubmit,
  shared,
  onSharedChange,
  hasHousehold,
}: {
  name: string;
  error: string;
  onNameChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  shared: boolean;
  onSharedChange: (value: boolean) => void;
  hasHousehold: boolean;
}) {
  const { t } = useT();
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
            <p className="kicker">{t("recipes:bookScreen.fallbackName")}</p>
            <h2 id="book-creator-title">{t("recipes:books.create.title")}</h2>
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
              placeholder={t("recipes:books.create.namePlaceholder")}
            />
          </label>
          {hasHousehold ? (
            <fieldset className="form-stack">
              <label>
                <input
                  type="radio"
                  name="book-visibility"
                  checked={!shared}
                  onChange={() => onSharedChange(false)}
                />{" "}
                {t("recipes:books.create.private")}
              </label>
              <label>
                <input
                  type="radio"
                  name="book-visibility"
                  checked={shared}
                  onChange={() => onSharedChange(true)}
                />{" "}
                {t("recipes:books.create.shared")}
              </label>
            </fieldset>
          ) : (
            <p className="muted-line">{t("recipes:books.create.noHouseholdHint")}</p>
          )}
          {error ? <p className="form-message">{error}</p> : null}
          <button className="primary-button compact" type="submit">
            <FiBookOpen aria-hidden="true" /> {t("recipes:books.create.submit")}
          </button>
        </form>
      </section>
    </div>
  );
}
