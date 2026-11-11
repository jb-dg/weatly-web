import type { AppT } from "@/lib/i18n/useT";

// Comme difficultyLabel() / unitLabel() de l'app (features/recipes/types.ts) :
// difficulté et unités sont enregistrées en français (identifiants), et ne
// sont traduites qu'à l'affichage.
const DIFFICULTY_KEYS = { Facile: "easy", Moyen: "medium", Expert: "expert" } as const;

/** Clé courte d'une difficulté (easy / medium / expert) : sert aussi aux classes CSS de teinte. */
export const difficultyKey = (difficulty: string): "easy" | "medium" | "expert" =>
  DIFFICULTY_KEYS[difficulty as keyof typeof DIFFICULTY_KEYS] ?? "medium";

export const difficultyLabel = (t: AppT, difficulty: string): string =>
  difficulty in DIFFICULTY_KEYS
    ? t(`recipes:difficulty.${DIFFICULTY_KEYS[difficulty as keyof typeof DIFFICULTY_KEYS]}`)
    : difficulty;

const UNIT_KEYS = {
  pièce: "piece",
  unité: "unit",
  gr: "g",
  kg: "kg",
  ml: "ml",
  l: "l",
  càs: "tbsp",
  càc: "tsp",
  pincée: "pinch",
} as const;

// Aussi pour les articles de courses : une unité inconnue (tapée à la main)
// s'affiche telle quelle.
export const unitLabel = (t: AppT, unit: string): string =>
  unit in UNIT_KEYS ? t(`recipes:units.${UNIT_KEYS[unit as keyof typeof UNIT_KEYS]}`) : unit;
