// « Ajouter au planning » depuis une recette : port de
// cook-planner/features/planner/lib/quickAddToWeek.ts. Ne cible que la semaine
// en cours : relit la semaine, met la recette dans le créneau choisi
// (`{ recipe: titre, recipeId }`, comme l'app) et enregistre une fois, avec les
// fonctions de lecture / écriture de la semaine du planning (api.ts : mêmes
// requêtes que l'app, repli sur les lignes d'avant la migration foyer, reprise
// sur doublon 23505).
import { addDays, format, getISOWeek, getYear, startOfWeek, type Locale } from "date-fns";

import type { Recipe } from "@/features/recipes/types";
import type { DayPlan, MealKey } from "@/web/types";
import { DAY_IDS } from "@/web/utils/planDays";

import { fetchWeekDays, saveWeekDays } from "./api";
import { recipeMeal, updateMealAt } from "./meals";

/** Lundi de la semaine en cours. */
export const currentWeekStart = (now: Date = new Date()): Date =>
  startOfWeek(now, { weekStartsOn: 1 });

// `day` est l'identifiant stocké du jour (« Lundi »…) ; `dayName` le jour dans la
// langue de l'interface, pour l'affichage.
export type WeekDayLabel = { day: string; dayName: string; dateLabel: string };

// Dans l'ordre de DAY_IDS / de DayPlan[] (Lundi → Dimanche).
export const weekDayLabels = (
  weekStart: Date,
  locale: Locale,
  dayMonthFormat: string,
): WeekDayLabel[] =>
  DAY_IDS.map((day, index) => {
    const date = addDays(weekStart, index);
    const dayName = format(date, "EEEE", { locale });
    return {
      day,
      dayName: dayName.charAt(0).toUpperCase() + dayName.slice(1),
      dateLabel: format(date, dayMonthFormat, { locale }),
    };
  });

export const weekRangeLabel = (weekStart: Date, locale: Locale, dayMonthFormat: string): string =>
  `${format(weekStart, dayMonthFormat, { locale })} → ${format(addDays(weekStart, 6), dayMonthFormat, { locale })}`;

/** Semaine en cours, relue à chaque appel (un créneau modifié ailleurs ne doit pas être écrasé). */
export const fetchCurrentWeekDays = (userId: string, now: Date = new Date()): Promise<DayPlan[]> => {
  const weekStart = currentWeekStart(now);
  // Année et numéro de semaine calculés comme l'app (api.ts : getYear du lundi, getISOWeek).
  return fetchWeekDays(userId, getYear(weekStart), getISOWeek(weekStart));
};

/** Met la recette dans le créneau, sans toucher au reste de la semaine. */
export const placeRecipeInSlot = (
  days: DayPlan[],
  dayIndex: number,
  meal: MealKey,
  recipe: Pick<Recipe, "id" | "title">,
): DayPlan[] => updateMealAt(days, dayIndex, meal, () => recipeMeal(recipe));

/** Relit la semaine en cours, y place la recette et enregistre. Renvoie la semaine enregistrée. */
export const saveRecipeToCurrentWeekSlot = async (
  userId: string,
  dayIndex: number,
  meal: MealKey,
  recipe: Pick<Recipe, "id" | "title">,
  now: Date = new Date(),
): Promise<DayPlan[]> => {
  const current = await fetchCurrentWeekDays(userId, now);
  const next = placeRecipeInSlot(current, dayIndex, meal, recipe);
  await saveWeekDays(userId, currentWeekStart(now), next);
  return next;
};
