// Pages publiques du site : une seule table pour les routes (src/routes.ts),
// le pré-rendu (react-router.config.ts), le sitemap et les balises SEO.
// Module pur (sans React ni Supabase) : lu aussi par la configuration de build.
import { TERMS_PUBLISHED } from "../lib/appConfig";
import type { AppLanguage } from "../lib/i18n/language";

export type PublicPageKey = "landing" | "privacy" | "support" | "terms";

export type PublicPage = {
  key: PublicPageKey;
  /** Segment d'URL sans langue ("" pour l'accueil). */
  segment: string;
  /** Module de route, relatif à src/. */
  file: string;
  /**
   * Langues dont le contenu existe vraiment. Une langue absente d'ici mais
   * publiée affiche le contenu français : la page n'est alors ni indexée ni
   * annoncée (sitemap, hreflang).
   */
  contentLanguages: AppLanguage[];
  /** false : ni route ni pré-rendu. */
  published: boolean;
  /**
   * false : la page existe (route, pré-rendu) mais n'est pas « en ligne » : noindex,
   * hors sitemap et hreflang, sans lien dans le pied de page. Conditions
   * d'utilisation tant que TERMS_PUBLISHED est faux (relecture juridique).
   */
  listed: boolean;
};

export const PUBLIC_LANGUAGES: AppLanguage[] = ["fr", "en"];
// FR sans préfixe, EN sous /en.
export const LANGUAGE_PREFIX: Record<AppLanguage, string> = { fr: "", en: "/en" };

export const PUBLIC_PAGES: PublicPage[] = [
  {
    key: "landing",
    segment: "",
    file: "routes/public/landing.tsx",
    contentLanguages: ["fr", "en"],
    published: true,
    listed: true,
  },
  {
    key: "privacy",
    segment: "privacy",
    file: "routes/public/privacy.tsx",
    contentLanguages: ["fr", "en"],
    published: true,
    listed: true,
  },
  {
    key: "support",
    segment: "support",
    file: "routes/public/support.tsx",
    contentLanguages: ["fr", "en"],
    published: true,
    listed: true,
  },
  {
    key: "terms",
    segment: "terms",
    file: "routes/public/terms.tsx",
    // Prêtes (terms-fr.md / terms-en.md), mais non servies avant relecture juridique.
    contentLanguages: ["fr", "en"],
    // Décision du 2026-10-28 : pas servies du tout (ni route, ni pré-rendu) tant que
    // la relecture juridique n'a pas eu lieu. Pour publier : published: true ici
    // ET TERMS_PUBLISHED = true dans lib/appConfig.ts.
    published: false,
    listed: TERMS_PUBLISHED,
  },
];

export const publishedPages = () => PUBLIC_PAGES.filter((page) => page.published);

export const getPublicPage = (key: PublicPageKey): PublicPage => {
  const page = PUBLIC_PAGES.find((item) => item.key === key);
  if (!page) throw new Error(`unknown public page ${key}`);
  return page;
};

/** "/", "/en", "/privacy", "/en/privacy"… */
export const publicPath = (key: PublicPageKey, language: AppLanguage): string => {
  const { segment } = getPublicPage(key);
  const path = `${LANGUAGE_PREFIX[language]}${segment ? `/${segment}` : ""}`;
  return path || "/";
};

/** Langue d'une URL publique : /en et /en/… sont en anglais, le reste en français. */
export const languageFromPath = (pathname: string): AppLanguage =>
  pathname === "/en" || pathname.startsWith("/en/") ? "en" : "fr";

/** Clé de la page publique d'une URL, si c'en est une. */
export const publicPageFromPath = (pathname: string): PublicPage | null => {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  for (const page of publishedPages()) {
    for (const language of PUBLIC_LANGUAGES) {
      if (publicPath(page.key, language) === clean) return page;
    }
  }
  return null;
};

export const isIndexable = (page: PublicPage, language: AppLanguage) =>
  page.published && page.listed && page.contentLanguages.includes(language);

/** Chemins pré-rendus au build : toutes les pages publiées, dans les deux langues. */
export const prerenderPaths = (): string[] =>
  publishedPages().flatMap((page) => PUBLIC_LANGUAGES.map((language) => publicPath(page.key, language)));
