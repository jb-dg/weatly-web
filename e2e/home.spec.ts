import { expect, test } from "@playwright/test";

import { FakeBackend } from "./helpers/fakeSupabase";

// Accueil connecté (lot 6) contre un Supabase simulé : carte de la semaine en
// lecture et résumé des courses.

const HOUSEHOLD = "h-1";
const ME = "00000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-10-28T10:00:00"); // mercredi, semaine 44

type Meal = { recipe: string; recipeId?: string };
const emptyWeek = (): Array<{ day: string; lunch: Meal; dinner: Meal }> =>
  ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((day) => ({
    day,
    lunch: { recipe: "" },
    dinner: { recipe: "" },
  }));

const setup = async (browser: import("@playwright/test").Browser, backend: FakeBackend) => {
  const context = await browser.newContext({ locale: "fr-FR" });
  await context.clock.setFixedTime(NOW);
  await backend.install(context, ME);
  const page = await context.newPage();
  await page.goto("/home");
  return { context, page };
};

test("carte semaine : repas du jour, avancement et lien vers le prochain créneau libre", async ({ browser }) => {
  const backend = new FakeBackend();
  backend.addMember(ME, HOUSEHOLD, "moi");
  const days = emptyWeek();
  days[2].lunch = { recipe: "Gratin dauphinois", recipeId: "r-1" };
  days[2].dinner = { recipe: "Restes" };
  days[0].lunch = { recipe: "Quiche" };
  backend.seedWeek(HOUSEHOLD, 2026, 44, days);
  backend.tables.shopping_list_items.push(
    ...[1, 2, 3].map((n) => ({ id: `s-${n}`, household_id: HOUSEHOLD, is_checked: false })),
    { id: "s-4", household_id: HOUSEHOLD, is_checked: true },
  );

  const { page, context } = await setup(browser, backend);
  const card = page.getByRole("region", { name: /manquants/ });
  await expect(card.getByRole("heading", { name: "11 repas manquants" })).toBeVisible();
  await expect(card.getByText("Mercredi 28 octobre")).toBeVisible();
  await expect(card.getByRole("link", { name: "Ouvrir la recette Gratin dauphinois" })).toHaveAttribute("href", "/recipes/r-1");
  await expect(card.getByText("Restes")).toBeVisible();
  await expect(card.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "3");
  await expect(card.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "3 repas planifiés sur 14");

  // Le prochain créneau libre part d'aujourd'hui : jeudi, déjeuner.
  await expect(card.getByRole("link", { name: "Planifier le prochain repas" })).toHaveAttribute(
    "href",
    "/planner?date=2026-10-29&meal=lunch",
  );

  await expect(page.getByRole("link", { name: /3 articles à acheter/ })).toHaveAttribute("href", "/shopping-list");
  // Lecture seule : aucune écriture.
  expect(backend.writes("weekly_menus")).toHaveLength(0);
  await context.close();
});

test("semaine complète et liste de courses à jour", async ({ browser }) => {
  const backend = new FakeBackend();
  backend.addMember(ME, HOUSEHOLD, "moi");
  backend.seedWeek(
    HOUSEHOLD,
    2026,
    44,
    emptyWeek().map((d) => ({ ...d, lunch: { recipe: "x" }, dinner: { recipe: "y" } })),
  );
  const { page, context } = await setup(browser, backend);
  await expect(page.getByRole("heading", { name: "Semaine complète" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Voir le planning →" })).toHaveAttribute("href", "/planner");
  await expect(page.getByText("Liste de courses à jour")).toBeVisible();
  await context.close();
});

test("échec de chargement de la semaine : message de l'app et réessai", async ({ browser }) => {
  const backend = new FakeBackend();
  backend.addMember(ME, HOUSEHOLD, "moi");
  backend.failWeekReads = true;
  const { page, context } = await setup(browser, backend);
  await expect(page.getByRole("heading", { name: "Impossible de charger le planning." })).toBeVisible();
  backend.failWeekReads = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { name: "14 repas manquants" })).toBeVisible();
  await context.close();
});

// Demande de l'utilisateur : sur ordinateur l'Accueil tient dans la fenêtre (pas de défilement vertical)
// et « Recettes récentes » montre 9 recettes en 3 colonnes × 3 lignes ; sous 1024 px rien ne change.
for (const size of [
  { width: 1280, height: 720 },
  { width: 1440, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`ordinateur ${size.width} × ${size.height} : pas de défilement, recettes récentes en 3 × 3`, async ({ browser }) => {
    const backend = new FakeBackend();
    backend.addMember(ME, HOUSEHOLD, "moi");
    const days = emptyWeek();
    days[2].lunch = { recipe: "Gratin dauphinois" };
    days[2].dinner = { recipe: "Restes de la veille avec une salade verte et des herbes" };
    backend.seedWeek(HOUSEHOLD, 2026, 44, days);
    for (let n = 1; n <= 10; n += 1) {
      backend.tables.recipes.push({
        id: `r-${n}`,
        household_id: HOUSEHOLD,
        user_id: ME,
        title: n === 2 ? "Soupe à l'oignon gratinée de grand-mère au fromage" : `Recette ${n}`,
        duration: "45 min",
        difficulty: "Facile",
        servings: 4,
        description: "",
        ingredients: [],
        steps: [],
        source_url: null,
        image_urls: [],
        cover_image_url: null,
        book_id: null,
        is_favorite: false,
        created_at: `2026-10-${String(10 + n).padStart(2, "0")}T10:00:00Z`,
      });
    }
    const context = await browser.newContext({ locale: "fr-FR", viewport: size });
    await context.clock.setFixedTime(NOW);
    await backend.install(context, ME);
    const page = await context.newPage();
    await page.goto("/home");
    const cards = page.locator(".hm-page .recipe-slider-item");
    await expect(cards).toHaveCount(9);
    const boxes = await cards.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(3);
    expect(new Set(boxes.map((b) => Math.round(b.left))).size).toBe(3);
    const scroll = await page.evaluate(() => ({
      doc: document.documentElement.scrollHeight - window.innerHeight,
      inner: document.querySelector(".hm-page")!.scrollHeight - document.querySelector(".hm-page")!.clientHeight,
    }));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/accueil-${size.width}x${size.height}.png` });
    expect(scroll.doc).toBeLessThanOrEqual(0);
    expect(scroll.inner).toBeLessThanOrEqual(0);
    // Aucun texte coupé dans les cartes : le titre et les pastilles restent entièrement dans la carte.
    const clipped = await cards.evaluateAll((els) =>
      els.filter((el) => el.scrollHeight > el.clientHeight + 1).map((el) => el.textContent),
    );
    expect(clipped).toEqual([]);
    await context.close();
  });
}
