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
