import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { PRIVACY, SUPPORT, TERMS } from "@/content";
import { findPlaceholders } from "@/content/placeholders";
import { renderInline } from "@/content/renderInline";
import { TERMS_PUBLISHED } from "@/lib/appConfig";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { publicPageMeta } from "@/seo/meta";
import {
  getPublicPage,
  isIndexable,
  languageFromPath,
  prerenderPaths,
  publicPageFromPath,
  publicPath,
} from "@/seo/publicPages";
import { buildRobots, buildSitemap } from "@/seo/sitemap";

describe("pages publiques", () => {
  it("FR sans préfixe, EN sous /en", () => {
    expect(publicPath("landing", "fr")).toBe("/");
    expect(publicPath("landing", "en")).toBe("/en");
    expect(publicPath("privacy", "fr")).toBe("/privacy");
    expect(publicPath("support", "en")).toBe("/en/support");
    expect(languageFromPath("/en/privacy")).toBe("en");
    expect(languageFromPath("/english")).toBe("fr");
    expect(publicPageFromPath("/en/support/")?.key).toBe("support");
    expect(publicPageFromPath("/planner")).toBeNull();
  });

  it("garde les URLs utilisées par l'app et pré-rend les deux langues", () => {
    expect(prerenderPaths()).toEqual([
      "/",
      "/en",
      "/privacy",
      "/en/privacy",
      "/support",
      "/en/support",
    ]);
    // Conditions : non servies (published: false) tant que la relecture n'est pas faite.
    expect(prerenderPaths().some((path) => path.endsWith("/terms"))).toBe(false);
    expect(publicPageFromPath("/terms")).toBeNull();
    expect(publicPageFromPath("/en/terms")).toBeNull();
  });

  it("ne sert pas les conditions tant qu'elles ne sont pas relues", () => {
    expect(TERMS_PUBLISHED).toBe(false);
    const terms = getPublicPage("terms");
    expect(terms.published).toBe(false);
    expect(terms.listed).toBe(TERMS_PUBLISHED);
    expect(isIndexable(terms, "fr")).toBe(false);
    expect(isIndexable(terms, "en")).toBe(false);
    expect(Object.keys(TERMS).sort()).toEqual(["en", "fr"]);
  });

  it("déclare les langues de contenu réellement disponibles", () => {
    expect(getPublicPage("privacy").contentLanguages).toEqual(Object.keys(PRIVACY));
    expect(getPublicPage("support").contentLanguages).toEqual(Object.keys(SUPPORT));
  });
});

describe("balises SEO", () => {
  const find = (tags: ReturnType<typeof publicPageMeta>, predicate: (tag: Record<string, unknown>) => boolean) =>
    tags.filter((tag) => predicate(tag as Record<string, unknown>));

  it("titre, description, canonical et hreflang pour l'accueil", () => {
    const tags = publicPageMeta("landing", "en");
    expect(find(tags, (tag) => "title" in tag)[0]).toEqual({
      title: "Weatly · The meal planner you run together",
    });
    expect(find(tags, (tag) => tag.rel === "canonical")[0]).toMatchObject({ href: "https://weatly.net/en" });
    expect(find(tags, (tag) => tag.rel === "alternate").map((tag) => (tag as Record<string, unknown>).hrefLang)).toEqual([
      "fr",
      "en",
      "x-default",
    ]);
    // x-default pointe vers le français (décision du 26/10/2026).
    expect(find(tags, (tag) => tag.hrefLang === "x-default")[0]).toMatchObject({ href: "https://weatly.net/" });
    expect(find(tags, (tag) => tag.property === "og:locale")[0]).toMatchObject({ content: "en_US" });
  });

  it("confidentialité et aide : indexables en FR et EN, hreflang avec x-default = FR", () => {
    for (const key of ["privacy", "support"] as const) {
      for (const language of ["fr", "en"] as const) {
        const tags = publicPageMeta(key, language);
        expect(find(tags, (tag) => tag.name === "robots")).toEqual([]);
        expect(
          find(tags, (tag) => tag.rel === "alternate").map((tag) => (tag as Record<string, unknown>).hrefLang),
        ).toEqual(["fr", "en", "x-default"]);
        expect(find(tags, (tag) => tag.hrefLang === "x-default")[0]).toMatchObject({
          href: `https://weatly.net/${key}`,
        });
      }
    }
  });

  it("conditions non servies : si la page était publiée sans drapeau, noindex et sans hreflang", () => {
    for (const language of ["fr", "en"] as const) {
      const tags = publicPageMeta("terms", language);
      expect(find(tags, (tag) => tag.name === "robots")[0]).toMatchObject({ content: "noindex, follow" });
      expect(find(tags, (tag) => tag.rel === "alternate")).toEqual([]);
    }
  });

  it("sitemap et robots", () => {
    const sitemap = buildSitemap();
    expect(sitemap).toContain("<loc>https://weatly.net/</loc>");
    expect(sitemap).toContain('hreflang="en" href="https://weatly.net/en"');
    expect(sitemap).toContain('hreflang="x-default" href="https://weatly.net/"');
    for (const path of ["/privacy", "/en/privacy", "/support", "/en/support"]) {
      expect(sitemap).toContain(`<loc>https://weatly.net${path}</loc>`);
    }
    expect(sitemap).toContain('hreflang="x-default" href="https://weatly.net/privacy"');
    expect(sitemap).not.toContain("terms");
    expect(buildRobots()).toContain("Disallow: /planner");
    expect(buildRobots()).toContain("Disallow: /home");
  });
});

describe("contenus légaux (marketing)", () => {
  it("la politique corrigée et la FAQ existent en FR et EN, avec les mêmes sections", () => {
    for (const docs of [PRIVACY, SUPPORT]) {
      expect(Object.keys(docs).sort()).toEqual(["en", "fr"]);
    }
    expect(PRIVACY.fr?.sections.map((s) => s.id)).toEqual(PRIVACY.en?.sections.map((s) => s.id));
    expect(PRIVACY.fr?.sections).toHaveLength(13);
    expect(SUPPORT.fr?.faq.map((q) => q.id)).toEqual(SUPPORT.en?.faq.map((q) => q.id));
    expect(SUPPORT.fr?.faq).toHaveLength(13);
    expect(TERMS.fr?.sections.map((s) => s.id)).toEqual(TERMS.en?.sections.map((s) => s.id));
    expect(TERMS.fr?.sections).toHaveLength(11);
  });

  it("les champs à compléter restent visibles dans la source (rien n'est inventé)", () => {
    expect(findPlaceholders(TERMS.fr).length).toBeGreaterThan(0);
    expect(findPlaceholders(TERMS.en).length).toBe(findPlaceholders(TERMS.fr).length);
    expect(findPlaceholders(PRIVACY.fr).length).toBe(findPlaceholders(PRIVACY.en).length);
  });

  it("les liens internes des contenus pointent vers la langue du contenu", () => {
    const links = (doc: unknown): string[] => JSON.stringify(doc).match(/\]\((\/[a-z/]*)\)/g) ?? [];
    expect(links(PRIVACY.en).concat(links(SUPPORT.en), links(TERMS.en)).every((l) => l.startsWith("](/en/"))).toBe(
      true,
    );
    expect(links(PRIVACY.fr).concat(links(SUPPORT.fr), links(TERMS.fr)).some((l) => l.startsWith("](/en"))).toBe(
      false,
    );
  });
});

describe("rendu des contenus", () => {
  const render = (text: string) => {
    const router = createMemoryRouter([{ path: "/", element: <p>{renderInline(text)}</p> }]);
    return renderToStaticMarkup(<RouterProvider router={router} />);
  };

  it("gras, code et liens sans HTML brut", () => {
    const html = render("**Profil** `code` [mail](mailto:a@b.c) [cnil](https://www.cnil.fr) <b>x</b>");
    expect(html).toContain("<strong>Profil</strong>");
    expect(html).toContain("<code>code</code>");
    expect(html).toContain('href="mailto:a@b.c"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
  });

  it("italique, et champs à compléter rendus en surbrillance", () => {
    const html = render("*Où :* ici, éditeur [À COMPLÉTER : nom] et [TO COMPLETE: date] **gras**");
    expect(html).toContain("<em>Où :</em>");
    expect(html).toContain('<mark class="placeholder">[À COMPLÉTER : nom]</mark>');
    expect(html).toContain('<mark class="placeholder">[TO COMPLETE: date]</mark>');
    expect(html).toContain("<strong>gras</strong>");
  });
});

describe("retour après connexion", () => {
  it("n'accepte que des chemins internes", () => {
    expect(safeRedirectPath("/recipes/abc?x=1")).toBe("/recipes/abc?x=1");
    expect(safeRedirectPath("//evil.example")).toBeNull();
    expect(safeRedirectPath("/\\evil.example")).toBeNull();
    expect(safeRedirectPath("https://evil.example")).toBeNull();
    expect(safeRedirectPath(null)).toBeNull();
  });
});
