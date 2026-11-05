import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useT } from "@/lib/i18n/useT";
import type { AppT } from "@/lib/i18n/useT";
import {
  FiArrowLeft,
  FiClipboard,
  FiEdit3,
  FiImage,
  FiInfo,
  FiLink,
  FiRefreshCw,
  FiSave,
} from "react-icons/fi";

import {
  canContinueFromReview,
  canContinueFromSource,
  createEmptyAddRecipeDraft,
  getExtractionFromSource,
  getMissingFields,
  parseStoredAddRecipeDraft,
  toRecipeInput,
  type AddRecipeDraft,
  type DraftMissingField,
  type RecipeSourceType,
} from "@/features/recipes/addFlow";
import type { RecipeBook } from "@/lib/recipeBooks";
import {
  createIngredient,
  createRecipeStep,
  DIFFICULTIES,
  INGREDIENT_UNITS,
  type RecipeInput,
} from "@/features/recipes/types";
import { getLocaleTag } from "@/lib/i18n/dates";
import { difficultyLabel, unitLabel } from "@/lib/i18n/labels";
import { pickAndUploadImage } from "@/lib/mediaUpload";

type Step = 1 | 2 | 3;

type SourceOption = {
  type: RecipeSourceType;
  icon: typeof FiLink;
  disabled?: boolean;
};

// Libellés : recipes:create.sources.{url,paste,manual}(Description).
const SOURCE_OPTIONS: SourceOption[] = [
  { type: "url", icon: FiLink },
  { type: "paste", icon: FiClipboard },
  { type: "manual", icon: FiEdit3 },
];

const missingLabel = (t: AppT, field: DraftMissingField) =>
  t(`recipes:create.missingLabels.${field}`);

const stepTitle = (t: AppT, step: Step) => {
  if (step === 1) return t("recipes:create.steps.source");
  if (step === 2) return t("recipes:create.steps.review");
  return t("recipes:create.steps.preview");
};

export function AddRecipeFlow({
  session,
  books,
  initialBookId,
  draftStorageKey,
  onCancel,
  onSubmit,
}: {
  session: Session;
  books: RecipeBook[];
  initialBookId: string;
  draftStorageKey: string | null;
  onCancel: () => void;
  onSubmit: (input: RecipeInput, bookId: string) => Promise<void>;
}) {
  const { t, i18n } = useT();
  const [draft, setDraft] = useState<AddRecipeDraft>(() => {
    const stored = draftStorageKey
      ? parseStoredAddRecipeDraft(localStorage.getItem(draftStorageKey), initialBookId)
      : null;
    return stored ?? createEmptyAddRecipeDraft(initialBookId);
  });
  const [step, setStep] = useState<Step>(1);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const extractionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (extractionTimerRef.current) clearTimeout(extractionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!books.length) return;
    if (books.some((book) => book.id === draft.bookId)) return;
    setDraft((prev) => ({ ...prev, bookId: books[0].id }));
  }, [books, draft.bookId]);

  useEffect(() => {
    if (!draftStorageKey) return;
    const timeoutId = setTimeout(() => {
      const payload = { ...draft, updatedAt: new Date().toISOString() };
      localStorage.setItem(draftStorageKey, JSON.stringify(payload));
      setLastSavedAt(Date.now());
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [draft, draftStorageKey]);

  const missingFields = useMemo(() => getMissingFields(draft), [draft]);
  const canGoToReview = canContinueFromSource(draft);
  const canGoToFinalize = canContinueFromReview(draft);
  const selectedBook = useMemo(
    () => books.find((book) => book.id === draft.bookId) ?? books[0] ?? null,
    [books, draft.bookId],
  );

  const updateDraft = (updater: (prev: AddRecipeDraft) => AddRecipeDraft) => {
    setDraft((prev) => ({ ...updater(prev), updatedAt: new Date().toISOString() }));
  };

  const handleSourceTypeChange = (sourceType: RecipeSourceType) => {
    updateDraft((prev) => ({
      ...prev,
      sourceType,
      sourceValue: sourceType === "manual" ? "" : prev.sourceValue,
      extractionStatus: "idle",
      extractionMessage: null,
    }));
  };

  const runExtraction = async () => {
    if (draft.sourceType !== "url" && draft.sourceType !== "paste") {
      updateDraft((prev) => ({
        ...prev,
        extractionStatus: "done",
        extractionMessage: t("recipes:create.manualMessage"),
      }));
      return;
    }

    updateDraft((prev) => ({ ...prev, extractionStatus: "loading", extractionMessage: null }));

    try {
      await new Promise<void>((resolve) => {
        extractionTimerRef.current = setTimeout(() => resolve(), 650);
      });

      const extracted = await getExtractionFromSource(draft.sourceType, draft.sourceValue);

      updateDraft((prev) => {
        const shouldReplaceIngredients = extracted.ingredients.some(
          (ingredient) => ingredient.name.trim() || ingredient.quantity.trim(),
        );

        return {
          ...prev,
          title: extracted.title || prev.title,
          duration: extracted.duration || prev.duration,
          servings: extracted.servings || prev.servings,
          difficulty: extracted.difficulty,
          ingredients: shouldReplaceIngredients ? extracted.ingredients : prev.ingredients,
          description: extracted.description || prev.description,
          steps: extracted.steps.some((item) => item.text.trim()) ? extracted.steps : prev.steps,
          sourceUrl: extracted.sourceUrl || prev.sourceUrl,
          extractionStatus: "done",
          extractionMessage: extracted.message,
        };
      });
    } catch (error) {
      console.error("extract recipe", error);
      updateDraft((prev) => ({
        ...prev,
        extractionStatus: "error",
        extractionMessage: t("recipes:create.extractionFailed"),
      }));
    }
  };

  const handleContinueFromSource = () => {
    if (!canGoToReview) return;
    setStep(2);
    void runExtraction();
  };

  const handleContinueFromReview = () => {
    if (!canGoToFinalize) return;
    setStep(3);
  };

  const handleIngredientChange = (
    ingredientId: string,
    field: "name" | "quantity" | "unit",
    value: string,
  ) => {
    updateDraft((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((ingredient) =>
        ingredient.id === ingredientId ? { ...ingredient, [field]: value } : ingredient,
      ),
    }));
  };

  const handleAddIngredient = () => {
    updateDraft((prev) => ({ ...prev, ingredients: [...prev.ingredients, createIngredient()] }));
  };

  const handleRemoveIngredient = (ingredientId: string) => {
    updateDraft((prev) => ({
      ...prev,
      ingredients:
        prev.ingredients.length > 1
          ? prev.ingredients.filter((ingredient) => ingredient.id !== ingredientId)
          : prev.ingredients,
    }));
  };

  const handleStepChange = (stepId: string, value: string) => {
    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((item) => (item.id === stepId ? { ...item, text: value } : item)),
    }));
  };

  const handleAddStep = () => {
    updateDraft((prev) => ({ ...prev, steps: [...prev.steps, createRecipeStep(prev.steps.length + 1)] }));
  };

  const handleRemoveStep = (stepId: string) => {
    updateDraft((prev) => {
      const nextSteps =
        prev.steps.length > 1 ? prev.steps.filter((item) => item.id !== stepId) : prev.steps;
      return {
        ...prev,
        steps: nextSteps.map((item, index) => ({ ...item, order: index + 1 })),
      };
    });
  };

  const handleAddRecipeImage = async () => {
    if (uploadingImage) return;
    setUploadingImage(true);
    try {
      const url = await pickAndUploadImage({
        pathPrefix: `recipes/${session.user.id}`,
        fileNamePrefix: "recipe",
        aspect: [4, 3],
      });
      if (!url) return;

      updateDraft((prev) => ({
        ...prev,
        imageUrls: [...prev.imageUrls, url],
        coverImageUrl: prev.coverImageUrl || url,
      }));
    } catch (error) {
      console.error("upload recipe image", error);
      setSaveError(
        error instanceof Error && error.message === "media-bucket-not-found"
          ? t("recipes:editor.photoUnavailable")
          : t("recipes:editor.photoFailed"),
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveRecipeImage = (url: string) => {
    updateDraft((prev) => {
      const nextUrls = prev.imageUrls.filter((item) => item !== url);
      return {
        ...prev,
        imageUrls: nextUrls,
        coverImageUrl: prev.coverImageUrl === url ? nextUrls[0] ?? "" : prev.coverImageUrl,
      };
    });
  };

  const handleSaveRecipe = async () => {
    if (!canGoToFinalize || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const targetBookId = selectedBook?.id ?? draft.bookId;
      await onSubmit(toRecipeInput(draft), targetBookId);
      if (draftStorageKey) localStorage.removeItem(draftStorageKey);
    } catch (error) {
      console.error("create recipe", error);
      setSaveError(t("recipes:create.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const saveLabel =
    selectedBook && !selectedBook.isSystem
      ? t("recipes:create.saveInBook")
      : t("recipes:create.saveRecipe");

  return (
    <section className="recipe-reader-page recipe-editor-page">
      <button className="reader-back-button" type="button" onClick={onCancel}>
        <FiArrowLeft aria-hidden="true" /> {t("common:actions.cancel")}
      </button>
      <header className="recipe-reader-hero">
        <div className="recipe-reader-title">
          <p className="kicker">{stepTitle(t, step)}</p>
          <h1>{t("recipes:create.title")}</h1>
          <div className="wizard-progress">
            {([1, 2, 3] as Step[]).map((item) => (
              <span
                key={item}
                className={`wizard-dot ${item === step ? "is-active" : ""} ${item < step ? "is-complete" : ""}`}
              />
            ))}
          </div>
        </div>
      </header>

      <section className="editor-panel recipe-editor-panel full-page-editor">
        <div className="form-stack">
          <div>
            <p className="kicker">{t("recipes:create.destinationBook")}</p>
            <div className="book-chip-row">
              {books.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  className={`book-chip ${draft.bookId === book.id ? "is-active" : ""}`}
                  onClick={() => updateDraft((prev) => ({ ...prev, bookId: book.id }))}
                >
                  {book.name}
                </button>
              ))}
            </div>
          </div>

          {step === 1 ? (
            <>
              <p className="kicker">{t("recipes:create.chooseSource")}</p>
              <div className="source-grid">
                {SOURCE_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const selected = draft.sourceType === option.type;
                  return (
                    <button
                      key={option.type}
                      type="button"
                      className={`source-card ${selected ? "is-active" : ""}`}
                      onClick={() => handleSourceTypeChange(option.type)}
                      disabled={option.disabled}
                    >
                      <Icon />
                      <strong>{t(`recipes:create.sources.${option.type}`)}</strong>
                      <span>{t(`recipes:create.sources.${option.type}Description`)}</span>
                    </button>
                  );
                })}
              </div>

              {draft.sourceType === "url" ? (
                <input
                  placeholder={t("recipes:create.urlPlaceholder")}
                  aria-label={t("recipes:create.sources.url")}
                  value={draft.sourceValue}
                  onChange={(event) =>
                    updateDraft((prev) => ({ ...prev, sourceValue: event.target.value }))
                  }
                  autoCapitalize="none"
                />
              ) : null}

              {draft.sourceType === "paste" ? (
                <textarea
                  placeholder={t("recipes:create.pastePlaceholder")}
                  aria-label={t("recipes:create.sources.paste")}
                  value={draft.sourceValue}
                  onChange={(event) =>
                    updateDraft((prev) => ({ ...prev, sourceValue: event.target.value }))
                  }
                  rows={8}
                />
              ) : null}

              {draft.sourceType === "manual" ? (
                <p className="inline-hint">
                  <FiEdit3 aria-hidden="true" />
                  <span>{t("recipes:create.manualHint")}</span>
                </p>
              ) : null}

              <div className="section-actions">
                <button
                  className="primary-button"
                  type="button"
                  onClick={handleContinueFromSource}
                  disabled={!canGoToReview}
                >
                  {t("common:actions.continue")}
                </button>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="item-card-header">
                <p className="kicker">{t("web:recipes.reviewKicker")}</p>
                {draft.sourceType === "url" || draft.sourceType === "paste" ? (
                  <button className="text-button" type="button" onClick={() => void runExtraction()}>
                    <FiRefreshCw aria-hidden="true" /> {t("web:recipes.rerunAnalysis")}
                  </button>
                ) : null}
              </div>

              {draft.extractionStatus === "loading" ? (
                <p className="loader-card">
                  <span className="spinner small" />
                  {t("recipes:create.reading")}
                </p>
              ) : null}

              {draft.extractionMessage ? (
                <p className="inline-hint">
                  <FiInfo />
                  <span>{draft.extractionMessage}</span>
                </p>
              ) : null}

              {missingFields.length ? (
                <div className="missing-badge-row">
                  {missingFields.map((field) => (
                    <span key={field} className="missing-badge">
                      {t("web:recipes.toComplete", { field: missingLabel(t, field) })}
                    </span>
                  ))}
                </div>
              ) : null}

              <label>
                {t("recipes:editor.title")}
                <input
                  value={draft.title}
                  onChange={(event) => updateDraft((prev) => ({ ...prev, title: event.target.value }))}
                />
              </label>

              <div>
                <div className="item-card-header">
                  <p className="kicker">{t("recipes:editor.photos")}</p>
                  <button
                    className="text-button"
                    type="button"
                    onClick={handleAddRecipeImage}
                    disabled={uploadingImage}
                  >
                    <FiImage aria-hidden="true" /> {uploadingImage ? t("common:sending") : t("recipes:editor.addPhoto")}
                  </button>
                </div>
                {draft.imageUrls.length ? (
                  <div className="photo-grid">
                    {draft.imageUrls.map((url) => {
                      const isCover = (draft.coverImageUrl || draft.imageUrls[0]) === url;
                      return (
                        <div className="photo-tile" key={url}>
                          <img src={url} alt="" />
                          <div className="photo-actions">
                            <button
                              type="button"
                              className={`photo-action ${isCover ? "is-active" : ""}`}
                              onClick={() =>
                                updateDraft((prev) => ({ ...prev, coverImageUrl: url }))
                              }
                            >
                              {isCover ? t("recipes:editor.cover") : t("recipes:editor.setCover")}
                            </button>
                            <button
                              type="button"
                              className="photo-action"
                              onClick={() => handleRemoveRecipeImage(url)}
                            >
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

              <div className="form-row">
                <label>
                  {t("recipes:editor.duration")}
                  <input
                    placeholder={t("web:recipes.durationPlaceholder")}
                    value={draft.duration}
                    onChange={(event) =>
                      updateDraft((prev) => ({ ...prev, duration: event.target.value }))
                    }
                  />
                </label>
                <label>
                  {t("recipes:editor.servings")}
                  <input
                    placeholder={t("web:recipes.servingsPlaceholder")}
                    value={draft.servings}
                    onChange={(event) =>
                      updateDraft((prev) => ({ ...prev, servings: event.target.value }))
                    }
                  />
                </label>
              </div>

              <div className="choice-chip-row">
                {DIFFICULTIES.map((difficulty) => (
                  <button
                    key={difficulty}
                    type="button"
                    className={`choice-chip ${draft.difficulty === difficulty ? "is-active" : ""}`}
                    onClick={() => updateDraft((prev) => ({ ...prev, difficulty }))}
                  >
                    {difficultyLabel(t, difficulty)}
                  </button>
                ))}
              </div>

              <div>
                <p className="kicker">{t("recipes:editor.ingredients")}</p>
                <div className="form-stack">
                  {draft.ingredients.map((ingredient, index) => (
                    <div className="item-card" key={ingredient.id}>
                      <div className="item-card-header">
                        <strong>{t("recipes:editor.ingredientNumber", { number: index + 1 })}</strong>
                        {draft.ingredients.length > 1 ? (
                          <button
                            type="button"
                            className="item-remove-link"
                            onClick={() => handleRemoveIngredient(ingredient.id)}
                          >
                            {t("recipes:editor.remove")}
                          </button>
                        ) : null}
                      </div>
                      <input
                        placeholder={t("recipes:editor.ingredientPlaceholder")}
                        aria-label={t("recipes:editor.ingredientName")}
                        value={ingredient.name}
                        onChange={(event) =>
                          handleIngredientChange(ingredient.id, "name", event.target.value)
                        }
                      />
                      <div className="form-row">
                        <input
                          placeholder={t("recipes:editor.quantity")}
                          aria-label={t("recipes:editor.quantity")}
                          value={ingredient.quantity}
                          onChange={(event) =>
                            handleIngredientChange(ingredient.id, "quantity", event.target.value)
                          }
                        />
                        <div className="choice-chip-row">
                          {INGREDIENT_UNITS.map((unit) => (
                            <button
                              key={unit}
                              type="button"
                              className={`choice-chip compact ${ingredient.unit === unit ? "is-active" : ""}`}
                              onClick={() => handleIngredientChange(ingredient.id, "unit", unit)}
                            >
                              {unitLabel(t, unit)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                  <button className="add-item-button" type="button" onClick={handleAddIngredient}>
                    {t("recipes:editor.addIngredient")}
                  </button>
                </div>
              </div>

              <div>
                <p className="kicker">{t("recipes:editor.steps")}</p>
                <div className="form-stack">
                  {draft.steps.map((recipeStep, index) => (
                    <div className="item-card" key={recipeStep.id}>
                      <div className="item-card-header">
                        <strong>{t("recipes:editor.stepNumber", { number: index + 1 })}</strong>
                        {draft.steps.length > 1 ? (
                          <button
                            type="button"
                            className="item-remove-link"
                            onClick={() => handleRemoveStep(recipeStep.id)}
                          >
                            {t("recipes:editor.remove")}
                          </button>
                        ) : null}
                      </div>
                      <textarea
                        placeholder={t("recipes:editor.stepPlaceholder")}
                        value={recipeStep.text}
                        onChange={(event) => handleStepChange(recipeStep.id, event.target.value)}
                        rows={3}
                      />
                    </div>
                  ))}
                  <button className="add-item-button" type="button" onClick={handleAddStep}>
                    {t("recipes:editor.addStep")}
                  </button>
                </div>
              </div>

              <label>
                {t("recipes:editor.note")}
                <textarea
                  placeholder={t("recipes:editor.notePlaceholder")}
                  value={draft.description}
                  onChange={(event) =>
                    updateDraft((prev) => ({ ...prev, description: event.target.value }))
                  }
                  rows={6}
                />
              </label>

              <div className="section-actions">
                <button className="secondary-button" type="button" onClick={() => setStep(1)}>
                  {t("common:actions.back")}
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={handleContinueFromReview}
                  disabled={!canGoToFinalize}
                >
                  {t("common:actions.continue")}
                </button>
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <p className="kicker">{t("recipes:create.finalPreview")}</p>
              <article className="soft-panel preview-card">
                {draft.coverImageUrl || draft.imageUrls[0] ? (
                  <div className="preview-cover">
                    <img src={draft.coverImageUrl || draft.imageUrls[0]} alt="" />
                  </div>
                ) : null}
                <h2>{draft.title.trim() || t("recipes:create.untitled")}</h2>
                <div className="chip-row">
                  <span>{difficultyLabel(t, draft.difficulty)}</span>
                  <span>{t("recipes:card.servings", { count: Number(draft.servings) || 1 })}</span>
                  {draft.duration.trim() ? <span>{draft.duration}</span> : null}
                </div>

                <p className="preview-label">{t("recipes:create.book")}</p>
                <p className="preview-body">{selectedBook?.name ?? t("recipes:create.noBook")}</p>

                <p className="preview-label">{t("recipes:create.ingredientsLabel")}</p>
                <p className="preview-body">
                  {draft.ingredients
                    .filter((ingredient) => ingredient.name.trim() && ingredient.quantity.trim())
                    .slice(0, 4)
                    .map((ingredient) => `${ingredient.quantity} ${unitLabel(t, ingredient.unit)} ${ingredient.name}`)
                    .join("\n") || t("recipes:create.noIngredient")}
                </p>

                <p className="preview-label">{t("recipes:create.stepsLabel")}</p>
                <p className="preview-body">
                  {draft.steps
                    .filter((recipeStep) => recipeStep.text.trim())
                    .slice(0, 4)
                    .map((recipeStep, index) => `${index + 1}. ${recipeStep.text.trim()}`)
                    .join("\n") || t("recipes:create.noStep")}
                </p>

                {draft.sourceUrl.trim() ? (
                  <>
                    <p className="preview-label">{t("recipes:create.source")}</p>
                    <p className="preview-body">{draft.sourceUrl.trim()}</p>
                  </>
                ) : null}
              </article>

              <p className="inline-hint">
                <FiSave />
                <span>
                  {lastSavedAt
                    ? t("recipes:create.draftSavedAt", {
                        time: new Date(lastSavedAt).toLocaleTimeString(getLocaleTag(i18n.language), {
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                      })
                    : t("recipes:create.draftSaved")}
                </span>
              </p>

              {saveError ? <p className="form-message">{saveError}</p> : null}

              <div className="section-actions">
                <button className="secondary-button" type="button" onClick={() => setStep(2)}>
                  {t("common:actions.back")}
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => void handleSaveRecipe()}
                  disabled={saving}
                >
                  {saving ? t("common:saving") : saveLabel}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </section>
    </section>
  );
}
