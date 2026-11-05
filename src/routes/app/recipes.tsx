import { useMatch, useParams } from "react-router";

import { useSession } from "@/lib/auth/AuthProvider";
import { RecipesPage } from "@/web/pages/RecipesPage";

// /recipes (livre du foyer), /recipes/books/:bookId (un livre), /recipes/:recipeId
// (une recette), /recipes/new (ajout). Un seul écran, piloté par l'URL : les
// routes enfants (recipes-child.tsx) ne rendent rien.
export default function RecipesRoute() {
  const { bookId, recipeId } = useParams();
  const isNew = useMatch("/recipes/new") !== null;
  return (
    <RecipesPage
      session={useSession()}
      routeBookId={bookId ?? null}
      routeRecipeId={isNew ? null : recipeId ?? null}
      creating={isNew}
    />
  );
}
