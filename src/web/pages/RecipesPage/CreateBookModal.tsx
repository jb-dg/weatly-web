import { useRef, useState, type FormEvent } from "react";
import { FiCheck } from "react-icons/fi";

import { Button, Modal, SegmentedControl, TextField } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";

import type { BookFormValues, BookResult } from "./useRecipesData";

/**
 * « Nouveau livre » (CreateBookModal de l'app) : emoji (2 caractères au plus),
 * nom, Privé / Partagé avec le foyer (seulement avec un foyer), « Créer le livre ».
 * Ferme la modale quand le livre est créé ; sinon affiche l'erreur de l'app.
 */
export function CreateBookModal({
  open,
  hasHousehold,
  onCreate,
  onClose,
}: {
  open: boolean;
  hasHousehold: boolean;
  onCreate: (values: BookFormValues) => Promise<BookResult<unknown>>;
  onClose: () => void;
}) {
  const { t } = useT();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [shared, setShared] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Formulaire vierge à chaque ouverture (ajusté pendant le rendu).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName("");
      setEmoji("");
      setShared(false);
      setError("");
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const result = await onCreate({ name, emoji, shared: hasHousehold && shared });
    setSubmitting(false);
    if (result.ok) onClose();
    else setError(result.error);
  };

  return (
    <Modal open={open} onClose={onClose} title={t("recipes:books.create.title")} variant="sheet" initialFocusRef={nameRef}>
      <form className="rb-form" onSubmit={(event) => void submit(event)} noValidate>
        <div className="rb-form__row">
          <TextField
            className="rb-form__emoji"
            label={t("web:recipes.bookEmojiLabel")}
            value={emoji}
            maxLength={2}
            placeholder="🍰"
            onChange={(event) => setEmoji(event.target.value)}
          />
          <TextField
            ref={nameRef}
            className="rb-form__grow"
            label={t("recipes:books.create.namePlaceholder")}
            value={name}
            placeholder={t("recipes:books.create.namePlaceholder")}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError("");
            }}
            error={error || undefined}
          />
        </div>
        {hasHousehold ? (
          <SegmentedControl
            ariaLabel={t("web:recipes.visibilityAria")}
            value={shared ? "shared" : "private"}
            onChange={(value) => setShared(value === "shared")}
            options={[
              { value: "private", label: t("recipes:books.create.private") },
              { value: "shared", label: t("recipes:books.create.shared") },
            ]}
          />
        ) : (
          <p className="rb-hint">{t("recipes:books.create.noHouseholdHint")}</p>
        )}
        <Button type="submit" loading={submitting} loadingLabel={t("common:saving")}>
          <FiCheck aria-hidden="true" /> {t("recipes:books.create.submit")}
        </Button>
      </form>
    </Modal>
  );
}
