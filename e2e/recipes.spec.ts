import { createRequire } from "node:module";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { FakeBackend } from "./helpers/fakeSupabase";

// Recettes et livres (lot 7) contre un Supabase SIMULÉ (e2e/helpers/fakeSupabase.ts) :
// livres (créer, renommer, supprimer, partager, déplacer, ajouter des recettes),
// favoris, recherche et filtres, ajout au planning, URLs directes, ajout d'une
// recette (Lien web, Copier-coller, Manuel), modification, suppression, photo,
// anglais, mobile, axe-core. Rien ne touche un vrai Supabase : les règles RLS
// (qui voit quel livre) ne sont PAS testées ici.

const require = createRequire(import.meta.url);

const HOUSEHOLD = "h-1";
const ME = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
// « Aujourd'hui » : mercredi 28 octobre 2026 (semaine ISO 44, du 26/10 au 01/11).
const NOW = new Date("2026-10-28T10:00:00");

type Row = Record<string, any>;

const recipe = (id: string, title: string, extra: Row = {}): Row => ({
  id,
  household_id: HOUSEHOLD,
  user_id: ME,
  title,
  duration: "45 min",
  difficulty: "Facile",
  servings: 4,
  description: "",
  ingredients: [{ id: `${id}-i1`, name: "Pommes de terre", quantity: "800", unit: "gr" }],
  steps: [{ id: `${id}-s1`, order: 1, text: "Éplucher puis cuire." }],
  source_url: null,
  image_urls: [],
  cover_image_url: null,
  book_id: null,
  is_favorite: false,
  created_at: "2026-10-01T10:00:00Z",
  ...extra,
});

type Meal = { recipe: string; recipeId?: string; status?: string };
type Week = Array<{ day: string; lunch: Meal; dinner: Meal }>;

const emptyWeek = (): Week =>
  ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((day) => ({
    day,
    lunch: { recipe: "" },
    dinner: { recipe: "" },
  }));

const newBackend = () => {
  const backend = new FakeBackend();
  backend.addMember(ME, HOUSEHOLD, "moi");
  backend.addMember(OTHER, HOUSEHOLD, "autre");
  backend.tables.recipes.push(
    recipe("r-1", "Gratin dauphinois", { created_at: "2026-10-04T10:00:00Z" }),
    recipe("r-2", "Soupe à l'oignon", { duration: "15 min", created_at: "2026-10-03T10:00:00Z" }),
    recipe("r-3", "Tarte aux pommes", {
      difficulty: "Expert",
      is_favorite: true,
      book_id: "b-1",
      created_at: "2026-10-02T10:00:00Z",
    }),
  );
  backend.tables.recipe_books.push(
    { id: "b-1", name: "Desserts", owner_id: ME, household_id: HOUSEHOLD, emoji: "🍰", created_at: "2026-10-01T09:00:00Z" },
    { id: "b-2", name: "Soupes", owner_id: ME, household_id: null, emoji: null, created_at: "2026-10-01T08:00:00Z" },
  );
  backend.seedWeek(HOUSEHOLD, 2026, 44, emptyWeek());
  return backend;
};

const open = async (
  backend: FakeBackend,
  browser: Browser,
  path = "/recipes",
  {
    userId = ME,
    locale = "fr-FR",
    viewport,
    frozenClock = true,
  }: { userId?: string; locale?: string; viewport?: { width: number; height: number }; frozenClock?: boolean } = {},
) => {
  const context = await browser.newContext({ locale, viewport });
  if (frozenClock) await context.clock.setFixedTime(NOW);
  await backend.install(context, userId);
  const page = await context.newPage();
  await page.goto(path);
  return { context, page };
};

const menu = (page: Page) => page.getByRole("navigation", { name: /Livres de recettes|Recipe cookbooks|Cookbooks/ });
const card = (page: Page, title: string) => page.getByRole("article").filter({ has: page.getByRole("heading", { level: 3, name: title }) });
const row = (backend: FakeBackend, table: string, id: string) => backend.tables[table].find((entry) => entry.id === id);

test.describe("livres", () => {
  test("le menu liste le livre du foyer et les livres de la base avec leurs effectifs", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    await expect(page.getByRole("heading", { level: 1, name: "Livres de recettes" })).toBeVisible();
    await expect(page.getByText("3 recettes au total")).toBeVisible();
    const links = menu(page).getByRole("link");
    await expect(links).toHaveCount(3);
    await expect(links.nth(0)).toContainText("Recettes du foyer");
    await expect(links.nth(0)).toContainText("3");
    await expect(links.nth(1)).toContainText("Desserts");
    await expect(links.nth(1)).toContainText("1");
    await expect(links.nth(2)).toContainText("Soupes");
    await expect(links.nth(0)).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(3);
    await context.close();
  });

  test("ouvrir un livre change l'URL ; l'URL directe et le rafraîchissement l'ouvrent", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    await menu(page).getByRole("link", { name: /Desserts/ }).click();
    await expect(page).toHaveURL(/\/recipes\/books\/b-1$/);
    await expect(page.getByRole("heading", { level: 2, name: "Desserts" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(1);
    await expect(card(page, "Tarte aux pommes")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { level: 2, name: "Desserts" })).toBeVisible();
    await expect(card(page, "Tarte aux pommes")).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/recipes$/);
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(3);
    await context.close();
  });

  test("livre inconnu dans l'URL : « Livre introuvable » avec retour aux livres", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser, "/recipes/books/nope");
    await expect(page.getByRole("heading", { name: "Livre introuvable" })).toBeVisible();
    await expect(page.getByText("Retourne à la liste des livres et ouvre un livre existant.")).toBeVisible();
    await page.getByRole("link", { name: "Tous les livres" }).click();
    await expect(page).toHaveURL(/\/recipes$/);
    await context.close();
  });

  test("créer un livre privé avec un emoji : écrit en base, ouvert, vide", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    await page.getByRole("button", { name: "Créer un livre" }).click();
    const dialog = page.getByRole("dialog", { name: "Nouveau livre" });
    await dialog.getByRole("textbox", { name: "Emoji du livre" }).fill("🥐");
    await dialog.getByRole("textbox", { name: "Nom du livre" }).fill("Brunch");
    await dialog.getByRole("button", { name: "Créer le livre" }).click();

    await expect(page).toHaveURL(/\/recipes\/books\/recipe_books-\d+$/);
    await expect(page.getByRole("heading", { level: 2, name: "Brunch" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ce livre est vide" })).toBeVisible();
    await expect(menu(page).getByRole("link", { name: /Brunch/ })).toBeVisible();

    const created = backend.tables.recipe_books.find((book) => book.name === "Brunch")!;
    expect(created).toMatchObject({ owner_id: ME, household_id: null, emoji: "🥐" });
    await context.close();
  });

  test("créer un livre partagé avec le foyer", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    await page.getByRole("button", { name: "Créer un livre" }).click();
    const dialog = page.getByRole("dialog", { name: "Nouveau livre" });
    await dialog.getByRole("textbox", { name: "Nom du livre" }).fill("Apéro");
    await dialog.getByRole("radio", { name: "Partagé avec le foyer" }).check();
    await dialog.getByRole("button", { name: "Créer le livre" }).click();

    await expect(page.getByRole("heading", { level: 2, name: "Apéro" })).toBeVisible();
    expect(backend.tables.recipe_books.find((book) => book.name === "Apéro")).toMatchObject({ household_id: HOUSEHOLD });
    await context.close();
  });

  test("nom vide ou déjà pris : messages de l'app, rien n'est écrit", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    const before = backend.tables.recipe_books.length;

    await page.getByRole("button", { name: "Créer un livre" }).click();
    const dialog = page.getByRole("dialog", { name: "Nouveau livre" });
    await dialog.getByRole("button", { name: "Créer le livre" }).click();
    await expect(dialog.getByText("Donne un nom au livre.")).toBeVisible();

    await dialog.getByRole("textbox", { name: "Nom du livre" }).fill("desserts");
    await dialog.getByRole("button", { name: "Créer le livre" }).click();
    await expect(dialog.getByText("Ce nom de livre existe déjà.")).toBeVisible();
    expect(backend.tables.recipe_books).toHaveLength(before);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await context.close();
  });

  test("sans foyer, la modale dit que le livre reste privé", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.household_members.length = 0;
    backend.tables.recipes.forEach((entry) => {
      entry.household_id = null;
    });
    const { page, context } = await open(backend, browser);
    await expect(menu(page).getByRole("link").first()).toContainText("Toutes les recettes");
    await page.getByRole("button", { name: "Créer un livre" }).click();
    const dialog = page.getByRole("dialog", { name: "Nouveau livre" });
    await expect(dialog.getByText(/Ce livre restera privé tant que tu n'as pas de foyer/)).toBeVisible();
    await expect(dialog.getByRole("radio")).toHaveCount(0);
    await context.close();
  });

  test("renommer un livre (nom et emoji), annuler, refuser un nom déjà pris", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/books/b-1");
    await expect(page.getByRole("heading", { level: 2, name: "Desserts" })).toBeVisible();

    await page.getByRole("button", { name: "Modifier le nom du livre" }).click();
    await page.getByRole("textbox", { name: "Nom du livre" }).fill("Soupes");
    await page.getByRole("button", { name: "Enregistrer le nom du livre" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Ce nom de livre existe déjà." })).toBeVisible();

    await page.getByRole("textbox", { name: "Nom du livre" }).fill("Gâteaux");
    await page.getByRole("textbox", { name: "Emoji du livre" }).fill("🎂");
    await page.getByRole("button", { name: "Enregistrer le nom du livre" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Gâteaux" })).toBeVisible();
    expect(row(backend, "recipe_books", "b-1")).toMatchObject({ name: "Gâteaux", emoji: "🎂" });
    await expect(menu(page).getByRole("link", { name: /Gâteaux/ })).toBeVisible();

    await page.getByRole("button", { name: "Modifier le nom du livre" }).click();
    await page.getByRole("textbox", { name: "Nom du livre" }).fill("Annulé");
    await page.getByRole("button", { name: "Annuler" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Gâteaux" })).toBeVisible();
    expect(row(backend, "recipe_books", "b-1")?.name).toBe("Gâteaux");
    await context.close();
  });

  test("le livre du foyer n'a ni renommage, ni partage, ni suppression", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser);
    await expect(page.getByRole("button", { name: "Nouvelle recette" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Modifier le nom du livre" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Supprimer le livre" })).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "Privé" })).toHaveCount(0);
    await context.close();
  });

  test("partager un livre avec le foyer, puis le repasser en privé", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/books/b-2");
    await expect(page.getByRole("radio", { name: "Privé" })).toBeChecked();

    await page.getByRole("radio", { name: "Partagé avec le foyer" }).click();
    await expect.poll(() => row(backend, "recipe_books", "b-2")?.household_id).toBe(HOUSEHOLD);
    await page.getByRole("radio", { name: "Privé" }).click();
    await expect.poll(() => row(backend, "recipe_books", "b-2")?.household_id).toBeNull();
    await context.close();
  });

  test("supprimer un livre : confirmation, livre retiré, recettes rendues au livre du foyer", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/books/b-1");

    await page.getByRole("button", { name: "Supprimer le livre" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Supprimer le livre" });
    await expect(dialog.getByText("Supprimer « Desserts » ? Les recettes elles-mêmes ne seront pas supprimées.")).toBeVisible();
    await dialog.getByRole("button", { name: "Annuler" }).click();
    expect(row(backend, "recipe_books", "b-1")).toBeTruthy();

    await page.getByRole("button", { name: "Supprimer le livre" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();

    await expect(page).toHaveURL(/\/recipes$/);
    await expect(menu(page).getByRole("link", { name: /Desserts/ })).toHaveCount(0);
    expect(row(backend, "recipe_books", "b-1")).toBeUndefined();
    expect(row(backend, "recipes", "r-3")?.book_id).toBeNull();
    expect(row(backend, "recipes", "r-3")).toBeTruthy();
    await expect(card(page, "Tarte aux pommes")).toBeVisible();
    await context.close();
  });

  test("échec de suppression : message de l'app, le livre reste", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/books/b-1");
    await context.route("**/rest/v1/recipe_books?*", (route) =>
      route.request().method() === "DELETE" ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } }) : route.fallback(),
    );
    await page.getByRole("button", { name: "Supprimer le livre" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Impossible de supprimer le livre. Réessaie plus tard." })).toBeVisible();
    expect(row(backend, "recipe_books", "b-1")).toBeTruthy();
    await context.close();
  });

  test("ajouter des recettes à un livre : recherche, « Ajouter », « Déplacer » depuis un autre livre", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/books/b-2");
    await expect(page.getByRole("heading", { name: "Ce livre est vide" })).toBeVisible();

    await page.getByRole("button", { name: "Ajouter des recettes", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Ajouter des recettes" });
    await expect(dialog.getByText("À « Soupes »")).toBeVisible();
    await expect(dialog.getByText("Actuellement dans « Desserts »")).toBeVisible();

    await dialog.getByRole("searchbox").fill("soupe");
    await expect(dialog.getByText("Gratin dauphinois")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Ajouter, Soupe à l'oignon" }).click();
    await expect.poll(() => row(backend, "recipes", "r-2")?.book_id).toBe("b-2");

    await dialog.getByRole("searchbox").fill("tarte");
    await dialog.getByRole("button", { name: "Déplacer, Tarte aux pommes" }).click();
    await expect.poll(() => row(backend, "recipes", "r-3")?.book_id).toBe("b-2");
    await dialog.getByRole("searchbox").fill("zzz");
    await expect(dialog.getByText("Aucune recette trouvée avec ce filtre.")).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(2);
    await expect(menu(page).getByRole("link", { name: /Desserts/ })).toContainText("0");
    await context.close();
  });

  test("options d'une carte : déplacer vers un autre livre, retirer du livre", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    await page.getByRole("button", { name: "Options de la recette, Gratin dauphinois" }).click();
    const options = page.getByRole("dialog", { name: "Gratin dauphinois" });
    await expect(options.getByRole("button", { name: "Retirer du livre" })).toHaveCount(0); // pas dans un livre
    await options.getByRole("button", { name: "Déplacer vers un autre livre" }).click();

    const move = page.getByRole("dialog", { name: "Déplacer « Gratin dauphinois »" });
    await expect(move.getByText("Actuellement dans « Recettes du foyer »")).toBeVisible();
    await move.getByRole("button", { name: /Soupes/ }).click();
    await expect.poll(() => row(backend, "recipes", "r-1")?.book_id).toBe("b-2");

    await page.getByRole("button", { name: "Options de la recette, Tarte aux pommes" }).click();
    await page.getByRole("dialog", { name: "Tarte aux pommes" }).getByRole("button", { name: "Retirer du livre" }).click();
    await expect.poll(() => row(backend, "recipes", "r-3")?.book_id).toBeNull();
    await expect(menu(page).getByRole("link", { name: /Desserts/ })).toContainText("0");
    await context.close();
  });

  test("un livre créé par un membre du foyer apparaît chez l'autre au rechargement (simulation, sans RLS)", async ({ browser }) => {
    const backend = newBackend();
    const one = await open(backend, browser, "/recipes", { userId: ME });
    const two = await open(backend, browser, "/recipes", { userId: OTHER });

    await one.page.getByRole("button", { name: "Créer un livre" }).click();
    const dialog = one.page.getByRole("dialog", { name: "Nouveau livre" });
    await dialog.getByRole("textbox", { name: "Nom du livre" }).fill("Fêtes");
    await dialog.getByRole("radio", { name: "Partagé avec le foyer" }).check();
    await dialog.getByRole("button", { name: "Créer le livre" }).click();
    await expect(one.page.getByRole("heading", { level: 2, name: "Fêtes" })).toBeVisible();

    await two.page.reload();
    await expect(menu(two.page).getByRole("link", { name: /Fêtes/ })).toBeVisible();
    await one.context.close();
    await two.context.close();
  });
});

test.describe("favoris, recherche et filtres", () => {
  test("favori : cœur de la carte, écrit en base, filtre Favoris, conservé au rechargement", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    const heart = page.getByRole("button", { name: "Ajouter aux favoris, Gratin dauphinois" });
    await heart.click();
    await expect(page.getByRole("button", { name: "Retirer des favoris, Gratin dauphinois" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => row(backend, "recipes", "r-1")?.is_favorite).toBe(true);

    await page.getByRole("button", { name: "Favoris", exact: true }).click();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(2); // Gratin + Tarte (déjà favorite)

    await page.reload();
    await page.getByRole("button", { name: "Favoris", exact: true }).click();
    await expect(card(page, "Gratin dauphinois")).toBeVisible();

    await page.getByRole("button", { name: "Retirer des favoris, Gratin dauphinois" }).click();
    await expect.poll(() => row(backend, "recipes", "r-1")?.is_favorite).toBe(false);
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(1);
    await context.close();
  });

  test("favori : annulé si l'écriture échoue", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await context.route("**/rest/v1/recipes?*", (route) =>
      route.request().method() === "PATCH" ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } }) : route.fallback(),
    );
    const heart = page.getByRole("button", { name: "Ajouter aux favoris, Gratin dauphinois" });
    await heart.click();
    await expect(page.getByRole("button", { name: "Ajouter aux favoris, Gratin dauphinois" })).toHaveAttribute("aria-pressed", "false");
    expect(row(backend, "recipes", "r-1")?.is_favorite).toBe(false);
    await context.close();
  });

  test("recherche dans le livre ouvert, sans résultat, puis effacée", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser);
    const search = page.getByRole("searchbox", { name: "Rechercher une recette…" });

    await search.fill("TARTE");
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(1);
    await expect(card(page, "Tarte aux pommes")).toBeVisible();

    await search.fill("pizza");
    await expect(page.getByRole("heading", { name: "Aucune recette" })).toBeVisible();
    await expect(page.getByText("Aucune recette ne correspond à ta recherche.")).toBeVisible();

    await search.fill("");
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(3);
    await context.close();
  });

  test("filtres : difficulté, Rapide < 20 min ; la recherche se vide en changeant de livre", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser);
    const filters = page.getByRole("group", { name: "Filtres des recettes" });

    await filters.getByRole("button", { name: "Expert" }).click();
    await expect(card(page, "Tarte aux pommes")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(1);

    await filters.getByRole("button", { name: "Rapide < 20 min" }).click();
    await expect(card(page, "Soupe à l'oignon")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(1);

    await page.getByRole("searchbox").fill("soupe");
    await menu(page).getByRole("link", { name: /Desserts/ }).click();
    await expect(page.getByRole("searchbox")).toHaveValue("");
    await expect(filters.getByRole("button", { name: "Tous" })).toHaveAttribute("aria-pressed", "true");
    await context.close();
  });

  test("liste vide : invitation à ajouter la première recette", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.recipes.length = 0;
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("heading", { name: "Aucune recette" })).toBeVisible();
    await expect(page.getByText(/Ajoute ta première recette/)).toBeVisible();
    await context.close();
  });
});

test.describe("ajout au planning", () => {
  const week44 = (backend: FakeBackend) => backend.weekRow(HOUSEHOLD, 2026, 44)!.days as Week;

  test("depuis une carte : choisir un créneau de la semaine en cours écrit {recipe, recipeId}", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);

    await page.getByRole("button", { name: "Options de la recette, Gratin dauphinois" }).click();
    await page.getByRole("dialog", { name: "Gratin dauphinois" }).getByRole("button", { name: "Ajouter au planning" }).click();

    const dialog = page.getByRole("dialog", { name: "Ajouter au planning" });
    await expect(dialog.getByText("Gratin dauphinois · Semaine du 26 oct. → 1 nov.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Mercredi, Déjeuner, Libre" })).toBeVisible();
    await dialog.getByRole("button", { name: "Mercredi, Déjeuner, Libre" }).click();

    await expect(dialog).toBeHidden(); // se ferme seul après la coche
    expect(week44(backend)[2].lunch).toEqual({ recipe: "Gratin dauphinois", recipeId: "r-1" });
    await context.close();
  });

  test("un créneau déjà occupé demande confirmation avant de le remplacer", async ({ browser }) => {
    const backend = newBackend();
    const days = emptyWeek();
    days[2].dinner = { recipe: "Pizza" };
    days[4].lunch = { recipe: "Soupe à l'oignon" };
    backend.seedWeek(HOUSEHOLD, 2026, 44, days);
    const { page, context } = await open(backend, browser);

    await page.getByRole("button", { name: "Options de la recette, Soupe à l'oignon" }).click();
    await page.getByRole("dialog", { name: "Soupe à l'oignon" }).getByRole("button", { name: "Ajouter au planning" }).click();
    const planner = page.getByRole("dialog", { name: "Ajouter au planning" });

    await planner.getByRole("button", { name: "Mercredi, Dîner, Pizza" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Remplacer ce repas ?" });
    await expect(confirm.getByText("« Pizza » est déjà prévu pour Dîner · Mercredi. Le remplacer par « Soupe à l'oignon » ?")).toBeVisible();
    await confirm.getByRole("button", { name: "Annuler" }).click();
    expect(week44(backend)[2].dinner).toEqual({ recipe: "Pizza" });

    // Le même titre déjà au créneau : pas de confirmation.
    await planner.getByRole("button", { name: "Vendredi, Déjeuner, Soupe à l'oignon" }).click();
    await expect(planner).toBeHidden();
    expect(week44(backend)[4].lunch).toEqual({ recipe: "Soupe à l'oignon", recipeId: "r-2" });

    await page.getByRole("button", { name: "Options de la recette, Soupe à l'oignon" }).click();
    await page.getByRole("dialog", { name: "Soupe à l'oignon" }).getByRole("button", { name: "Ajouter au planning" }).click();
    await page.getByRole("dialog", { name: "Ajouter au planning" }).getByRole("button", { name: "Mercredi, Dîner, Pizza" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remplacer" }).click();
    await expect.poll(() => week44(backend)[2].dinner).toEqual({ recipe: "Soupe à l'oignon", recipeId: "r-2" });
    await context.close();
  });

  test("depuis la page d'une recette, les autres repas de la semaine sont conservés", async ({ browser }) => {
    const backend = newBackend();
    const days = emptyWeek();
    days[0].lunch = { recipe: "Quiche", status: "tentative" };
    backend.seedWeek(HOUSEHOLD, 2026, 44, days);
    const { page, context } = await open(backend, browser, "/recipes/r-1");

    await page.getByRole("button", { name: "Ajouter au planning" }).click();
    await page.getByRole("dialog", { name: "Ajouter au planning" }).getByRole("button", { name: "Samedi, Dîner, Libre" }).click();
    await expect.poll(() => week44(backend)[5].dinner).toEqual({ recipe: "Gratin dauphinois", recipeId: "r-1" });
    expect(week44(backend)[0].lunch).toEqual({ recipe: "Quiche", status: "tentative" });
    await context.close();
  });

  test("semaine illisible : message de l'app, aucune écriture", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    backend.failWeekReads = true;
    await page.getByRole("button", { name: "Options de la recette, Gratin dauphinois" }).click();
    await page.getByRole("dialog", { name: "Gratin dauphinois" }).getByRole("button", { name: "Ajouter au planning" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Impossible de charger le planning de la semaine. Réessaie plus tard." })).toBeVisible();
    expect(backend.writes("weekly_menus")).toHaveLength(0);
    await context.close();
  });
});

test.describe("URL d'une recette", () => {
  test("/recipes/:id : lecture complète, ouvrable directement et depuis une carte", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.recipes.find((entry) => entry.id === "r-1")!.description = "À servir chaud.";
    backend.tables.recipes.find((entry) => entry.id === "r-1")!.source_url = "https://exemple.test/gratin";
    const { page, context } = await open(backend, browser, "/recipes", { viewport: { width: 900, height: 900 } });

    await card(page, "Gratin dauphinois").getByRole("link", { name: "Gratin dauphinois" }).click();
    await expect(page).toHaveURL(/\/recipes\/r-1$/);
    await expect(page.getByRole("heading", { level: 1, name: "Gratin dauphinois" })).toBeVisible();
    await expect(page.getByText("4 pers.")).toBeVisible();
    await expect(page.getByText("45 min")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ingrédients" })).toBeVisible();
    await expect(page.getByText("800 gr")).toBeVisible();
    await expect(page.getByText("Éplucher puis cuire.")).toBeVisible();
    await expect(page.getByText("À servir chaud.")).toBeVisible();
    await expect(page.getByRole("link", { name: "https://exemple.test/gratin" })).toHaveAttribute("rel", "noopener noreferrer");

    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Gratin dauphinois" })).toBeVisible();

    await page.getByRole("link", { name: "Retour" }).click();
    await expect(page).toHaveURL(/\/recipes$/);
    await context.close();
  });

  test("le retour ramène au livre d'où l'on vient (ou au livre de la recette en accès direct)", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-3", { viewport: { width: 900, height: 900 } });
    // La cible du lien dépend du livre de la recette : attendre qu'elle soit chargée.
    await expect(page.getByRole("heading", { level: 1, name: "Tarte aux pommes" })).toBeVisible();
    await page.getByRole("link", { name: "Retour" }).click();
    await expect(page).toHaveURL(/\/recipes\/books\/b-1$/);
    await context.close();
  });

  test("ordinateur : fil d'Ariane Recettes › livre › recette et bouton Modifier (sans « Retour » ni bascule)", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-3", { viewport: { width: 1280, height: 800 } });
    await expect(page.getByRole("heading", { level: 1, name: "Tarte aux pommes" })).toBeVisible();
    const crumbs = page.getByRole("navigation", { name: "Recettes" });
    await expect(crumbs.getByRole("link", { name: "Recettes" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Modifier" })).toBeHidden();
    await page.getByRole("button", { name: "Modifier" }).click();
    await expect(page).toHaveURL(/\?mode=edit$/);
    await context.close();
  });

  test("recette inconnue ou d'un autre foyer : « Recette introuvable. »", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.recipes.push(recipe("r-x", "Secrète", { household_id: "h-9", user_id: "someone-else" }));
    const { page, context } = await open(backend, browser, "/recipes/nope");
    await expect(page.getByRole("heading", { name: "Recette introuvable." })).toBeVisible();
    await page.goto("/recipes/r-x");
    await expect(page.getByRole("heading", { name: "Recette introuvable." })).toBeVisible();
    await expect(page.getByText("Secrète")).toHaveCount(0);
    await context.close();
  });

  test("favori depuis la page, et changement de livre appliqué tout de suite", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-1");

    await page.getByRole("button", { name: "Ajouter aux favoris" }).click();
    await expect.poll(() => row(backend, "recipes", "r-1")?.is_favorite).toBe(true);

    await page.getByRole("button", { name: "Livre : Recettes du foyer" }).click();
    await page.getByRole("dialog", { name: "Choisir un livre" }).getByRole("button", { name: "Soupes" }).click();
    await expect.poll(() => row(backend, "recipes", "r-1")?.book_id).toBe("b-2");
    await expect(page.getByRole("button", { name: "Livre : Soupes" })).toBeVisible();
    await context.close();
  });

  test("un nouveau livre créé depuis le sélecteur de la recette devient son livre", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-1");
    await page.getByRole("button", { name: "Livre : Recettes du foyer" }).click();
    await page.getByRole("dialog", { name: "Choisir un livre" }).getByRole("button", { name: "Nouveau livre" }).click();
    const dialog = page.getByRole("dialog", { name: "Nouveau livre" });
    await dialog.getByRole("textbox", { name: "Nom du livre" }).fill("Dîners");
    await dialog.getByRole("button", { name: "Créer le livre" }).click();
    await expect(page.getByRole("button", { name: "Livre : Dîners" })).toBeVisible();
    const created = backend.tables.recipe_books.find((book) => book.name === "Dîners")!;
    expect(row(backend, "recipes", "r-1")?.book_id).toBe(created.id);
    await context.close();
  });
});

test.describe("modifier et supprimer une recette", () => {
  test("modifier : titre, difficulté, durée, unité (9 unités), note ; enregistré puis retour à la lecture", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-1", { viewport: { width: 900, height: 900 } });

    await page.getByRole("radio", { name: "Modifier" }).click();
    await expect(page).toHaveURL(/\?mode=edit$/);
    await expect(page.getByRole("heading", { level: 1, name: "Modifier la recette" })).toBeVisible();

    await page.getByRole("textbox", { name: "Titre" }).fill("Gratin du dimanche");
    await page.getByRole("radio", { name: "Moyen" }).check();
    await page.getByLabel("Durée", { exact: true }).selectOption({ label: "1 h 30 min" });
    await page.getByRole("textbox", { name: "Note" }).fill("Plat de fête.");

    await page.getByRole("radio", { name: "Ingrédients" }).check();
    const units = page.getByLabel("Unité");
    await expect(units.locator("option")).toHaveText(["pièce", "unité", "gr", "kg", "ml", "l", "càs", "càc", "pincée"]);
    await units.selectOption("pincée");
    await page.getByRole("button", { name: "+ Ajouter un ingrédient" }).click();
    await page.getByRole("textbox", { name: "Nom", exact: true }).last().fill("Sel");
    await page.getByRole("textbox", { name: "Quantité" }).last().fill("1");
    await page.getByLabel("Unité").last().selectOption("càc");

    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Gratin du dimanche" })).toBeVisible();
    await expect(page).toHaveURL(/\/recipes\/r-1$/);

    expect(row(backend, "recipes", "r-1")).toMatchObject({
      title: "Gratin du dimanche",
      difficulty: "Moyen",
      duration: "1 h 30 min",
      description: "Plat de fête.",
    });
    expect(row(backend, "recipes", "r-1")?.ingredients).toMatchObject([
      { name: "Pommes de terre", quantity: "800", unit: "pincée" },
      { name: "Sel", quantity: "1", unit: "càc" },
    ]);
    await expect(page.getByText("800 pincée")).toBeVisible();
    await expect(page.getByText("1 càc")).toBeVisible();
    await context.close();
  });

  test("enregistrement impossible tant qu'il manque quelque chose : la barre dit quoi", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser, "/recipes/r-1?mode=edit");
    await page.getByRole("textbox", { name: "Titre" }).fill("");
    await expect(page.getByText("Pour enregistrer, ajoute un titre.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Enregistrer" })).toBeDisabled();
    await context.close();
  });

  test("échec d'enregistrement : message de l'app, modifications conservées", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-1?mode=edit");
    await context.route("**/rest/v1/recipes?*", (route) =>
      route.request().method() === "PATCH" ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } }) : route.fallback(),
    );
    await page.getByRole("textbox", { name: "Titre" }).fill("Autre titre");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Impossible de mettre à jour la recette. Réessaie plus tard." })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Titre" })).toHaveValue("Autre titre");
    expect(row(backend, "recipes", "r-1")?.title).toBe("Gratin dauphinois");
    await context.close();
  });

  test("quitter avec des modifications non enregistrées demande confirmation", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-1?mode=edit", { viewport: { width: 900, height: 900 } });
    await page.getByRole("textbox", { name: "Titre" }).fill("Brouillon");

    await page.getByRole("radio", { name: "Afficher" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Quitter sans enregistrer ?" });
    await expect(confirm.getByText("Tes modifications ne sont pas enregistrées.")).toBeVisible();
    await confirm.getByRole("button", { name: "Continuer la modification" }).click();
    await expect(page.getByRole("textbox", { name: "Titre" })).toHaveValue("Brouillon");

    await page.getByRole("link", { name: "Retour" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Quitter" }).click();
    await expect(page).toHaveURL(/\/recipes$/);
    expect(row(backend, "recipes", "r-1")?.title).toBe("Gratin dauphinois");
    await context.close();
  });

  test("changer le livre en modification s'applique tout de suite", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-1?mode=edit");
    await page.getByRole("button", { name: "Livre : Recettes du foyer" }).click();
    await page.getByRole("dialog", { name: "Choisir un livre" }).getByRole("button", { name: "Desserts" }).click();
    await expect.poll(() => row(backend, "recipes", "r-1")?.book_id).toBe("b-1");
    await context.close();
  });

  test("supprimer : zone sensible, confirmation, recette retirée", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-2?mode=edit");

    await expect(page.getByText("Zone sensible")).toBeVisible();
    await page.getByRole("button", { name: "Supprimer la recette" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Supprimer cette recette ?" });
    await expect(confirm.getByText("Cette action est définitive.")).toBeVisible();
    await confirm.getByRole("button", { name: "Annuler" }).click();
    expect(row(backend, "recipes", "r-2")).toBeTruthy();

    await page.getByRole("button", { name: "Supprimer la recette" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page).toHaveURL(/\/recipes$/);
    expect(row(backend, "recipes", "r-2")).toBeUndefined();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(2);
    await context.close();
  });

  test("suppression via recipe-media (jeton de l'utilisateur) : la recette part, ses photos non utilisées aussi", async ({ browser }) => {
    const backend = newBackend();
    const photo = "https://example.supabase.co/storage/v1/object/public/media/recipes/u/a.jpg";
    const shared = "https://example.supabase.co/storage/v1/object/public/media/recipes/u/b.jpg";
    const r2 = row(backend, "recipes", "r-2")!;
    r2.image_urls = [photo, shared];
    r2.cover_image_url = photo;
    row(backend, "recipes", "r-1")!.image_urls = [shared];
    const { page, context } = await open(backend, browser, "/recipes/r-2?mode=edit");
    await page.getByRole("button", { name: "Supprimer la recette" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page).toHaveURL(/\/recipes$/);
    expect(backend.functionCalls.filter((call) => call.name === "recipe-media")).toEqual([
      expect.objectContaining({ method: "POST", authorized: true, body: { action: "deleteRecipe", recipeId: "r-2" } }),
    ]);
    expect(row(backend, "recipes", "r-2")).toBeUndefined();
    expect(backend.removedMedia).toEqual([photo]);
    await context.close();
  });

  test("recipe-media non déployée (404) : repli sur la suppression directe de la ligne", async ({ browser }) => {
    const backend = newBackend();
    backend.recipeMediaMode = "missing";
    const { page, context } = await open(backend, browser, "/recipes/r-2?mode=edit");
    await page.getByRole("button", { name: "Supprimer la recette" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page).toHaveURL(/\/recipes$/);
    expect(backend.functionCalls.map((call) => call.name)).toEqual(["recipe-media"]);
    expect(row(backend, "recipes", "r-2")).toBeUndefined();
    await context.close();
  });

  test("échec de recipe-media (500) : message de l'app, la recette reste", async ({ browser }) => {
    const backend = newBackend();
    backend.recipeMediaMode = "fail";
    const { page, context } = await open(backend, browser, "/recipes/r-2?mode=edit");
    await page.getByRole("button", { name: "Supprimer la recette" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Impossible de supprimer la recette. Réessaie plus tard." })).toBeVisible();
    expect(row(backend, "recipes", "r-2")).toBeTruthy();
    await context.close();
  });

  test("échec de suppression en repli 404 : message de l'app, la recette reste", async ({ browser }) => {
    const backend = newBackend();
    backend.recipeMediaMode = "missing";
    const { page, context } = await open(backend, browser, "/recipes/r-2?mode=edit");
    await context.route("**/rest/v1/recipes?*", (route) =>
      route.request().method() === "DELETE" ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } }) : route.fallback(),
    );
    await page.getByRole("button", { name: "Supprimer la recette" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Impossible de supprimer la recette. Réessaie plus tard." })).toBeVisible();
    expect(row(backend, "recipes", "r-2")).toBeTruthy();
    await context.close();
  });
});

test.describe("photo de recette", () => {
  // PNG 1×1 : la page le convertit en JPEG (canvas) avant l'envoi, comme l'app.
  const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );

  const pickPhoto = async (page: Page) => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "+ Ajouter" }).click(),
    ]);
    await chooser.setFiles({ name: "plat.png", mimeType: "image/png", buffer: PNG });
  };

  test("envoi en JPEG dans media/recipes/<utilisateur>/, couverture, retrait", async ({ browser }) => {
    const backend = newBackend();
    // Horloge réelle : le nom du fichier envoyé contient l'heure en millisecondes.
    const { page, context } = await open(backend, browser, "/recipes/r-1?mode=edit", { frozenClock: false });

    await expect(page.getByText("Aucune photo ajoutée.")).toBeVisible();
    await pickPhoto(page);
    await expect(page.getByRole("button", { name: "Couverture" })).toBeVisible();

    expect(backend.uploads).toHaveLength(1);
    expect(backend.uploads[0].path).toMatch(new RegExp(`^media/recipes/${ME}/recipe-\\d+\\.jpg$`));
    expect(backend.uploads[0].contentType).toBe("image/jpeg");

    await pickPhoto(page);
    await expect(page.getByRole("button", { name: "Définir" })).toBeVisible();
    await page.getByRole("button", { name: "Définir" }).click();
    await expect(page.getByRole("button", { name: "Couverture" })).toBeVisible();

    await page.getByRole("button", { name: "Retirer", exact: true }).first().click();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Gratin dauphinois" })).toBeVisible();

    const saved = row(backend, "recipes", "r-1")!;
    expect(saved.image_urls).toHaveLength(1);
    expect(saved.cover_image_url).toBe(saved.image_urls[0]);
    expect(saved.image_urls[0]).toContain("/storage/v1/object/public/media/recipes/");
    await context.close();
  });

  test("bucket introuvable ou échec d'envoi : messages de l'app", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/r-1?mode=edit");

    backend.failNextUpload = "bucket";
    await pickPhoto(page);
    await expect(page.getByRole("alert").filter({ hasText: "Photo impossible pour le moment" })).toBeVisible();
    await expect(page.getByRole("alert")).toContainText("Impossible d'envoyer cette photo pour le moment. Réessaie plus tard.");

    backend.failNextUpload = true;
    await pickPhoto(page);
    await expect(page.getByRole("alert").filter({ hasText: "Impossible d'ajouter cette photo." })).toBeVisible();
    expect(backend.uploads).toHaveLength(0);
    await context.close();
  });
});

test.describe("ajouter une recette", () => {
  const chooseSource = (page: Page, name: string) => page.getByRole("radio", { name: new RegExp(`^${name}`) }).check();
  const next = (page: Page) => page.getByRole("button", { name: "Continuer" });

  const JSON_LD = `<html><head><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: "Quiche lorraine",
    recipeYield: "6",
    totalTime: "PT50M",
    recipeIngredient: ["200 g de farine", "4 oeufs"],
    recipeInstructions: [{ "@type": "HowToStep", text: "Étaler la pâte." }, { "@type": "HowToStep", text: "Cuire 35 minutes." }],
  })}</script></head><body></body></html>`;

  test("trois sources seulement : Lien web, Copier-coller, Manuel (ni photo, ni recherche)", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser, "/recipes/new");
    await expect(page.getByRole("heading", { level: 1, name: "Ajouter une recette" })).toBeVisible();
    await expect(page.getByText("Étape 1 sur 3 · Source")).toBeVisible();
    await expect(page.getByRole("radio")).toHaveCount(3);
    for (const name of ["Lien web", "Copier-coller", "Manuel"]) {
      await expect(page.getByRole("radio", { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    await expect(page.getByText(/Photo|Marmiton|Explorer|Recherche/)).toHaveCount(0);
    await context.close();
  });

  test("Manuel : saisie guidée, enregistrement dans le livre choisi", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/new?book=b-1");

    await chooseSource(page, "Manuel");
    await expect(page.getByText("La prochaine étape te propose une saisie guidée complète.")).toBeVisible();
    await next(page).click();

    await expect(page.getByText("Étape 2 sur 3 · Vérification")).toBeVisible();
    await expect(page.getByText("Saisie manuelle : complète les champs, puis continue.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Livre : Desserts" })).toBeVisible();
    await expect(page.getByText("Pour continuer, ajoute un titre, un ingrédient, une étape.")).toBeVisible();
    await expect(next(page)).toBeDisabled();

    await page.getByRole("textbox", { name: "Titre" }).fill("Mousse au chocolat");
    await page.getByRole("radio", { name: "Ingrédients" }).check();
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Chocolat");
    await page.getByRole("textbox", { name: "Quantité" }).fill("200");
    await page.getByLabel("Unité").selectOption("gr");
    await page.getByRole("radio", { name: "Étapes" }).check();
    await page.getByRole("textbox", { name: "Description" }).fill("Fondre le chocolat.");
    await next(page).click();

    await expect(page.getByText("Étape 3 sur 3 · Aperçu")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "Mousse au chocolat" })).toBeVisible();
    await expect(page.getByText("200 gr Chocolat")).toBeVisible();
    await page.getByRole("button", { name: "Enregistrer dans ce livre" }).click();

    await expect(page).toHaveURL(/\/recipes\/books\/b-1$/);
    await expect(card(page, "Mousse au chocolat")).toBeVisible();
    const saved = backend.tables.recipes.find((entry) => entry.title === "Mousse au chocolat")!;
    expect(saved).toMatchObject({
      user_id: ME,
      household_id: HOUSEHOLD,
      book_id: "b-1",
      servings: 2,
      difficulty: "Facile",
      is_favorite: false,
    });
    expect(saved.ingredients).toMatchObject([{ name: "Chocolat", quantity: "200", unit: "gr" }]);
    expect(saved.steps).toMatchObject([{ order: 1, text: "Fondre le chocolat." }]);
    await context.close();
  });

  test("Manuel dans le livre du foyer : ouvre la recette créée", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/new");
    await next(page).click();
    await page.getByRole("textbox", { name: "Titre" }).fill("Salade");
    await page.getByRole("radio", { name: "Ingrédients" }).check();
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Laitue");
    await page.getByRole("radio", { name: "Étapes" }).check();
    await page.getByRole("textbox", { name: "Description" }).fill("Laver.");
    await next(page).click();
    await page.getByRole("button", { name: "Enregistrer la recette" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Salade" })).toBeVisible();
    await expect(page).toHaveURL(/\/recipes\/recipes-\d+$/);
    expect(backend.tables.recipes.find((entry) => entry.title === "Salade")?.book_id).toBeNull();
    await context.close();
  });

  test("Lien web : lu par l'edge function recipe-html, champs pré-remplis, message traduit", async ({ browser }) => {
    const backend = newBackend();
    backend.recipeHtml = () => JSON_LD;
    const { page, context } = await open(backend, browser, "/recipes/new");
    const direct: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith("https://exemple.test")) direct.push(request.url());
    });

    await chooseSource(page, "Lien web");
    await page.getByRole("textbox", { name: "Lien web" }).fill("https://exemple.test/quiche");
    await next(page).click();

    await expect(page.getByRole("textbox", { name: "Titre" })).toHaveValue("Quiche lorraine");
    await expect(page.getByLabel("Durée", { exact: true })).toHaveValue("50");
    await expect(page.getByRole("textbox", { name: "Nombre de personnes" })).toHaveValue("6");
    await expect(page.getByRole("textbox", { name: "Lien source" })).toHaveValue("https://exemple.test/quiche");
    await expect(page.getByText("Recette récupérée depuis la page : vérifie et ajuste si besoin.")).toBeVisible();
    expect(backend.recipeHtmlCalls).toEqual(["https://exemple.test/quiche"]);
    expect(direct).toEqual([]); // jamais de lecture directe de la page (CORS)

    await page.getByRole("radio", { name: "Ingrédients" }).check();
    await expect(page.getByRole("textbox", { name: "Nom", exact: true }).first()).toHaveValue("farine");
    await page.getByRole("radio", { name: "Étapes" }).check();
    await expect(page.getByRole("textbox", { name: "Description" }).first()).toHaveValue("Étaler la pâte.");
    await next(page).click();
    await page.getByRole("button", { name: "Enregistrer la recette" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Quiche lorraine" })).toBeVisible();
    expect(backend.tables.recipes.find((entry) => entry.title === "Quiche lorraine")?.source_url).toBe("https://exemple.test/quiche");
    await context.close();
  });

  test("Lien web illisible : pas de repli direct, message de l'app, saisie à la main possible", async ({ browser }) => {
    const backend = newBackend();
    backend.recipeHtml = () => null;
    const { page, context } = await open(backend, browser, "/recipes/new");
    const direct: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith("https://exemple.test")) direct.push(request.url());
    });

    await chooseSource(page, "Lien web");
    await page.getByRole("textbox", { name: "Lien web" }).fill("https://exemple.test/recettes/soupe-de-potiron");
    await expect(next(page)).toBeEnabled();
    await next(page).click();

    await expect(page.getByText("On n'a pas pu lire toute la page : complète les champs manquants.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Titre" })).toHaveValue("Soupe De Potiron");
    expect(direct).toEqual([]);

    // « Réessayer » relance la lecture.
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect.poll(() => backend.recipeHtmlCalls.length).toBe(2);
    await context.close();
  });

  test("Lien web sans lien : on ne peut pas continuer", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser, "/recipes/new");
    await chooseSource(page, "Lien web");
    await expect(next(page)).toBeDisabled();
    await expect(page.getByText("Ajoute un lien ou un texte pour continuer.")).toBeVisible();
    await context.close();
  });

  test("Copier-coller : texte analysé, message traduit ; texte vide : message de l'app", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/new");

    await chooseSource(page, "Copier-coller");
    await page.getByRole("textbox", { name: "Copier-coller" }).fill("Gratin de courgettes\nPour 3 personnes\n- 500 g de courgettes\n- 2 oeufs");
    await next(page).click();

    await expect(page.getByText("Recette pré-remplie : vérifie les ingrédients et les étapes.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Titre" })).toHaveValue("Gratin de courgettes");
    await expect(page.getByRole("textbox", { name: "Nombre de personnes" })).toHaveValue("3");
    await page.getByRole("radio", { name: "Ingrédients" }).check();
    const values = (selector: string) => page.locator(selector).evaluateAll((nodes) => nodes.map((node) => (node as HTMLInputElement).value));
    await expect.poll(() => values('input[inputmode="decimal"]')).toContain("500");
    await expect.poll(() => values("select")).toContain("gr");
    expect(backend.recipeHtmlCalls).toEqual([]);
    await context.close();
  });

  test("brouillon : conservé dans le navigateur, repris à la réouverture, supprimé à l'enregistrement", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/new");
    await next(page).click();
    await page.getByRole("textbox", { name: "Titre" }).fill("Brouillon de flan");
    await expect.poll(() => page.evaluate(() => localStorage.getItem(`recipe-add-flow:h-1`))).toContain("Brouillon de flan");

    await page.goto("/recipes/new");
    await next(page).click();
    await expect(page.getByRole("textbox", { name: "Titre" })).toHaveValue("Brouillon de flan");

    await page.getByRole("radio", { name: "Ingrédients" }).check();
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Lait");
    await page.getByRole("radio", { name: "Étapes" }).check();
    await page.getByRole("textbox", { name: "Description" }).fill("Mélanger.");
    await next(page).click();
    await expect(page.getByText(/Brouillon enregistré automatiquement/)).toBeVisible();
    await page.getByRole("button", { name: "Enregistrer la recette" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Brouillon de flan" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("recipe-add-flow:h-1"))).toBeNull();
    await context.close();
  });

  test("créer un livre depuis l'assistant le choisit comme livre de destination", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/new");
    await next(page).click();
    await page.getByRole("button", { name: "Livre : Recettes du foyer" }).click();
    await page.getByRole("dialog", { name: "Choisir un livre" }).getByRole("button", { name: "Nouveau livre" }).click();
    const dialog = page.getByRole("dialog", { name: "Nouveau livre" });
    await dialog.getByRole("textbox", { name: "Nom du livre" }).fill("Tartes");
    await dialog.getByRole("button", { name: "Créer le livre" }).click();
    await expect(page.getByRole("button", { name: "Livre : Tartes" })).toBeVisible();
    await context.close();
  });

  test("échec d'enregistrement : message de l'app, on reste sur l'aperçu", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes/new");
    await next(page).click();
    await page.getByRole("textbox", { name: "Titre" }).fill("Raté");
    await page.getByRole("radio", { name: "Ingrédients" }).check();
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Sel");
    await page.getByRole("radio", { name: "Étapes" }).check();
    await page.getByRole("textbox", { name: "Description" }).fill("Saler.");
    await next(page).click();
    await context.route("**/rest/v1/recipes*", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } }) : route.fallback(),
    );
    await page.getByRole("button", { name: "Enregistrer la recette" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Impossible d'enregistrer la recette. Réessaie plus tard." })).toBeVisible();
    await expect(page.getByText("Étape 3 sur 3 · Aperçu")).toBeVisible();
    await context.close();
  });

  test("« Nouvelle recette » depuis un livre ouvre l'assistant sur ce livre", async ({ browser }) => {
    const { page, context } = await open(newBackend(), browser, "/recipes/books/b-2");
    await page.getByRole("button", { name: "Nouvelle recette" }).click();
    await expect(page).toHaveURL(/\/recipes\/new\?book=b-2$/);
    await next(page).click();
    await expect(page.getByRole("button", { name: "Livre : Soupes" })).toBeVisible();
    await context.close();
  });
});

test.describe("langue et écran étroit", () => {
  test("en anglais : libellés de l'app, difficulté et unités traduites", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes", { locale: "en-US" });
    await expect(page.getByRole("heading", { level: 1, name: "Cookbooks" })).toBeVisible();
    await expect(page.getByText("Household recipes").first()).toBeVisible();
    await expect(card(page, "Tarte aux pommes").getByText("Expert")).toBeVisible();
    await expect(card(page, "Gratin dauphinois").getByText("Easy")).toBeVisible();

    await page.goto("/recipes/r-1?mode=edit");
    await page.getByRole("radio", { name: "Ingredients" }).check();
    const units = page.getByLabel("Unit");
    await expect(units.locator("option")).toHaveText(["piece", "unit", "g", "kg", "ml", "L", "tbsp", "tsp", "pinch"]);
    await context.close();
  });

  test("mobile (375 px) : pas de défilement horizontal, livres en bande au-dessus de la grille", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes", { viewport: { width: 375, height: 800 } });
    await expect(card(page, "Gratin dauphinois")).toBeVisible();
    for (const path of ["/recipes", "/recipes/books/b-1", "/recipes/r-1", "/recipes/r-1?mode=edit", "/recipes/new"]) {
      await page.goto(path);
      await expect(page.getByRole("main")).toBeVisible();
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    await context.close();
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
      // Aucune exception : le libellé du bouton principal est en « grand texte » (19 px gras).
      return result.violations.map(
        (v: { id: string; nodes: { target: unknown[] }[] }) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
      );
    });
  };

  test("livres, feuilles et boîtes de dialogue sans violation", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.recipes[0].image_urls = ["https://example.supabase.co/storage/v1/object/public/media/recipes/a.jpg"];
    backend.tables.recipes[0].cover_image_url = backend.tables.recipes[0].image_urls[0];
    const { page, context } = await open(backend, browser);
    await expect(card(page, "Gratin dauphinois")).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: "Créer un livre" }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Options de la recette, Gratin dauphinois" }).click();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("dialog").getByRole("button", { name: "Ajouter au planning" }).click();
    await expect(page.getByRole("button", { name: "Mercredi, Déjeuner, Libre" })).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await menu(page).getByRole("link", { name: /Desserts/ }).click();
    await page.getByRole("button", { name: "Modifier le nom du livre" }).click();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("button", { name: "Annuler" }).click();
    await page.getByRole("button", { name: "Ajouter des recettes au livre" }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Supprimer le livre" }).click();
    expect(await scan(page)).toEqual([]);

    await page.keyboard.press("Escape");
    await menu(page).getByRole("link", { name: /Soupes/ }).click();
    expect(await scan(page)).toEqual([]); // livre vide
    await context.close();
  });

  test("page d'une recette (lecture, modification, 3 onglets), introuvable", async ({ browser }) => {
    const backend = newBackend();
    const first = backend.tables.recipes[0];
    first.image_urls = ["https://example.supabase.co/storage/v1/object/public/media/recipes/a.jpg", "https://example.supabase.co/storage/v1/object/public/media/recipes/b.jpg"];
    first.cover_image_url = first.image_urls[0];
    first.description = "À servir chaud.";
    first.source_url = "https://exemple.test/gratin";
    const { page, context } = await open(backend, browser, "/recipes/r-1");
    await expect(page.getByRole("heading", { level: 1, name: "Gratin dauphinois" })).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: "Modifier" }).click(); // ordinateur : bouton, pas de bascule
    await expect(page.getByRole("heading", { level: 1, name: "Modifier la recette" })).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("radio", { name: "Ingrédients" }).check();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("radio", { name: "Étapes" }).check();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("radio", { name: "Infos" }).check();
    await page.getByRole("textbox", { name: "Titre" }).fill("x");
    await page.getByRole("radio", { name: "Afficher" }).click();
    expect(await scan(page)).toEqual([]); // confirmation d'abandon
    await page.getByRole("alertdialog").getByRole("button", { name: "Quitter" }).click();

    await page.goto("/recipes/nope");
    await expect(page.getByRole("heading", { name: "Recette introuvable." })).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });

  test("assistant d'ajout : les trois étapes", async ({ browser }) => {
    const backend = newBackend();
    backend.recipeHtml = () => null;
    const { page, context } = await open(backend, browser, "/recipes/new");
    await expect(page.getByRole("heading", { level: 1, name: "Ajouter une recette" })).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("radio", { name: /^Copier-coller/ }).check();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("textbox", { name: "Copier-coller" }).fill("Soupe\n- 1 poireau");
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText(/Recette pré-remplie/)).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("radio", { name: "Étapes" }).check();
    await page.getByRole("textbox", { name: "Description" }).first().fill("Cuire.");
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText("Étape 3 sur 3 · Aperçu")).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });

  test("en anglais et sur mobile : livres et recette sans violation", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, "/recipes", { locale: "en-US", viewport: { width: 375, height: 800 } });
    await expect(card(page, "Gratin dauphinois")).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.goto("/recipes/r-1");
    await expect(page.getByRole("heading", { level: 1, name: "Gratin dauphinois" })).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });
});
