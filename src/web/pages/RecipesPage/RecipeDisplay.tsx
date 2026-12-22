import { useMemo, useState, type ReactNode } from "react";
import { FiClock, FiExternalLink, FiImage, FiUser } from "react-icons/fi";

import { cx } from "@/components/ui/cx";
import type { Difficulty, Ingredient, RecipeStep } from "@/features/recipes/types";
import { formatDurationLabel } from "@/features/recipes/types";
import { unitLabel } from "@/lib/i18n/labels";
import { useT } from "@/lib/i18n/useT";

import { DifficultyChip } from "./parts";

// Ce que toute recette (Recipe, RecipeFormState) porte pour s'afficher en lecture.
export type DisplayableRecipe = {
  title: string;
  difficulty: Difficulty;
  servings: number | string;
  duration: string;
  description: string;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  sourceUrl: string;
  imageUrls: string[];
  coverImageUrl: string;
};

// Le lien source vient d'une saisie ou d'un import : seul http(s) devient un lien
// cliquable (jamais javascript: ni data:).
const isHttpUrl = (value: string) => /^https?:\/\//i.test(value.trim());

/**
 * Lecture d'une recette (RecipeDisplay de l'app) : pastilles difficulté /
 * personnes / durée, photos (la couverture d'abord), note, ingrédients, étapes,
 * lien source. Le titre est dans l'en-tête de la page, pas ici.
 */
export function RecipeDisplay({
  recipe,
  bookSlot,
}: {
  recipe: DisplayableRecipe;
  /** Section « Livre » de la fiche (RecipeScreen) : rangée avec la note et la source. */
  bookSlot?: ReactNode;
}) {
  const { t } = useT();
  const [active, setActive] = useState(0);
  const ingredients = recipe.ingredients.filter((item) => item.name.trim() || item.quantity.trim());
  const steps = recipe.steps.filter((step) => step.text.trim());
  const cover = recipe.coverImageUrl || recipe.imageUrls[0];
  // La couverture ouvre le diaporama, les autres photos suivent dans leur ordre.
  const images = useMemo(
    () => (recipe.imageUrls.length ? [cover, ...recipe.imageUrls.filter((url) => url !== cover)].filter(Boolean) : []),
    [recipe.imageUrls, cover],
  );
  const current = images[Math.min(active, images.length - 1)];

  return (
    <div className="rb-display">
      <div className="rb-display__meta">
        <DifficultyChip t={t} difficulty={recipe.difficulty} />
        <span className="rb-chip">
          <FiUser aria-hidden="true" />
          {t("recipes:card.servings", { count: Number(recipe.servings) || 1 })}
        </span>
        {recipe.duration.trim() ? (
          <span className="rb-chip">
            <FiClock aria-hidden="true" />
            {formatDurationLabel(recipe.duration)}
          </span>
        ) : null}
      </div>

      {/* Variante A « Cuisine » (ordinateur, ≥ 1024 px) : à gauche, fixes pendant la lecture, les
          ingrédients, la note, le livre et la source ; à droite, la photo (bandeau, absente s'il n'y en
          a pas) puis les étapes. Sous 1024 px les deux colonnes se défont (voir recipes.css). */}
      <div className="rb-display__side">
        <section className="rb-display__ingredients" aria-labelledby="rb-ingredients">
          <h2 id="rb-ingredients" className="rb-display__label">
            {t("recipes:display.ingredients")}
          </h2>
          {ingredients.length ? (
            <ul className="rb-display__list">
              {ingredients.map((ingredient) => (
                <li key={ingredient.id}>
                  <span>{ingredient.name}</span>
                  <span className="rb-display__qty">
                    {[ingredient.quantity, ingredient.unit && unitLabel(t, ingredient.unit)].filter(Boolean).join(" ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rb-hint">{t("recipes:display.noIngredients")}</p>
          )}
        </section>

        {recipe.description.trim() ? (
          <section className="rb-display__notebox" aria-labelledby="rb-note">
            <h2 id="rb-note" className="rb-display__label">
              {t("recipes:display.note")}
            </h2>
            <p className="rb-display__note">{recipe.description}</p>
          </section>
        ) : null}

        {bookSlot ? <div className="rb-display__bookbox">{bookSlot}</div> : null}

        {recipe.sourceUrl ? (
          <section className="rb-display__sourcebox" aria-labelledby="rb-source">
            <h2 id="rb-source" className="rb-display__label">
              {t("recipes:display.source")}
            </h2>
            {isHttpUrl(recipe.sourceUrl) ? (
              <a className="rb-display__source" href={recipe.sourceUrl.trim()} target="_blank" rel="noopener noreferrer">
                <FiExternalLink aria-hidden="true" />
                <span>{recipe.sourceUrl}</span>
              </a>
            ) : (
              <p className="rb-display__source">{recipe.sourceUrl}</p>
            )}
          </section>
        ) : null}
      </div>
      <div className="rb-display__main">
        <div className={cx("rb-display__photos", !current && "is-empty")}>
          {current ? (
            <img className="rb-display__cover" src={current} alt={recipe.title} />
          ) : (
            <span className="rb-display__cover rb-thumb-empty" aria-hidden="true">
              <FiImage />
            </span>
          )}
          {images.length > 1 ? (
            <ul className="rb-display__thumbs">
              {images.map((url, index) => (
                <li key={url}>
                  <button
                    type="button"
                    className={cx("rb-display__thumb", index === active && "is-active")}
                    aria-pressed={index === active}
                    aria-label={`${t("recipes:editor.photos")} ${index + 1}`}
                    onClick={() => setActive(index)}
                  >
                    <img src={url} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <section className="rb-display__stepsbox" aria-labelledby="rb-steps">
          <h2 id="rb-steps" className="rb-display__label">
            {t("recipes:display.steps")}
          </h2>
          {steps.length ? (
            <ol className="rb-display__steps">
              {steps.map((step) => (
                <li key={step.id}>{step.text}</li>
              ))}
            </ol>
          ) : (
            <p className="rb-hint">{t("recipes:display.noSteps")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
