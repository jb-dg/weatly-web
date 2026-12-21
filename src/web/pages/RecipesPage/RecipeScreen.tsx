import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiArrowLeft, FiCalendar, FiChevronRight, FiEdit2, FiHeart } from "react-icons/fi";
import { Link, useBlocker, useLocation, useNavigate } from "react-router";

import { Button, EmptyState, ErrorBanner, IconButton, SegmentedControl, Spinner } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { deleteRecipe, fetchRecipe, RecipeNotFoundError, updateRecipe } from "@/features/recipes/api";
import { formToRecipeInput, getFormMissingKeys } from "@/features/recipes/form";
import { recipeToFormState, type Recipe, type RecipeFormState } from "@/features/recipes/types";
import { fetchHouseholdScope } from "@/lib/households";
import { useT } from "@/lib/i18n/useT";
import { SYSTEM_BOOK_ID } from "@/lib/recipeBooks";
import { ConfirmModal } from "@/web/components/ConfirmModal";

import { AddToPlannerModal } from "./AddToPlannerModal";
import { BookPickerField } from "./BookPickerField";
import { CreateBookModal } from "./CreateBookModal";
import { RecipeDisplay } from "./RecipeDisplay";
import { RecipeFieldsEditor, type RecipeFieldsSection } from "./RecipeFieldsEditor";
import { bookPath } from "./RecipeBooksView";
import type { RecipesData } from "./useRecipesData";

type Mode = "view" | "edit";

const recipePath = (id: string, mode: Mode = "view") =>
  `/recipes/${encodeURIComponent(id)}${mode === "edit" ? "?mode=edit" : ""}`;

/**
 * Une recette : /recipes/:id (lecture) et /recipes/:id?mode=edit (modification),
 * comme app/(tabs)/recipes/[id].tsx. Lecture : favori, « Ajouter au planning »,
 * livre (appliqué tout de suite). Modification : onglets Infos / Ingrédients /
 * Étapes, barre d'enregistrement avec ce qui manque, zone sensible (suppression),
 * confirmation avant d'abandonner des modifications non enregistrées.
 */
export function RecipeScreen({
  data,
  userId,
  recipeId,
  mode,
}: {
  data: RecipesData;
  userId: string;
  recipeId: string;
  mode: Mode;
}) {
  const { t } = useT();
  const navigate = useNavigate();
  const location = useLocation();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<RecipeFormState | null>(null);
  const [baseline, setBaseline] = useState<RecipeFormState | null>(null);
  const [section, setSection] = useState<RecipeFieldsSection>("infos");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);
  const [createBookOpen, setCreateBookOpen] = useState(false);
  const allowLeave = useRef(false);

  // Livre d'où l'on vient (carte ouverte, ajout) ; à défaut, le livre de la recette.
  const fromBookId = (location.state as { bookId?: string } | null)?.bookId;
  const backBookId = fromBookId ?? recipe?.bookId ?? SYSTEM_BOOK_ID;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const scope = await fetchHouseholdScope(userId);
      const next = await fetchRecipe(recipeId, userId, scope);
      setRecipe(next);
      const initial = recipeToFormState(next);
      setForm(initial);
      setBaseline(initial);
    } catch (err) {
      setRecipe(null);
      if (err instanceof RecipeNotFoundError) {
        setLoadError(t("recipes:detail.notFound"));
      } else {
        console.error("load recipe", err);
        setLoadError(t("recipes:detail.loadFailed"));
      }
    } finally {
      setLoading(false);
    }
  }, [recipeId, userId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Le favori vit dans la liste partagée (cœur des cartes) : c'est elle qui fait foi.
  const isFavorite = data.recipes.find((entry) => entry.id === recipeId)?.isFavorite ?? recipe?.isFavorite ?? false;

  const isDirty = useMemo(
    () => mode === "edit" && !!form && !!baseline && JSON.stringify(form) !== JSON.stringify(baseline),
    [mode, form, baseline],
  );
  const missing = useMemo(() => (form ? getFormMissingKeys(form) : []), [form]);
  const canSubmit = missing.length === 0 && !saving;

  // Modifications non enregistrées : confirmation avant de quitter la page ou le mode.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty &&
      !allowLeave.current &&
      `${currentLocation.pathname}${currentLocation.search}` !== `${nextLocation.pathname}${nextLocation.search}`,
  );

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const goBack = () => navigate(bookPath(backBookId));

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setSection("infos");
    setError(null);
    navigate(recipePath(recipeId, next), { replace: true, state: location.state });
  };

  // Revenir en lecture abandonne le brouillon (confirmé par le blocage de navigation).
  useEffect(() => {
    if (mode === "view" && baseline) setForm(baseline);
  }, [mode, baseline]);

  const save = async () => {
    if (!form || !canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      const scope = await fetchHouseholdScope(userId);
      await updateRecipe({ id: recipeId, userId, scope, input: formToRecipeInput(form) });
      allowLeave.current = true;
      await data.refresh();
      navigate(recipePath(recipeId), { replace: true, state: location.state });
      await load();
    } catch (err) {
      console.error("update recipe", err);
      setError(t("recipes:detail.updateFailed"));
    } finally {
      allowLeave.current = false;
      setSaving(false);
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    setDeleting(true);
    setError(null);
    try {
      const scope = await fetchHouseholdScope(userId);
      await deleteRecipe({ id: recipeId, userId, scope });
      allowLeave.current = true;
      await data.refresh();
      navigate(bookPath(backBookId), { replace: true });
    } catch (err) {
      console.error("delete recipe", err);
      setError(t("recipes:detail.deleteFailed"));
    } finally {
      allowLeave.current = false;
      setDeleting(false);
    }
  };

  // Le livre se change tout de suite, en lecture comme en modification (hors du bouton Enregistrer).
  const changeBook = async (bookId: string) => {
    if (!recipe || bookId === (recipe.bookId ?? SYSTEM_BOOK_ID)) return;
    const result = await data.moveRecipe(recipe.id, bookId);
    if (result.ok) {
      setRecipe({ ...recipe, bookId: bookId === SYSTEM_BOOK_ID ? null : bookId });
      setError(null);
    } else {
      setError(result.error);
    }
  };

  const backButton = (
    <Link to={bookPath(backBookId)} className="rb-back">
      <FiArrowLeft aria-hidden="true" /> {t("common:actions.back")}
    </Link>
  );

  if (loading && !recipe) {
    return (
      <section className="rb-screen">
        {backButton}
        <div className="rb-center">
          <Spinner />
        </div>
      </section>
    );
  }

  if (!recipe || !form) {
    return (
      <section className="rb-screen">
        {backButton}
        <EmptyState title={loadError ?? t("recipes:detail.notFound")} />
      </section>
    );
  }

  const bookField = (
    <BookPickerField
      books={data.books}
      selectedBookId={recipe.bookId ?? SYSTEM_BOOK_ID}
      onSelect={(id) => void changeBook(id)}
      onCreateBook={() => setCreateBookOpen(true)}
    />
  );

  const currentBook = data.books.find((book) => book.id === (recipe.bookId ?? SYSTEM_BOOK_ID));

  return (
    <section className="rb-screen rb-screen--crumbs">
      {backButton}

      {/* Ordinateur : fil d'Ariane Recettes › livre › recette (remplace « Retour »). */}
      <nav className="rb-crumbs" aria-label={t("common:tabs.recipes")}>
        <ol>
          <li>
            <Link to="/recipes">{t("common:tabs.recipes")}</Link>
          </li>
          {currentBook ? (
            <li>
              <FiChevronRight aria-hidden="true" />
              <Link to={bookPath(currentBook.id)}>{currentBook.name}</Link>
            </li>
          ) : null}
          <li>
            <FiChevronRight aria-hidden="true" />
            <span aria-current="page">{recipe.title}</span>
          </li>
        </ol>
      </nav>

      <header className="rb-screen__head">
        <div>
          <p className="rb-kicker">{t("recipes:view.kicker")}</p>
          <h1>{mode === "edit" ? t("recipes:detail.editTitle") : recipe.title}</h1>
        </div>
        {mode === "view" ? (
          <div className="rb-screen__actions">
            <IconButton
              className={cx("rb-favorite", isFavorite && "is-on")}
              label={isFavorite ? t("recipes:view.removeFavorite") : t("recipes:view.addFavorite")}
              aria-pressed={isFavorite}
              icon={<FiHeart />}
              onClick={() => void data.toggleFavorite(recipe.id)}
            />
            <Button
              className="rb-screen__edit"
              variant="secondary"
              onClick={() => switchMode("edit")}
            >
              <FiEdit2 aria-hidden="true" /> {t("recipes:detail.modeEdit")}
            </Button>
            <Button onClick={() => setPlanning(true)}>
              <FiCalendar aria-hidden="true" /> {t("recipes:view.addToPlanner")}
            </Button>
          </div>
        ) : null}
      </header>

      <SegmentedControl
        className={cx("rb-screen__mode", mode === "view" && "is-view")}
        ariaLabel={t("recipes:view.kicker")}
        value={mode}
        onChange={switchMode}
        options={[
          { value: "view", label: t("recipes:detail.modeView") },
          { value: "edit", label: t("recipes:detail.modeEdit") },
        ]}
      />

      {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

      {mode === "view" ? (
        <>
          <RecipeDisplay
            recipe={recipe}
            bookSlot={
              <section className="rb-screen__book" aria-labelledby="rb-book-label">
                <h2 id="rb-book-label" className="rb-display__label">
                  {t("recipes:detail.book")}
                </h2>
                {bookField}
              </section>
            }
          />
        </>
      ) : (
        <>
          <SegmentedControl
            className="rb-screen__sections"
            ariaLabel={t("recipes:detail.editTitle")}
            value={section}
            onChange={setSection}
            options={[
              { value: "infos", label: t("recipes:editor.sections.infos") },
              { value: "ingredients", label: t("recipes:editor.sections.ingredients") },
              { value: "steps", label: t("recipes:editor.sections.steps") },
            ]}
          />
          <RecipeFieldsEditor
            value={form}
            onChange={(updater) => setForm((current) => (current ? updater(current) : current))}
            uploadPathPrefix={`recipes/${userId}`}
            disabled={saving}
            section={section}
            infosHeader={
              // Appliqué tout de suite (voir changeBook), contrairement aux champs en dessous.
              <div className="rb-fieldgroup">
                <span className="ui-field__label">{t("recipes:detail.destinationBook")}</span>
                {bookField}
              </div>
            }
          />
          {section === "infos" ? (
            <section className="rb-danger" aria-labelledby="rb-danger-label">
              <h2 id="rb-danger-label" className="rb-display__label">
                {t("recipes:detail.dangerZone")}
              </h2>
              <Button
                variant="danger"
                loading={deleting}
                loadingLabel={t("recipes:detail.deleting")}
                onClick={() => setConfirmDelete(true)}
              >
                {t("recipes:detail.delete")}
              </Button>
            </section>
          ) : null}
          <div className="rb-savebar">
            {missing.length ? (
              <p className="rb-savebar__hint" id="rb-save-hint">
                {t("recipes:detail.saveHint", {
                  fields: missing.map((key) => t(`recipes:form.missing.${key}`)).join(", "),
                })}
              </p>
            ) : null}
            <Button
              disabled={!canSubmit}
              loading={saving}
              loadingLabel={t("common:saving")}
              aria-describedby={missing.length ? "rb-save-hint" : undefined}
              onClick={() => void save()}
            >
              {t("common:actions.save")}
            </Button>
          </div>
        </>
      )}

      <AddToPlannerModal open={planning} recipe={recipe} userId={userId} onClose={() => setPlanning(false)} />

      <CreateBookModal
        open={createBookOpen}
        hasHousehold={data.hasHousehold}
        onClose={() => setCreateBookOpen(false)}
        onCreate={async (values) => {
          const result = await data.createBook(values);
          if (result.ok) await changeBook(result.value.id);
          return result;
        }}
      />

      {confirmDelete ? (
        <ConfirmModal
          title={t("recipes:detail.deleteTitle")}
          message={t("recipes:detail.deleteMessage")}
          confirmLabel={t("common:actions.delete")}
          danger
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => void remove()}
        />
      ) : null}

      {blocker.state === "blocked" ? (
        <ConfirmModal
          title={t("recipes:detail.discardTitle")}
          message={t("recipes:detail.discardMessage")}
          cancelLabel={t("recipes:detail.keepEditing")}
          confirmLabel={t("recipes:detail.discard")}
          danger
          onCancel={() => blocker.reset()}
          onConfirm={() => blocker.proceed()}
        />
      ) : null}
    </section>
  );
}
