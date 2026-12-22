import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { FakeBackend } from "./helpers/fakeSupabase";

// Planning (lot 6) contre un Supabase SIMULÉ (e2e/helpers/fakeSupabase.ts) :
// navigation de semaine, ajout / modification / suppression de repas,
// enregistrement automatique, réception d'un événement temps réel, deux
// onglets et deux navigateurs sur la même semaine. Rien ne touche un vrai Supabase.

const require = createRequire(import.meta.url);

const HOUSEHOLD = "h-1";
const ME = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
// Sous 1024 px, le Planning garde la vue Jour / Semaine de l'app (un viewport de
// tablette) ; à partir de 1024 px : la grille de la semaine (tests « ordinateur »).
const TABLET = { width: 900, height: 900 };
const DESKTOP = { width: 1280, height: 800 };
// « Aujourd'hui » : mercredi 28 octobre 2026 (semaine ISO 44, du 26/10 au 01/11).
const NOW = new Date("2026-10-28T10:00:00");

type Meal = { recipe: string; recipeId?: string; status?: string };
type Week = Array<{ day: string; lunch: Meal; dinner: Meal; [extra: string]: unknown }>;

const emptyWeek = (): Week =>
  ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((day) => ({
    day,
    lunch: { recipe: "" },
    dinner: { recipe: "" },
  }));

const weekWith = (patch: (days: Week) => void) => {
  const days = emptyWeek();
  patch(days);
  return days;
};

const recipe = (id: string, title: string) => ({
  id,
  household_id: HOUSEHOLD,
  user_id: ME,
  title,
  duration: "45 min",
  difficulty: "Facile",
  servings: 4,
  description: "",
  ingredients: [],
  steps: [],
  source_url: null,
  image_urls: [],
  cover_image_url: null,
  created_at: "2026-10-01T10:00:00Z",
});

const newBackend = () => {
  const backend = new FakeBackend();
  backend.addMember(ME, HOUSEHOLD, "moi");
  backend.addMember(OTHER, HOUSEHOLD, "autre");
  backend.tables.recipes.push(recipe("r-1", "Gratin dauphinois"), recipe("r-2", "Soupe à l'oignon"));
  backend.seedWeek(HOUSEHOLD, 2026, 44, emptyWeek());
  return backend;
};

const open = async (backend: FakeBackend, browser: import("@playwright/test").Browser, userId = ME) => {
  const context = await browser.newContext({ locale: "fr-FR", viewport: TABLET });
  await context.clock.setFixedTime(NOW);
  await backend.install(context, userId);
  const page = await context.newPage();
  await page.goto("/planner");
  await expect(page.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Mer. 28 oct." })).toBeVisible();
  return { context, page };
};

const week44 = (backend: FakeBackend) => backend.weekRow(HOUSEHOLD, 2026, 44)!.days as Week;
const saveStatus = (page: Page) => page.locator(".ui-save-status");

test.describe("semaines", () => {
  test("navigation précédente / suivante, sélecteur de semaine et retour à aujourd'hui", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 45, weekWith((d) => (d[0].lunch.recipe = "Semaine suivante")));
    const { page, context } = await open(backend, browser);

    await expect(page.getByRole("button", { name: /Semaine 44/ })).toContainText("26 oct. → 1 nov.");

    await page.getByRole("button", { name: "Semaine suivante" }).click();
    await expect(page.getByRole("button", { name: /Semaine 45/ })).toContainText("2 nov. → 8 nov.");
    // Le jour sélectionné suit : mercredi de la semaine suivante.
    await expect(page.getByRole("heading", { level: 2, name: "Mer. 4 nov." })).toBeVisible();
    await page.getByRole("button", { name: "LUN 2" }).click();
    await expect(page.getByText("Semaine suivante", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Semaine précédente" }).click();
    await page.getByRole("button", { name: "Semaine précédente" }).click();
    await expect(page.getByRole("button", { name: /Semaine 43/ })).toBeVisible();

    // Sélecteur : un jour du calendrier ouvre sa semaine.
    await page.getByRole("button", { name: /Semaine 43/ }).click();
    const dialog = page.getByRole("dialog", { name: "Choisir une semaine" });
    await dialog.getByRole("button", { name: "Mois suivant" }).click();
    await dialog.getByRole("button", { name: "mardi 10 novembre" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: /Semaine 46/ })).toContainText("9 nov. → 15 nov.");
    await expect(page.getByRole("heading", { level: 2, name: "Mar. 10 nov." })).toBeVisible();

    await page.getByRole("button", { name: "Aujourd'hui" }).click();
    await expect(page.getByRole("button", { name: /Semaine 44/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Aujourd'hui" })).toHaveCount(0);
    await context.close();
  });

  test("un lien depuis l'accueil (?date=) ouvre le jour voulu", async ({ browser }) => {
    const backend = newBackend();
    const context = await browser.newContext({ locale: "fr-FR", viewport: TABLET });
    await context.clock.setFixedTime(NOW);
    await backend.install(context, ME);
    const page = await context.newPage();
    await page.goto("/planner?date=2026-11-10&meal=dinner");
    await expect(page.getByRole("button", { name: /Semaine 46/ })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Mar. 10 nov." })).toBeVisible();
    await context.close();
  });

  test("la vue semaine liste les sept jours et ramène à la vue jour", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[0].lunch.recipe = "Quiche";
      d[3].dinner = { recipe: "Gratin dauphinois", recipeId: "r-1" };
    }));
    const { page, context } = await open(backend, browser);

    await page.getByRole("radio", { name: "Semaine" }).check();
    await expect(page.getByRole("button", { name: "Ajouter un dîner le LUN 26" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ouvrir la recette Gratin dauphinois" })).toHaveAttribute("href", "/recipes/r-1");
    await expect(page.getByText("Quiche")).toBeVisible();

    await page.getByRole("button", { name: /^VEN 30/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Ven. 30 oct." })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Jour" })).toBeChecked();
    await context.close();
  });
});

test.describe("repas", () => {
  test("ajouter une note, puis une recette (recipeId), avec enregistrement automatique", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    // Note libre tapée dans le sélecteur.
    await page.getByRole("button", { name: "Ajouter un déjeuner", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Déjeuner" });
    await expect(sheet.getByText("Mercredi 28 oct.")).toBeVisible();
    await sheet.getByRole("searchbox").fill("Quiche");
    await sheet.getByRole("button", { name: "Ajouter « Quiche » comme note" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText("Repas ajouté au planning.")).toBeVisible();
    await expect(saveStatus(page)).toContainText("Enregistré");
    expect(week44(backend)[2].lunch).toEqual({ recipe: "Quiche" });

    // Recette de la bibliothèque : le lien est enregistré.
    await page.getByRole("button", { name: "Ajouter un dîner", exact: true }).click();
    const dinner = page.getByRole("dialog", { name: "Dîner" });
    await dinner.getByRole("searchbox").fill("gratin");
    await dinner.getByRole("button", { name: "Choisir Gratin dauphinois" }).click();
    await expect(page.getByText("Recette ajoutée au planning.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ouvrir la recette Gratin dauphinois" })).toHaveAttribute("href", "/recipes/r-1");
    await expect.poll(() => week44(backend)[2].dinner).toEqual({ recipe: "Gratin dauphinois", recipeId: "r-1" });

    // Toute la semaine est réécrite au format de l'app (day, lunch, dinner).
    expect(week44(backend).map((d) => d.day)).toEqual(["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]);
    // Une seule ligne pour la semaine (mise à jour, pas de doublon).
    expect(backend.tables.weekly_menus.filter((r) => r.week_number === 44)).toHaveLength(1);
    await context.close();
  });

  test("un jour de la semaine suivante sans ligne : la ligne est créée à l'enregistrement", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Semaine suivante" }).click();
    await expect(page.getByRole("button", { name: /Semaine 45/ })).toBeVisible();
    await page.getByRole("button", { name: "Ajouter un déjeuner", exact: true }).click();
    await page.getByRole("dialog", { name: "Déjeuner" }).getByRole("searchbox").fill("Pizza");
    await page.keyboard.press("Enter");
    await expect.poll(() => backend.weekRow(HOUSEHOLD, 2026, 45)?.days?.[2]?.lunch).toEqual({ recipe: "Pizza" });
    expect(backend.weekRow(HOUSEHOLD, 2026, 45)).toMatchObject({ household_id: HOUSEHOLD, user_id: ME, month: "novembre" });
    await context.close();
  });

  test("modifier une note, relier une note à la recette qu'elle nomme, remplacer une recette par une note", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[2].lunch = { recipe: "Restes" };
      d[2].dinner = { recipe: "gratin dauphinois" };
    }));
    const { page, context } = await open(backend, browser);

    // Modifier le texte (menu « ⋯ »).
    await page.getByRole("button", { name: "Actions du déjeuner" }).click();
    await page.getByRole("button", { name: /Modifier le texte/ }).click();
    const input = page.getByLabel("Déjeuner", { exact: true });
    await input.fill("Salade");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect.poll(() => week44(backend)[2].lunch).toEqual({ recipe: "Salade" });

    // « Lier à la recette » (titre exact, casse ignorée).
    await page.getByRole("button", { name: "Lier à la recette" }).click();
    await expect.poll(() => week44(backend)[2].dinner).toEqual({ recipe: "Gratin dauphinois", recipeId: "r-1" });

    // « Remplacer par une note » : le texte reste, le lien disparaît.
    await page.getByRole("button", { name: "Actions du dîner" }).click();
    await page.getByRole("button", { name: /Remplacer par une note/ }).click();
    await expect.poll(() => week44(backend)[2].dinner).toEqual({ recipe: "Gratin dauphinois" });
    await context.close();
  });

  test("repas à confirmer : confirmer garde la recette, refuser libère le créneau", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[2].lunch = { recipe: "Gratin dauphinois", recipeId: "r-1", status: "tentative" };
      d[2].dinner = { recipe: "Pâtes", status: "tentative" };
    }));
    const { page, context } = await open(backend, browser);

    await expect(page.getByText("À confirmer")).toHaveCount(2);
    await page.getByRole("button", { name: "Confirmer le déjeuner" }).click();
    await expect.poll(() => week44(backend)[2].lunch).toEqual({ recipe: "Gratin dauphinois", recipeId: "r-1" });

    await page.getByRole("button", { name: "Retirer le dîner" }).click();
    await expect.poll(() => week44(backend)[2].dinner).toEqual({ recipe: "" });
    await expect(page.getByText("À confirmer")).toHaveCount(0);
    await context.close();
  });

  test("retirer un repas du planning", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => (d[2].lunch = { recipe: "Quiche" })));
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Actions du déjeuner" }).click();
    await page.getByRole("button", { name: /Retirer du planning/ }).click();
    await expect.poll(() => week44(backend)[2].lunch).toEqual({ recipe: "" });
    await expect(page.getByRole("button", { name: "Ajouter un déjeuner", exact: true })).toBeVisible();
    await context.close();
  });

  test("les champs que le web n'affiche pas survivent à une modification (notes du jour, champ inconnu)", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[2].lunch = { recipe: "Quiche" };
      d[0].notes = "Penser au pain";
      d[6].champInconnu = 42;
    }));
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Ajouter un dîner", exact: true }).click();
    await page.getByRole("dialog", { name: "Dîner" }).getByRole("searchbox").fill("Soupe");
    await page.keyboard.press("Enter");
    await expect.poll(() => week44(backend)[2].dinner).toEqual({ recipe: "Soupe" });
    expect(week44(backend)[0]).toMatchObject({ notes: "Penser au pain" });
    expect(week44(backend)[6]).toMatchObject({ champInconnu: 42 });
    await context.close();
  });
});

test.describe("enregistrement automatique", () => {
  test("échec d'enregistrement : l'erreur reste affichée, « Réessayer » renvoie les données", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    backend.failWeekWrites = 3; // lecture de l'id passe, l'écriture échoue

    await page.getByRole("button", { name: "Ajouter un déjeuner", exact: true }).click();
    await page.getByRole("dialog", { name: "Déjeuner" }).getByRole("searchbox").fill("Quiche");
    await page.keyboard.press("Enter");

    await expect(saveStatus(page)).toContainText("Non enregistré");
    // La modification reste affichée (jamais perdue) et rien n'est parti.
    await expect(page.getByText("Quiche", { exact: true })).toBeVisible();
    expect(week44(backend)[2].lunch).toEqual({ recipe: "" });
    await page.waitForTimeout(3500);
    await expect(saveStatus(page)).toContainText("Non enregistré");

    backend.failWeekWrites = 0;
    await saveStatus(page).getByRole("button", { name: "Réessayer" }).click();
    await expect(saveStatus(page)).toContainText("Enregistré");
    expect(week44(backend)[2].lunch).toEqual({ recipe: "Quiche" });
    await context.close();
  });

  test("semaine non chargée : message d'erreur, aucune saisie possible, aucune écriture", async ({ browser }) => {
    const backend = newBackend();
    backend.failWeekReads = true;
    const context = await browser.newContext({ locale: "fr-FR", viewport: TABLET });
    await context.clock.setFixedTime(NOW);
    await backend.install(context, ME);
    const page = await context.newPage();
    await page.goto("/planner");

    await expect(page.getByRole("alert")).toContainText("Impossible de récupérer cette semaine.");
    await expect(page.getByRole("button", { name: "Ajouter un déjeuner", exact: true })).toHaveCount(0);

    backend.failWeekReads = false;
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect(page.getByRole("button", { name: "Ajouter un déjeuner", exact: true })).toBeVisible();
    expect(backend.writes("weekly_menus")).toHaveLength(0);
    await context.close();
  });
});

test.describe("temps réel et conflits", () => {
  test("réception d'un événement temps réel : la semaine se met à jour sans recharger", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("button", { name: "Ajouter un déjeuner", exact: true })).toBeVisible();

    backend.externalWrite(HOUSEHOLD, 2026, 44, weekWith((d) => (d[2].lunch = { recipe: "Reçu en direct", recipeId: "r-2" })), OTHER);
    await expect(page.getByText("Reçu en direct")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ouvrir la recette Reçu en direct" }).or(page.getByText("Reçu en direct"))).toBeVisible();

    // Un événement d'une autre semaine n'est pas appliqué.
    backend.externalWrite(HOUSEHOLD, 2026, 46, weekWith((d) => (d[2].dinner = { recipe: "Ailleurs" })), OTHER);
    await page.waitForTimeout(600);
    await expect(page.getByText("Ailleurs")).toHaveCount(0);
    // Ni un événement d'un autre foyer.
    backend.externalWrite("h-autre", 2026, 44, weekWith((d) => (d[2].dinner = { recipe: "Étranger" })), OTHER);
    await page.waitForTimeout(600);
    await expect(page.getByText("Étranger")).toHaveCount(0);
    await context.close();
  });

  test("la reconnexion rattrape les événements manqués (retour sur l'onglet)", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    // Écriture sans diffusion : la socket était coupée.
    backend.externalWrite(HOUSEHOLD, 2026, 44, weekWith((d) => (d[2].lunch = { recipe: "Manqué" })), OTHER, false);
    await expect(page.getByText("Manqué")).toHaveCount(0);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByText("Manqué")).toBeVisible();
    await context.close();
  });

  test("deux onglets du même compte : une modification apparaît dans l'autre, sans écho parasite", async ({ browser }) => {
    const backend = newBackend();
    const { page: a, context } = await open(backend, browser);
    const b = await context.newPage();
    await b.goto("/planner");
    await expect(b.getByRole("heading", { level: 2, name: "Mer. 28 oct." })).toBeVisible();

    await a.getByRole("button", { name: "Ajouter un déjeuner", exact: true }).click();
    await a.getByRole("dialog", { name: "Déjeuner" }).getByRole("searchbox").fill("Depuis A");
    await a.keyboard.press("Enter");
    await expect(b.getByText("Depuis A")).toBeVisible();

    await b.getByRole("button", { name: "Ajouter un dîner", exact: true }).click();
    await b.getByRole("dialog", { name: "Dîner" }).getByRole("searchbox").fill("Depuis B");
    await b.keyboard.press("Enter");
    await expect(a.getByText("Depuis B")).toBeVisible();

    // Aucune perte : la ligne contient les deux repas.
    await expect.poll(() => week44(backend)[2]).toMatchObject({ lunch: { recipe: "Depuis A" }, dinner: { recipe: "Depuis B" } });
    await context.close();
  });

  test("événement reçu pendant un enregistrement local : jamais appliqué par-dessus, puis la semaine est rechargée", async ({ browser }) => {
    const backend = newBackend();
    const { page: a, context } = await open(backend, browser);

    // La réponse de l'enregistrement de A est retenue : A reste « en cours d'enregistrement ».
    const hold = backend.holdNextWriteResponse();
    await a.getByRole("button", { name: "Ajouter un déjeuner", exact: true }).click();
    await a.getByRole("dialog", { name: "Déjeuner" }).getByRole("searchbox").fill("Repas de A");
    await a.keyboard.press("Enter");
    await hold.applied;
    await expect(saveStatus(a)).toContainText("Enregistrement");

    // Pendant ce temps, un autre membre (qui a reçu le repas de A) ajoute le sien.
    backend.externalWrite(
      HOUSEHOLD,
      2026,
      44,
      weekWith((d) => {
        d[2].lunch = { recipe: "Repas de A" };
        d[2].dinner = { recipe: "Repas de B" };
      }),
      OTHER,
    );
    await a.waitForTimeout(700);
    // Tant que l'enregistrement local n'est pas terminé, l'événement n'est pas appliqué.
    await expect(a.getByText("Repas de B")).toHaveCount(0);

    hold.release();
    // Fin de l'enregistrement : l'événement manqué est rattrapé, sans rien perdre.
    await expect(a.getByText("Repas de B")).toBeVisible();
    await expect(a.getByText("Repas de A")).toBeVisible();
    expect(week44(backend)[2]).toMatchObject({ lunch: { recipe: "Repas de A" }, dinner: { recipe: "Repas de B" } });
    await context.close();
  });

  test("deux navigateurs, deux membres du foyer : chacun voit l'autre en direct", async ({ browser }) => {
    const backend = newBackend();
    const one = await open(backend, browser, ME);
    const two = await open(backend, browser, OTHER);

    await one.page.getByRole("button", { name: "Ajouter un déjeuner", exact: true }).click();
    await one.page.getByRole("dialog", { name: "Déjeuner" }).getByRole("searchbox").fill("Du premier");
    await one.page.keyboard.press("Enter");
    await expect(two.page.getByText("Du premier")).toBeVisible();

    await two.page.getByRole("button", { name: "Ajouter un dîner", exact: true }).click();
    await two.page.getByRole("dialog", { name: "Dîner" }).getByRole("searchbox").fill("Du second");
    await two.page.keyboard.press("Enter");
    await expect(one.page.getByText("Du second")).toBeVisible();
    await expect(one.page.getByText("Du premier")).toBeVisible();
    expect(week44(backend)[2]).toMatchObject({ lunch: { recipe: "Du premier" }, dinner: { recipe: "Du second" } });

    await one.context.close();
    await two.context.close();
  });
});

test.describe("accessibilité (axe-core)", () => {
  const scan = async (page: Page) => {
    // Laisse finir les animations d'ouverture des modales (couleurs en transition).
    await page.waitForTimeout(600);
    await page.addScriptTag({ path: require.resolve("axe-core") });
    return page.evaluate(async () => {
      // @ts-expect-error injecté par addScriptTag
      const result = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag22aa"] });
      return result.violations.map(
        (v: { id: string; nodes: { target: unknown[] }[] }) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
      );
    });
  };

  test("vue jour, vue semaine, sélecteur de repas et calendrier sans violation", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[2].lunch = { recipe: "Gratin dauphinois", recipeId: "r-1", status: "tentative" };
      d[2].dinner = { recipe: "Restes" };
    }));
    const { page, context } = await open(backend, browser);
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: "Actions du dîner" }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("radio", { name: "Semaine" }).check();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: "Ajouter un dîner le LUN 26" }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Semaine 44/ }).click();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });
});


test.describe("ordinateur (≥ 1024 px)", () => {
  const openDesktop = async (backend: FakeBackend, browser: import("@playwright/test").Browser, viewport = DESKTOP) => {
    const context = await browser.newContext({ locale: "fr-FR", viewport });
    await context.clock.setFixedTime(NOW);
    await backend.install(context, ME);
    const page = await context.newPage();
    await page.goto("/planner");
    await expect(page.getByRole("heading", { level: 1, name: "Planning" })).toBeVisible();
    return { context, page };
  };

  test("la semaine en sept colonnes, sans bascule Jour / Semaine, sans défilement horizontal à 1024 × 768", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[0].lunch.recipe = "Quiche";
      d[3].dinner = { recipe: "Gratin dauphinois", recipeId: "r-1" };
    }));
    const { page, context } = await openDesktop(backend, browser, { width: 1024, height: 768 });
    await expect(page.getByRole("radio", { name: "Semaine" })).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "Jour" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Ajouter un dîner le LUN 26" })).toBeVisible();
    await expect(page.getByText("Quiche")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ouvrir la recette Gratin dauphinois" })).toHaveAttribute("href", "/recipes/r-1");
    // 14 cases : 2 rangées de 7 colonnes.
    await expect(page.locator(".pl-grid__row > li")).toHaveCount(14);
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    }));
    // Cases de 196 px au moins (demande n°4) : la page défile à 768 px de haut, jamais en largeur.
    expect(overflow.x).toBe(0);
    await context.close();
  });

  test("cliquer une case puis une recette l'ajoute ; Échap libère la case", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await openDesktop(backend, browser);
    // À 1280 px, le panneau n'est ouvert qu'avec une case choisie.
    await expect(page.getByRole("complementary")).toHaveCount(0);
    await page.getByRole("button", { name: "Ajouter un dîner le LUN 26" }).click();
    const panel = page.getByRole("complementary");
    await expect(panel).toContainText("Dîner · Lundi 26 oct.");
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);

    await page.getByRole("button", { name: "Ajouter un dîner le LUN 26" }).click();
    await panel.getByRole("button", { name: "Choisir Gratin dauphinois" }).click();
    await expect.poll(() => week44(backend)[0].dinner).toMatchObject({ recipe: "Gratin dauphinois", recipeId: "r-1" });
    await expect(page.getByRole("link", { name: "Ouvrir la recette Gratin dauphinois" })).toBeVisible();

    // Note libre dans le même panneau.
    await page.getByRole("button", { name: "Ajouter un déjeuner le MAR 27" }).click();
    await panel.getByRole("searchbox").fill("Restes");
    await panel.getByRole("button", { name: /Ajouter « Restes » comme note/ }).click();
    await expect.poll(() => week44(backend)[1].lunch.recipe).toBe("Restes");
    await context.close();
  });

  test("glisser une recette du panneau sur une case, puis déplacer un repas (les cases s'échangent)", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[0].lunch.recipe = "Quiche";
    }));
    const { page, context } = await openDesktop(backend, browser, { width: 1440, height: 900 });
    const panel = page.getByRole("complementary");
    await panel.locator("li", { hasText: "Gratin dauphinois" }).dragTo(page.locator(".pl-grid__row > li").nth(7 + 2));
    await expect.poll(() => week44(backend)[2].dinner).toMatchObject({ recipe: "Gratin dauphinois", recipeId: "r-1" });

    // Déplacer « Quiche » (lun. déjeuner) vers le mardi déjeuner (vide) : l'échange vide la première case.
    await page.locator(".pl-grid__row > li").nth(0).dragTo(page.locator(".pl-grid__row > li").nth(1));
    await expect.poll(() => week44(backend)[1].lunch.recipe).toBe("Quiche");
    await expect.poll(() => week44(backend)[0].lunch.recipe).toBe("");
    await context.close();
  });

  test("⋯ › Déplacer : alternative au glisser, les deux cases s'échangent", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[0].lunch.recipe = "Quiche";
      d[1].dinner.recipe = "Soupe";
    }));
    const { page, context } = await openDesktop(backend, browser);
    await page.getByRole("button", { name: "Actions du déjeuner · LUN 26" }).click();
    await page.getByRole("button", { name: /Déplacer/ }).click();
    await expect(page.getByText("Si le créneau est pris, les deux repas sont échangés.")).toBeVisible();
    await page.getByRole("button", { name: "Dîner mardi 27 oct." }).click();
    await expect.poll(() => week44(backend)[1].dinner.recipe).toBe("Quiche");
    await expect.poll(() => week44(backend)[0].lunch.recipe).toBe("Soupe");
    await context.close();
  });

  test("menu de gauche : foyer et nombre de membres sous le pseudo", async ({ browser }) => {
    const backend = newBackend();
    backend.seedHousehold(HOUSEHOLD, "Maison", ME);
    const { page, context } = await openDesktop(backend, browser);
    await expect(page.locator(".kitchen-chip__household")).toHaveText("Maison · 2 membres");
    await context.close();
  });

  test("« Ajouter les ingrédients aux courses » : prévient s'il n'y a aucun repas lié", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[0].lunch.recipe = "Quiche";
    }));
    const { page, context } = await openDesktop(backend, browser);
    await page.getByRole("button", { name: "Ajouter les ingrédients aux courses" }).click();
    await expect(page.getByRole("status").filter({ hasText: /\S/ })).toBeVisible();
    await context.close();
  });

  test("à partir de 1440 px, le panneau de recettes est à droite en permanence", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await openDesktop(backend, browser, { width: 1440, height: 900 });
    const panel = page.getByRole("complementary");
    await expect(panel).toBeVisible();
    // Aucune case choisie : les recettes se choisissent après la case.
    await expect(panel.getByRole("button", { name: "Choisir Gratin dauphinois" })).toBeDisabled();
    await page.getByRole("button", { name: "Ajouter un déjeuner le JEU 29" }).click();
    await expect(panel.getByRole("button", { name: "Choisir Gratin dauphinois" })).toBeEnabled();
    await context.close();
  });

  test("← et → changent de semaine", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await openDesktop(backend, browser);
    await expect(page.getByRole("button", { name: /Semaine 44/ })).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("button", { name: /Semaine 45/ })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("button", { name: /Semaine 43/ })).toBeVisible();
    await context.close();
  });

  test("menu ⋯ : retirer un repas ; accessibilité de la grille et du panneau", async ({ browser }) => {
    const backend = newBackend();
    backend.seedWeek(HOUSEHOLD, 2026, 44, weekWith((d) => {
      d[2].lunch = { recipe: "Gratin dauphinois", recipeId: "r-1", status: "tentative" };
      d[2].dinner = { recipe: "Restes" };
    }));
    const { page, context } = await openDesktop(backend, browser, { width: 1440, height: 900 });
    const scan = async () => {
      await page.waitForTimeout(600);
      await page.addScriptTag({ path: require.resolve("axe-core") });
      return page.evaluate(async () => {
        // @ts-expect-error injecté par addScriptTag
        const result = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag22aa"] });
        return result.violations.map(
          (v: { id: string; nodes: { target: unknown[] }[] }) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
        );
      });
    };
    expect(await scan()).toEqual([]);
    await page.getByRole("button", { name: "Actions du dîner · MER 28" }).click();
    await page.getByRole("button", { name: /Retirer du planning/ }).click();
    await expect.poll(() => week44(backend)[2].dinner.recipe).toBe("");
    await context.close();
  });
});
