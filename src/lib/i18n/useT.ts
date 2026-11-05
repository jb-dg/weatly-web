import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

// Tous les namespaces, pour écrire les clés préfixées comme dans l'app
// ("profile:settings.signOut", "web:landing.title"), vérifiées par tsc.
export const NAMESPACES = [
  "common",
  "auth",
  "onboarding",
  "home",
  "planner",
  "recipes",
  "shopping",
  "profile",
  "errors",
  "web",
] as const;

export type AppT = TFunction<typeof NAMESPACES>;

export const useT = () => useTranslation(NAMESPACES);
