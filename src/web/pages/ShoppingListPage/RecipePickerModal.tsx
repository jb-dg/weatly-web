import { useMemo, useState } from "react";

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
            <p className="kicker">Courses</p>
            <h2 id="recipe-picker-title">Ajouter depuis une recette</h2>
          </div>
          <button className="icon-button modal-close-button" type="button" onClick={onClose}>
            ×
          </button>
        </header>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher une recette"
          autoFocus
        />
        {loading ? <LoadingCard /> : null}
        {!loading && !filteredRecipes.length ? (
          <article className="recipe-picker-empty">Aucune recette trouvée.</article>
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
                {recipe.ingredients.length} ingrédient{recipe.ingredients.length > 1 ? "s" : ""}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
