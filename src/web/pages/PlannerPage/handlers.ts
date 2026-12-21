import type { MealKey } from "@/web/types";

// Tout ce qu'un créneau peut faire, câblé une fois dans PlannerPage et passé
// tel quel aux vues jour et semaine. Chaque gestionnaire enregistre sa propre
// modification (pas d'étape « enregistrer » séparée).
export type MealHandlers = {
  /** Ouvre le sélecteur unique « Qu'est-ce qu'on mange ? » pour ce créneau. */
  onAdd: (dayIndex: number, meal: MealKey) => void;
  /** Le créneau devient une note libre (le lien vers la recette est retiré). */
  onSaveNote: (dayIndex: number, meal: MealKey, text: string) => void;
  onRemove: (dayIndex: number, meal: MealKey) => void;
  onConfirm: (dayIndex: number, meal: MealKey) => void;
  /** « Remplacer par une note » : garde le texte, retire le lien. */
  onUnlink: (dayIndex: number, meal: MealKey) => void;
  /** « Lier à la recette » : relie une note à la recette qu'elle nomme. */
  onLink: (dayIndex: number, meal: MealKey, recipeId: string, title: string) => void;
  /** Ordinateur : une recette glissée depuis le panneau est déposée sur une case. */
  onDropRecipe?: (dayIndex: number, meal: MealKey, recipe: { id: string; title: string }) => void;
  /** Ordinateur : un repas glissé d'une case à une autre (les deux cases s'échangent). */
  onMove?: (from: { dayIndex: number; meal: MealKey }, to: { dayIndex: number; meal: MealKey }) => void;
};

export const DRAG_RECIPE = "application/x-weatly-recipe";
export const DRAG_SLOT = "application/x-weatly-slot";

export type ViewMode = "focus" | "list";
