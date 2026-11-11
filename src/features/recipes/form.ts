// Règles du formulaire de modification d'une recette, portées de
// cook-planner/features/recipes/hooks/useRecipeForm.ts (champs manquants, charge
// utile enregistrée). Fonctions pures. L'assistant d'ajout a ses propres règles
// (addFlow.ts : getMissingFields / toRecipeInput), un peu moins strictes, comme dans l'app.
import type { RecipeFormState, RecipeInput } from "./types";

export type FormMissingKey = "title" | "servings" | "ingredient" | "step";

/** Ce qui empêche encore d'enregistrer, dans l'ordre des onglets (clés recipes:form.missing.*). */
export const getFormMissingKeys = (form: RecipeFormState): FormMissingKey[] => {
  const missing: FormMissingKey[] = [];
  if (!form.title.trim()) missing.push("title");
  if (!(Number(form.servings) > 0)) missing.push("servings");
  if (!form.ingredients.some((item) => item.name.trim() && item.quantity.trim())) missing.push("ingredient");
  if (!form.steps.some((item) => item.text.trim())) missing.push("step");
  return missing;
};

export const formToRecipeInput = (form: RecipeFormState): RecipeInput => ({
  title: form.title.trim(),
  duration: form.duration.trim(),
  description: form.description.trim(),
  servings: Number(form.servings) || 1,
  difficulty: form.difficulty,
  ingredients: form.ingredients
    .filter((item) => item.name.trim() && item.quantity.trim())
    .map((item) => ({
      id: item.id,
      name: item.name.trim(),
      quantity: item.quantity.trim(),
      unit: item.unit,
    })),
  steps: form.steps
    .filter((item) => item.text.trim())
    .map((item, index) => ({ ...item, order: index + 1, text: item.text.trim() })),
  source_url: form.sourceUrl.trim() || null,
  image_urls: form.imageUrls,
  cover_image_url: form.coverImageUrl || form.imageUrls[0] || null,
});
