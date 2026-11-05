import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n/useT";

import type { Recipe } from "@/features/recipes/types";
import { LoadingCard } from "@/web/components/LoadingCard";

export function RecipePickerModal({
  recipes,
  loading,
  onClose,
  onSelectRecipe,
}: {
  recipes: Recipe[];
  loading: boolean;
  onClose: () => void;
  onSelectRecipe: (recipe: Recipe) => void;
}) {
  const { t } = useT();
  const [query, setQuery] = useState("");
  const filteredRecipes = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return recipes;
    return recipes.filter((recipe) => recipe.title.toLowerCase().includes(trimmed));
  }, [query, recipes]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="book-editor-modal recipe-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-picker-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <p className="kicker">{t("common:tabs.shopping")}</p>
            <h2 id="recipe-picker-title">{t("shopping:recipeModal.title")}</h2>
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
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("shopping:recipeModal.searchPlaceholder")}
          aria-label={t("shopping:recipeModal.searchPlaceholder")}
          autoFocus
        />
        {loading ? <LoadingCard /> : null}
        {!loading && !filteredRecipes.length ? (
          <article className="recipe-picker-empty">{t("shopping:recipeModal.empty")}</article>
        ) : null}
        <div className="recipe-picker-list">
          {filteredRecipes.map((recipe) => (
            <button
              className="recipe-picker-option"
              key={recipe.id}
              type="button"
              onClick={() => onSelectRecipe(recipe)}
            >
              <strong>{recipe.title}</strong>
              <span>
                {t("shopping:recipeModal.ingredientsCount", { count: recipe.ingredients.length })}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
