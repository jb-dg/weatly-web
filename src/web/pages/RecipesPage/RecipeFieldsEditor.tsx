import { useState, type ReactNode } from "react";

import { Button, ErrorBanner, SegmentedControl, TextField } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import {
  createIngredient,
  createRecipeStep,
  DIFFICULTIES,
  INGREDIENT_UNITS,
  type Difficulty,
  type Ingredient,
  type IngredientUnit,
  type RecipeStep,
} from "@/features/recipes/types";
import { difficultyLabel, unitLabel } from "@/lib/i18n/labels";
import { useT } from "@/lib/i18n/useT";
import { pickAndUploadImage } from "@/lib/mediaUpload";

import { DurationField } from "./DurationField";

// Champs communs à toute recette en cours d'édition : RecipeFormState (modifier
// une recette) et AddRecipeDraft (assistant d'ajout) en sont des cas particuliers.
export type RecipeFieldsValue = {
  title: string;
  duration: string;
  servings: string;
  difficulty: Difficulty;
  ingredients: Ingredient[];
  description: string;
  steps: RecipeStep[];
  sourceUrl: string;
  imageUrls: string[];
  coverImageUrl: string;
};

export type RecipeFieldsSection = "infos" | "ingredients" | "steps";

/**
 * L'unique endroit où se modifient les champs d'une recette (RecipeFieldsEditor
 * de l'app) : titre, durée, personnes, difficulté, photos, note, lien source,
 * ingrédients (les 9 unités), étapes. Contrôlé : aucun état de formulaire interne.
 * `section` n'affiche qu'une tranche (onglets Infos / Ingrédients / Étapes).
 */
export function RecipeFieldsEditor<T extends RecipeFieldsValue>({
  value,
  onChange,
  uploadPathPrefix,
  disabled = false,
  section,
  infosHeader,
}: {
  value: T;
  onChange: (updater: (prev: T) => T) => void;
  uploadPathPrefix?: string;
  disabled?: boolean;
  section?: RecipeFieldsSection;
  /** Affiché en tête de la section Infos (le « Livre de destination »). */
  infosHeader?: ReactNode;
}) {
  const { t } = useT();
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [lastIngredientId, setLastIngredientId] = useState<string | null>(null);
  const [lastStepId, setLastStepId] = useState<string | null>(null);

  const setIngredient = (id: string, field: "name" | "quantity" | "unit", text: string) =>
    onChange((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((item) => (item.id === id ? { ...item, [field]: text } : item)),
    }));

  const addIngredient = () => {
    const next = createIngredient();
    onChange((prev) => ({ ...prev, ingredients: [...prev.ingredients, next] }));
    setLastIngredientId(next.id);
  };

  const removeIngredient = (id: string) =>
    onChange((prev) => ({
      ...prev,
      ingredients: prev.ingredients.length === 1 ? prev.ingredients : prev.ingredients.filter((item) => item.id !== id),
    }));

  const setStep = (id: string, text: string) =>
    onChange((prev) => ({
      ...prev,
      steps: prev.steps.map((item) => (item.id === id ? { ...item, text } : item)),
    }));

  const addStep = () => {
    const next = createRecipeStep(value.steps.length + 1);
    onChange((prev) => ({ ...prev, steps: [...prev.steps, next] }));
    setLastStepId(next.id);
  };

  const removeStep = (id: string) =>
    onChange((prev) => {
      const next = prev.steps.length === 1 ? prev.steps : prev.steps.filter((item) => item.id !== id);
      return { ...prev, steps: next.map((item, index) => ({ ...item, order: index + 1 })) };
    });

  // Photo : même envoi que l'app (media/recipes/<userId>/recipe-<date>.jpg, JPEG
  // 0,86, sans réduction de taille). Le recadrage 4:3 de l'app n'existe pas sur le web.
  const addImage = async () => {
    if (!uploadPathPrefix || uploading) return;
    setUploading(true);
    setPhotoError(null);
    try {
      const url = await pickAndUploadImage({ pathPrefix: uploadPathPrefix, fileNamePrefix: "recipe", aspect: [4, 3] });
      if (!url) return;
      onChange((prev) => ({
        ...prev,
        imageUrls: [...prev.imageUrls, url],
        coverImageUrl: prev.coverImageUrl || url,
      }));
    } catch (error) {
      console.error("upload recipe image", error);
      setPhotoError(
        error instanceof Error && error.message === "media-bucket-not-found"
          ? `${t("recipes:editor.photoUnavailableTitle")}. ${t("recipes:editor.photoUnavailable")}`
          : t("recipes:editor.photoFailed"),
      );
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (url: string) =>
    onChange((prev) => {
      const urls = prev.imageUrls.filter((item) => item !== url);
      return { ...prev, imageUrls: urls, coverImageUrl: prev.coverImageUrl === url ? (urls[0] ?? "") : prev.coverImageUrl };
    });

  const showInfos = !section || section === "infos";
  const showIngredients = !section || section === "ingredients";
  const showSteps = !section || section === "steps";

  return (
    <div className="rb-fields">
      {showInfos ? (
        <div className="rb-fields__section">
          {infosHeader}
          <TextField
            label={t("recipes:editor.title")}
            value={value.title}
            placeholder={t("recipes:editor.titlePlaceholder")}
            disabled={disabled}
            onChange={(event) => onChange((prev) => ({ ...prev, title: event.target.value }))}
          />
          <DurationField
            label={t("recipes:editor.duration")}
            value={value.duration}
            disabled={disabled}
            onChange={(duration) => onChange((prev) => ({ ...prev, duration }))}
          />
          <TextField
            className="rb-fields__servings"
            label={t("recipes:editor.servings")}
            value={value.servings}
            placeholder="4"
            inputMode="numeric"
            disabled={disabled}
            onChange={(event) => onChange((prev) => ({ ...prev, servings: event.target.value }))}
          />
          <div className="rb-fieldgroup">
            <span className="ui-field__label">{t("recipes:editor.difficulty")}</span>
            <SegmentedControl
              ariaLabel={t("recipes:editor.difficulty")}
              value={value.difficulty}
              disabled={disabled}
              onChange={(difficulty) => onChange((prev) => ({ ...prev, difficulty }))}
              options={DIFFICULTIES.map((item) => ({ value: item, label: difficultyLabel(t, item) }))}
            />
          </div>

          <div className="rb-fieldgroup">
            <div className="rb-fieldgroup__head">
              <span className="ui-field__label">{t("recipes:editor.photos")}</span>
              <Button
                size="sm"
                variant="secondary"
                disabled={!uploadPathPrefix || disabled}
                loading={uploading}
                loadingLabel={t("common:sending")}
                onClick={() => void addImage()}
              >
                {t("recipes:editor.addPhoto")}
              </Button>
            </div>
            {photoError ? <ErrorBanner message={photoError} onDismiss={() => setPhotoError(null)} /> : null}
            {value.imageUrls.length ? (
              <ul className="rb-photos">
                {value.imageUrls.map((url, index) => {
                  const isCover = (value.coverImageUrl || value.imageUrls[0]) === url;
                  return (
                    <li key={url} className="rb-photos__tile">
                      <img src={url} alt={`${t("recipes:editor.photos")} ${index + 1}`} />
                      <div className="rb-photos__actions">
                        <button
                          type="button"
                          className={cx("rb-photos__action", isCover && "is-active")}
                          aria-pressed={isCover}
                          disabled={disabled}
                          onClick={() => onChange((prev) => ({ ...prev, coverImageUrl: url }))}
                        >
                          {isCover ? t("recipes:editor.cover") : t("recipes:editor.setCover")}
                        </button>
                        <button
                          type="button"
                          className="rb-photos__action rb-photos__action--danger"
                          disabled={disabled}
                          onClick={() => removeImage(url)}
                        >
                          {t("recipes:editor.removePhoto")}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rb-hint">{t("recipes:editor.noPhoto")}</p>
            )}
          </div>

          <TextField
            multiline
            rows={3}
            label={t("recipes:editor.note")}
            value={value.description}
            placeholder={t("recipes:editor.notePlaceholder")}
            disabled={disabled}
            onChange={(event) => onChange((prev) => ({ ...prev, description: event.target.value }))}
          />
          <TextField
            label={t("recipes:editor.sourceLink")}
            type="url"
            value={value.sourceUrl}
            placeholder={t("recipes:editor.sourcePlaceholder")}
            autoCapitalize="none"
            disabled={disabled}
            onChange={(event) => onChange((prev) => ({ ...prev, sourceUrl: event.target.value }))}
          />
        </div>
      ) : null}

      {showIngredients ? (
        <div className="rb-fields__section">
          {section ? null : <h3 className="rb-fields__heading">{t("recipes:editor.ingredients")}</h3>}
          <ol className="rb-cards">
            {value.ingredients.map((ingredient, index) => (
              <li key={ingredient.id} className="rb-editcard">
                <div className="rb-editcard__head">
                  <strong>{t("recipes:editor.ingredientNumber", { number: index + 1 })}</strong>
                  {value.ingredients.length > 1 ? (
                    <Button
                      variant="text"
                      size="sm"
                      disabled={disabled}
                      aria-label={`${t("recipes:editor.remove")}, ${t("recipes:editor.ingredientNumber", { number: index + 1 })}`}
                      onClick={() => removeIngredient(ingredient.id)}
                    >
                      {t("recipes:editor.remove")}
                    </Button>
                  ) : null}
                </div>
                <div className="rb-editcard__row">
                  <TextField
                    className="rb-editcard__grow"
                    label={t("recipes:editor.ingredientName")}
                    value={ingredient.name}
                    placeholder={t("recipes:editor.ingredientPlaceholder")}
                    disabled={disabled}
                    autoFocus={ingredient.id === lastIngredientId}
                    onChange={(event) => setIngredient(ingredient.id, "name", event.target.value)}
                  />
                  <TextField
                    className="rb-editcard__qty"
                    label={t("recipes:editor.quantity")}
                    value={ingredient.quantity}
                    placeholder="200"
                    inputMode="decimal"
                    disabled={disabled}
                    onChange={(event) => setIngredient(ingredient.id, "quantity", event.target.value)}
                  />
                  <div className="ui-field rb-editcard__unit">
                    <label className="ui-field__label" htmlFor={`rb-unit-${ingredient.id}`}>
                      {t("recipes:editor.unit")}
                    </label>
                    <div className="ui-field__box">
                      <select
                        id={`rb-unit-${ingredient.id}`}
                        className="ui-field__control"
                        value={ingredient.unit}
                        disabled={disabled}
                        onChange={(event) => setIngredient(ingredient.id, "unit", event.target.value as IngredientUnit)}
                      >
                        {INGREDIENT_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {unitLabel(t, unit)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <Button variant="secondary" disabled={disabled} onClick={addIngredient}>
            {t("recipes:editor.addIngredient")}
          </Button>
        </div>
      ) : null}

      {showSteps ? (
        <div className="rb-fields__section">
          {section ? null : <h3 className="rb-fields__heading">{t("recipes:editor.steps")}</h3>}
          <ol className="rb-cards">
            {value.steps.map((step, index) => (
              <li key={step.id} className="rb-editcard">
                <div className="rb-editcard__head">
                  <strong>{t("recipes:editor.stepNumber", { number: index + 1 })}</strong>
                  {value.steps.length > 1 ? (
                    <Button
                      variant="text"
                      size="sm"
                      disabled={disabled}
                      aria-label={`${t("recipes:editor.remove")}, ${t("recipes:editor.stepNumber", { number: index + 1 })}`}
                      onClick={() => removeStep(step.id)}
                    >
                      {t("recipes:editor.remove")}
                    </Button>
                  ) : null}
                </div>
                <TextField
                  multiline
                  rows={3}
                  label={t("recipes:editor.stepDescription")}
                  value={step.text}
                  placeholder={t("recipes:editor.stepPlaceholder")}
                  disabled={disabled}
                  autoFocus={step.id === lastStepId}
                  onChange={(event) => setStep(step.id, event.target.value)}
                />
              </li>
            ))}
          </ol>
          <Button variant="secondary" disabled={disabled} onClick={addStep}>
            {t("recipes:editor.addStep")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
