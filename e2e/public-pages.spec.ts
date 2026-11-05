import { expect, test } from "@playwright/test";

// Pages publiques pré-rendues : lisibles sans JavaScript, dans la bonne langue,
// avec leurs balises SEO.
test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  const pages = [
    { path: "/", lang: "fr", title: /Le planning de repas/ },
    { path: "/en", lang: "en", title: /The meal planner/ },
    { path: "/privacy", lang: "fr", title: "Politique de confidentialité · Weatly", h1: "Politique de confidentialité" },
    { path: "/en/privacy", lang: "en", title: "Privacy Policy · Weatly", h1: "Privacy Policy" },
    { path: "/support", lang: "fr", title: "Aide et contact · Weatly", h1: "Aide et contact" },
    { path: "/en/support", lang: "en", title: "Help and contact · Weatly", h1: "Help and contact" },
  ];

  for (const page of pages) {
    test(`${page.path} est pré-rendue en ${page.lang}`, async ({ page: browser, request }) => {
      const response = await request.get(page.path);
      expect(response.status()).toBe(200);
      expect(await response.text()).toContain(`<html lang="${page.lang}"`);

      await browser.goto(page.path);
      await expect(browser).toHaveTitle(page.title);
      await expect(browser.locator("html")).toHaveAttribute("lang", page.lang);
      await expect(browser.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://weatly.net${page.path === "/" ? "/" : page.path}`,
      );
      if (page.h1) await expect(browser.locator("h1")).toHaveText(page.h1);
    });
  }

  test("l'accueil, la confidentialité et l'aide annoncent leurs deux langues (hreflang, x-default = FR)", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="alternate"][hreflang="fr"]')).toHaveAttribute("href", "https://weatly.net/");
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", "https://weatly.net/en");
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute("href", "https://weatly.net/");
    for (const path of ["privacy", "support"]) {
      await page.goto(`/en/${path}`);
      // Contenu anglais en place : indexable, sans repli sur le français.
      await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
      await expect(page.locator(".privacy-page")).not.toHaveAttribute("lang", /.+/);
      await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", `https://weatly.net/en/${path}`);
      await expect(page.locator('link[rel="alternate"][hreflang="fr"]')).toHaveAttribute("href", `https://weatly.net/${path}`);
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute("href", `https://weatly.net/${path}`);
    }
  });

  test("les champs à compléter de la politique sont visibles (jamais inventés)", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.locator("mark.placeholder").first()).toBeVisible();
    await expect(page.locator("mark.placeholder").first()).toContainText("[À COMPLÉTER");
    await page.goto("/en/privacy");
    await expect(page.locator("mark.placeholder").first()).toContainText("[TO COMPLETE");
    // Les conditions ne sont pas publiées : pas citées dans la politique.
    await expect(page.locator('.privacy-page a[href$="/terms"]')).toHaveCount(0);
  });

  test("la FAQ a ses ancres et son contenu dans chaque langue", async ({ page }) => {
    await page.goto("/support#delete-account");
    await expect(page.locator("#delete-account h3")).toHaveText("Comment supprimer mes données ou mon compte ?");
    await page.goto("/en/support#delete-account");
    await expect(page.locator("#delete-account h3")).toHaveText("How do I delete my data or my account?");
    await expect(page.locator("#faq h3")).toHaveCount(13);
    await expect(page.locator('#delete-account a[href="/en/privacy"]')).toHaveCount(1);
  });

  test("conditions non servies (décision du 2026-10-28) : pas de page, hors sitemap, sans lien de pied de page", async ({ page, request }) => {
    for (const path of ["/terms", "/en/terms"]) {
      await page.goto(path);
      // Pas de page pré-rendue : ni titre des conditions, ni champ à compléter.
      await expect(page.getByRole("heading", { name: /Conditions d'utilisation|Terms of Use/ })).toHaveCount(0);
      await expect(page.locator("mark.placeholder")).toHaveCount(0);
    }
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).not.toContain("terms");
    expect(sitemap).toContain("<loc>https://weatly.net/en/privacy</loc>");
    expect(sitemap).toContain("<loc>https://weatly.net/en/support</loc>");
    for (const path of ["/", "/en", "/privacy", "/en/support"]) {
      await page.goto(path);
      await expect(page.locator("footer a[href$='/terms']")).toHaveCount(0);
    }
  });

  test("sitemap.xml et robots.txt sont publiés", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain("<loc>https://weatly.net/en</loc>");
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain("Sitemap: https://weatly.net/sitemap.xml");
  });
});

test.describe("avec JavaScript", () => {
  test("les pages publiques s'hydratent sans erreur", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    for (const path of ["/", "/en", "/privacy", "/en/support"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    expect(errors).toEqual([]);
  });

  test("le pied de page bascule vers la même page dans l'autre langue", async ({ page }) => {
    await page.goto("/privacy");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/privacy$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle("Privacy Policy · Weatly");
    await page.getByRole("link", { name: "Français" }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });

  test("retour arrière du navigateur entre pages publiques", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Aide et contact" }).click();
    await expect(page).toHaveURL(/\/support$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("h1")).toContainText("Le planning de repas");
  });
});
