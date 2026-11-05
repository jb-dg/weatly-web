import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n/useT";
import { FiImage } from "react-icons/fi";

import {
  createIngredient,
  createRecipeStep,
  DIFFICULTIES,
  INGREDIENT_UNITS,
  type RecipeFormState,
  type RecipeInput,
} from "@/features/recipes/types";
import { difficultyLabel, unitLabel } from "@/lib/i18n/labels";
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
  const { t } = useT();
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
          ? t("recipes:editor.photoUnavailable")
          : t("recipes:editor.photoFailed"),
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
      setError(t("recipes:create.saveFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-stack">
      <label>
        {t("recipes:editor.title")}
        <input value={form.title} onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} disabled={submitting} />
      </label>
      <div className="form-row">
        <label>
          {t("recipes:editor.duration")}
          <input
            placeholder={t("web:recipes.durationPlaceholder")}
            value={form.duration}
            onChange={(event) => setForm((prev) => ({ ...prev, duration: event.target.value }))}
            disabled={submitting}
          />
        </label>
        <label>
          {t("recipes:editor.servings")}
          <input
            value={form.servings}
            onChange={(event) => setForm((prev) => ({ ...prev, servings: event.target.value }))}
            disabled={submitting}
          />
        </label>
      </div>

      <div>
        <p className="kicker">{t("recipes:editor.difficulty")}</p>
        <div className="choice-chip-row">
          {DIFFICULTIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`choice-chip ${form.difficulty === item ? "is-active" : ""}`}
              onClick={() => setForm((prev) => ({ ...prev, difficulty: item }))}
              disabled={submitting}
            >
              {difficultyLabel(t, item)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="item-card-header">
          <p className="kicker">{t("recipes:editor.photos")}</p>
          <button className="text-button" type="button" onClick={handleAddImage} disabled={uploadingImage}>
            <FiImage aria-hidden="true" /> {uploadingImage ? t("common:sending") : t("recipes:editor.addPhoto")}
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
                      {isCover ? t("recipes:editor.cover") : t("recipes:editor.setCover")}
                    </button>
                    <button type="button" className="photo-action" onClick={() => handleRemoveImage(url)}>
                      {t("recipes:editor.removePhoto")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="photo-empty">{t("recipes:editor.noPhoto")}</p>
        )}
      </div>

      <div>
        <p className="kicker">{t("recipes:editor.ingredients")}</p>
        <div className="form-stack">
          {form.ingredients.map((ingredient, index) => (
            <div className="item-card" key={ingredient.id}>
              <div className="item-card-header">
                <strong>{t("recipes:editor.ingredientNumber", { number: index + 1 })}</strong>
                {form.ingredients.length > 1 ? (
                  <button type="button" className="item-remove-link" onClick={() => handleRemoveIngredient(ingredient.id)}>
                    {t("recipes:editor.remove")}
                  </button>
                ) : null}
              </div>
              <input
                placeholder={t("recipes:editor.ingredientPlaceholder")}
                aria-label={t("recipes:editor.ingredientName")}
                value={ingredient.name}
                onChange={(event) => handleIngredientChange(ingredient.id, "name", event.target.value)}
                disabled={submitting}
              />
              <div className="form-row">
                <input
                  placeholder={t("recipes:editor.quantity")}
                  aria-label={t("recipes:editor.quantity")}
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
                      {unitLabel(t, unit)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
          <button className="add-item-button" type="button" onClick={handleAddIngredient} disabled={submitting}>
            {t("recipes:editor.addIngredient")}
          </button>
        </div>
      </div>

      <label>
        {t("recipes:editor.note")}
        <textarea
          placeholder={t("recipes:editor.notePlaceholder")}
          value={form.description}
          onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
          rows={4}
          disabled={submitting}
        />
      </label>

      <div>
        <p className="kicker">{t("recipes:editor.steps")}</p>
        <div className="form-stack">
          {form.steps.map((recipeStep, index) => (
            <div className="item-card" key={recipeStep.id}>
              <div className="item-card-header">
                <strong>{t("recipes:editor.stepNumber", { number: index + 1 })}</strong>
                {form.steps.length > 1 ? (
                  <button type="button" className="item-remove-link" onClick={() => handleRemoveStep(recipeStep.id)}>
                    {t("recipes:editor.remove")}
                  </button>
                ) : null}
              </div>
              <textarea
                placeholder={t("recipes:editor.stepPlaceholder")}
                value={recipeStep.text}
                onChange={(event) => handleStepChange(recipeStep.id, event.target.value)}
                rows={3}
                disabled={submitting}
              />
            </div>
          ))}
          <button className="add-item-button" type="button" onClick={handleAddStep} disabled={submitting}>
            {t("recipes:editor.addStep")}
          </button>
        </div>
      </div>

      <label>
        {t("recipes:editor.sourceLink")}
        <input
          placeholder={t("recipes:editor.sourcePlaceholder")}
          value={form.sourceUrl}
          onChange={(event) => setForm((prev) => ({ ...prev, sourceUrl: event.target.value }))}
          autoCapitalize="none"
          disabled={submitting}
        />
      </label>

      {error ? <p className="form-message">{error}</p> : null}

      <button className="primary-button" type="button" disabled={!canSubmit} onClick={() => void handleSubmit()}>
        {submitting ? t("common:saving") : submitLabel}
      </button>
    </div>
  );
}
