// Préférence de langue des pages privées, comme lib/i18n/language.ts de l'app :
// "system" suit la langue de l'appareil (ici, du navigateur), sinon fr ou en.
// Même clé de stockage que l'app.
export type AppLanguage = "fr" | "en";
export type LanguagePreference = "system" | AppLanguage;

export const LANGUAGES: AppLanguage[] = ["fr", "en"];
export const LANGUAGE_STORAGE_KEY = "weatly.languagePreference";

// Un navigateur réglé ni en français ni en anglais reçoit l'anglais (comme l'app).
const UNSUPPORTED_LANGUAGE_FALLBACK: AppLanguage = "en";

export const isAppLanguage = (value: unknown): value is AppLanguage =>
  value === "fr" || value === "en";

export const isLanguagePreference = (value: unknown): value is LanguagePreference =>
  value === "system" || isAppLanguage(value);

/** Première langue du navigateur que le site parle ("de-DE, fr" → fr). */
export const getBrowserLanguage = (
  languages: readonly string[] = typeof navigator === "undefined"
    ? []
    : navigator.languages?.length
      ? navigator.languages
      : [navigator.language],
): AppLanguage => {
  for (const tag of languages) {
    const code = tag?.toLowerCase().split("-")[0];
    if (isAppLanguage(code)) return code;
  }
  return UNSUPPORTED_LANGUAGE_FALLBACK;
};

export const resolveLanguage = (
  preference: LanguagePreference,
  languages?: readonly string[],
): AppLanguage => (preference === "system" ? getBrowserLanguage(languages) : preference);

export const loadLanguagePreference = (): LanguagePreference => {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguagePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
};

export const saveLanguagePreference = (preference: LanguagePreference) => {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, preference);
  } catch (error) {
    console.warn("language preference: save failed", error);
  }
};
