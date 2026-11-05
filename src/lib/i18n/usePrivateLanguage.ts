import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import i18n from "@/lib/i18n";

import {
  loadLanguagePreference,
  resolveLanguage,
  saveLanguagePreference,
  type AppLanguage,
  type LanguagePreference,
} from "./language";

// Langue de l'instance des pages privées, lisible par le <html lang> du
// layout racine. Valeur « serveur » : fr (celle du HTML de repli pré-rendu),
// pour une hydratation identique.
const subscribe = (onChange: () => void) => {
  i18n.on("languageChanged", onChange);
  return () => i18n.off("languageChanged", onChange);
};

export const usePrivateLanguage = (): AppLanguage =>
  useSyncExternalStore(
    subscribe,
    () => (i18n.language === "en" ? "en" : "fr"),
    () => "fr",
  );

const listeners = new Set<(preference: LanguagePreference) => void>();
let currentPreference: LanguagePreference | null = null;

const getPreference = (): LanguagePreference => {
  if (currentPreference === null) currentPreference = loadLanguagePreference();
  return currentPreference;
};

const applyPreference = (preference: LanguagePreference) => {
  const language = resolveLanguage(preference);
  if (i18n.language !== language) void i18n.changeLanguage(language);
};

/**
 * À appeler une fois côté navigateur (layout racine) : applique la préférence
 * enregistrée, et suit la langue du navigateur si la préférence est « system »
 * (comme l'app suit celle du téléphone).
 */
export const useApplyLanguagePreference = () => {
  useEffect(() => {
    applyPreference(getPreference());
    const onBrowserLanguageChange = () => {
      if (getPreference() === "system") applyPreference("system");
    };
    window.addEventListener("languagechange", onBrowserLanguageChange);
    return () => window.removeEventListener("languagechange", onBrowserLanguageChange);
  }, []);
};

/** Préférence de langue (sélecteur des paramètres du profil), mémorisée. */
export const useLanguagePreference = () => {
  const [preference, setPreferenceState] = useState<LanguagePreference>(getPreference);

  useEffect(() => {
    listeners.add(setPreferenceState);
    return () => {
      listeners.delete(setPreferenceState);
    };
  }, []);

  const setPreference = useCallback((next: LanguagePreference) => {
    currentPreference = next;
    saveLanguagePreference(next);
    applyPreference(next);
    listeners.forEach((listener) => listener(next));
  }, []);

  return { preference, setPreference, browserLanguage: resolveLanguage("system") };
};
