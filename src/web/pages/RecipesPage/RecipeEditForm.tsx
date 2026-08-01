import { useMemo, useState } from "react";
import { FiImage } from "react-icons/fi";

import {
  createIngredient,
  createRecipeStep,
  DIFFICULTIES,
  INGREDIENT_UNITS,
  type RecipeFormState,
  type RecipeInput,
} from "@/features/recipes/types";
import { pickAndUploadImage } from "@/lib/mediaUpload";

export function RecipeEditForm({
  initialValues,
  submitLabel,
  uploadPathPrefix,
  onSubmit,
}: {
  initialValues: RecipeFormState;
  submitLabel: string;
  uploadPathPrefix: string;
  onSubmit: (values: RecipeInput) => Promise<void>;
}) {
  const [form, setForm] = useState<RecipeFormState>(initialValues);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = useMemo(
    () =>
      Boolean(form.title.trim()) &&
      Number(form.servings) > 0 &&
      form.ingredients.some((item) => item.name.trim() && item.quantity.trim()) &&
      form.steps.some((item) => item.text.trim()) &&
      !submitting,
    [form, submitting],
  );

  const handleIngredientChange = (id: string, field: "name" | "quantity" | "unit", value: string) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }));
  };

  const handleAddIngredient = () => {
    setForm((prev) => ({ ...prev, ingredients: [...prev.ingredients, createIngredient()] }));
  };

  const handleRemoveIngredient = (id: string) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.length === 1 ? prev.ingredients : prev.ingredients.filter((item) => item.id !== id),
    }));
  };

  const handleStepChange = (id: string, value: string) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((item) => (item.id === id ? { ...item, text: value } : item)),
    }));
  };

  const handleAddStep = () => {
    setForm((prev) => ({ ...prev, steps: [...prev.steps, createRecipeStep(prev.steps.length + 1)] }));
  };

  const handleRemoveStep = (id: string) => {
    setForm((prev) => {
      const nextSteps = prev.steps.length === 1 ? prev.steps : prev.steps.filter((item) => item.id !== id);
      return { ...prev, steps: nextSteps.map((item, index) => ({ ...item, order: index + 1 })) };
    });
  };

  const handleAddImage = async () => {
    if (uploadingImage) return;
    setUploadingImage(true);
    setError("");
    try {
      const url = await pickAndUploadImage({
        pathPrefix: uploadPathPrefix,
        fileNamePrefix: "recipe",
        aspect: [4, 3],
      });
      if (!url) return;

      setForm((prev) => ({
        ...prev,
        imageUrls: [...prev.imageUrls, url],
        coverImageUrl: prev.coverImageUrl || url,
      }));
    } catch (uploadError) {
      console.error("upload recipe image", uploadError);
      setError(
        uploadError instanceof Error && uploadError.message === "media-bucket-not-found"
          ? "Migration Supabase requise: le bucket media n'existe pas encore."
          : "Impossible d'ajouter cette photo. Vérifie les permissions et réessaie.",
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = (url: string) => {
    setForm((prev) => {
      const nextUrls = prev.imageUrls.filter((item) => item !== url);
      return {
        ...prev,
        imageUrls: nextUrls,
        coverImageUrl: prev.coverImageUrl === url ? nextUrls[0] ?? "" : prev.coverImageUrl,
      };
    });
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError("");

    const payload: RecipeInput = {
      title: form.title.trim(),
      duration: form.duration.trim(),
      description: form.description.trim(),
      servings: Number(form.servings) || 1,
      difficulty: form.difficulty,
      ingredients: form.ingredients
        .filter((item) => item.name.trim() && item.quantity.trim())
        .map((item) => ({ ...item, name: item.name.trim(), quantity: item.quantity.trim() })),
      steps: form.steps
        .filter((item) => item.text.trim())
        .map((item, index) => ({ ...item, order: index + 1, text: item.text.trim() })),
      source_url: form.sourceUrl.trim() || null,
      image_urls: form.imageUrls,
      cover_image_url: form.coverImageUrl || form.imageUrls[0] || null,
    };

    try {
      await onSubmit(payload);
    } catch (submitError) {
      console.error("save recipe", submitError);
      setError("Impossible d'enregistrer la recette. Réessaie plus tard.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-stack">
      <label>
        Titre
        <input value={form.title} onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} disabled={submitting} />
      </label>
      <div className="form-row">
        <label>
          Durée
          <input
            placeholder="ex: 40 min"
            value={form.duration}
            onChange={(event) => setForm((prev) => ({ ...prev, duration: event.target.value }))}
            disabled={submitting}
          />
        </label>
        <label>
          Nombre de personnes
          <input
            value={form.servings}
            onChange={(event) => setForm((prev) => ({ ...prev, servings: event.target.value }))}
            disabled={submitting}
          />
        </label>
      </div>

      <div>
        <p className="kicker">Difficulté</p>
        <div className="choice-chip-row">
          {DIFFICULTIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`choice-chip ${form.difficulty === item ? "is-active" : ""}`}
              onClick={() => setForm((prev) => ({ ...prev, difficulty: item }))}
              disabled={submitting}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="item-card-header">
          <p className="kicker">Photos</p>
          <button className="text-button" type="button" onClick={handleAddImage} disabled={uploadingImage}>
            <FiImage /> {uploadingImage ? "Upload..." : "Ajouter"}
          </button>
        </div>
        {form.imageUrls.length ? (
          <div className="photo-grid">
            {form.imageUrls.map((url) => {
              const isCover = (form.coverImageUrl || form.imageUrls[0]) === url;
              return (
                <div className="photo-tile" key={url}>
                  <img src={url} alt="" />
                  <div className="photo-actions">
                    <button
                      type="button"
                      className={`photo-action ${isCover ? "is-active" : ""}`}
                      onClick={() => setForm((prev) => ({ ...prev, coverImageUrl: url }))}
                    >
                      {isCover ? "Couverture" : "Définir"}
                    </button>
                    <button type="button" className="photo-action" onClick={() => handleRemoveImage(url)}>
                      Retirer
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="photo-empty">Aucune photo ajoutée.</p>
        )}
      </div>

      <div>
        <p className="kicker">Ingrédients</p>
        <div className="form-stack">
          {form.ingredients.map((ingredient, index) => (
            <div className="item-card" key={ingredient.id}>
              <div className="item-card-header">
                <strong>Ingrédient {index + 1}</strong>
                {form.ingredients.length > 1 ? (
                  <button type="button" className="item-remove-link" onClick={() => handleRemoveIngredient(ingredient.id)}>
                    Supprimer
                  </button>
                ) : null}
              </div>
              <input
                placeholder="Nom (ex: Carottes)"
                value={ingredient.name}
                onChange={(event) => handleIngredientChange(ingredient.id, "name", event.target.value)}
                disabled={submitting}
              />
              <div className="form-row">
                <input
                  placeholder="Quantité"
                  value={ingredient.quantity}
                  onChange={(event) => handleIngredientChange(ingredient.id, "quantity", event.target.value)}
                  disabled={submitting}
                />
                <div className="choice-chip-row">
                  {INGREDIENT_UNITS.map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      className={`choice-chip compact ${ingredient.unit === unit ? "is-active" : ""}`}
                      onClick={() => handleIngredientChange(ingredient.id, "unit", unit)}
                      disabled={submitting}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
          <button className="add-item-button" type="button" onClick={handleAddIngredient} disabled={submitting}>
            + Ajouter un ingrédient
          </button>
        </div>
      </div>

      <label>
        Note ou introduction (optionnel)
        <textarea
          value={form.description}
          onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
          rows={4}
          disabled={submitting}
        />
      </label>

      <div>
        <p className="kicker">Étapes</p>
        <div className="form-stack">
          {form.steps.map((recipeStep, index) => (
            <div className="item-card" key={recipeStep.id}>
              <div className="item-card-header">
                <strong>Étape {index + 1}</strong>
                {form.steps.length > 1 ? (
                  <button type="button" className="item-remove-link" onClick={() => handleRemoveStep(recipeStep.id)}>
                    Supprimer
                  </button>
                ) : null}
              </div>
              <textarea
                placeholder="Décris cette étape"
                value={recipeStep.text}
                onChange={(event) => handleStepChange(recipeStep.id, event.target.value)}
                rows={3}
                disabled={submitting}
              />
            </div>
          ))}
          <button className="add-item-button" type="button" onClick={handleAddStep} disabled={submitting}>
            + Ajouter une étape
          </button>
        </div>
      </div>

      <label>
        Lien source (optionnel)
        <input
          value={form.sourceUrl}
          onChange={(event) => setForm((prev) => ({ ...prev, sourceUrl: event.target.value }))}
          autoCapitalize="none"
          disabled={submitting}
        />
      </label>

      {error ? <p className="form-message">{error}</p> : null}

      <button className="primary-button" type="button" disabled={!canSubmit} onClick={() => void handleSubmit()}>
        {submitting ? "Enregistrement..." : submitLabel}
      </button>
    </div>
  );
}
