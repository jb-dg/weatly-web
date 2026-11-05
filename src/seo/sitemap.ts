import { APP_URL } from "@/lib/appConfig";

import { isIndexable, PUBLIC_LANGUAGES, publicPath, publishedPages } from "./publicPages";

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const url = (path: string) => escapeXml(`${APP_URL}${path}`);

/** sitemap.xml : pages publiques indexables, avec leurs variantes de langue. */
export const buildSitemap = (): string => {
  const entries: string[] = [];
  for (const page of publishedPages()) {
    const languages = PUBLIC_LANGUAGES.filter((language) => isIndexable(page, language));
    for (const language of languages) {
      const alternates =
        languages.length > 1
          ? languages
              .map(
                (lang) =>
                  `    <xhtml:link rel="alternate" hreflang="${lang}" href="${url(publicPath(page.key, lang))}"/>`,
              )
              .concat(
                `    <xhtml:link rel="alternate" hreflang="x-default" href="${url(publicPath(page.key, "fr"))}"/>`,
              )
              .join("\n") + "\n"
          : "";
      entries.push(`  <url>\n    <loc>${url(publicPath(page.key, language))}</loc>\n${alternates}  </url>`);
    }
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
};

// Pages privées (SPA derrière connexion) : rien à indexer.
export const PRIVATE_PATHS = ["/home", "/planner", "/recipes", "/shopping-list", "/profile", "/login", "/auth", "/onboarding"];

export const buildRobots = (): string =>
  [
    "User-agent: *",
    ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${APP_URL}/sitemap.xml`,
    "",
  ].join("\n");
