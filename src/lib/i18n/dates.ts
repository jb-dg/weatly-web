import { enUS, fr, type Locale } from "date-fns/locale";
import { useT } from "@/lib/i18n/useT";

// Comme lib/i18n/dates.ts de l'app. Affichage seulement : les clés de semaine
// et le `month` enregistré avec chaque semaine restent en français, quelle
// que soit la langue (utils/planDays.ts, features/planner/api.ts), et ne passent jamais par ici.
export const getDateLocale = (language: string): Locale => (language === "en" ? enUS : fr);

// Re-rend l'appelant quand la langue change.
export const useDateLocale = (): Locale => {
  const { i18n } = useT();
  return getDateLocale(i18n.language);
};

// Pour toLocale*String(), qui prend une étiquette BCP 47.
export const getLocaleTag = (language: string): string => (language === "en" ? "en-US" : "fr-FR");
