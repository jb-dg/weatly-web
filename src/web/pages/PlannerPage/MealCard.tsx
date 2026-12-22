import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  FiBook,
  FiBookOpen,
  FiCheck,
  FiEdit2,
  FiFileText,
  FiLink,
  FiMoreHorizontal,
  FiMove,
  FiPlus,
  FiRepeat,
  FiTrash2,
  FiX,
} from "react-icons/fi";

import { Button, Chip, Modal } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { Recipe } from "@/features/recipes/types";
import { isFilled, isTentative, MEAL_KEYS } from "@/features/planner/meals";
import { useT } from "@/lib/i18n/useT";
import { difficultyLabel } from "@/lib/i18n/labels";
import type { Meal, MealKey } from "@/web/types";

/** Déplacer le repas vers une autre case (alternative au glisser-déposer, WCAG 2.5.7). */
export type MoveConfig = {
  from: { dayIndex: number; meal: MealKey };
  days: { dayIndex: number; label: string }[];
  onMove: (to: { dayIndex: number; meal: MealKey }) => void;
};

type Props = {
  move?: MoveConfig;
  mealKey: MealKey;
  meal: Meal;
  /** Recette liée (`meal.recipeId`), si elle existe encore. */
  recipe: Recipe | null;
  /** Pour une note qui nomme exactement une recette : propose « Lier à la recette ». */
  suggestedRecipe: Recipe | null;
  disabled: boolean;
  onAdd: () => void;
  onSaveNote: (text: string) => void;
  onRemove: () => void;
  onConfirm: () => void;
  onUnlink: () => void;
  onLink: (recipe: Recipe) => void;
  /**
   * `card` : carte pleine largeur (vue jour). `cell` : case étroite de la grille
   * de la semaine sur ordinateur (colonne : vignette en tête, titre sur deux lignes).
   */
  layout?: "card" | "cell";
  /** Jour de la case (« LUN 26 ») : précise les noms accessibles quand sept cases se ressemblent. */
  dayName?: string;
  /** Le jour de la case est aujourd'hui (fond surfaceWarm, bordure accent). */
  today?: boolean;
  /** Vignettes masquées (panneau de recettes ouvert en bandeau). */
  compact?: boolean;
  /** La case attend une recette du panneau. */
  targeted?: boolean;
};

const useRecipeMeta = () => {
  const { t } = useT();
  return (recipe: Recipe) =>
    [recipe.duration, recipe.difficulty && difficultyLabel(t, recipe.difficulty)]
      .filter(Boolean)
      .join(" · ");
};

/**
 * Un créneau de repas (port de DayMealCard.tsx de l'app). Deux sortes de repas
 * remplis, distinguées d'un coup d'œil : une recette (vignette, « Recette · 45
 * min · Facile », le titre ouvre la recette) et une note libre (icône, « Note
 * libre », le titre se modifie). Le reste (changer, remplacer par une note,
 * retirer) est derrière « ⋯ ».
 */
export function MealCard({
  move,
  mealKey,
  meal,
  recipe,
  suggestedRecipe,
  disabled,
  onAdd,
  onSaveNote,
  onRemove,
  onConfirm,
  onUnlink,
  onLink,
  layout = "card",
  dayName,
  today = false,
  compact = false,
  targeted = false,
}: Props) {
  const { t } = useT();
  const recipeMeta = useRecipeMeta();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [actionsOpen, setActionsOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);

  const filled = isFilled(meal);
  const tentative = isTentative(meal);
  const slotLabel = t(`common:meals.${mealKey}`);
  const context = mealKey;
  const cell = layout === "cell";
  // Dans la grille, sept cases portent le même libellé : on y ajoute le jour.
  const named = (label: string) => (cell && dayName ? `${label} · ${dayName}` : label);
  const shape = cx(
    "pl-meal",
    cell && "pl-meal--cell",
    cell && compact && "pl-meal--compact",
    cell && today && "is-today",
    targeted && "is-targeted",
  );

  const startEditing = () => {
    setDraft(meal.recipe ?? "");
    setIsEditing(true);
  };
  const cancelEditing = () => {
    setIsEditing(false);
    setDraft("");
  };
  const saveEditing = () => {
    const value = draft.trim();
    // Une saisie vide annule seulement : elle ne vide jamais un créneau rempli
    // (c'est « Retirer du planning »).
    if (value && value !== meal.recipe) onSaveNote(value);
    cancelEditing();
  };

  // ---- vide ----
  if (!filled) {
    return (
      <button
        type="button"
        className={cx(shape, "pl-meal--empty pl-meal--button")}
        onClick={onAdd}
        disabled={disabled}
        aria-pressed={cell ? targeted : undefined}
        aria-label={
          cell && dayName
            ? t("planner:meal.addLabel", { context, day: dayName })
            : t("planner:mealCard.addLabel", { context })
        }
      >
        <span className="pl-meal__tile pl-meal__tile--empty" aria-hidden="true">
          <FiPlus />
        </span>
        <span className="pl-meal__body">
          <span className="pl-meal__slot">{slotLabel}</span>
          <span className="pl-meal__empty-title">{t("planner:meal.add")}</span>
          {cell ? null : <span className="pl-meal__meta">{t("planner:mealCard.emptyHint")}</span>}
        </span>
      </button>
    );
  }

  // ---- modification d'une note ----
  if (isEditing) {
    return (
      <form
        className={cx(shape, "pl-meal--editing")}
        onSubmit={(event) => {
          event.preventDefault();
          saveEditing();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            cancelEditing();
          }
        }}
      >
        <label className="pl-meal__slot" htmlFor={`pl-note-${mealKey}`}>
          {slotLabel}
        </label>
        <input
          id={`pl-note-${mealKey}`}
          className="pl-meal__input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          autoFocus
          disabled={disabled}
          placeholder={t("planner:mealCard.notePlaceholder")}
        />
        <div className="pl-meal__edit-actions">
          <Button type="submit" size="sm" disabled={disabled}>
            {t("common:actions.save")}
          </Button>
          <Button type="button" variant="text" size="sm" onClick={cancelEditing}>
            {t("common:actions.cancel")}
          </Button>
        </div>
      </form>
    );
  }

  // ---- rempli ----
  const title = recipe ? (
    <Link
      to={`/recipes/${recipe.id}`}
      className="pl-meal__title pl-meal__stretch"
      aria-label={t("planner:meal.openRecipe", { title: recipe.title })}
    >
      {meal.recipe}
    </Link>
  ) : (
    <button
      type="button"
      className="pl-meal__title pl-meal__stretch"
      onClick={startEditing}
      disabled={disabled}
      aria-label={named(t("planner:mealCard.editLabel", { context }))}
    >
      {meal.recipe}
    </button>
  );

  return (
    <div className={cx(shape, tentative ? "pl-meal--tentative" : "pl-meal--filled")}>
      <span className={`pl-meal__tile ${recipe ? "" : "pl-meal__tile--note"}`} aria-hidden="true">
        {recipe?.coverImageUrl ? (
          <img src={recipe.coverImageUrl} alt="" loading="lazy" />
        ) : recipe ? (
          <FiBookOpen />
        ) : (
          <FiFileText />
        )}
      </span>
      <div className="pl-meal__body">
        <div className="pl-meal__label-row">
          <span className={cx("pl-meal__slot", cell && "sr-only")}>{slotLabel}</span>
          {tentative ? (
            <Chip tone="soft" size="sm">
              {t("planner:meal.toConfirm")}
            </Chip>
          ) : null}
        </div>
        {title}
        {recipe ? (
          <span className="pl-meal__meta pl-meal__meta--accent">
            <FiBook aria-hidden="true" />
            {[cell ? "" : t("planner:mealCard.recipe"), recipeMeta(recipe)].filter(Boolean).join(" · ")}
          </span>
        ) : suggestedRecipe ? (
          <button
            type="button"
            className="pl-meal__link"
            onClick={() => onLink(suggestedRecipe)}
            disabled={disabled}
          >
            <FiLink aria-hidden="true" />
            {t("planner:mealCard.linkToRecipe")}
          </button>
        ) : (
          <span className="pl-meal__meta">
            <FiEdit2 aria-hidden="true" />
            {cell ? t("common:meals.note") : t("planner:mealCard.freeNote")}
          </span>
        )}
      </div>
      {tentative ? (
        // Suggéré mais pas encore confirmé : ✓ le garde (lien compris), ✕ libère le créneau.
        <div className="pl-meal__side">
          <button
            type="button"
            className="pl-round pl-round--confirm"
            onClick={onConfirm}
            disabled={disabled}
            aria-label={
              cell && dayName
                ? t("planner:meal.confirmLabel", { context, day: dayName })
                : t("planner:mealCard.confirmLabel", { context })
            }
          >
            <FiCheck aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pl-round"
            onClick={onRemove}
            disabled={disabled}
            aria-label={named(t("planner:mealCard.removeLabel", { context }))}
          >
            <FiX aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="pl-meal__side">
          <button
            type="button"
            className="pl-round"
            onClick={() => setActionsOpen(true)}
            disabled={disabled}
            aria-label={named(t("planner:mealCard.actionsLabel", { context }))}
            aria-haspopup="dialog"
          >
            <FiMoreHorizontal aria-hidden="true" />
          </button>
        </div>
      )}

      <Modal open={actionsOpen} onClose={() => setActionsOpen(false)} title={slotLabel} variant="sheet">
        <p className="pl-sheet__subtitle">{meal.recipe}</p>
        <ul className="pl-actions">
          {recipe ? (
            <>
              <ActionRow
                icon={<FiBookOpen />}
                title={t("planner:mealCard.actions.viewRecipe")}
                helper={t("planner:mealCard.actions.viewRecipeHelper")}
                to={`/recipes/${recipe.id}`}
              />
              <ActionRow
                icon={<FiRepeat />}
                title={t("planner:mealCard.actions.changeRecipe")}
                helper={t("planner:mealCard.actions.changeRecipeHelper")}
                onPress={() => {
                  setActionsOpen(false);
                  onAdd();
                }}
              />
              <ActionRow
                icon={<FiFileText />}
                title={t("planner:mealCard.actions.toNote")}
                helper={t("planner:mealCard.actions.toNoteHelper")}
                onPress={() => {
                  setActionsOpen(false);
                  onUnlink();
                }}
              />
            </>
          ) : (
            <>
              <ActionRow
                icon={<FiEdit2 />}
                title={t("planner:mealCard.actions.editText")}
                helper={t("planner:mealCard.actions.editTextHelper")}
                onPress={() => {
                  setActionsOpen(false);
                  startEditing();
                }}
              />
              <ActionRow
                icon={<FiBook />}
                title={t("planner:mealCard.actions.chooseRecipe")}
                helper={t("planner:mealCard.actions.chooseRecipeHelper")}
                onPress={() => {
                  setActionsOpen(false);
                  onAdd();
                }}
              />
            </>
          )}
          {move ? (
            <ActionRow
              icon={<FiMove />}
              title={t("web:planner.move")}
              helper={t("web:planner.moveHelper")}
              onPress={() => {
                setActionsOpen(false);
                setMoveOpen(true);
              }}
            />
          ) : null}
          <ActionRow
            icon={<FiTrash2 />}
            title={t("planner:mealCard.actions.remove")}
            helper={t("planner:mealCard.actions.removeHelper")}
            danger
            onPress={() => {
              setActionsOpen(false);
              onRemove();
            }}
          />
        </ul>
      </Modal>

      {move ? (
        <Modal
          open={moveOpen}
          onClose={() => setMoveOpen(false)}
          title={t("web:planner.moveTitle", { title: meal.recipe })}
          variant="sheet"
        >
          <p className="pl-sheet__subtitle">{t("web:planner.moveHint")}</p>
          <ul className="pl-move">
            {move.days.map((day) => (
              <li key={day.dayIndex} className="pl-move__day">
                <span className="pl-move__label">{day.label}</span>
                <span className="pl-move__slots">
                  {MEAL_KEYS.map((key) => {
                    const here = day.dayIndex === move.from.dayIndex && key === move.from.meal;
                    return (
                      <Button
                        key={key}
                        variant="secondary"
                        size="sm"
                        disabled={here}
                        aria-label={`${t(`common:meals.${key}`)} ${day.label}`}
                        onClick={() => {
                          setMoveOpen(false);
                          move.onMove({ dayIndex: day.dayIndex, meal: key });
                        }}
                      >
                        {t(`common:meals.${key}`)}
                      </Button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        </Modal>
      ) : null}
    </div>
  );
}

function ActionRow({
  icon,
  title,
  helper,
  onPress,
  to,
  danger = false,
}: {
  icon: ReactNode;
  title: string;
  helper: string;
  onPress?: () => void;
  to?: string;
  danger?: boolean;
}) {
  const content = (
    <>
      <span className={`pl-actions__icon ${danger ? "is-danger" : ""}`} aria-hidden="true">
        {icon}
      </span>
      <span className="pl-actions__text">
        <strong>{title}</strong>
        <span>{helper}</span>
      </span>
    </>
  );
  return (
    <li>
      {to ? (
        <Link className="pl-actions__row" to={to}>
          {content}
        </Link>
      ) : (
        <button type="button" className="pl-actions__row" onClick={onPress}>
          {content}
        </button>
      )}
    </li>
  );
}
