import { supabase } from "./supabase";

// Les photos de recettes ne sont supprimées du stockage que côté serveur
// (edge function `recipe-media`, partagée avec l'app mobile : lib/recipeMedia.ts) :
// le bucket n'autorise aucune suppression côté client, et une photo peut encore
// servir à une autre recette. Ne jamais appeler la vraie fonction en test.

/** 404 : la fonction n'est pas encore déployée (repli sur l'ancienne suppression, comme l'app). */
export const isRecipeMediaNotDeployed = (error: unknown): boolean =>
  (error as { context?: Response } | null)?.context?.status === 404;

/**
 * Supprime la recette (avec les droits de l'appelant) puis les photos qu'aucune
 * recette n'utilise plus. Renvoie `false` si la fonction n'est pas déployée (404) :
 * l'appelant supprime alors seulement la ligne. Toute autre erreur est levée.
 */
export const deleteRecipeWithMedia = async (recipeId: string): Promise<boolean> => {
  const { error } = await supabase.functions.invoke("recipe-media", {
    body: { action: "deleteRecipe", recipeId },
  });
  if (!error) return true;
  if (isRecipeMediaNotDeployed(error)) return false;
  throw error;
};

/**
 * Après « Effacer mes données » : supprime les photos de recettes de l'utilisateur
 * que plus aucune recette n'utilise. Au mieux : ne bloque jamais l'effacement.
 */
export const purgeMyRecipeMedia = async (): Promise<void> => {
  try {
    const { error } = await supabase.functions.invoke("recipe-media", {
      body: { action: "purgeMine" },
    });
    if (error && !isRecipeMediaNotDeployed(error)) {
      console.warn("purge recipe photos failed", error);
    }
  } catch (error) {
    console.warn("purge recipe photos failed", error);
  }
};
