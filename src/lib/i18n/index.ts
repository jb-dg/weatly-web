import { createInstance, type i18n as I18n } from "i18next";
import { initReactI18next } from "react-i18next";

import { defaultNS, resources } from "@/locales";

import type { AppLanguage } from "./language";

const baseOptions = {
  resources,
  fallbackLng: "fr",
  defaultNS,
  ns: Object.keys(resources.fr),
  interpolation: { escapeValue: false },
  initAsync: false,
  returnNull: false,
} as const;

// Instance des pages privées (comme lib/i18n de l'app) : démarre en français,
// puis suit la préférence de langue (./language.ts) une fois dans le
// navigateur. Ressources embarquées : init synchrone, i18n.t utilisable dès
// l'import (modules purs, tests).
const i18n = createInstance();
i18n.use(initReactI18next).init({ ...baseOptions, lng: "fr" });

export default i18n;

// Pages publiques : la langue vient de l'URL (FR sans préfixe, EN sous /en),
// jamais de la préférence. Une instance figée par langue, pour que le
// pré-rendu et l'hydratation produisent le même HTML.
const publicInstances = new Map<AppLanguage, I18n>();

export const getPublicI18n = (language: AppLanguage): I18n => {
  let instance = publicInstances.get(language);
  if (!instance) {
    // Sans initReactI18next : sinon cette instance deviendrait l'instance
    // par défaut de react-i18next. Elle est fournie par <I18nextProvider>.
    instance = createInstance();
    instance.init({ ...baseOptions, lng: language });
    publicInstances.set(language, instance);
  }
  return instance;
};
