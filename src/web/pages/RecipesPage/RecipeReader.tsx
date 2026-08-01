import { FiArrowLeft, FiEdit2 } from "react-icons/fi";

import type { Recipe } from "@/features/recipes/types";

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
  return (
    <section className="recipe-reader-page">
      <button className="reader-back-button" type="button" onClick={onBack}>
        <FiArrowLeft /> Retour à {bookName}
      </button>
      <header className="recipe-reader-hero">
        <div className="recipe-reader-title">
          <p className="kicker">Recette ouverte</p>
          <h1>{recipe.title}</h1>
          <div className="recipe-reader-meta">
            <span>{recipe.difficulty}</span>
            <span>{recipe.servings} pers.</span>
            {recipe.duration ? <span>{recipe.duration}</span> : null}
          </div>
        </div>
        <button className="secondary-button" type="button" onClick={onEdit}>
          <FiEdit2 /> Modifier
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
            <p className="kicker">Préparation</p>
            <h2>Détails de la recette</h2>
          </div>
        </header>
        {recipe.description ? <p className="recipe-reader-note">{recipe.description}</p> : null}
        <div className="recipe-reader-grid">
          <div>
            <h3>Ingrédients</h3>
            {recipe.ingredients.length ? (
              <ul>
                {recipe.ingredients.map((ingredient) => (
                  <li key={ingredient.id}>
                    {[ingredient.quantity, ingredient.unit, ingredient.name]
                      .filter(Boolean)
                      .join(" ")}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aucun ingrédient renseigné.</p>
            )}
          </div>
          <div>
            <h3>Étapes</h3>
            {recipe.steps.length ? (
              <ol>
                {recipe.steps.map((step) => (
                  <li key={step.id}>{step.text}</li>
                ))}
              </ol>
            ) : (
              <p>Aucune étape renseignée.</p>
            )}
          </div>
        </div>
      </section>
    </section>
  );
}
