import { useT } from "@/lib/i18n/useT";
import { FiArrowLeft, FiEdit2 } from "react-icons/fi";

import type { Recipe } from "@/features/recipes/types";
import { difficultyLabel, unitLabel } from "@/lib/i18n/labels";

export function RecipeReader({
  recipe,
  bookName,
  onBack,
  onEdit,
}: {
  recipe: Recipe;
  bookName: string;
  onBack: () => void;
  onEdit: () => void;
}) {
  const { t } = useT();
  return (
    <section className="recipe-reader-page">
      <button className="reader-back-button" type="button" onClick={onBack}>
        <FiArrowLeft aria-hidden="true" /> {t("web:recipes.backTo", { book: bookName })}
      </button>
      <header className="recipe-reader-hero">
        <div className="recipe-reader-title">
          <p className="kicker">{t("recipes:view.kicker")}</p>
          <h1>{recipe.title}</h1>
          <div className="recipe-reader-meta">
            <span>{difficultyLabel(t, recipe.difficulty)}</span>
            <span>{t("recipes:card.servings", { count: recipe.servings })}</span>
            {recipe.duration ? <span>{recipe.duration}</span> : null}
          </div>
        </div>
        <button className="secondary-button" type="button" onClick={onEdit}>
          <FiEdit2 aria-hidden="true" /> {t("recipes:view.edit")}
        </button>
      </header>
      {recipe.coverImageUrl ? (
        <div className="recipe-reader-cover">
          <img src={recipe.coverImageUrl} alt="" />
        </div>
      ) : null}
      {recipe.imageUrls.length > 1 ? (
        <div className="photo-grid">
          {recipe.imageUrls
            .filter((url) => url !== recipe.coverImageUrl)
            .map((url) => (
              <div className="photo-tile" key={url}>
                <img src={url} alt="" />
              </div>
            ))}
        </div>
      ) : null}
      <section className="soft-panel recipe-reader">
        <header className="recipe-reader-header">
          <div>
            <p className="kicker">{t("web:recipes.preparationKicker")}</p>
            <h2>{t("web:recipes.detailsTitle")}</h2>
          </div>
        </header>
        {recipe.description ? <p className="recipe-reader-note">{recipe.description}</p> : null}
        <div className="recipe-reader-grid">
          <div>
            <h3>{t("recipes:display.ingredients")}</h3>
            {recipe.ingredients.length ? (
              <ul>
                {recipe.ingredients.map((ingredient) => (
                  <li key={ingredient.id}>
                    {[ingredient.quantity, ingredient.unit ? unitLabel(t, ingredient.unit) : "", ingredient.name]
                      .filter(Boolean)
                      .join(" ")}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t("recipes:display.noIngredients")}</p>
            )}
          </div>
          <div>
            <h3>{t("recipes:display.steps")}</h3>
            {recipe.steps.length ? (
              <ol>
                {recipe.steps.map((step) => (
                  <li key={step.id}>{step.text}</li>
                ))}
              </ol>
            ) : (
              <p>{t("recipes:display.noSteps")}</p>
            )}
          </div>
        </div>
      </section>
    </section>
  );
}
