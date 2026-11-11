import type { Session } from "@supabase/supabase-js";
import { useSearchParams } from "react-router";

import { SYSTEM_BOOK_ID } from "@/lib/recipeBooks";

import { AddRecipeFlow } from "./AddRecipeFlow";
import { RecipeBooksView } from "./RecipeBooksView";
import { RecipeScreen } from "./RecipeScreen";
import { useRecipesData } from "./useRecipesData";

import "./recipes.css";

/**
 * Recettes et livres (lot 7). Un seul écran piloté par l'URL (routes/app/recipes.tsx) :
 *   /recipes                  livre du foyer
 *   /recipes/books/:bookId    un livre
 *   /recipes/:recipeId        une recette (?mode=edit pour la modifier)
 *   /recipes/new              ajout (?book=<id> pour viser un livre)
 * Les données (recettes, livres) restent chargées d'une URL à l'autre.
 */
export function RecipesPage({
  session,
  routeBookId,
  routeRecipeId,
  creating,
}: {
  session: Session;
  routeBookId: string | null;
  routeRecipeId: string | null;
  creating: boolean;
}) {
  const userId = session.user.id;
  const data = useRecipesData(userId);
  const [params] = useSearchParams();

  if (creating) {
    return <AddRecipeFlow data={data} userId={userId} routeBookId={params.get("book")} />;
  }

  if (routeRecipeId) {
    return (
      <RecipeScreen
        key={routeRecipeId}
        data={data}
        userId={userId}
        recipeId={routeRecipeId}
        mode={params.get("mode") === "edit" ? "edit" : "view"}
      />
    );
  }

  return <RecipeBooksView data={data} userId={userId} bookId={routeBookId ?? SYSTEM_BOOK_ID} />;
}
