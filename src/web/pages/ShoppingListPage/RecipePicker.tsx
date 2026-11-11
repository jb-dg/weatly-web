import { useMemo, useRef, useState } from "react";

import { Modal, Spinner } from "@/components/ui";
import type { Recipe } from "@/features/recipes/types";
import { useT } from "@/lib/i18n/useT";

/** « Depuis une recette » (RecipeSelectModal de l'app) : recherche par titre, un clic ajoute les ingrédients. */
export function RecipePicker({
  open,
  recipes,
  loading,
  onClose,
  onSelectRecipe,
}: {
  open: boolean;
  recipes: Recipe[];
  loading: boolean;
  onClose: () => void;
  /** Vrai si la fenêtre peut se fermer. */
  onSelectRecipe: (recipe: Recipe) => Promise<boolean>;
}) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  // Champ vierge à chaque ouverture (ajusté pendant le rendu).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setQuery("");
  }

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return recipes;
    return recipes.filter((recipe) => recipe.title.toLowerCase().includes(trimmed));
  }, [query, recipes]);

  const select = async (recipe: Recipe) => {
    if (busy) return;
    setBusy(true);
    try {
      if (await onSelectRecipe(recipe)) onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t("shopping:recipeModal.title")} initialFocusRef={inputRef} className="sl-picker">
      <input
        ref={inputRef}
        type="search"
        className="sl-picker__search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("shopping:recipeModal.searchPlaceholder")}
        aria-label={t("shopping:recipeModal.searchPlaceholder")}
        autoComplete="off"
      />
      {loading ? (
        <div className="sl-picker__loading">
          <Spinner label={t("common:loading")} />
        </div>
      ) : filtered.length ? (
        <ul className="sl-picker__list">
          {filtered.map((recipe) => (
            <li key={recipe.id}>
              <button type="button" className="sl-picker__option" disabled={busy} onClick={() => void select(recipe)}>
                <strong>{recipe.title}</strong>
                <span>{t("shopping:recipeModal.ingredientsCount", { count: recipe.ingredients.length })}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sl-picker__empty">{t("shopping:recipeModal.empty")}</p>
      )}
    </Modal>
  );
}
