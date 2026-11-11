import { useRef, useState, type FormEvent } from "react";
import { FiBook, FiCheck, FiEdit2, FiPlus, FiTrash2, FiX } from "react-icons/fi";

import { Button, IconButton, SegmentedControl } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { RecipeBook } from "@/lib/recipeBooks";

import { BookIcon } from "./parts";
import type { BookResult } from "./useRecipesData";

/**
 * En-tête du livre ouvert (partie droite de RecipeBooksSplitView de l'app) :
 * pastille emoji, nom, nombre de recettes, Privé / Partagé, « Nouvelle recette »,
 * ajout de recettes, renommage (nom + emoji) et suppression. Le livre du foyer
 * n'a ni renommage, ni partage, ni suppression.
 */
export function BookHeader({
  book,
  recipeCount,
  hasHousehold,
  onRename,
  onSharingChange,
  onDelete,
  onNewRecipe,
  onAddRecipes,
}: {
  book: RecipeBook;
  recipeCount: number;
  hasHousehold: boolean;
  onRename: (values: { name: string; emoji: string }) => Promise<BookResult>;
  onSharingChange: (shared: boolean) => void;
  onDelete: () => void;
  onNewRecipe: () => void;
  onAddRecipes: () => void;
}) {
  const { t } = useT();
  const nameRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Un renommage en cours est abandonné quand on ouvre un autre livre (ajusté pendant le rendu).
  const [bookId, setBookId] = useState(book.id);
  if (book.id !== bookId) {
    setBookId(book.id);
    setEditing(false);
    setError("");
  }

  const start = () => {
    setName(book.name);
    setEmoji(book.emoji ?? "");
    setError("");
    setEditing(true);
    requestAnimationFrame(() => nameRef.current?.focus());
  };

  const cancel = () => {
    setEditing(false);
    setError("");
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const result = await onRename({ name, emoji });
    setSaving(false);
    if (result.ok) setEditing(false);
    else setError(result.error);
  };

  return (
    <header className="rb-bookhead">
      <div className="rb-bookhead__main">
        {editing ? null : <BookIcon emoji={book.emoji} isSystem={book.isSystem} size="lg" />}
        <div className="rb-bookhead__text">
          {editing ? (
            <form className="rb-bookhead__rename" onSubmit={(event) => void save(event)} noValidate>
              <input
                className="rb-input rb-input--emoji"
                value={emoji}
                maxLength={2}
                placeholder="🍰"
                aria-label={t("web:recipes.bookEmojiLabel")}
                onChange={(event) => setEmoji(event.target.value)}
              />
              <input
                ref={nameRef}
                className="rb-input rb-input--grow"
                value={name}
                aria-label={t("recipes:books.create.namePlaceholder")}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "rb-rename-error" : undefined}
                onChange={(event) => {
                  setName(event.target.value);
                  if (error) setError("");
                }}
              />
              <IconButton type="submit" label={t("recipes:bookScreen.saveName")} icon={<FiCheck />} loading={saving} />
              <IconButton label={t("common:actions.cancel")} icon={<FiX />} onClick={cancel} />
            </form>
          ) : (
            <h2 className="rb-bookhead__title">{book.name}</h2>
          )}
          {editing && error ? (
            <p className="rb-error" id="rb-rename-error" role="alert">
              {error}
            </p>
          ) : (
            <p className="rb-bookhead__count">{t("recipes:count", { count: recipeCount })}</p>
          )}
          {!book.isSystem && !editing ? (
            <SegmentedControl
              className="rb-bookhead__sharing"
              ariaLabel={t("web:recipes.visibilityAria")}
              value={book.isShared ? "shared" : "private"}
              onChange={(value) => onSharingChange(value === "shared")}
              options={[
                { value: "private", label: t("recipes:books.create.private") },
                { value: "shared", label: t("recipes:books.create.shared"), disabled: !hasHousehold },
              ]}
            />
          ) : null}
        </div>
      </div>
      {editing ? null : (
        <div className="rb-bookhead__actions">
          <Button size="sm" onClick={onNewRecipe}>
            <FiPlus aria-hidden="true" /> {t("recipes:bookScreen.newRecipe")}
          </Button>
          {!book.isSystem ? (
            <>
              <IconButton label={t("recipes:splitView.addRecipesToBook")} icon={<FiBook />} onClick={onAddRecipes} />
              <IconButton label={t("recipes:bookScreen.editName")} icon={<FiEdit2 />} onClick={start} />
              <IconButton label={t("recipes:bookScreen.deleteBook")} icon={<FiTrash2 />} onClick={onDelete} />
            </>
          ) : null}
        </div>
      )}
    </header>
  );
}
