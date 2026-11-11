// Copie de cook-planner/features/recipes/types.ts. Ne pas modifier sans aligner sur l'app.
// Écarts voulus : pas de couleurs ni de libellés ici (React Native / thème de l'app) ;
// les libellés traduits sont dans src/lib/i18n/labels.ts (difficultyLabel, unitLabel)
// et les teintes de difficulté en CSS (recipes.css, classe rb-tone--<clé>).
// Difficulté et unités sont enregistrées en français (recipes.difficulty, JSON des
// ingrédients) : ce sont des identifiants, traduits seulement à l'affichage.

export type Difficulty = "Facile" | "Moyen" | "Expert";
export type IngredientUnit =
  | "pièce"
  | "unité"
  | "ml"
  | "gr"
  | "kg"
  | "l"
  | "càs"
  | "càc"
  | "pincée";

export type Ingredient = {
  id: string;
  name: string;
  quantity: string;
  unit: IngredientUnit;
};

export type RecipeStep = {
  id: string;
  order: number;
  text: string;
};

export type Recipe = {
  id: string;
  title: string;
  duration: string;
  difficulty: Difficulty;
  servings: number;
  description: string;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  sourceUrl: string;
  imageUrls: string[];
  coverImageUrl: string;
  bookId: string | null;
  isFavorite: boolean;
};

export type RecipeFormState = {
  title: string;
  duration: string;
  description: string;
  servings: string;
  difficulty: Difficulty;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  sourceUrl: string;
  imageUrls: string[];
  coverImageUrl: string;
};

export type RecipeInput = {
  title: string;
  duration: string;
  description: string;
  servings: number;
  difficulty: Difficulty;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  source_url: string | null;
  image_urls: string[];
  cover_image_url: string | null;
};

export const DIFFICULTIES: Difficulty[] = ["Facile", "Moyen", "Expert"];

export const INGREDIENT_UNITS: IngredientUnit[] = [
  "pièce",
  "unité",
  "gr",
  "kg",
  "ml",
  "l",
  "càs",
  "càc",
  "pincée",
];

export const createIngredient = (): Ingredient => ({
  id: String(Date.now() + Math.random()),
  name: "",
  quantity: "",
  unit: "pièce",
});

export const createRecipeStep = (order = 1): RecipeStep => ({
  id: String(Date.now() + Math.random()),
  order,
  text: "",
});

// `duration` is free text: recipes imported from a URL get a normalized
// "30 min"/"1 h 30" label, but manual entry (RecipeForm) has no unit
// enforcement, so older/manually-typed values can be a bare number like
// "30". Anything that already has a unit (a letter) is left untouched.
export const formatDurationLabel = (duration: string): string => {
  const trimmed = duration.trim();
  if (!trimmed || /[a-zA-Z]/.test(trimmed)) return trimmed;
  return `${trimmed} min`;
};

// Best-effort read of any stored duration shape — "1 h 30 min", "1 h 30",
// "1h30", "2 h", "45 min", a bare "30" — into minutes, so the hour/minute
// picker can open on the recipe's current value. 0 means "no duration".
export const parseDurationToMinutes = (duration: string): number => {
  const text = duration.trim().toLowerCase();
  if (!text) return 0;
  const hourMatch = text.match(/(\d+)\s*h(?:eures?|rs?)?\s*(\d+)?/);
  if (hourMatch) {
    const hours = Number(hourMatch[1]);
    if (hourMatch[2]) return hours * 60 + Number(hourMatch[2]);
    const minuteMatch = text.slice(hourMatch.index! + hourMatch[0].length).match(/(\d+)/);
    return hours * 60 + (minuteMatch ? Number(minuteMatch[1]) : 0);
  }
  const minuteMatch = text.match(/(\d+)/);
  return minuteMatch ? Number(minuteMatch[1]) : 0;
};

// Same "1 h 30 min" / "2 h" / "45 min" shape the URL import already writes,
// so picker-entered and imported durations read the same everywhere.
export const formatDurationFromMinutes = (minutes: number): string => {
  if (minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (hours && remaining) return `${hours} h ${remaining} min`;
  if (hours) return `${hours} h`;
  return `${remaining} min`;
};

const cleanStepText = (value: string): string =>
  value
    .replace(/^\s*[-*•]\s+/, "")
    .replace(/^\s*\d+[.)]\s+/, "")
    .replace(/\s+/g, " ")
    .trim();

export const parseStepsFromDescription = (description: string): RecipeStep[] =>
  description
    .split(/\r?\n/)
    .map(cleanStepText)
    .filter(Boolean)
    .map((text, index) => ({
      id: String(Date.now() + Math.random() + index),
      order: index + 1,
      text,
    }));

export const sanitizeRecipeSteps = (
  value: unknown,
  fallbackDescription = ""
): RecipeStep[] => {
  const source = Array.isArray(value)
    ? value
    : parseStepsFromDescription(fallbackDescription);

  const steps = source
    .map((entry, index) => {
      if (typeof entry === "string") {
        const text = cleanStepText(entry);
        return text
          ? {
              id: String(Date.now() + Math.random() + index),
              order: index + 1,
              text,
            }
          : null;
      }

      if (!entry || typeof entry !== "object") return null;

      const raw = entry as Partial<RecipeStep>;
      const text = typeof raw.text === "string" ? cleanStepText(raw.text) : "";
      if (!text) return null;

      return {
        id: typeof raw.id === "string" ? raw.id : String(Date.now() + Math.random() + index),
        order: typeof raw.order === "number" && raw.order > 0 ? raw.order : index + 1,
        text,
      };
    })
    .filter((item): item is RecipeStep => Boolean(item))
    .sort((a, b) => a.order - b.order)
    .map((step, index) => ({ ...step, order: index + 1 }));

  return steps.length ? steps : [createRecipeStep()];
};

export const sanitizeImageUrls = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

export const mapRecipe = (row: {
  id: string | number;
  title: string;
  duration?: string | null;
  difficulty: string;
  servings?: number | null;
  description?: string | null;
  ingredients?: Ingredient[] | null;
  steps?: RecipeStep[] | string[] | null;
  source_url?: string | null;
  sourceUrl?: string | null;
  image_urls?: string[] | null;
  imageUrls?: string[] | null;
  cover_image_url?: string | null;
  coverImageUrl?: string | null;
  book_id?: string | null;
  is_favorite?: boolean | null;
}): Recipe => ({
  id: String(row.id),
  title: row.title,
  duration: row.duration ?? "",
  difficulty: (row.difficulty as Difficulty) ?? "Facile",
  servings: row.servings ?? 1,
  description: row.description ?? "",
  ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
  steps: sanitizeRecipeSteps(row.steps, row.description ?? ""),
  sourceUrl: row.source_url ?? row.sourceUrl ?? "",
  imageUrls: sanitizeImageUrls(row.image_urls ?? row.imageUrls),
  coverImageUrl:
    row.cover_image_url ??
    row.coverImageUrl ??
    sanitizeImageUrls(row.image_urls ?? row.imageUrls)[0] ??
    "",
  bookId: row.book_id ?? null,
  isFavorite: row.is_favorite ?? false,
});

export const createEmptyFormState = (): RecipeFormState => ({
  title: "",
  duration: "",
  description: "",
  servings: "2",
  difficulty: "Facile",
  ingredients: [createIngredient()],
  steps: [createRecipeStep()],
  sourceUrl: "",
  imageUrls: [],
  coverImageUrl: "",
});

export const recipeToFormState = (recipe: Recipe): RecipeFormState => ({
  title: recipe.title,
  duration: recipe.duration ?? "",
  description: recipe.description ?? "",
  servings: String(recipe.servings ?? 1),
  difficulty: recipe.difficulty ?? "Facile",
  ingredients:
    recipe.ingredients.length > 0
      ? recipe.ingredients.map((ingredient) => ({
          ...ingredient,
          id: ingredient.id
            ? String(ingredient.id)
            : String(Date.now() + Math.random()),
        }))
      : [createIngredient()],
  steps: sanitizeRecipeSteps(recipe.steps, recipe.description),
  sourceUrl: recipe.sourceUrl ?? "",
  imageUrls: sanitizeImageUrls(recipe.imageUrls),
  coverImageUrl: recipe.coverImageUrl || recipe.imageUrls[0] || "",
});
