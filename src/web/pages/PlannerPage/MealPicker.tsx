import { useMemo, useRef, useState, type RefObject } from "react";
import { FiBook, FiFileText, FiPlus, FiSearch, FiBookOpen } from "react-icons/fi";

import { Modal, Spinner } from "@/components/ui";
import { fold } from "@/features/planner/meals";
import type { Recipe } from "@/features/recipes/types";
import { difficultyLabel } from "@/lib/i18n/labels";
import { DRAG_RECIPE } from "./handlers";
import { useT } from "@/lib/i18n/useT";

function HighlightedTitle({ title, query }: { title: string; query: string }) {
  const start = query ? fold(title).indexOf(fold(query)) : -1;
  if (start < 0) return <span className="pl-picker__row-title">{title}</span>;
  const end = start + query.length;
  return (
    <span className="pl-picker__row-title">
      {title.slice(0, start)}
      <mark>{title.slice(start, end)}</mark>
      {title.slice(end)}
    </span>
  );
}

export type MealPickerData = {
  recipes: Recipe[];
  recipesLoading: boolean;
  recipesError: string | null;
  /** Recettes déjà au planning cette semaine : listées en premier quand rien n'est tapé. */
  prioritizedRecipeIds: string[];
  onSelectRecipe: (recipe: Recipe) => void;
  onAddNote: (text: string) => void;
};

/**
 * Le seul moyen de remplir un créneau (MealPickerSheet de l'app) : un champ qui
 * cherche dans les recettes pendant la saisie, avec « garder ce que j'ai tapé
 * comme note » toujours proposé en dernier. Sur mobile, dans une feuille ; sur
 * ordinateur, dans le panneau de recettes du Planning.
 */
export function MealPicker({
  open,
  title,
  subtitle,
  onClose,
  ...data
}: MealPickerData & {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <Modal open={open} onClose={onClose} title={title} variant="sheet" initialFocusRef={inputRef} className="pl-picker">
      {subtitle ? <p className="pl-sheet__subtitle">{subtitle}</p> : null}
      <MealPickerBody {...data} resetKey={open} inputRef={inputRef} />
    </Modal>
  );
}

export function MealPickerBody({
  recipes,
  recipesLoading,
  recipesError,
  prioritizedRecipeIds,
  onSelectRecipe,
  onAddNote,
  resetKey,
  inputRef,
  selectable = true,
  draggableRows = false,
}: MealPickerData & {
  /** Le champ est vidé quand cette valeur change (ouverture de la feuille, créneau choisi). */
  resetKey: unknown;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Faux : aucun créneau n'est choisi, les lignes sont à glisser seulement. */
  selectable?: boolean;
  /** Ordinateur : les recettes se glissent sur une case du planning. */
  draggableRows?: boolean;
}) {
  const { t } = useT();
  const [query, setQuery] = useState("");
  const trimmed = query.trim();

  // Champ vierge à chaque ouverture (ajusté pendant le rendu).
  const [previousKey, setPreviousKey] = useState(resetKey);
  if (resetKey !== previousKey) {
    setPreviousKey(resetKey);
    setQuery("");
  }

  const results = useMemo(() => {
    if (trimmed) {
      const needle = fold(trimmed);
      return recipes.filter((recipe) => fold(recipe.title).includes(needle));
    }
    const priority = new Set(prioritizedRecipeIds);
    return [
      ...recipes.filter((recipe) => priority.has(recipe.id)),
      ...recipes.filter((recipe) => !priority.has(recipe.id)),
    ];
  }, [recipes, trimmed, prioritizedRecipeIds]);

  // « Entrée » choisit la recette dont le titre est exactement ce qui est tapé,
  // sinon garde le texte comme note : jamais de doublon silencieux d'une recette.
  const submit = () => {
    if (!trimmed || !selectable) return;
    const exact = recipes.find((recipe) => fold(recipe.title).trim() === fold(trimmed));
    if (exact) onSelectRecipe(exact);
    else onAddNote(trimmed);
  };

  const meta = (recipe: Recipe) =>
    [recipe.duration, recipe.difficulty && difficultyLabel(t, recipe.difficulty)]
      .filter(Boolean)
      .join(" · ");

  return (
    <>
      <form
        className="pl-picker__search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FiSearch aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("planner:mealPicker.searchPlaceholder")}
          aria-label={t("planner:mealPicker.searchPlaceholder")}
          autoComplete="off"
          autoCorrect="off"
        />
      </form>

      <div className="pl-picker__list">
        {recipesError ? (
          <p className="pl-picker__error" role="alert">
            {recipesError}
          </p>
        ) : null}

        {recipesLoading ? (
          <div className="pl-picker__loading">
            <Spinner label={t("common:loading")} />
          </div>
        ) : results.length ? (
          <>
            <h3 className="pl-picker__section">{t("planner:mealPicker.yourRecipes")}</h3>
            <ul>
              {results.map((recipe) => (
                <li
                  key={recipe.id}
                  draggable={draggableRows}
                  onDragStart={
                    draggableRows
                      ? (event) => {
                          event.dataTransfer.setData(DRAG_RECIPE, JSON.stringify({ id: recipe.id, title: recipe.title }));
                          event.dataTransfer.effectAllowed = "copy";
                        }
                      : undefined
                  }
                >
                  <button
                    type="button"
                    className="pl-picker__row"
                    onClick={() => onSelectRecipe(recipe)}
                    disabled={!selectable}
                    aria-label={t("planner:mealPicker.chooseLabel", { title: recipe.title })}
                  >
                    <span className="pl-picker__thumb" aria-hidden="true">
                      {recipe.coverImageUrl ? (
                        <img src={recipe.coverImageUrl} alt="" loading="lazy" />
                      ) : (
                        <FiBookOpen />
                      )}
                    </span>
                    <span className="pl-picker__row-text">
                      <HighlightedTitle title={recipe.title} query={trimmed} />
                      {meta(recipe) ? <span className="pl-picker__row-meta">{meta(recipe)}</span> : null}
                    </span>
                    <FiPlus aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : trimmed ? (
          <p className="pl-picker__empty">{t("planner:mealPicker.noMatch", { query: trimmed })}</p>
        ) : (
          <p className="pl-picker__empty">{t("planner:mealPicker.emptyNoRecipe")}</p>
        )}

        {trimmed ? (
          // Toujours en dernier : garder exactement ce qui a été tapé, sans recette.
          <button
            type="button"
            className="pl-picker__row pl-picker__row--note"
            disabled={!selectable}
            onClick={() => onAddNote(trimmed)}
          >
            <span className="pl-picker__thumb" aria-hidden="true">
              <FiFileText />
            </span>
            <span className="pl-picker__row-text">
              <span className="pl-picker__row-title">{t("planner:mealPicker.addAsNote", { query: trimmed })}</span>
              <span className="pl-picker__row-meta">{t("planner:mealPicker.addAsNoteHelper")}</span>
            </span>
          </button>
        ) : (
          <p className="pl-picker__hint">
            <FiBook aria-hidden="true" /> {t("planner:mealPicker.hint")}
          </p>
        )}
      </div>
    </>
  );
}
