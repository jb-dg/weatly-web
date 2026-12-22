import { createRequire } from "node:module";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { FakeBackend } from "./helpers/fakeSupabase";

// Courses (lot 8) contre un Supabase SIMULÉ (e2e/helpers/fakeSupabase.ts) :
// ajout (rayon deviné ou choisi), cocher, supprimer, vider les cochés, ajout
// des ingrédients d'une recette, génération depuis la semaine (par recipeId,
// sans filtre sur le mois), temps réel (autre membre, même compte dans un autre
// navigateur, rattrapage), erreurs, anglais, mobile, axe-core. Rien ne touche un
// vrai Supabase : RLS et publication Realtime réelles ne sont PAS testées ici.

const require = createRequire(import.meta.url);

const HOUSEHOLD = "h-1";
const ME = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
// « Aujourd'hui » : mercredi 28 octobre 2026 (semaine ISO 44, du 26/10 au 01/11).
const NOW = new Date("2026-10-28T10:00:00");

type Row = Record<string, any>;
type Meal = { recipe: string; recipeId?: string; status?: string };
type Week = Array<{ day: string; lunch: Meal; dinner: Meal }>;

const emptyWeek = (): Week =>
  ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((day) => ({
    day,
    lunch: { recipe: "" },
    dinner: { recipe: "" },
  }));

const recipe = (id: string, title: string, ingredients: Array<[string, string, string]>): Row => ({
  id,
  household_id: HOUSEHOLD,
  user_id: ME,
  title,
  duration: "45 min",
  difficulty: "Facile",
  servings: 4,
  description: "",
  ingredients: ingredients.map(([name, quantity, unit], index) => ({ id: `${id}-i${index}`, name, quantity, unit })),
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
  backend.tables.recipes.push(
    recipe("r-1", "Gratin dauphinois", [
      ["Pommes de terre", "800", "gr"],
      ["Crème", "20", "ml"],
      ["Oignon", "1", "pièce"],
    ]),
    recipe("r-2", "Soupe à l'oignon", [
      ["Oignon", "3", "pièce"],
      ["Fromage râpé", "100", "gr"],
      ["Pain", "4", "pièce"],
    ]),
    recipe("r-3", "Salade verte", [
      ["Salade", "", "unité"],
      ["Citron", "", "unité"],
    ]),
    recipe("r-4", "Recette vide", []),
  );
  return backend;
};

const open = async (
  backend: FakeBackend,
  browser: Browser,
  {
    userId = ME,
    locale = "fr-FR",
    viewport,
    now = NOW,
  }: { userId?: string; locale?: string; viewport?: { width: number; height: number }; now?: Date } = {},
) => {
  const context = await browser.newContext({ locale, viewport });
  await context.clock.setFixedTime(now);
  await backend.install(context, userId);
  const page = await context.newPage();
  await page.goto("/shopping-list");
  await expect(page.getByRole("heading", { level: 1, name: locale.startsWith("en") ? "Shopping" : "Courses" })).toBeVisible();
  return { context, page };
};

const item = (id: string, name: string, extra: Row = {}): Row => ({
  id,
  household_id: HOUSEHOLD,
  user_id: ME,
  name,
  source: "manual",
  ...extra,
});

const toast = (page: Page) => page.locator(".sl-toast").first();
const errorToast = (page: Page) => page.locator(".sl-toast--error");
const nameBox = (page: Page) => page.getByRole("textbox", { name: "Ajouter un article…" });
const group = (page: Page, label: string) => page.getByRole("region", { name: new RegExp(`^${label} · \\d+$`) });
const names = (backend: FakeBackend) => backend.shoppingRows().map((row) => row.name);
const rowOf = (backend: FakeBackend, name: string) => backend.shoppingRows().find((row) => row.name === name);

const add = async (page: Page, name: string, quantity = "", unit = "") => {
  await nameBox(page).fill(name);
  if (quantity) await page.getByRole("textbox", { name: "Quantité" }).fill(quantity);
  if (unit) await page.getByRole("textbox", { name: "Unité" }).fill(unit);
  await page.getByRole("button", { name: "Ajouter l'article" }).click();
};

test.describe("liste et ajout", () => {
  test("liste vide : message de l'app, aucune écriture", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("heading", { name: "Aucun article pour l'instant" })).toBeVisible();
    await expect(page.getByText("Ta liste est vide pour le moment.")).toBeVisible();
    expect(backend.writes("shopping_list_items")).toHaveLength(0);
    await context.close();
  });

  test("ajout manuel : la ligne est rangée dans le rayon deviné, avec quantité et unité, et écrite comme l'app", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await add(page, "Tomates", "2", "kg");
    await expect(group(page, "Fruits & légumes")).toContainText("Tomates");
    await expect(group(page, "Fruits & légumes").getByText("2 kg")).toBeVisible();
    await expect(page.getByText("1 article · 0 coché")).toBeVisible();
    // Saisie vidée et focus rendu au champ nom pour enchaîner.
    await expect(nameBox(page)).toHaveValue("");
    await expect(nameBox(page)).toBeFocused();
    expect(rowOf(backend, "Tomates")).toMatchObject({
      household_id: HOUSEHOLD,
      user_id: ME,
      quantity: "2",
      unit: "kg",
      source: "manual",
      category: "Fruits & légumes",
      is_checked: false,
    });
    await context.close();
  });

  test("Entrée dans un champ ajoute l'article ; un nom vide n'ajoute rien", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("button", { name: "Ajouter l'article" })).toBeDisabled();
    await nameBox(page).fill("   ");
    await nameBox(page).press("Enter");
    expect(backend.writes("shopping_list_items")).toHaveLength(0);
    await nameBox(page).fill("Farine");
    await nameBox(page).press("Enter");
    await expect(group(page, "Épicerie")).toContainText("Farine");
    expect(rowOf(backend, "Farine")).toMatchObject({ quantity: null, unit: null });
    await context.close();
  });

  test("les rayons sont proposés dès qu'un nom est saisi : celui deviné est choisi, un choix explicite est conservé", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("group", { name: "Rayon" })).toHaveCount(0);
    await nameBox(page).fill("Lait");
    const chips = page.getByRole("group", { name: "Rayon" });
    await expect(chips.getByRole("button", { name: "Frais" })).toHaveAttribute("aria-pressed", "true");
    await chips.getByRole("button", { name: "Boissons" }).click();
    await nameBox(page).fill("Lait d'amande");
    await expect(chips.getByRole("button", { name: "Boissons" })).toHaveAttribute("aria-pressed", "true");
    await expect(chips.getByRole("button", { name: "Frais" })).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "Ajouter l'article" }).click();
    await expect.poll(() => rowOf(backend, "Lait d'amande")?.category).toBe("Boissons");
    await expect(group(page, "Boissons")).toContainText("Lait d'amande");
    // Le choix est oublié après l'ajout : l'article suivant redevient deviné.
    await nameBox(page).fill("Pâtes");
    await expect(page.getByRole("group", { name: "Rayon" }).getByRole("button", { name: "Épicerie" })).toHaveAttribute("aria-pressed", "true");
    await context.close();
  });

  test("même rayon que dans l'app pour les articles de ses tests (FR)", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    const expected: Array<[string, string]> = [
      ["Tomates", "Fruits & légumes"],
      ["Petits pois surgelés", "Surgelés"],
      ["Œufs", "Frais"],
      ["Choux de Bruxelles", "Fruits & légumes"],
      ["Eau gazeuse", "Boissons"],
      ["Pâtes", "Épicerie"],
      ["Gâteau au chocolat", "Épicerie"],
      ["Vinaigre de vin", "Épicerie"],
      ["Beurre de cacahuète", "Épicerie"],
      ["cocktail", "Autres"],
    ];
    for (const [name] of expected) {
      await add(page, name);
      await expect(page.getByText(name, { exact: true })).toBeVisible();
    }
    for (const [name, category] of expected) {
      expect(rowOf(backend, name)?.category, name).toBe(category);
    }
    await context.close();
  });

  test("anglais : mots-clés EN, libellés EN, l'identifiant stocké reste le nom français", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser, { locale: "en-US" });
    for (const name of ["peanut butter", "chicken breast", "frozen peas", "paper towels"]) {
      await page.getByRole("textbox", { name: "Add an item…" }).fill(name);
      await page.getByRole("button", { name: "Add item" }).click();
      await expect(page.getByText(name, { exact: true })).toBeVisible();
    }
    expect(rowOf(backend, "peanut butter")?.category).toBe("Épicerie");
    expect(rowOf(backend, "chicken breast")?.category).toBe("Frais");
    expect(rowOf(backend, "frozen peas")?.category).toBe("Surgelés");
    expect(rowOf(backend, "paper towels")?.category).toBe("Autres");
    await expect(page.getByRole("region", { name: /^Pantry · 1$/ })).toContainText("peanut butter");
    await expect(page.getByRole("region", { name: /^Fridge · 1$/ })).toContainText("chicken breast");
    await expect(page.getByRole("region", { name: /^Frozen · 1$/ })).toBeVisible();
    await expect(page.getByRole("region", { name: /^Other · 1$/ })).toBeVisible();
    await context.close();
  });

  test("les lignes sans rayon (anciennes ou écrites par autre chose) sont rangées d'après leur nom ; un rayon enregistré prime", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(
      item("s-1", "Lait", { category: null, created_at: "2026-10-01T10:00:01Z" }),
      item("s-2", "Lait", { category: "Boissons", created_at: "2026-10-01T10:00:02Z" }),
      item("s-3", "Truc", { category: "Rayon disparu", created_at: "2026-10-01T10:00:03Z" }),
    );
    const { page, context } = await open(backend, browser);
    await expect(group(page, "Frais")).toContainText("Lait");
    await expect(group(page, "Boissons")).toContainText("Lait");
    await expect(group(page, "Autres")).toContainText("Truc");
    // L'ordre des rayons suit CATEGORY_ORDER (Frais avant Boissons avant Autres).
    const headings = await page.getByRole("heading", { level: 2 }).allTextContents();
    expect(headings).toEqual(["Frais · 1", "Boissons · 1", "Autres · 1"]);
    await context.close();
  });
});

test.describe("cocher, supprimer, vider", () => {
  const seeded = () => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(
      item("s-1", "Tomates", { category: "Fruits & légumes", created_at: "2026-10-01T10:00:01Z" }),
      item("s-2", "Lait", { category: "Frais", created_at: "2026-10-01T10:00:02Z" }),
      item("s-3", "Carottes", { category: "Fruits & légumes", created_at: "2026-10-01T10:00:03Z" }),
    );
    return backend;
  };

  test("cocher puis décocher : écrit is_checked, passe en bas du rayon, compteur à jour", async ({ browser }) => {
    const backend = seeded();
    const { page, context } = await open(backend, browser);
    const tomates = page.getByRole("checkbox", { name: "Cocher Tomates" });
    await expect(tomates).toHaveAttribute("aria-checked", "false");
    await tomates.click();
    await expect(tomates).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("3 articles · 1 coché")).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "1 article coché sur 3");
    await expect.poll(() => rowOf(backend, "Tomates")?.is_checked).toBe(true);
    // Dans le rayon, le coché passe après le non coché.
    const produce = group(page, "Fruits & légumes");
    await expect(produce.getByRole("listitem")).toHaveText([/Carottes/, /Tomates/]);
    await expect(page.getByRole("button", { name: "Vider les articles cochés" })).toBeVisible();
    await tomates.click();
    await expect(tomates).toHaveAttribute("aria-checked", "false");
    await expect.poll(() => rowOf(backend, "Tomates")?.is_checked).toBe(false);
    await expect(page.getByRole("button", { name: "Vider les articles cochés" })).toHaveCount(0);
    await context.close();
  });

  test("la case se coche au clavier (Espace)", async ({ browser }) => {
    const backend = seeded();
    const { page, context } = await open(backend, browser);
    const lait = page.getByRole("checkbox", { name: "Cocher Lait" });
    await lait.focus();
    await page.keyboard.press("Space");
    await expect(lait).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => rowOf(backend, "Lait")?.is_checked).toBe(true);
    await context.close();
  });

  test("supprimer une ligne", async ({ browser }) => {
    const backend = seeded();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Supprimer Lait" }).click();
    await expect(page.getByText("Lait", { exact: true })).toHaveCount(0);
    await expect.poll(() => names(backend)).toEqual(["Tomates", "Carottes"]);
    // Rayon vide : son titre disparaît.
    await expect(page.getByRole("region", { name: /^Frais/ })).toHaveCount(0);
    await context.close();
  });

  test("vider les cochés : confirmation, annuler ne supprime rien, confirmer supprime seulement les cochés", async ({ browser }) => {
    const backend = seeded();
    const { page, context } = await open(backend, browser);
    await page.getByRole("checkbox", { name: "Cocher Tomates" }).click();
    await page.getByRole("checkbox", { name: "Cocher Lait" }).click();
    await page.getByRole("button", { name: "Vider les articles cochés" }).click();
    const dialog = page.getByRole("alertdialog", { name: /Vider les articles cochés/ });
    await expect(dialog.getByText("Ils seront retirés de la liste.")).toBeVisible();
    await dialog.getByRole("button", { name: "Annuler" }).click();
    expect(names(backend)).toHaveLength(3);

    await page.getByRole("button", { name: "Vider les articles cochés" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Vider" }).click();
    await expect(page.getByText("Tomates", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Carottes", { exact: true })).toBeVisible();
    await expect.poll(() => names(backend)).toEqual(["Carottes"]);
    await expect(page.getByText("1 article · 0 coché")).toBeVisible();
    await context.close();
  });

  test("vider les cochés ne touche pas la liste d'un autre foyer", async ({ browser }) => {
    const backend = seeded();
    backend.tables.shopping_list_items.push(item("x-1", "Autre foyer", { household_id: "h-2", user_id: "someone", is_checked: true }));
    const { page, context } = await open(backend, browser);
    await page.getByRole("checkbox", { name: "Cocher Lait" }).click();
    await page.getByRole("button", { name: "Vider les articles cochés" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Vider" }).click();
    await expect(page.getByText("Lait", { exact: true })).toHaveCount(0);
    await expect.poll(() => names(backend)).toEqual(["Tomates", "Carottes", "Autre foyer"]);
    await context.close();
  });
});

test.describe("depuis une recette", () => {
  test("le sélecteur cherche par titre, ajoute les ingrédients rangés par rayon et se ferme", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Ajouter les ingrédients d'une recette" }).click();
    const dialog = page.getByRole("dialog", { name: "Ajouter depuis une recette" });
    await expect(dialog.getByRole("button", { name: /Gratin dauphinois/ })).toContainText("3 ingrédients");
    await dialog.getByRole("searchbox").fill("zzz");
    await expect(dialog.getByText("Aucune recette trouvée.")).toBeVisible();
    await dialog.getByRole("searchbox").fill("gratin");
    await dialog.getByRole("button", { name: /Gratin dauphinois/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect(toast(page)).toHaveText("Ingrédients de « Gratin dauphinois » ajoutés.");
    await expect(group(page, "Fruits & légumes")).toContainText("Pommes de terre");
    await expect(group(page, "Frais")).toContainText("Crème");
    expect(rowOf(backend, "Pommes de terre")).toMatchObject({
      quantity: "800",
      unit: "gr",
      source: "recipe",
      recipe_id: "r-1",
      category: "Fruits & légumes",
      household_id: HOUSEHOLD,
    });
    expect(rowOf(backend, "Crème")?.category).toBe("Frais");
    await context.close();
  });

  test("fusionne avec une ligne existante de même nom et même unité (quantités additionnées)", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "oignon", { quantity: "2", unit: "pièce", category: "Fruits & légumes" }));
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Ajouter les ingrédients d'une recette" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Soupe à l'oignon/ }).click();
    await expect(group(page, "Fruits & légumes").getByText("5 pièce")).toBeVisible();
    expect(backend.shoppingRows().filter((row) => row.name.toLowerCase() === "oignon")).toHaveLength(1);
    expect(rowOf(backend, "oignon")?.quantity).toBe("5");
    await context.close();
  });

  test("une recette sans ingrédient : message de l'app, aucune écriture, la fenêtre se ferme", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Ajouter les ingrédients d'une recette" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Recette vide/ }).click();
    await expect(toast(page)).toHaveText("Cette recette n'a pas d'ingrédients à ajouter.");
    expect(backend.writes("shopping_list_items")).toHaveLength(0);
    await context.close();
  });

  test("échec d'écriture : message d'erreur, la fenêtre reste ouverte", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Ajouter les ingrédients d'une recette" }).click();
    backend.failShoppingWrites = 1;
    await page.getByRole("dialog").getByRole("button", { name: /Gratin dauphinois/ }).click();
    await expect(errorToast(page)).toHaveText("Impossible d'ajouter les ingrédients.");
    await expect(page.getByRole("dialog")).toBeVisible();
    await context.close();
  });
});

test.describe("depuis la semaine", () => {
  const plan = (backend: FakeBackend, month = "octobre") => {
    const days = emptyWeek();
    days[2].lunch = { recipe: "Gratin dauphinois", recipeId: "r-1" };
    days[2].dinner = { recipe: "Soupe à l'oignon", recipeId: "r-2", status: "tentative" };
    days[4].lunch = { recipe: "Restes de la veille" };
    const row = backend.seedWeek(HOUSEHOLD, 2026, 44, days);
    row.month = month;
  };

  test("ajoute les ingrédients des repas liés par recipeId, fusionnés, rangés par rayon", async ({ browser }) => {
    const backend = newBackend();
    plan(backend);
    backend.tables.shopping_list_items.push(item("s-1", "Oignon", { quantity: "2", unit: "pièce", category: "Fruits & légumes" }));
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Générer la liste depuis cette semaine" }).click();
    await expect(toast(page)).toHaveText("5 ingrédients ajoutés depuis cette semaine.");
    // Oignon : 2 (existant) + 1 (gratin) + 3 (soupe) = 6, sur la même ligne.
    expect(backend.shoppingRows().filter((row) => row.name === "Oignon")).toHaveLength(1);
    expect(rowOf(backend, "Oignon")?.quantity).toBe("6");
    expect(rowOf(backend, "Pommes de terre")).toMatchObject({ quantity: "800", unit: "gr", source: "planner", recipe_id: null, category: "Fruits & légumes" });
    expect(rowOf(backend, "Crème")?.category).toBe("Frais");
    expect(rowOf(backend, "Fromage râpé")?.category).toBe("Frais");
    expect(rowOf(backend, "Pain")?.category).toBe("Épicerie");
    await expect(group(page, "Épicerie")).toContainText("Pain");
    // La requête lit la semaine ISO de la date du jour, sans filtre sur le mois.
    const reads = backend.log.filter((entry) => entry.table === "weekly_menus" && entry.method === "GET");
    expect(reads.at(-1)?.query).toContain("week_number=eq.44");
    expect(reads.at(-1)?.query).toContain("year=eq.2026");
    expect(reads.at(-1)?.query).not.toContain("month");
    await context.close();
  });

  test("une semaine à cheval sur deux mois est trouvée (dimanche 1er novembre, ligne enregistrée en octobre)", async ({ browser }) => {
    const backend = newBackend();
    plan(backend, "octobre");
    const { page, context } = await open(backend, browser, { now: new Date("2026-11-01T10:00:00") });
    await page.getByRole("button", { name: "Générer la liste depuis cette semaine" }).click();
    await expect(toast(page)).toHaveText("5 ingrédients ajoutés depuis cette semaine.");
    expect(names(backend)).toEqual(expect.arrayContaining(["Pommes de terre", "Oignon", "Pain"]));
    await context.close();
  });

  test("les notes libres et les recettes supprimées sont ignorées : message de l'app", async ({ browser }) => {
    const backend = newBackend();
    const days = emptyWeek();
    days[0].lunch = { recipe: "Gratin dauphinois" }; // note qui porte le titre, sans lien
    days[1].dinner = { recipe: "Ancienne recette", recipeId: "supprimee" };
    backend.seedWeek(HOUSEHOLD, 2026, 44, days);
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Générer la liste depuis cette semaine" }).click();
    await expect(toast(page)).toHaveText("Aucun repas de cette semaine n'est lié à une de tes recettes.");
    expect(backend.writes("shopping_list_items")).toHaveLength(0);
    await context.close();
  });

  test("semaine absente : même message, aucune écriture", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Générer la liste depuis cette semaine" }).click();
    await expect(toast(page)).toHaveText("Aucun repas de cette semaine n'est lié à une de tes recettes.");
    expect(backend.writes("shopping_list_items")).toHaveLength(0);
    await context.close();
  });

  test("tout est déjà dans la liste : message de l'app, aucune écriture", async ({ browser }) => {
    const backend = newBackend();
    const days = emptyWeek();
    days[1].lunch = { recipe: "Salade verte", recipeId: "r-3" }; // ingrédients sans quantité
    backend.seedWeek(HOUSEHOLD, 2026, 44, days);
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Générer la liste depuis cette semaine" }).click();
    await expect(toast(page)).toHaveText("2 ingrédients ajoutés depuis cette semaine.");
    const writes = backend.writes("shopping_list_items").length;
    await page.getByRole("button", { name: "Générer la liste depuis cette semaine" }).click();
    await expect(toast(page)).toHaveText("La liste contient déjà tous ces ingrédients.");
    expect(backend.writes("shopping_list_items")).toHaveLength(writes);
    await context.close();
  });

  test("échec de lecture de la semaine : message d'erreur", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    backend.failWeekReads = true;
    await page.getByRole("button", { name: "Générer la liste depuis cette semaine" }).click();
    await expect(errorToast(page)).toHaveText("Impossible de générer la liste depuis le planning.");
    await context.close();
  });
});

test.describe("temps réel", () => {
  test("ajout, bascule, quantité et suppression faits ailleurs (app, autre membre) apparaissent sans recharger", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("heading", { name: "Aucun article pour l'instant" })).toBeVisible();

    backend.externalShoppingInsert(item("s-1", "Yaourts", { user_id: OTHER, category: "Frais", quantity: "4" }));
    await expect(group(page, "Frais")).toContainText("Yaourts");
    await expect(page.getByText("1 article · 0 coché")).toBeVisible();

    backend.externalShoppingUpdate("s-1", { is_checked: true });
    await expect(page.getByRole("checkbox", { name: "Cocher Yaourts" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("1 article · 1 coché")).toBeVisible();

    backend.externalShoppingUpdate("s-1", { quantity: "6" });
    await expect(group(page, "Frais").getByText("6")).toBeVisible();

    backend.externalShoppingDelete("s-1");
    await expect(page.getByText("Yaourts")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Aucun article pour l'instant" })).toBeVisible();
    await context.close();
  });

  test("un article ajouté dans l'app sans rayon est rangé d'après son nom", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    backend.externalShoppingInsert(item("s-1", "Lardons", { category: null }));
    await expect(group(page, "Frais")).toContainText("Lardons");
    await context.close();
  });

  test("ignore les lignes d'un autre foyer", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    backend.externalShoppingInsert(item("x-1", "Chez les voisins", { household_id: "h-2", user_id: "someone" }));
    backend.externalShoppingInsert(item("s-1", "Chez nous", { category: "Autres" }));
    await expect(page.getByText("Chez nous")).toBeVisible();
    await expect(page.getByText("Chez les voisins")).toHaveCount(0);
    await context.close();
  });

  test("le même compte dans un autre navigateur reçoit ses propres écritures en direct (web + web, comme web + app)", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais", created_at: "2026-10-01T10:00:01Z" }));
    const one = await open(backend, browser, { userId: ME });
    const two = await open(backend, browser, { userId: ME });
    await expect(two.page.getByText("Lait", { exact: true })).toBeVisible();

    await add(one.page, "Poireaux");
    await expect(two.page.getByText("Poireaux", { exact: true })).toBeVisible();

    await one.page.getByRole("checkbox", { name: "Cocher Lait" }).click();
    await expect(two.page.getByRole("checkbox", { name: "Cocher Lait" })).toHaveAttribute("aria-checked", "true");

    await two.page.getByRole("button", { name: "Supprimer Poireaux" }).click();
    await expect(one.page.getByText("Poireaux", { exact: true })).toHaveCount(0);

    await one.context.close();
    await two.context.close();
  });

  test("deux membres du foyer, deux navigateurs : chacun voit les changements de l'autre", async ({ browser }) => {
    const backend = newBackend();
    const one = await open(backend, browser, { userId: ME });
    const two = await open(backend, browser, { userId: OTHER });

    await add(one.page, "Pain");
    await expect(two.page.getByText("Pain", { exact: true })).toBeVisible();
    await two.page.getByRole("checkbox", { name: "Cocher Pain" }).click();
    await expect(one.page.getByRole("checkbox", { name: "Cocher Pain" })).toHaveAttribute("aria-checked", "true");
    await expect(one.page.getByText("1 article · 1 coché")).toBeVisible();
    await one.page.getByRole("button", { name: "Vider les articles cochés" }).click();
    await one.page.getByRole("alertdialog").getByRole("button", { name: "Vider" }).click();
    await expect(two.page.getByText("Pain", { exact: true })).toHaveCount(0);

    await one.context.close();
    await two.context.close();
  });

  test("cocher puis décocher très vite : l'écho de la première bascule ne remet pas la case à l'état précédent", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais" }));
    const { page, context } = await open(backend, browser);
    const lait = page.getByRole("checkbox", { name: "Cocher Lait" });
    await lait.dblclick();
    await expect(lait).toHaveAttribute("aria-checked", "false");
    // Laisse arriver les deux événements d'écho.
    await page.waitForTimeout(800);
    await expect(lait).toHaveAttribute("aria-checked", "false");
    expect(rowOf(backend, "Lait")?.is_checked).toBe(false);
    await context.close();
  });

  test("cocher puis décocher pendant qu'un rechargement est en vol : sa réponse périmée n'écrase pas la case", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais" }));
    const { page, context } = await open(backend, browser);
    const lait = page.getByRole("checkbox", { name: "Cocher Lait" });
    await expect(lait).toHaveAttribute("aria-checked", "false");
    // La prochaine lecture est lue avant les deux clics (Lait coché dans cette photo) mais n'arrive qu'après.
    backend.shoppingReadSnapshot = backend.tables.shopping_list_items.map((row) => ({ ...row, is_checked: true }));
    backend.shoppingReadDelayMs = 1500;
    await page.evaluate(() => window.dispatchEvent(new Event("focus"))); // rechargement dans 400 ms
    await page.waitForTimeout(600); // le rechargement est parti
    await lait.click();
    await expect(lait).toHaveAttribute("aria-checked", "true");
    await lait.click();
    await expect(lait).toHaveAttribute("aria-checked", "false");
    await expect.poll(() => rowOf(backend, "Lait")?.is_checked).toBe(false);
    await page.waitForTimeout(1800); // la réponse périmée arrive
    await expect(lait).toHaveAttribute("aria-checked", "false");
    // La synchro en direct continue : un autre membre coche, la case suit.
    backend.shoppingReadDelayMs = 0;
    backend.shoppingReadSnapshot = null;
    backend.externalShoppingUpdate("s-1", { is_checked: true });
    await expect(lait).toHaveAttribute("aria-checked", "true");
    await context.close();
  });

  test("événements manqués : rattrapage au retour sur l'onglet", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais" }));
    const { page, context } = await open(backend, browser);
    await expect(page.getByText("Lait", { exact: true })).toBeVisible();
    backend.externalShoppingInsert(item("s-2", "Beurre", { category: "Frais" }), false);
    backend.externalShoppingUpdate("s-1", { is_checked: true }, false);
    await expect(page.getByText("Beurre", { exact: true })).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByText("Beurre", { exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Cocher Lait" })).toHaveAttribute("aria-checked", "true");
    await context.close();
  });

  test("l'accueil compte les articles restant à acheter, y compris ceux ajoutés sur le web", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { is_checked: true }));
    const { page, context } = await open(backend, browser);
    await add(page, "Pain");
    await add(page, "Riz");
    await expect(page.getByText("3 articles · 1 coché")).toBeVisible();
    await page.goto("/home");
    await expect(page.getByRole("link", { name: /2 articles à acheter/ })).toHaveAttribute("href", "/shopping-list");
    await context.close();
  });
});

test.describe("erreurs", () => {
  test("échec de chargement : message de l'app et réessai", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais" }));
    backend.failShoppingReads = 1;
    const context = await browser.newContext({ locale: "fr-FR" });
    await context.clock.setFixedTime(NOW);
    await backend.install(context, ME);
    const page = await context.newPage();
    await page.goto("/shopping-list");
    await expect(page.getByRole("alert").filter({ hasText: "Impossible de charger la liste de courses. Réessaie plus tard." })).toBeVisible();
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect(page.getByText("Lait", { exact: true })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Impossible de charger" })).toHaveCount(0);
    await context.close();
  });

  test("échec d'ajout : message, rien d'ajouté à la liste", async ({ browser }) => {
    const backend = newBackend();
    const { page, context } = await open(backend, browser);
    backend.failShoppingWrites = 1;
    await add(page, "Pain");
    await expect(errorToast(page)).toHaveText("Impossible d'ajouter cet article.");
    await expect(page.getByText("Pain", { exact: true })).toHaveCount(0);
    expect(names(backend)).toEqual([]);
    await context.close();
  });

  test("échec de bascule : la case revient à son état et un message s'affiche", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais" }));
    const { page, context } = await open(backend, browser);
    backend.failShoppingWrites = 1;
    const lait = page.getByRole("checkbox", { name: "Cocher Lait" });
    await lait.click();
    await expect(errorToast(page)).toHaveText("Impossible de mettre à jour cet article.");
    await expect(lait).toHaveAttribute("aria-checked", "false");
    expect(rowOf(backend, "Lait")?.is_checked).toBeFalsy();
    await context.close();
  });

  test("échec de suppression : la ligne revient", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais" }));
    const { page, context } = await open(backend, browser);
    backend.failShoppingWrites = 1;
    await page.getByRole("button", { name: "Supprimer Lait" }).click();
    await expect(errorToast(page)).toHaveText("Impossible de supprimer cet article.");
    await expect(page.getByText("Lait", { exact: true })).toBeVisible();
    await context.close();
  });

  test("échec de « vider les cochés » : les lignes reviennent", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais", is_checked: true }));
    const { page, context } = await open(backend, browser);
    backend.failShoppingWrites = 1;
    await page.getByRole("button", { name: "Vider les articles cochés" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Vider" }).click();
    await expect(errorToast(page)).toHaveText("Impossible de vider les articles cochés.");
    await expect(page.getByText("Lait", { exact: true })).toBeVisible();
    await context.close();
  });
});

test.describe("mise en page", () => {
  test("bureau : panneau d'actions à gauche, liste à droite", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(item("s-1", "Lait", { category: "Frais", is_checked: true }));
    const { page, context } = await open(backend, browser, { viewport: { width: 1280, height: 800 } });
    const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
    const list = await group(page, "Frais").boundingBox();
    expect(list!.x).toBeGreaterThan(heading!.x + 300);
    await context.close();
  });

  test("mobile (375 px) : pas de défilement horizontal, une colonne, « vider » sous la liste", async ({ browser }) => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(
      item("s-1", "Lait demi-écrémé bio de la ferme du village voisin", { category: "Frais", is_checked: true }),
      item("s-2", "Tomates", { category: "Fruits & légumes" }),
    );
    const { page, context } = await open(backend, browser, { viewport: { width: 375, height: 800 } });
    await expect(page.getByText("Tomates", { exact: true })).toBeVisible();
    await nameBox(page).fill("Lait");
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const list = await group(page, "Frais").boundingBox();
    const clear = await page.getByRole("button", { name: "Vider les articles cochés" }).boundingBox();
    const bar = await nameBox(page).boundingBox();
    expect(bar!.y).toBeLessThan(list!.y);
    expect(clear!.y).toBeGreaterThan(list!.y);
    await context.close();
  });
});

test.describe("accessibilité (axe-core)", () => {
  const scan = async (page: Page) => {
    // Haut de page (l'en-tête est fixe : la page défilée passerait sous lui).
    await page.evaluate(() => window.scrollTo(0, 0));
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

  const populated = () => {
    const backend = newBackend();
    backend.tables.shopping_list_items.push(
      item("s-1", "Tomates", { category: "Fruits & légumes", quantity: "2", unit: "kg", created_at: "2026-10-01T10:00:01Z" }),
      item("s-2", "Lait", { category: "Frais", is_checked: true, created_at: "2026-10-01T10:00:02Z" }),
      item("s-3", "Riz", { category: "Épicerie", created_at: "2026-10-01T10:00:03Z" }),
      item("s-4", "Eau", { category: "Boissons", created_at: "2026-10-01T10:00:04Z" }),
      item("s-5", "Glace", { category: "Surgelés", created_at: "2026-10-01T10:00:05Z" }),
      item("s-6", "Essuie-tout", { category: "Autres", created_at: "2026-10-01T10:00:06Z" }),
    );
    return backend;
  };

  test("liste, rayons proposés, sélecteur de recette, confirmation, toast et liste vide sans violation", async ({ browser }) => {
    const backend = populated();
    const { page, context } = await open(backend, browser);
    expect(await scan(page)).toEqual([]);

    await nameBox(page).fill("Lait");
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: "Ajouter les ingrédients d'une recette" }).click();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("dialog").getByRole("button", { name: /Gratin dauphinois/ }).click();
    await expect(toast(page)).toContainText("Gratin dauphinois");
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: "Vider les articles cochés" }).click();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("alertdialog").getByRole("button", { name: "Vider" }).click();
    await context.close();

    const empty = await open(newBackend(), browser);
    expect(await scan(empty.page)).toEqual([]);
    await empty.context.close();
  });

  test("version anglaise et mobile sans violation", async ({ browser }) => {
    const backend = populated();
    const { page, context } = await open(backend, browser, { locale: "en-US", viewport: { width: 375, height: 800 } });
    expect(await scan(page)).toEqual([]);
    await context.close();
  });

  test("message d'erreur sans violation", async ({ browser }) => {
    const backend = populated();
    const { page, context } = await open(backend, browser);
    backend.failShoppingWrites = 1;
    await page.getByRole("checkbox", { name: "Cocher Tomates" }).click();
    await expect(errorToast(page)).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });
});
