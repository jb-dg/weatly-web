import { addDays, format, isSameDay, isToday } from "date-fns";
import { Link } from "react-router";
import { FiBook, FiChevronRight, FiEdit2, FiMoon, FiPlus, FiSun } from "react-icons/fi";

import { Chip } from "@/components/ui";
import {
  findMealRecipe,
  findRecipeByTitle,
  hasPlannedMeal,
  isFilled,
  isTentative,
  MEAL_KEYS,
} from "@/features/planner/meals";
import type { Recipe } from "@/features/recipes/types";
import { useDateLocale } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/useT";
import type { DayPlan, MealKey } from "@/web/types";
import type { MealHandlers } from "./handlers";
import { MealCard } from "./MealCard";

// Abréviation du jour (« LUN ») et numéro, comme l'app.
const useDayParts = () => {
  const locale = useDateLocale();
  return (date: Date) => ({
    abbrev: format(date, "EEE", { locale }).replace(".", "").toUpperCase(),
    number: format(date, "d", { locale }),
  });
};

/** Bandeau des 7 jours de la semaine (DayGridSelector de l'app). */
export function DayStrip({
  referenceDate,
  selectedDate,
  days,
  onSelectDate,
}: {
  referenceDate: Date;
  selectedDate: Date;
  days: DayPlan[];
  onSelectDate: (date: Date) => void;
}) {
  const dayParts = useDayParts();
  return (
    <div className="pl-strip">
      {Array.from({ length: 7 }).map((_, index) => {
        const date = addDays(referenceDate, index);
        const active = isSameDay(date, selectedDate);
        const { abbrev, number } = dayParts(date);
        return (
          <button
            key={index}
            type="button"
            className={`pl-strip__day ${active ? "is-active" : ""} ${isToday(date) ? "is-today" : ""}`}
            aria-pressed={active}
            aria-current={isToday(date) ? "date" : undefined}
            onClick={() => onSelectDate(date)}
          >
            <span className="pl-strip__abbrev">{abbrev}</span>
            <span className="pl-strip__number">{number}</span>
            {/* Plein : un repas est planifié ce jour-là ; creux : aucun. */}
            <span
              className={`pl-strip__dot ${hasPlannedMeal(days[index]) ? "is-planned" : ""}`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}

/** Vue jour : les deux repas du jour sélectionné (FocusView de l'app). */
export function FocusView({
  days,
  referenceDate,
  selectedDate,
  recipes,
  disabled,
  handlers,
  dayLabel,
}: {
  days: DayPlan[];
  referenceDate: Date;
  selectedDate: Date;
  recipes: Recipe[];
  disabled: boolean;
  handlers: MealHandlers;
  dayLabel: string;
}) {
  const { t } = useT();
  const found = Array.from({ length: 7 }).findIndex((_, index) =>
    isSameDay(addDays(referenceDate, index), selectedDate),
  );
  const index = found >= 0 ? found : 0;
  const day = days[index];
  const notes = (day?.notes ?? "").trim();

  return (
    <section className="pl-focus" aria-labelledby="pl-focus-heading">
      <h2 id="pl-focus-heading" className="pl-focus__heading">
        {dayLabel}
      </h2>
      <div className="pl-focus__shell">
        <div className="pl-focus__meals">
          {MEAL_KEYS.map((key) => {
            const meal = day?.[key] ?? { recipe: "" };
            const recipe = findMealRecipe(meal, recipes);
            return (
              <MealCard
                key={key}
                mealKey={key}
                meal={meal}
                recipe={recipe}
                suggestedRecipe={recipe ? null : findRecipeByTitle(meal.recipe, recipes)}
                disabled={disabled}
                onAdd={() => handlers.onAdd(index, key)}
                onSaveNote={(text) => handlers.onSaveNote(index, key, text)}
                onRemove={() => handlers.onRemove(index, key)}
                onConfirm={() => handlers.onConfirm(index, key)}
                onUnlink={() => handlers.onUnlink(index, key)}
                onLink={(linked) => handlers.onLink(index, key, linked.id, linked.title)}
              />
            );
          })}
        </div>
        {notes ? (
          <div className="pl-focus__note">
            <span className="pl-focus__note-label">{t("common:meals.note")}</span>
            <p>{day?.notes}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

const MEAL_ICONS: Record<MealKey, typeof FiSun> = { lunch: FiSun, dinner: FiMoon };

/** Vue semaine : un bloc par jour (ListView de l'app), en grille sur grand écran. */
export function WeekList({
  days,
  referenceDate,
  recipes,
  disabled,
  handlers,
  onSelectDay,
}: {
  days: DayPlan[];
  referenceDate: Date;
  recipes: Recipe[];
  disabled: boolean;
  handlers: MealHandlers;
  onSelectDay: (date: Date) => void;
}) {
  const { t } = useT();
  const dayParts = useDayParts();
  return (
    <ul className="pl-week">
      {days.map((day, dayIndex) => {
        const date = addDays(referenceDate, dayIndex);
        const today = isToday(date);
        const { abbrev, number } = dayParts(date);
        const dayName = `${abbrev} ${number}`;
        return (
          <li key={dayIndex} className={`pl-week__day ${today ? "is-today" : ""}`}>
            <button
              type="button"
              className="pl-week__date"
              onClick={() => onSelectDay(date)}
              aria-current={today ? "date" : undefined}
            >
              <span className="pl-week__abbrev">{abbrev}</span>
              <span className="pl-week__number">{number}</span>
              {today ? <Chip tone="accent">{t("common:today")}</Chip> : null}
            </button>
            <div className="pl-week__meals">
              {MEAL_KEYS.map((key) => {
                const meal = day[key];
                const mealLabel = t(`common:meals.${key}`);
                const Icon = MEAL_ICONS[key];

                if (!isFilled(meal)) {
                  return (
                    <button
                      key={key}
                      type="button"
                      className="pl-week__meal pl-week__meal--empty"
                      disabled={disabled}
                      onClick={() => handlers.onAdd(dayIndex, key)}
                      aria-label={t("planner:meal.addLabel", { context: key, day: dayName })}
                    >
                      <FiPlus aria-hidden="true" />
                      <span className="pl-week__text">
                        <span className="pl-week__label">{mealLabel}</span>
                        <span className="pl-week__value">{t("planner:meal.add")}</span>
                      </span>
                    </button>
                  );
                }

                const tentative = isTentative(meal);
                const linked = findMealRecipe(meal, recipes);
                const inner = (
                  <>
                    <Icon aria-hidden="true" />
                    <span className="pl-week__text">
                      <span className="pl-week__label">{mealLabel}</span>
                      <span className="pl-week__value">{meal.recipe}</span>
                    </span>
                    {linked ? (
                      <>
                        <FiBook aria-hidden="true" />
                        <FiChevronRight aria-hidden="true" />
                      </>
                    ) : (
                      <span className="pl-week__note-marker">
                        <FiEdit2 aria-hidden="true" />
                        {t("common:meals.note")}
                      </span>
                    )}
                  </>
                );
                return (
                  <div key={key} className={`pl-week__meal ${tentative ? "is-tentative" : ""}`}>
                    {linked ? (
                      <Link
                        className="pl-week__main"
                        to={`/recipes/${linked.id}`}
                        aria-label={t("planner:meal.openRecipe", { title: linked.title })}
                      >
                        {inner}
                      </Link>
                    ) : (
                      // Une note n'a pas d'action propre ici : on ouvre le jour pour la modifier.
                      <button
                        type="button"
                        className="pl-week__main"
                        onClick={() => onSelectDay(date)}
                      >
                        {inner}
                      </button>
                    )}
                    {tentative ? (
                      <button
                        type="button"
                        className="pl-week__confirm"
                        disabled={disabled}
                        onClick={() => handlers.onConfirm(dayIndex, key)}
                        aria-label={t("planner:meal.confirmLabel", { context: key, day: dayName })}
                      >
                        <Chip tone="accent">{t("planner:meal.toConfirm")}</Chip>
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
