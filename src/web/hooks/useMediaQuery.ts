import { useSyncExternalStore } from "react";

/**
 * Vrai tant que la requête média correspond (ex. `(min-width: 1024px)`).
 * Rendu serveur et premier rendu : faux (mise en page mobile), puis le navigateur
 * corrige : les pages connectées ne sont pas pré-rendues.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (typeof window.matchMedia !== "function") return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => typeof window.matchMedia === "function" && window.matchMedia(query).matches,
    () => false,
  );
}

/** Mise en page ordinateur : menu à gauche, grille de la semaine (≥ 1024 px). */
export const DESKTOP_QUERY = "(min-width: 1024px)";
/** Largeur à partir de laquelle le panneau de recettes se place à droite (≥ 1440 px). */
export const WIDE_QUERY = "(min-width: 1440px)";
