import { useEffect, useMemo, useRef, useState } from "react";
import { FiArrowLeft, FiClipboard, FiEdit3, FiInfo, FiLink, FiRefreshCw, FiSave } from "react-icons/fi";
import { Link, useNavigate } from "react-router";

import { Button, ErrorBanner, SegmentedControl, Spinner, TextField } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { insertRecipe } from "@/features/recipes/api";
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
import { formatDurationLabel } from "@/features/recipes/types";
import { fetchHouseholdScope } from "@/lib/households";
import { getLocaleTag } from "@/lib/i18n/dates";
import { difficultyLabel, unitLabel } from "@/lib/i18n/labels";
import { useT } from "@/lib/i18n/useT";
import { SYSTEM_BOOK_ID } from "@/lib/recipeBooks";

import { BookPickerField } from "./BookPickerField";
import { CreateBookModal } from "./CreateBookModal";
import { RecipeFieldsEditor, type RecipeFieldsSection } from "./RecipeFieldsEditor";
import { bookPath } from "./RecipeBooksView";
import type { RecipesData } from "./useRecipesData";

type Step = 1 | 2 | 3;

// Libellés : recipes:create.sources.{url,paste,manual}(Description). Trois sources
// seulement, comme l'app (RecipeSourceType) : ni photo, ni recherche.
const SOURCE_OPTIONS = [
  { type: "url", icon: FiLink },
  { type: "paste", icon: FiClipboard },
  { type: "manual", icon: FiEdit3 },
] as const satisfies ReadonlyArray<{ type: RecipeSourceType; icon: unknown }>;

const STEP_TITLE_KEYS = { 1: "source", 2: "review", 3: "preview" } as const;

const draftStorageKeyFor = (userId: string, householdId: string | null) =>
  `recipe-add-flow:${householdId ?? `user-${userId}`}`;

// Le brouillon est un confort : un stockage indisponible ne doit jamais casser l'ajout.
const readDraft = (key: string | null): string | null => {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeDraft = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // ignoré
  }
};

/**
 * Ajout d'une recette (app/(tabs)/recipes/create.tsx) : 1. source (Lien web,
 * Copier-coller, Manuel), 2. vérification (onglets Infos / Ingrédients / Étapes),
 * 3. aperçu et enregistrement. Brouillon conservé dans le navigateur
 * (`recipe-add-flow:<foyer>`), repris à la réouverture.
 */
export function AddRecipeFlow({
  data,
  userId,
  routeBookId,
}: {
  data: RecipesData;
  userId: string;
  /** Livre demandé par l'URL (?book=), ou null. */
  routeBookId: string | null;
}) {
  const { t } = useT();
  // Brouillon lu une fois le foyer connu (la clé en dépend) et les livres chargés.
  if (data.loading || data.booksLoading) {
    return (
      <section className="rb-screen">
        <div className="rb-center">
          <Spinner label={t("recipes:create.loadingDraft")} />
        </div>
      </section>
    );
  }
  return <Wizard data={data} userId={userId} routeBookId={routeBookId} />;
}

function Wizard({ data, userId, routeBookId }: { data: RecipesData; userId: string; routeBookId: string | null }) {
  const { t, i18n } = useT();
  const navigate = useNavigate();
  const { books, scope } = data;
  const draftKey = scope ? draftStorageKeyFor(userId, scope.householdId) : null;

  const [draft, setDraft] = useState<AddRecipeDraft>(() => {
    const stored = parseStoredAddRecipeDraft(readDraft(draftKey), routeBookId);
    const base = stored ? { ...stored, bookId: routeBookId ?? stored.bookId } : createEmptyAddRecipeDraft(routeBookId);
    const known = (id: string | null) => !!id && books.some((book) => book.id === id);
    return known(base.bookId) ? base : { ...base, bookId: books[0]?.id ?? SYSTEM_BOOK_ID };
  });
  const [step, setStep] = useState<Step>(1);
  const [tab, setTab] = useState<RecipeFieldsSection>("infos");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [createBookOpen, setCreateBookOpen] = useState(false);
  const extractionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (extractionTimer.current) clearTimeout(extractionTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!draftKey) return;
    const timeoutId = setTimeout(() => {
      writeDraft(draftKey, JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }));
      setLastSavedAt(Date.now());
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [draft, draftKey]);

  const missingFields = useMemo(() => getMissingFields(draft), [draft]);
  const canGoToReview = canContinueFromSource(draft);
  const canGoToFinalize = canContinueFromReview(draft);
  const selectedBook = books.find((book) => book.id === draft.bookId) ?? books[0] ?? null;

  const updateDraft = (updater: (prev: AddRecipeDraft) => AddRecipeDraft) =>
    setDraft((prev) => ({ ...updater(prev), updatedAt: new Date().toISOString() }));

  const goToStep = (next: Step) => {
    if (next === 2) setTab("infos");
    setStep(next);
    // Chaque étape est un autre contenu : on y arrive par le haut, le focus sur son titre.
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const changeSourceType = (sourceType: RecipeSourceType) =>
    updateDraft((prev) => ({
      ...prev,
      sourceType,
      sourceValue: sourceType === prev.sourceType ? prev.sourceValue : "",
      extractionStatus: "idle",
      extractionMessage: null,
    }));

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
        extractionTimer.current = setTimeout(() => resolve(), 650);
      });
      const extracted = await getExtractionFromSource(draft.sourceType, draft.sourceValue);
      if (!alive.current) return;

      updateDraft((prev) => {
        const replaceIngredients = extracted.ingredients.some(
          (ingredient) => ingredient.name.trim() || ingredient.quantity.trim(),
        );
        return {
          ...prev,
          title: extracted.title || prev.title,
          duration: extracted.duration || prev.duration,
          servings: extracted.servings || prev.servings,
          difficulty: extracted.difficulty,
          ingredients: replaceIngredients ? extracted.ingredients : prev.ingredients,
          description: extracted.description || prev.description,
          steps: extracted.steps.some((item) => item.text.trim()) ? extracted.steps : prev.steps,
          sourceUrl: extracted.sourceUrl || prev.sourceUrl,
          imageUrls: extracted.imageUrls?.length ? extracted.imageUrls : prev.imageUrls,
          coverImageUrl: extracted.coverImageUrl || extracted.imageUrls?.[0] || prev.coverImageUrl,
          extractionStatus: "done",
          extractionMessage: extracted.message,
        };
      });
    } catch (error) {
      console.error("extract recipe", error);
      if (!alive.current) return;
      updateDraft((prev) => ({
        ...prev,
        extractionStatus: "error",
        extractionMessage: t("recipes:create.extractionFailed"),
      }));
    }
  };

  const missingLabels = (fields: DraftMissingField[]) =>
    fields.map((field) => t(`recipes:create.missingLabels.${field}`)).join(", ");

  const save = async () => {
    const missing = getMissingFields(draft);
    if (missing.length) {
      setSaveError(`${t("recipes:create.missingFieldsTitle")} ${t("recipes:create.missingFieldsMessage", { fields: missingLabels(missing) })}`);
      goToStep(2);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const activeScope = scope ?? (await fetchHouseholdScope(userId));
      const targetBookId = selectedBook?.id ?? SYSTEM_BOOK_ID;
      const recipeId = await insertRecipe({
        userId,
        scope: activeScope,
        input: toRecipeInput(draft),
        bookId: targetBookId !== SYSTEM_BOOK_ID ? targetBookId : null,
      });
      if (draftKey) writeDraft(draftKey, null);
      void data.refresh();

      if (targetBookId !== SYSTEM_BOOK_ID) navigate(bookPath(targetBookId), { replace: true });
      else if (recipeId) navigate(`/recipes/${encodeURIComponent(recipeId)}`, { replace: true });
      else navigate("/recipes", { replace: true });
    } catch (error) {
      console.error("create recipe", error);
      setSaveError(t("recipes:create.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const sourceHint = canGoToReview ? null : t("recipes:create.sourceHint");
  const reviewHint = missingFields.length
    ? t("recipes:create.reviewHint", {
        fields: missingFields.map((field) => t(`recipes:create.missingHints.${field}`)).join(", "),
      })
    : null;
  const backTo = bookPath(routeBookId && books.some((book) => book.id === routeBookId) ? routeBookId : SYSTEM_BOOK_ID);

  return (
    <section className="rb-screen rb-wizard">
      <Link to={backTo} className="rb-back">
        <FiArrowLeft aria-hidden="true" /> {t("common:actions.back")}
      </Link>

      <header className="rb-wizard__head">
        <h1 ref={headingRef} tabIndex={-1}>
          {t("recipes:create.title")}
        </h1>
        <p className="rb-wizard__step" aria-live="polite">
          {t(`recipes:create.steps.${STEP_TITLE_KEYS[step]}`)}
        </p>
        <div className="rb-wizard__dots" aria-hidden="true">
          {[1, 2, 3].map((item) => (
            <span key={item} className={cx("rb-wizard__dot", item === step && "is-active", item < step && "is-done")} />
          ))}
        </div>
      </header>

      {saveError ? <ErrorBanner message={saveError} onDismiss={() => setSaveError(null)} /> : null}

      {step === 1 ? (
        <div className="rb-wizard__body">
          <fieldset className="rb-sources">
            <legend className="rb-display__label">{t("recipes:create.chooseSource")}</legend>
            <div className="rb-sources__grid">
              {SOURCE_OPTIONS.map(({ type, icon: Icon }) => (
                <label key={type} className={cx("rb-source", draft.sourceType === type && "is-selected")}>
                  <input
                    type="radio"
                    name="rb-source"
                    value={type}
                    checked={draft.sourceType === type}
                    onChange={() => changeSourceType(type)}
                  />
                  <Icon aria-hidden="true" />
                  <strong>{t(`recipes:create.sources.${type}`)}</strong>
                  <span>{t(`recipes:create.sources.${type}Description`)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {draft.sourceType === "url" ? (
            <TextField
              type="url"
              label={t("recipes:create.sources.url")}
              placeholder={t("recipes:create.urlPlaceholder")}
              autoCapitalize="none"
              value={draft.sourceValue}
              onChange={(event) => updateDraft((prev) => ({ ...prev, sourceValue: event.target.value }))}
            />
          ) : null}
          {draft.sourceType === "paste" ? (
            <TextField
              multiline
              rows={10}
              label={t("recipes:create.sources.paste")}
              placeholder={t("recipes:create.pastePlaceholder")}
              value={draft.sourceValue}
              onChange={(event) => updateDraft((prev) => ({ ...prev, sourceValue: event.target.value }))}
            />
          ) : null}
          {draft.sourceType === "manual" ? (
            <p className="rb-inlinehint">
              <FiEdit3 aria-hidden="true" /> {t("recipes:create.manualHint")}
            </p>
          ) : null}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="rb-wizard__body">
          <SegmentedControl
            className="rb-screen__sections"
            ariaLabel={t("recipes:create.steps.review")}
            value={tab}
            onChange={setTab}
            options={[
              { value: "infos", label: t("recipes:editor.sections.infos") },
              { value: "ingredients", label: t("recipes:editor.sections.ingredients") },
              { value: "steps", label: t("recipes:editor.sections.steps") },
            ]}
          />
          {draft.extractionStatus === "loading" ? (
            <div className="rb-loadercard">
              <Spinner decorative />
              <span role="status">{t("recipes:create.reading")}</span>
            </div>
          ) : null}
          {tab === "infos" && draft.extractionMessage ? (
            <p className="rb-inlinehint" role="status">
              <FiInfo aria-hidden="true" /> {draft.extractionMessage}
            </p>
          ) : null}
          {tab === "infos" && (draft.sourceType === "url" || draft.sourceType === "paste") ? (
            <div>
              <Button variant="secondary" size="sm" onClick={() => void runExtraction()}>
                <FiRefreshCw aria-hidden="true" /> {t("common:actions.retry")}
              </Button>
            </div>
          ) : null}
          <RecipeFieldsEditor
            value={draft}
            onChange={updateDraft}
            uploadPathPrefix={`recipes/${userId}`}
            section={tab}
            infosHeader={
              <div className="rb-fieldgroup">
                <span className="ui-field__label">{t("recipes:create.destinationBook")}</span>
                <BookPickerField
                  books={books}
                  selectedBookId={draft.bookId ?? SYSTEM_BOOK_ID}
                  onSelect={(id) => updateDraft((prev) => ({ ...prev, bookId: id }))}
                  onCreateBook={() => setCreateBookOpen(true)}
                />
              </div>
            }
          />
        </div>
      ) : null}

      {step === 3 ? (
        <div className="rb-wizard__body">
          <h2 className="rb-display__label">{t("recipes:create.finalPreview")}</h2>
          <article className="rb-preview">
            {draft.coverImageUrl || draft.imageUrls[0] ? (
              <img className="rb-preview__cover" src={draft.coverImageUrl || draft.imageUrls[0]} alt="" />
            ) : null}
            <h3>{draft.title.trim() || t("recipes:create.untitled")}</h3>
            <div className="rb-preview__meta">
              <span className="rb-chip">{difficultyLabel(t, draft.difficulty)}</span>
              <span className="rb-chip">{t("recipes:card.servings", { count: Number(draft.servings) || 1 })}</span>
              {draft.duration.trim() ? <span className="rb-chip">{formatDurationLabel(draft.duration)}</span> : null}
            </div>
            <dl>
              <dt>{t("recipes:create.book")}</dt>
              <dd>{selectedBook?.name ?? t("recipes:create.noBook")}</dd>
              <dt>{t("recipes:create.ingredientsLabel")}</dt>
              <dd className="rb-preview__lines">
                {draft.ingredients
                  .filter((ingredient) => ingredient.name.trim() && ingredient.quantity.trim())
                  .slice(0, 4)
                  .map((ingredient) => `${ingredient.quantity} ${unitLabel(t, ingredient.unit)} ${ingredient.name}`)
                  .join("\n") || t("recipes:create.noIngredient")}
              </dd>
              <dt>{t("recipes:create.stepsLabel")}</dt>
              <dd className="rb-preview__lines">
                {draft.steps
                  .filter((item) => item.text.trim())
                  .slice(0, 4)
                  .map((item, index) => `${index + 1}. ${item.text.trim()}`)
                  .join("\n") || t("recipes:create.noStep")}
              </dd>
              {draft.sourceUrl.trim() ? (
                <>
                  <dt>{t("recipes:create.source")}</dt>
                  <dd className="rb-preview__lines">{draft.sourceUrl.trim()}</dd>
                </>
              ) : null}
            </dl>
          </article>
          <p className="rb-inlinehint" role="status">
            <FiSave aria-hidden="true" />{" "}
            {lastSavedAt
              ? t("recipes:create.draftSavedAt", {
                  time: new Date(lastSavedAt).toLocaleTimeString(getLocaleTag(i18n.language), {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })
              : t("recipes:create.draftSaved")}
          </p>
        </div>
      ) : null}

      <div className="rb-savebar">
        {step === 1 && sourceHint ? <p className="rb-savebar__hint">{sourceHint}</p> : null}
        {step === 2 && reviewHint ? <p className="rb-savebar__hint">{reviewHint}</p> : null}
        <div className="rb-savebar__actions">
          {step > 1 ? (
            <Button variant="secondary" onClick={() => goToStep((step - 1) as Step)}>
              {t("common:actions.back")}
            </Button>
          ) : null}
          {step === 1 ? (
            <Button
              disabled={!canGoToReview}
              onClick={() => {
                goToStep(2);
                void runExtraction();
              }}
            >
              {t("common:actions.continue")}
            </Button>
          ) : null}
          {step === 2 ? (
            <Button disabled={!canGoToFinalize} onClick={() => goToStep(3)}>
              {t("common:actions.continue")}
            </Button>
          ) : null}
          {step === 3 ? (
            <Button loading={saving} loadingLabel={t("common:saving")} onClick={() => void save()}>
              {selectedBook && !selectedBook.isSystem ? t("recipes:create.saveInBook") : t("recipes:create.saveRecipe")}
            </Button>
          ) : null}
        </div>
      </div>

      <CreateBookModal
        open={createBookOpen}
        hasHousehold={data.hasHousehold}
        onClose={() => setCreateBookOpen(false)}
        onCreate={async (values) => {
          const result = await data.createBook(values);
          if (result.ok) updateDraft((prev) => ({ ...prev, bookId: result.value.id }));
          return result;
        }}
      />
    </section>
  );
}
