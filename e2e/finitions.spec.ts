import fs from "node:fs";
import { createRequire } from "node:module";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { axeViolations } from "./helpers/axe";
import { FakeBackend } from "./helpers/fakeSupabase";

// Finitions (lot 10) : passe responsive et accessibilité transversales, sur
// toutes les pages privées, aux largeurs bureau (1440), tablette (768 et 1023)
// et mobile (375) : aucun débordement horizontal, en-tête et barre d'onglets
// (en bas sous 768 px, dans l'en-tête au-delà), contenu jamais caché sous la
// barre, axe-core (WCAG 2.2 AA) sans violation ni exception.
// Supabase est SIMULÉ (e2e/helpers/fakeSupabase.ts).
// Captures : SHOTS=<dossier> npx playwright test e2e/finitions.spec.ts

const require = createRequire(import.meta.url);

const HOUSEHOLD = "h-1";
const ME = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const NOW = new Date("2026-10-28T10:00:00");
const SHOTS = process.env.SHOTS;

type Row = Record<string, any>;

const recipe = (id: string, title: string, extra: Row = {}): Row => ({
  id,
  household_id: HOUSEHOLD,
  user_id: ME,
  title,
  duration: "45 min",
  difficulty: "Facile",
  servings: 4,
  description: "Un grand classique, à préparer la veille pour gagner du temps le soir même.",
  ingredients: [
    { id: `${id}-i1`, name: "Pommes de terre", quantity: "800", unit: "gr" },
    { id: `${id}-i2`, name: "Crème fraîche épaisse entière", quantity: "20", unit: "cl" },
  ],
  steps: [{ id: `${id}-s1`, order: 1, text: "Éplucher puis cuire les pommes de terre dans l'eau salée." }],
  source_url: null,
  image_urls: [],
  cover_image_url: null,
  book_id: null,
  is_favorite: false,
  created_at: "2026-10-01T10:00:00Z",
  ...extra,
});

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

const backend = () => {
  const fake = new FakeBackend();
  fake.addMember(ME, HOUSEHOLD, "moi");
  fake.addMember(OTHER, HOUSEHOLD, "autre");
  fake.seedHousehold(HOUSEHOLD, "Maison des Lilas", ME, "ABC123");
  fake.tables.profiles.find((p) => p.user_id === ME)!.email = "moi@example.test";
  fake.tables.recipes.push(
    recipe("r-1", "Gratin dauphinois"),
    recipe("r-2", "Soupe à l'oignon gratinée de grand-mère", { duration: "15 min" }),
    recipe("r-3", "Tarte aux pommes", { difficulty: "Expert", is_favorite: true, book_id: "b-1" }),
  );
  fake.tables.recipe_books.push({
    id: "b-1",
    name: "Desserts",
    owner_id: ME,
    household_id: HOUSEHOLD,
    emoji: "🍰",
    created_at: "2026-10-01T09:00:00Z",
  });
  fake.seedWeek(
    HOUSEHOLD,
    2026,
    44,
    DAYS.map((day, index) => ({
      day,
      lunch: index === 2 ? { recipe: "Gratin dauphinois", recipeId: "r-1", status: "confirmed" } : { recipe: "" },
      dinner: index === 2 ? { recipe: "Restes de la veille avec une salade verte" } : { recipe: "" },
    })),
  );
  fake.tables.shopping_list_items.push(
    { id: "s-1", household_id: HOUSEHOLD, user_id: ME, name: "Pommes de terre", quantity: "800", unit: "gr", category: "Fruits & légumes", is_checked: false, created_at: "2026-10-27T10:00:00Z" },
    { id: "s-2", household_id: HOUSEHOLD, user_id: ME, name: "Crème fraîche épaisse entière", quantity: "20", unit: "cl", category: "Frais", is_checked: true, created_at: "2026-10-27T10:01:00Z" },
  );
  return fake;
};

const SIZES = [
  { name: "mobile", width: 375, height: 812 },
  { name: "tablette-768", width: 768, height: 1024 },
  { name: "tablette-1023", width: 1023, height: 768 },
  { name: "bureau", width: 1440, height: 900 },
  { name: "grand-1920", width: 1920, height: 1080 },
  // Captures seulement (SHOTS) : largeurs de la demande n°3.
  ...(SHOTS
    ? [
        { name: "pc-1280", width: 1280, height: 800 },
        { name: "pc-1024", width: 1024, height: 768 },
      ]
    : []),
];

const PAGES: Array<{ name: string; path: string; ready: (page: Page) => Promise<void> }> = [
  { name: "accueil", path: "/home", ready: (page) => expect(page.getByRole("heading", { level: 1 })).toBeVisible() },
  { name: "planning", path: "/planner", ready: (page) => expect(page.getByText("Gratin dauphinois").first()).toBeVisible() },
  { name: "recettes", path: "/recipes", ready: (page) => expect(page.getByText("Soupe à l'oignon gratinée de grand-mère").first()).toBeVisible() },
  { name: "livre", path: "/recipes/books/b-1", ready: (page) => expect(page.getByText("Tarte aux pommes").first()).toBeVisible() },
  { name: "recette", path: "/recipes/r-1", ready: (page) => expect(page.getByRole("heading", { name: "Gratin dauphinois" }).first()).toBeVisible() },
  { name: "recette-modification", path: "/recipes/r-1?mode=edit", ready: (page) => expect(page.getByRole("heading", { name: /Modifier/ }).first()).toBeVisible() },
  { name: "nouvelle-recette", path: "/recipes/new", ready: (page) => expect(page.getByRole("heading").first()).toBeVisible() },
  { name: "courses", path: "/shopping-list", ready: (page) => expect(page.getByText("Pommes de terre").first()).toBeVisible() },
  { name: "profil", path: "/profile", ready: (page) => expect(page.locator("main").getByText("Maison des Lilas").first()).toBeVisible() },
];

const open = async (
  browser: Browser,
  size: { width: number; height: number },
  path: string,
  locale = "fr-FR",
  colorScheme: "light" | "dark" = "light",
) => {
  // Le réglage « Système » du thème suit le navigateur : colorScheme choisit clair ou sombre.
  const context = await browser.newContext({
    locale,
    colorScheme,
    viewport: { width: size.width, height: size.height },
  });
  await context.clock.setFixedTime(NOW);
  await backend().install(context, ME);
  const page = await context.newPage();
  await page.goto(path);
  return { context, page };
};

const scan = async (page: Page) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.addScriptTag({ path: require.resolve("axe-core") });
  return page.evaluate(async () => {
    // @ts-expect-error injecté par addScriptTag
    const result = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag22aa"] });
    return (result.violations as Array<{ id: string; nodes: Array<{ target: string[] }> }>).map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
    );
  });
};

/** Éléments visibles dont le bord dépasse la fenêtre, hors zones qui défilent exprès. */
const overflowing = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrolls = (node: Element | null): boolean => {
      for (let el = node; el && el !== document.body; el = el.parentElement) {
        const style = getComputedStyle(el);
        if (/(auto|scroll|hidden|clip)/.test(style.overflowX) && el.scrollWidth > el.clientWidth) return true;
      }
      return false;
    };
    const out: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || style.visibility === "hidden" || style.display === "none") continue;
      if (rect.right > width + 1 || rect.left < -1) {
        // Contenu qui défile exprès (bandeau, glissière) ou masqué par un parent.
        if (scrolls(el.parentElement)) continue;
        if (style.position === "absolute" && /sr-only/.test(el.className.toString())) continue;
        out.push(`${el.tagName.toLowerCase()}.${el.className.toString().split(" ").join(".")} [${Math.round(rect.left)}..${Math.round(rect.right)}] > ${width}`);
      }
    }
    return { page: document.documentElement.scrollWidth - width, out: out.slice(0, 8) };
  });

for (const scheme of ["light", "dark"] as const)
for (const size of SIZES) {
  test.describe(`${size.name} (${size.width} px)${scheme === "dark" ? " · thème sombre" : ""}`, () => {
    for (const entry of PAGES) {
      test(`${entry.name} : pas de débordement, en-tête cohérent, axe-core sans violation`, async ({ browser }) => {
        const { context, page } = await open(browser, size, entry.path, "fr-FR", scheme);
        if (scheme === "dark") await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
        await entry.ready(page);
        await page.waitForTimeout(300);
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true });
          await page.screenshot({ path: `${SHOTS}/${entry.name}-${size.name}${scheme === "dark" ? "-dark" : ""}.png`, fullPage: false });
        }

        const overflow = await overflowing(page);
        expect(overflow.page, `défilement horizontal de la page : ${JSON.stringify(overflow.out)}`).toBeLessThanOrEqual(0);
        expect(overflow.out).toEqual([]);

        // Navigation : barre en bas sous 768 px, dans l'en-tête au-delà.
        const nav = page.getByRole("navigation", { name: "Navigation principale" });
        await expect(nav).toBeVisible();
        const navBox = (await nav.boundingBox())!;
        const brand = (await page.locator(".app-header .brand").boundingBox())!;
        const chip = (await page.locator(".app-header .kitchen-chip").boundingBox())!;
        if (size.width < 768) {
          expect(Math.round(navBox.y + navBox.height)).toBe(size.height);
          expect(navBox.width).toBe(size.width);
          await expect(nav.getByRole("link")).toHaveCount(4);
          for (const link of await nav.getByRole("link").all()) {
            const box = (await link.boundingBox())!;
            expect(box.height).toBeGreaterThanOrEqual(44);
            expect(box.width).toBeGreaterThanOrEqual(44);
          }
        } else if (size.width >= 1024) {
          // Ordinateur : menu à gauche (marque, navigation, puis profil et liens légaux en pied).
          const header = (await page.locator(".app-header").boundingBox())!;
          expect(navBox.x).toBeGreaterThanOrEqual(header.x);
          expect(navBox.x + navBox.width).toBeLessThanOrEqual(header.x + header.width + 1);
          expect(brand.y + brand.height).toBeLessThanOrEqual(navBox.y);
          expect(navBox.y + navBox.height).toBeLessThanOrEqual(chip.y);
        } else {
          const header = (await page.locator(".app-header").boundingBox())!;
          expect(navBox.y).toBeGreaterThanOrEqual(header.y);
          expect(navBox.y + navBox.height).toBeLessThanOrEqual(header.y + header.height + 1);
          // Marque, navigation et profil ne se chevauchent pas.
          expect(brand.x + brand.width).toBeLessThanOrEqual(navBox.x);
          expect(navBox.x + navBox.width).toBeLessThanOrEqual(chip.x);
        }
        expect(chip.x + chip.width).toBeLessThanOrEqual(size.width);
        expect(brand.x).toBeGreaterThanOrEqual(0);

        // Le pied de page reste lisible : jamais sous la barre d'onglets.
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(150);
        // (Ordinateur : les liens légaux sont dans le menu, pas de pied de page.)
        if (size.width < 1024) {
          const footer = (await page.locator(".footer").boundingBox())!;
          const tabsTop = size.width < 768 ? navBox.y : size.height;
          expect(footer.y + footer.height).toBeLessThanOrEqual(tabsTop + 1);
        }

        expect(await scan(page)).toEqual([]);
        await context.close();
      });
    }
  });
}

test.describe("en-tête fixe et défilement", () => {
  for (const size of [SIZES[0], SIZES[2], SIZES[3]]) {
    test(`${size.name} : page défilée sous l'en-tête et la barre, contrastes conformes`, async ({ browser }) => {
      for (const path of ["/profile", "/recipes", "/planner"]) {
        const { context, page } = await open(browser, size, path);
        await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
        await page.evaluate(() => window.scrollTo(0, 260));
        await page.waitForTimeout(200);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/defile-${path.slice(1)}-${size.name}.png` });
        expect(await axeViolations(page, { keepScroll: true })).toEqual([]);
        await context.close();
      }
    });
  }
});

test.describe("barre d'onglets", () => {
  test("lien actif marqué (aria-current), profil accessible par la pastille, navigation au clavier", async ({ browser }) => {
    for (const size of [SIZES[0], SIZES[3]]) {
      const { context, page } = await open(browser, size, "/planner");
      const nav = page.getByRole("navigation", { name: "Navigation principale" });
      await expect(nav.getByRole("link", { name: "Planning" })).toHaveAttribute("aria-current", "page");
      await expect(nav.getByRole("link", { name: "Courses" })).not.toHaveAttribute("aria-current", "page");
      await nav.getByRole("link", { name: "Courses" }).click();
      await expect(page).toHaveURL(/\/shopping-list$/);
      await expect(nav.getByRole("link", { name: "Courses" })).toHaveAttribute("aria-current", "page");
      await page.getByRole("link", { name: "Ouvrir le profil" }).click();
      await expect(page).toHaveURL(/\/profile$/);
      // Focus visible au clavier sur un onglet.
      await nav.getByRole("link", { name: "Accueil" }).focus();
      await page.keyboard.press("Tab");
      const outline = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
      expect(outline).not.toBe("none");
      await context.close();
    }
  });

  test("anglais : libellés de la barre et du profil", async ({ browser }) => {
    const { context, page } = await open(browser, SIZES[0], "/home", "en-US");
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav.getByRole("link")).toHaveCount(4);
    await expect(nav.getByRole("link", { name: "Shopping" })).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });

  test("les messages (toast) restent au-dessus de la barre d'onglets sur mobile", async ({ browser }) => {
    const { context, page } = await open(browser, SIZES[0], "/shopping-list");
    await expect(page.getByText("Pommes de terre").first()).toBeVisible();
    const offset = await page.evaluate(() => {
      const shell = document.querySelector(".app-shell")!;
      return getComputedStyle(shell).getPropertyValue("--tabbar-offset").trim();
    });
    expect(offset).not.toBe("0px");
    await context.close();
  });
});
