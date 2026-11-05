import { index, layout, prefix, route, type RouteConfig } from "@react-router/dev/routes";

import { LANGUAGE_PREFIX, PUBLIC_LANGUAGES, publishedPages } from "./seo/publicPages";

// Pages publiques, pré-rendues : FR sans préfixe, EN sous /en. Un même module
// sert les deux langues (identifiants distincts) ; la langue se lit dans l'URL.
const publicRoutes = PUBLIC_LANGUAGES.flatMap((language) => {
  const children = publishedPages().map((page) =>
    page.segment
      ? route(page.segment, page.file, { id: `public-${language}-${page.key}` })
      : index(page.file, { id: `public-${language}-${page.key}` }),
  );
  const group = layout("routes/public/layout.tsx", { id: `public-${language}` }, children);
  const base = LANGUAGE_PREFIX[language].replace(/^\//, "");
  return base ? prefix(base, [group]) : [group];
});

// Page de démonstration du kit (src/components/ui) : développement seulement.
// Absente du build de production (ni route, ni pré-rendu, ni sitemap, ni lien).
const devRoutes =
  process.env.NODE_ENV === "production" ? [] : [route("__ui", "routes/dev/ui-kit.tsx")];

export default [
  ...publicRoutes,
  ...devRoutes,

  // Fichiers générés au build (pré-rendus).
  route("sitemap.xml", "routes/sitemap.ts"),
  route("robots.txt", "routes/robots.ts"),

  // Connexion (SPA, non pré-rendue).
  route("login", "routes/app/login.tsx"),

  // Retour des liens d'e-mail (confirmation, mot de passe oublié) et d'OAuth
  // (Google) : URL à autoriser dans Supabase > Authentication > Redirect URLs.
  route("auth/callback", "routes/app/auth-callback.tsx"),

  // Onboarding (SPA) : hors du layout privé, qui y renvoie tant qu'il n'est pas terminé.
  route("onboarding", "routes/app/onboarding.tsx"),

  // App connectée (SPA) : garde d'authentification dans le layout. Les URLs
  // existantes sont conservées (/planner, /recipes, /shopping-list, /profile) ;
  // l'accueil connecté passe de / à /home (/ est la page publique, qui y
  // renvoie un utilisateur connecté).
  layout("routes/app/layout.tsx", [
    route("home", "routes/app/home.tsx"),
    route("planner", "routes/app/planner.tsx"),
    route("recipes", "routes/app/recipes.tsx", [
      index("routes/app/recipes-child.tsx", { id: "recipes-index" }),
      route("new", "routes/app/recipes-child.tsx", { id: "recipes-new" }),
      route("books/:bookId", "routes/app/recipes-child.tsx", { id: "recipes-book" }),
      route(":recipeId", "routes/app/recipes-child.tsx", { id: "recipes-recipe" }),
    ]),
    route("shopping-list", "routes/app/shopping-list.tsx"),
    route("profile", "routes/app/profile.tsx"),
  ]),

  // Anciennes URLs et 404.
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
