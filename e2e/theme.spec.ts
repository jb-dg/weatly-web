import { expect, test } from "@playwright/test";

import { FakeBackend } from "./helpers/fakeSupabase";

// Thème sombre (palette « Charbon » de l'app) : réglage « Apparence » du profil
// (Clair / Sombre / Système), mémorisé dans ce navigateur, sans flash clair au
// chargement. Le contraste AA en sombre est contrôlé par la suite « finitions »
// (pages privées) et par `PW_COLOR_SCHEME=dark npx playwright test` (pages publiques).
// Supabase est SIMULÉ.

const ME = "00000000-0000-4000-8000-000000000001";
const KEY = "weatly.themePreference";
const CREAM = "rgb(253, 248, 241)";
const CHARCOAL = "rgb(25, 25, 24)";

const backend = () => {
  const fake = new FakeBackend();
  fake.addMember(ME, "h-1", "moi");
  fake.seedHousehold("h-1", "Maison", ME, "ABC123");
  return fake;
};

test.describe("thème", () => {
  test("réglage Apparence : Système par défaut, Sombre puis Clair, mémorisé après rechargement", async ({ browser }) => {
    const context = await browser.newContext({ locale: "fr-FR", colorScheme: "light" });
    await backend().install(context, ME);
    const page = await context.newPage();
    await page.goto("/profile");
    await page.getByRole("button", { name: /Paramètres/ }).click();

    await expect(page.getByRole("radio", { name: "Système" }).first()).toBeChecked();
    await expect(page.getByText("Suit l'apparence du système (Clair).")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.getByRole("radio", { name: "Sombre" }).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe("dark");
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(CREAM);

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await expect(page.getByRole("radio", { name: "Sombre" })).toBeChecked();

    await page.getByRole("radio", { name: "Clair" }).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await context.close();
  });

  test("Système suit le réglage du navigateur, y compris quand il change", async ({ browser }) => {
    const context = await browser.newContext({ locale: "fr-FR", colorScheme: "dark" });
    await backend().install(context, ME);
    const page = await context.newPage();
    await page.goto("/profile");
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByText("Suit l'apparence du système (Sombre).")).toBeVisible();
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByText("Suit l'apparence du système (Clair).")).toBeVisible();
    await context.close();
  });

  test("anglais : libellés de l'app (Appearance, Light, Dark, System)", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-US" });
    await backend().install(context, ME);
    const page = await context.newPage();
    await page.goto("/profile");
    await page.getByRole("button", { name: /Settings/ }).click();
    await expect(page.getByText("Appearance", { exact: true })).toBeVisible();
    for (const name of ["Light", "Dark", "System"]) await expect(page.getByRole("radio", { name })).toBeVisible();
    await context.close();
  });

  for (const path of ["/", "/privacy", "/login"]) {
    test(`${path} : jamais de fond clair au chargement en thème sombre (page prérendue)`, async ({ browser }) => {
      const context = await browser.newContext({ locale: "fr-FR", colorScheme: "dark" });
      const page = await context.newPage();
      // Échantillonne la couleur de fond à chaque image jusqu'à la fin du chargement.
      await page.addInitScript((cream) => {
        const seen: string[] = [];
        (window as unknown as { __bg: string[] }).__bg = seen;
        const sample = () => {
          const bg = getComputedStyle(document.documentElement).backgroundColor;
          if (document.body) seen.push(getComputedStyle(document.body).backgroundColor);
          seen.push(bg);
          if (seen.length < 600) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
        void cream;
      }, CREAM);
      await page.goto(path);
      await page.waitForTimeout(1500);
      const seen = await page.evaluate(() => (window as unknown as { __bg: string[] }).__bg);
      expect(seen.length).toBeGreaterThan(5);
      expect(seen.filter((bg) => bg === CREAM)).toEqual([]);
      expect(seen).toContain(CHARCOAL);
      await context.close();
    });
  }

  test("réglage Clair mémorisé : une page publique reste claire même si le système est sombre", async ({ browser }) => {
    const context = await browser.newContext({ locale: "fr-FR", colorScheme: "dark" });
    await context.addInitScript((key) => localStorage.setItem(key, "light"), KEY);
    const page = await context.newPage();
    await page.goto("/privacy");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await context.close();
  });
});
