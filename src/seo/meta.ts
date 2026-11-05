import type { MetaDescriptor } from "react-router";

import iconUrl from "@/assets/images/icon.png";
import { APP_NAME, APP_URL } from "@/lib/appConfig";
import { getPublicI18n } from "@/lib/i18n";
import type { AppLanguage } from "@/lib/i18n/language";

import {
  getPublicPage,
  isIndexable,
  PUBLIC_LANGUAGES,
  publicPath,
  type PublicPageKey,
} from "./publicPages";

const OG_LOCALE: Record<AppLanguage, string> = { fr: "fr_FR", en: "en_US" };

export const absoluteUrl = (path: string) => `${APP_URL}${path === "/" ? "/" : path}`;

/** Titre de la page dans une langue (balise <title>, Open Graph). */
export const publicPageTitle = (key: PublicPageKey, language: AppLanguage): string => {
  const t = getPublicI18n(language).t;
  const page = (name: string) => t("web:seo.pageTitle", { page: name, appName: APP_NAME });
  switch (key) {
    case "landing":
      return t("web:seo.landingTitle", { appName: APP_NAME });
    case "privacy":
      return page(t("profile:settings.privacyPolicy"));
    case "support":
      return page(t("profile:settings.help"));
    case "terms":
      return page(t("web:public.footerTerms"));
  }
};

export const publicPageDescription = (key: PublicPageKey, language: AppLanguage): string => {
  const t = getPublicI18n(language).t;
  switch (key) {
    case "landing":
      return t("web:seo.landingDescription");
    case "privacy":
      return t("web:seo.privacyDescription", { appName: APP_NAME });
    case "support":
      return t("web:seo.supportDescription", { appName: APP_NAME });
    case "terms":
      return t("web:seo.termsDescription", { appName: APP_NAME });
  }
};

/**
 * Balises d'une page publique : title, description, canonical, hreflang
 * (langues dont le contenu existe, + x-default), Open Graph. Une page dont le
 * contenu n'existe pas encore dans cette langue (repli sur le français) est en
 * noindex et sans hreflang vers elle.
 */
export const publicPageMeta = (key: PublicPageKey, language: AppLanguage): MetaDescriptor[] => {
  const page = getPublicPage(key);
  const title = publicPageTitle(key, language);
  const description = publicPageDescription(key, language);
  const url = absoluteUrl(publicPath(key, language));
  const indexable = isIndexable(page, language);
  const alternates = PUBLIC_LANGUAGES.filter((lang) => isIndexable(page, lang));

  const tags: MetaDescriptor[] = [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: APP_NAME },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: absoluteUrl(iconUrl) },
    { property: "og:locale", content: OG_LOCALE[language] },
    { name: "twitter:card", content: "summary" },
  ];

  if (!indexable) {
    tags.push({ name: "robots", content: "noindex, follow" });
    return tags;
  }

  for (const other of alternates) {
    if (other !== language) tags.push({ property: "og:locale:alternate", content: OG_LOCALE[other] });
  }
  if (alternates.length > 1) {
    for (const lang of alternates) {
      tags.push({
        tagName: "link",
        rel: "alternate",
        hrefLang: lang,
        href: absoluteUrl(publicPath(key, lang)),
      });
    }
    // Langue par défaut = français (décision du 26/10/2026).
    tags.push({
      tagName: "link",
      rel: "alternate",
      hrefLang: "x-default",
      href: absoluteUrl(publicPath(key, "fr")),
    });
  }
  return tags;
};

/** Pages privées et 404 : jamais indexées. */
export const privatePageMeta = (title: string): MetaDescriptor[] => [
  { title },
  { name: "robots", content: "noindex" },
];
