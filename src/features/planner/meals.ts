// Opérations sur un repas, avec les règles des gestionnaires de l'app
// (cook-planner/app/(tabs)/planner.tsx, `mealHandlers`) : un repas « à
// confirmer » le reste tant qu'on ne le confirme pas ; choisir un nouveau repas
// le confirme. Fonctions pures. Les champs que le web n'affiche pas (inconnus)
// sont conservés, comme à chaque enregistrement (lot 0).
import type { Recipe } from "@/features/recipes/types";
import type { DayPlan, Meal, MealKey } from "@/web/types";

const KNOWN_KEYS = new Set(["recipe", "recipeId", "status"]);

const extras = (meal: Meal): Record<string, unknown> =>
  Object.fromEntries(Object.entries(meal).filter(([key]) => !KNOWN_KEYS.has(key)));

const keepStatus = (meal: Meal): Pick<Meal, "status"> =>
  meal.status ? { status: meal.status } : {};

/** Note libre : le texte remplace le repas, le lien est retiré, le statut est gardé. */
export const noteMeal = (current: Meal, text: string): Meal => ({
  ...extras(current),
  recipe: text,
  ...keepStatus(current),
});

/** Retrait du repas : le créneau redevient libre. */
export const removedMeal = (): Meal => ({ recipe: "" });

/** ✓ : confirme (le lien vers la recette est gardé). */
export const confirmedMeal = (current: Meal): Meal => ({
  ...extras(current),
  recipe: current.recipe,
  ...(current.recipeId ? { recipeId: current.recipeId } : {}),
});

/** « Remplacer par une note » : garde le texte, retire le lien. */
export const unlinkedMeal = (current: Meal): Meal => ({
  ...extras(current),
  recipe: current.recipe,
  ...keepStatus(current),
});

/** « Lier à la recette » : relie une note à la recette qu'elle nomme. */
export const linkedMeal = (current: Meal, recipeId: string, title: string): Meal => ({
  ...extras(current),
  recipe: title,
  recipeId,
  ...keepStatus(current),
});

/** Recette choisie dans le sélecteur : repas neuf, confirmé. */
export const recipeMeal = (recipe: Pick<Recipe, "id" | "title">): Meal => ({
  recipe: recipe.title,
  recipeId: recipe.id,
});

/** Texte saisi dans le sélecteur, gardé comme note : repas neuf, confirmé. */
export const typedNoteMeal = (text: string): Meal => ({ recipe: text });

/** Calcule la semaine suivante après modification d'un repas (sans muter). */
export const updateMealAt = (
  days: DayPlan[],
  dayIndex: number,
  meal: MealKey,
  next: (current: Meal) => Meal,
): DayPlan[] =>
  days.map((day, index) =>
    index === dayIndex ? { ...day, [meal]: next(day[meal] ?? { recipe: "" }) } : day,
  );

export const MEAL_KEYS: readonly MealKey[] = ["lunch", "dinner"];

export const isFilled = (meal: Meal | undefined) => !!meal?.recipe?.trim();
export const isTentative = (meal: Meal | undefined) => isFilled(meal) && meal?.status === "tentative";

export const hasPlannedMeal = (day: DayPlan | undefined) =>
  !!day && MEAL_KEYS.some((key) => isFilled(day[key]));

export const weekProgress = (days: DayPlan[]) => {
  const filled = days.reduce((sum, day) => sum + MEAL_KEYS.filter((key) => isFilled(day[key])).length, 0);
  const total = days.length * MEAL_KEYS.length || 1;
  return { filled, total, percent: Math.min(100, Math.round((filled / total) * 100)) };
};

/** Recettes déjà au planning cette semaine (listées en premier dans le sélecteur). */
export const plannedRecipeIds = (days: DayPlan[]): string[] =>
  days.flatMap((day) =>
    MEAL_KEYS.map((key) => day[key]?.recipeId).filter((id): id is string => !!id),
  );

/** Prochain créneau libre à partir d'aujourd'hui (en bouclant sur la semaine), comme l'accueil de l'app. */
export const nextMissingSlot = (
  days: DayPlan[],
  todayIndex: number,
): { dayIndex: number; meal: MealKey } | null => {
  const count = days.length || 7;
  for (let offset = 0; offset < count; offset += 1) {
    const dayIndex = (todayIndex + offset) % count;
    const day = days[dayIndex];
    if (!isFilled(day?.lunch)) return { dayIndex, meal: "lunch" };
    if (!isFilled(day?.dinner)) return { dayIndex, meal: "dinner" };
  }
  return null;
};

// ---- Liens avec les recettes ------------------------------------------------

const normalizeTitle = (title: string) => title.trim().toLowerCase();

/** Recette vers laquelle pointe un repas : uniquement par `recipeId` explicite. */
export const findMealRecipe = (meal: Partial<Meal> | undefined, recipes: Recipe[]) =>
  meal?.recipeId ? (recipes.find((recipe) => recipe.id === meal.recipeId) ?? null) : null;

/** Titre exact (casse et espaces ignorés) : propose « Lier à la recette ». */
export const findRecipeByTitle = (title: string | undefined, recipes: Recipe[]) => {
  const wanted = normalizeTitle(title ?? "");
  if (!wanted) return null;
  return recipes.find((recipe) => normalizeTitle(recipe.title) === wanted) ?? null;
};

/** Insensible à la casse et aux accents, une unité de sortie par unité d'entrée (positions valides dans le titre d'origine). */
export const fold = (value: string) =>
  value
    .split("")
    .map((char) => char.normalize("NFD").replace(/[̀-ͯ]/g, "").charAt(0) || char)
    .join("")
    .toLowerCase();
