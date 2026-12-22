import { useCallback, useLayoutEffect, useSyncExternalStore } from "react";

// Apparence, comme le réglage « Apparence » de l'app (theme/themePreference.ts) :
// Clair / Sombre / Système (suit le réglage du navigateur, et le suit encore).
// Mémorisée dans ce navigateur sous la même clé que l'app ; un réglage d'appareil,
// que « Effacer mes données » ne touche pas (comme la langue).
export type ColorScheme = "light" | "dark";
export type ThemePreference = "system" | ColorScheme;

export const THEME_STORAGE_KEY = "weatly.themePreference";
const DARK_QUERY = "(prefers-color-scheme: dark)";
// Couleur de la barre du navigateur (fond crème / charbon de l'app).
const THEME_COLORS: Record<ColorScheme, string> = { light: "#FDF8F1", dark: "#191918" };

const isPreference = (value: string | null): value is ThemePreference =>
  value === "system" || value === "light" || value === "dark";

export const readThemePreference = (): ThemePreference => {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
};

export const systemScheme = (): ColorScheme =>
  typeof window !== "undefined" && window.matchMedia?.(DARK_QUERY).matches ? "dark" : "light";

export const resolveScheme = (preference: ThemePreference): ColorScheme =>
  preference === "system" ? systemScheme() : preference;

/** Pose le thème sur <html> (data-theme) : les tokens sombres de tokens.css s'y appliquent. */
export const applyScheme = (scheme: ColorScheme) => {
  const root = document.documentElement;
  root.dataset.theme = scheme;
  root.style.colorScheme = scheme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[scheme]);
};

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export const setThemePreference = (preference: ThemePreference) => {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch (error) {
    console.warn("theme preference: save failed", error);
  }
  applyScheme(resolveScheme(preference));
  notify();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const media = window.matchMedia?.(DARK_QUERY);
  const onSystem = () => {
    if (readThemePreference() === "system") applyScheme(systemScheme());
    listener();
  };
  media?.addEventListener("change", onSystem);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      applyScheme(resolveScheme(readThemePreference()));
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    media?.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
  };
};

const snapshot = () => `${readThemePreference()}|${systemScheme()}`;

/** Préférence mémorisée et thème effectivement affiché. */
export function useThemePreference() {
  const value = useSyncExternalStore(subscribe, snapshot, () => "system|light");
  const [preference, system] = value.split("|") as [ThemePreference, ColorScheme];
  const scheme: ColorScheme = preference === "system" ? system : preference;
  const set = useCallback((next: ThemePreference) => setThemePreference(next), []);
  return { preference, scheme, setPreference: set };
}

// Exécuté dans <head> avant le premier rendu, pages prérendues comprises : pas de flash clair.
// Même logique que readThemePreference + applyScheme, en ES5 autonome.
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var d=p==="dark"||((p!=="light")&&window.matchMedia("${DARK_QUERY}").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.style.colorScheme=d?"dark":"light";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",d?${JSON.stringify(THEME_COLORS.dark)}:${JSON.stringify(THEME_COLORS.light)})}catch(e){}})();`;

/**
 * À monter une fois dans l'application : l'hydratation de React peut retirer les
 * attributs posés sur <html> par le script d'en-tête ; on les repose avant la peinture
 * (effet de mise en page), et on suit le réglage du navigateur tant que « Système » est choisi.
 */
export function useKeepSchemeApplied() {
  useLayoutEffect(() => {
    applyScheme(resolveScheme(readThemePreference()));
    const media = window.matchMedia?.(DARK_QUERY);
    const onSystem = () => {
      if (readThemePreference() === "system") applyScheme(systemScheme());
    };
    media?.addEventListener("change", onSystem);
    return () => media?.removeEventListener("change", onSystem);
  }, []);
}
