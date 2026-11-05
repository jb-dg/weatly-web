// Format des jours de weekly_menus, partagé avec l'app. Fonctions pures (sans réseau) :
// testées par tests/planDays.test.mjs.
import type { DayPlan, Meal } from "@/web/types";

// Identifiants stockés des jours (comme DEFAULT_MENU dans l'app) : toujours en
// français, quelle que soit la langue.
export const DAY_IDS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
] as const;

export const defaultDays = (): DayPlan[] =>
  DAY_IDS.map((day) => ({
    day,
    lunch: { recipe: "" },
    dinner: { recipe: "" },
  }));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const sameDay = (a: unknown, b: string) =>
  typeof a === "string" && a.trim().toLowerCase() === b.toLowerCase();

// Lecture tolérante d'un repas : texte seul (très ancien format) ou objet.
// Tous les champs de l'objet sont conservés (recipeId, status, inconnus).
const normalizeMeal = (meal: unknown): Meal => {
  if (typeof meal === "string") return { recipe: meal };
  if (isRecord(meal)) {
    return {
      ...meal,
      recipe: typeof meal.recipe === "string" ? meal.recipe : "",
    };
  }
  return { recipe: "" };
};

// Trouve l'entrée d'un jour : clé `day` (format de l'app), sinon `label` ou
// `name` (semaines enregistrées auparavant par le web). À défaut
// d'identifiant, l'entrée à la même position.
const findSource = (value: unknown[], dayId: string, index: number) => {
  const byId = value.find(
    (item) =>
      isRecord(item) &&
      (sameDay(item.day, dayId) || sameDay(item.label, dayId) || sameDay(item.name, dayId)),
  );
  if (isRecord(byId)) return byId;

  const atIndex = value[index];
  if (
    isRecord(atIndex) &&
    typeof atIndex.day !== "string" &&
    typeof atIndex.label !== "string" &&
    typeof atIndex.name !== "string"
  ) {
    return atIndex;
  }
  return null;
};

export const normalizeDays = (value: unknown): DayPlan[] => {
  const fallback = defaultDays();
  if (!Array.isArray(value) || value.length === 0) return fallback;

  return fallback.map((template, index) => {
    const source = findSource(value, template.day, index);
    if (!source) return template;

    // Les clés d'identification de l'ancien format web ne sont pas reprises.
    const { label: _label, name: _name, ...rest } = source;
    void _label;
    void _name;

    // Ancien format de l'app (recipe/prep sans repas) : bascule sur le dîner.
    if (!("lunch" in source) || !("dinner" in source)) {
      return {
        ...rest,
        day: template.day,
        lunch: template.lunch,
        dinner: {
          recipe: typeof source.recipe === "string" ? source.recipe : "",
        },
      };
    }

    return {
      ...rest,
      day: template.day,
      lunch: normalizeMeal(source.lunch),
      dinner: normalizeMeal(source.dinner),
    };
  });
};

// Équivalent de sanitizeMeal de l'app (texte rogné), sans perdre les champs
// que le web n'affiche pas.
const sanitizeMeal = (meal: Meal): Meal => ({
  ...meal,
  recipe: meal.recipe.trim(),
});

export const sanitizeDays = (days: DayPlan[]): DayPlan[] =>
  normalizeDays(days).map((day) => ({
    ...day,
    lunch: sanitizeMeal(day.lunch),
    dinner: sanitizeMeal(day.dinner),
  }));

// Modification du texte d'un repas, avec les mêmes règles que l'app :
// texte vide = repas vidé (lien et statut retirés) ; sinon le texte devient
// une note (le lien vers la recette est retiré, le statut « à confirmer »
// est conservé).
export const withMealText = (meal: Meal, text: string): Meal => {
  if (!text.trim()) return { recipe: "" };
  const { recipeId: _recipeId, ...rest } = meal;
  void _recipeId;
  return { ...rest, recipe: text };
};
