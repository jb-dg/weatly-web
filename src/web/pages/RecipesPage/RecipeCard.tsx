import { FiHeart, FiImage, FiMoreHorizontal } from "react-icons/fi";
import { Link } from "react-router";

import { cx } from "@/components/ui/cx";
import type { Recipe } from "@/features/recipes/types";
import { useT } from "@/lib/i18n/useT";

import { DifficultyChip, DurationChip, RecipeThumb } from "./parts";

/**
 * Carte d'une recette (RecipeCard de l'app, version grille) : couverture, titre,
 * difficulté et durée. Le titre est un vrai lien vers /recipes/:id ; le cœur
 * (favori) et le menu d'options sont des boutons à part, au-dessus de la photo.
 */
export function RecipeCard({
  recipe,
  fromBookId,
  onToggleFavorite,
  onOptions,
}: {
  recipe: Recipe;
  /** Livre affiché : le retour depuis la recette y ramène. */
  fromBookId: string;
  onToggleFavorite: (recipeId: string) => void;
  onOptions: (recipe: Recipe) => void;
}) {
  const { t } = useT();
  const photoCount = recipe.imageUrls.length;
  const hasImage = !!(recipe.coverImageUrl || recipe.imageUrls[0]);

  return (
    <article className="rb-card">
      <div className="rb-card__media">
        <RecipeThumb recipe={recipe} className="rb-card__image" />
        {hasImage && photoCount > 1 ? (
          <span className="rb-card__badge">
            <FiImage aria-hidden="true" />
            <span aria-hidden="true">{photoCount}</span>
          </span>
        ) : null}
        <button
          type="button"
          className={cx("rb-card__icon", "rb-card__favorite", recipe.isFavorite && "is-on")}
          aria-pressed={recipe.isFavorite}
          aria-label={`${recipe.isFavorite ? t("recipes:view.removeFavorite") : t("recipes:view.addFavorite")}, ${recipe.title}`}
          onClick={() => onToggleFavorite(recipe.id)}
        >
          <FiHeart aria-hidden="true" />
        </button>
        <button
          type="button"
          className="rb-card__icon rb-card__options"
          aria-haspopup="dialog"
          aria-label={`${t("recipes:card.options")}, ${recipe.title}`}
          onClick={() => onOptions(recipe)}
        >
          <FiMoreHorizontal aria-hidden="true" />
        </button>
      </div>
      <h3 className="rb-card__title">
        <Link to={`/recipes/${encodeURIComponent(recipe.id)}`} state={{ bookId: fromBookId }} className="rb-card__link">
          {recipe.title}
        </Link>
      </h3>
      <div className="rb-card__meta">
        <DifficultyChip t={t} difficulty={recipe.difficulty} />
        <DurationChip duration={recipe.duration} />
      </div>
    </article>
  );
}
