// Ressources i18n du web : les fichiers de l'app (src/locales/app, copie
// synchronisée par scripts/sync-locales.mjs : ne pas modifier à la main) et le
// namespace « web » propre au site (src/locales/web).
// Le français est la référence ; l'anglais a les mêmes clés (tests/i18n.test.ts
// et npm run check:locales).
import enAuth from "./app/en/auth.json";
import enCommon from "./app/en/common.json";
import enErrors from "./app/en/errors.json";
import enHome from "./app/en/home.json";
import enOnboarding from "./app/en/onboarding.json";
import enPlanner from "./app/en/planner.json";
import enProfile from "./app/en/profile.json";
import enRecipes from "./app/en/recipes.json";
import enShopping from "./app/en/shopping.json";
import frAuth from "./app/fr/auth.json";
import frCommon from "./app/fr/common.json";
import frErrors from "./app/fr/errors.json";
import frHome from "./app/fr/home.json";
import frOnboarding from "./app/fr/onboarding.json";
import frPlanner from "./app/fr/planner.json";
import frProfile from "./app/fr/profile.json";
import frRecipes from "./app/fr/recipes.json";
import frShopping from "./app/fr/shopping.json";
import enWeb from "./web/en";
import frWeb from "./web/fr";

const fr = {
  common: frCommon,
  auth: frAuth,
  onboarding: frOnboarding,
  home: frHome,
  planner: frPlanner,
  recipes: frRecipes,
  shopping: frShopping,
  profile: frProfile,
  errors: frErrors,
  web: frWeb,
};

export type Namespace = keyof typeof fr;

// Typé comme le français : une clé manquante en anglais fait échouer tsc.
const en: typeof fr = {
  common: enCommon,
  auth: enAuth,
  onboarding: enOnboarding,
  home: enHome,
  planner: enPlanner,
  recipes: enRecipes,
  shopping: enShopping,
  profile: enProfile,
  errors: enErrors,
  web: enWeb,
};

export const APP_NAMESPACES: Namespace[] = [
  "common",
  "auth",
  "onboarding",
  "home",
  "planner",
  "recipes",
  "shopping",
  "profile",
  "errors",
];

export const defaultNS = "common";

export const resources = { fr, en };
