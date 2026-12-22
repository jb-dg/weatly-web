import { useState } from "react";
import { addDays, format, isToday } from "date-fns";
import { FiMoon, FiSun } from "react-icons/fi";

import { Chip } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { findMealRecipe, findRecipeByTitle, MEAL_KEYS } from "@/features/planner/meals";
import type { Recipe } from "@/features/recipes/types";
import { useDateLocale } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/useT";
import type { DayPlan, MealKey } from "@/web/types";
import { DRAG_RECIPE, DRAG_SLOT, type MealHandlers } from "./handlers";
import { MealCard } from "./MealCard";

export type SlotTarget = { dayIndex: number; meal: MealKey };

const MEAL_ICONS = { lunch: FiSun, dinner: FiMoon } as const;

/**
 * Semaine sur ordinateur (≥ 1024 px) : sept colonnes, lundi à dimanche, deux
 * rangées (déjeuner, dîner). Chaque case est la carte de repas de l'app, en
 * colonne. Cliquer une case vide la choisit : le panneau de recettes y ajoute
 * la recette ou la note.
 */
export function WeekGrid({
  days,
  referenceDate,
  recipes,
  disabled,
  handlers,
  target,
  compact,
}: {
  days: DayPlan[];
  referenceDate: Date;
  recipes: Recipe[];
  disabled: boolean;
  handlers: MealHandlers;
  target: SlotTarget | null;
  /** Panneau de recettes ouvert en bandeau : les vignettes disparaissent pour laisser les sept jours visibles. */
  compact: boolean;
}) {
  const { t } = useT();
  const locale = useDateLocale();
  const moveDays = days.map((_, dayIndex) => {
    const date = addDays(referenceDate, dayIndex);
    return { dayIndex, label: format(date, "EEEE d MMM", { locale }) };
  });
  const [over, setOver] = useState<string | null>(null);
  return (
    <section className={cx("pl-grid", compact && "pl-grid--compact")}>
      <ul className="pl-grid__days" aria-hidden="true">
        {days.map((_, dayIndex) => {
          const date = addDays(referenceDate, dayIndex);
          const today = isToday(date);
          return (
            <li key={dayIndex} className={cx("pl-grid__day", today && "is-today")}>
              <span className="pl-grid__abbrev">
                {format(date, "EEE", { locale }).replace(".", "").toUpperCase()}
              </span>
              <span className="pl-grid__number">{format(date, "d", { locale })}</span>
              {today ? (
                <Chip tone="accent" size="sm">
                  {t("common:today")}
                </Chip>
              ) : null}
            </li>
          );
        })}
      </ul>

      {MEAL_KEYS.map((key) => {
        const Icon = MEAL_ICONS[key];
        return (
          <div key={key} className="pl-grid__block" role="group" aria-labelledby={`pl-grid-${key}`}>
            <h2 id={`pl-grid-${key}`} className="pl-grid__label">
              <Icon aria-hidden="true" />
              {t(`common:meals.${key}`)}
            </h2>
            <ul className="pl-grid__row">
              {days.map((day, dayIndex) => {
                const date = addDays(referenceDate, dayIndex);
                const meal = day[key];
                const recipe = findMealRecipe(meal, recipes);
                const dayName = `${format(date, "EEE", { locale }).replace(".", "").toUpperCase()} ${format(date, "d", { locale })}`;
                const slotId = `${dayIndex}:${key}`;
                const filled = !!meal.recipe?.trim();
                const draggable = filled && !disabled && !!handlers.onMove;
                return (
                  <li
                    key={dayIndex}
                    className={cx("pl-grid__slot", over === slotId && "is-drop")}
                    draggable={draggable}
                    onDragStart={
                      draggable
                        ? (event) => {
                            event.dataTransfer.setData(DRAG_SLOT, slotId);
                            event.dataTransfer.effectAllowed = "move";
                          }
                        : undefined
                    }
                    onDragOver={(event) => {
                      if (disabled) return;
                      const types = event.dataTransfer.types;
                      if (!types.includes(DRAG_RECIPE) && !types.includes(DRAG_SLOT)) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = types.includes(DRAG_SLOT) ? "move" : "copy";
                      if (over !== slotId) setOver(slotId);
                    }}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setOver((current) => (current === slotId ? null : current));
                      }
                    }}
                    onDrop={(event) => {
                      setOver(null);
                      if (disabled) return;
                      event.preventDefault();
                      const slot = event.dataTransfer.getData(DRAG_SLOT);
                      if (slot) {
                        const [d, m] = slot.split(":");
                        handlers.onMove?.({ dayIndex: Number(d), meal: m as MealKey }, { dayIndex, meal: key });
                        return;
                      }
                      const raw = event.dataTransfer.getData(DRAG_RECIPE);
                      if (!raw) return;
                      try {
                        handlers.onDropRecipe?.(dayIndex, key, JSON.parse(raw) as { id: string; title: string });
                      } catch {
                        /* charge inconnue : ignorée */
                      }
                    }}
                    onDragEnd={() => setOver(null)}
                  >
                    <MealCard
                      move={
                        handlers.onMove
                          ? {
                              from: { dayIndex, meal: key },
                              days: moveDays,
                              onMove: (to) => handlers.onMove?.({ dayIndex, meal: key }, to),
                            }
                          : undefined
                      }
                      layout="cell"
                      dayName={dayName}
                      today={isToday(date)}
                      compact={compact}
                      targeted={target?.dayIndex === dayIndex && target.meal === key}
                      mealKey={key}
                      meal={meal}
                      recipe={recipe}
                      suggestedRecipe={recipe ? null : findRecipeByTitle(meal.recipe, recipes)}
                      disabled={disabled}
                      onAdd={() => handlers.onAdd(dayIndex, key)}
                      onSaveNote={(text) => handlers.onSaveNote(dayIndex, key, text)}
                      onRemove={() => handlers.onRemove(dayIndex, key)}
                      onConfirm={() => handlers.onConfirm(dayIndex, key)}
                      onUnlink={() => handlers.onUnlink(dayIndex, key)}
                      onLink={(linked) => handlers.onLink(dayIndex, key, linked.id, linked.title)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
