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
};

export type ViewMode = "focus" | "list";
