import { createRequire } from "node:module";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { FakeBackend, SUPABASE_ORIGIN } from "./helpers/fakeSupabase";

// Profil et foyer (lot 9) contre un Supabase SIMULÉ (e2e/helpers/fakeSupabase.ts) :
// photo, pseudo avec disponibilité, code d'invitation (afficher, copier le message
// complet, partager), rejoindre par code, invitations par e-mail (envoyer, annuler,
// accepter, refuser), renommer, retirer un membre, transférer l'admin, quitter (avec
// transfert), supprimer le foyer, partage du contenu perso à l'arrivée, langue, zone
// sensible avec double confirmation, déconnexion, photos des autres membres, FR / EN,
// mobile 375 px, axe-core. AUCUN appel réel : ni l'edge function `delete-account`, ni
// les RPC ne touchent un vrai Supabase. RLS, contraintes et RPC réelles ne sont PAS
// testées ici : la fin de lot demande un essai de bout en bout sur un vrai Supabase.

const require = createRequire(import.meta.url);

const H = "h-1";
const ME = "00000000-0000-4000-8000-000000000001";
const LEA = "00000000-0000-4000-8000-000000000002";
const TOM = "00000000-0000-4000-8000-000000000003";
const ME_EMAIL = "moi@example.test";

type Row = Record<string, any>;

const profileRow = (userId: string, pseudo: string, email: string): Row => ({
  user_id: userId,
  pseudo,
  email,
  avatar_url: null,
  onboarding_completed_at: "2026-10-01T10:00:00Z",
});

/** Moi (admin) avec Léa (photo) et Tom dans « Maison » (code ABC123). */
const familyBackend = () => {
  const backend = new FakeBackend();
  backend.addMember(ME, H, "moi");
  backend.addMember(LEA, H, "Léa");
  backend.addMember(TOM, H, "Tom");
  backend.seedHousehold(H, "Maison", ME, "ABC123");
  backend.tables.profiles.find((p) => p.user_id === ME)!.email = ME_EMAIL;
  backend.tables.profiles.find((p) => p.user_id === LEA)!.avatar_url =
    `${SUPABASE_ORIGIN}/storage/v1/object/public/media/profiles/lea/avatar.jpg`;
  return backend;
};

/** Moi sans foyer, avec un foyer « Chez Léa » (admin Léa, code LEA999) qui existe ailleurs. */
const soloBackend = () => {
  const backend = new FakeBackend();
  backend.tables.profiles.push(profileRow(ME, "moi", ME_EMAIL));
  backend.addMember(LEA, "h-lea", "Léa");
  backend.seedHousehold("h-lea", "Chez Léa", LEA, "LEA999");
  return backend;
};

/** Moi, admin, seul dans « Maison ». */
const aloneBackend = () => {
  const backend = new FakeBackend();
  backend.addMember(ME, H, "moi");
  backend.seedHousehold(H, "Maison", ME, "ABC123");
  backend.tables.profiles.find((p) => p.user_id === ME)!.email = ME_EMAIL;
  return backend;
};

const soloRecipe = (id: string, extra: Row = {}): Row => ({
  id,
  user_id: ME,
  household_id: null,
  title: `Recette ${id}`,
  duration: "10 min",
  difficulty: "Facile",
  servings: 2,
  description: "",
  ingredients: [],
  steps: [],
  image_urls: [],
  created_at: "2026-10-01T10:00:00Z",
  ...extra,
});

type OpenOptions = {
  userId?: string;
  locale?: string;
  viewport?: { width: number; height: number };
  path?: string;
  share?: boolean;
  email?: string;
};

const open = async (backend: FakeBackend, browser: Browser, options: OpenOptions = {}) => {
  const { userId = ME, locale = "fr-FR", viewport = { width: 1280, height: 900 }, path = "/profile", share = false, email } = options;
  const context = await browser.newContext({ locale, viewport });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  await backend.install(context, userId, email ?? (userId === ME ? ME_EMAIL : `${userId}@example.test`));
  if (share) {
    await context.addInitScript(() => {
      (navigator as any).share = async (data: unknown) => {
        (window as any).__shared = data;
      };
    });
  }
  const page = await context.newPage();
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: locale.startsWith("en") ? "Profile" : "Profil" })).toBeVisible();
  return { context, page };
};

const dialog = (page: Page, name: string | RegExp) => page.getByRole("dialog", { name }).or(page.getByRole("alertdialog", { name }));
const householdRow = (page: Page) => page.getByRole("button", { name: /^(Mon foyer|My household)\s?:/ });
const rpcNames = (backend: FakeBackend) => backend.rpcCalls.map((call) => call.name);
const rpcOf = (backend: FakeBackend, name: string) => backend.rpcCalls.filter((call) => call.name === name);
const profileOf = (backend: FakeBackend, id: string) => backend.tables.profiles.find((p) => p.user_id === id)!;
const membersOf = (backend: FakeBackend, householdId = H) =>
  backend.tables.household_members.filter((m) => m.household_id === householdId).map((m) => m.user_id);

// ------------------------------------------------------------------ mise en page

test.describe("mise en page", () => {
  test("grand écran : liste à gauche, détail à droite (Mon foyer par défaut), sans reprise silencieuse", async ({ browser }) => {
    const backend = familyBackend();
    backend.tables.recipes.push(soloRecipe("r-solo"));
    const { page, context } = await open(backend, browser);

    await expect(page.getByRole("heading", { level: 2, name: "Mon foyer" })).toBeVisible();
    await expect(page.getByText("Bonjour !")).toBeVisible();
    await expect(page.getByText(ME_EMAIL).first()).toBeVisible();
    await expect(householdRow(page)).toBeVisible();
    await expect(page.getByRole("button", { name: /Mes informations/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Paramètres/ })).toBeVisible();

    const list = await page.getByRole("heading", { level: 1 }).boundingBox();
    const detail = await page.getByRole("heading", { level: 2, name: "Mon foyer" }).boundingBox();
    expect(detail!.x).toBeGreaterThan(list!.x + 300);

    // L'ancienne reprise silencieuse des recettes / plannings perso de l'admin n'existe plus.
    expect(backend.writes("recipes")).toHaveLength(0);
    expect(backend.writes("weekly_menus")).toHaveLength(0);
    expect(backend.tables.recipes[0].household_id).toBeNull();
    expect(rpcNames(backend)).not.toContain("migrate_my_data_to_household");

    await page.getByRole("button", { name: /Mes informations/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Mes informations" })).toBeVisible();
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Paramètres" })).toBeVisible();
    await context.close();
  });

  test("mobile 375 px : la liste d'abord, puis le détail avec Retour, sans défilement horizontal", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser, { viewport: { width: 375, height: 800 } });

    await expect(householdRow(page)).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Mon foyer" })).toBeHidden();
    await householdRow(page).click();
    await expect(page.getByRole("heading", { level: 2, name: "Mon foyer" })).toBeVisible();
    await expect(householdRow(page)).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.getByRole("button", { name: "Retour" }).click();
    await expect(householdRow(page)).toBeVisible();
    await page.getByRole("button", { name: /Mes informations/ }).click();
    await expect(page.getByLabel("Pseudo")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await context.close();
  });
});

// ------------------------------------------------------------------ pseudo et photo

test.describe("pseudo et photo", () => {
  test("disponibilité en direct : pris, disponible, enregistrement avec e-mail normalisé", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Mes informations/ }).click();
    const pseudo = page.getByLabel("Pseudo");
    await expect(pseudo).toHaveValue("moi");
    // Puce de l'en-tête : le pseudo seul (pas le début de l'e-mail).
    const chipName = page.locator(".app-header .kitchen-chip__name");
    await expect(chipName).toHaveText("moi");
    await expect(page.getByText("Disponible")).toBeHidden();

    await pseudo.fill("Léa");
    await expect(page.getByText("Ce pseudo est déjà pris.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Enregistrer" })).toBeDisabled();

    await pseudo.fill("chef_lucie");
    await expect(page.getByText("Disponible")).toBeVisible();
    await expect(page.getByRole("button", { name: "Enregistrer" })).toBeEnabled();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Pseudo mis à jour !")).toBeVisible();
    expect(profileOf(backend, ME).pseudo).toBe("chef_lucie");
    expect(profileOf(backend, ME).email).toBe(ME_EMAIL);
    await expect(chipName).toHaveText("chef_lucie");
    await context.close();
  });

  test("moins de 3 caractères : message de l'app, aucune écriture", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Mes informations/ }).click();
    const before = backend.writes("profiles").length;
    await page.getByLabel("Pseudo").fill("ab");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Au moins 3 caractères.")).toBeVisible();
    expect(backend.writes("profiles")).toHaveLength(before);
    await context.close();
  });

  test("le pseudo pris après vérification est refusé à l'enregistrement (unicité, 23505)", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Mes informations/ }).click();
    // La vérification en direct échoue (réseau) : le dernier mot revient à la contrainte d'unicité.
    await page.route("**/rest/v1/profiles?*neq*", (route) => route.abort("failed"));
    await page.getByLabel("Pseudo").fill("Tom");
    await page.waitForTimeout(600);
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Ce pseudo est déjà pris.")).toBeVisible();
    expect(profileOf(backend, ME).pseudo).toBe("moi");
    await context.close();
  });

  test("photo : envoyée en JPEG sous profiles/<id>/, enregistrée sur le profil, barre du haut mise à jour", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Mes informations/ }).click();
    const PNG = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "Choisir une photo" }).last().click(),
    ]);
    await chooser.setFiles({ name: "moi.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("Photo de profil mise à jour !")).toBeVisible();
    expect(backend.uploads).toHaveLength(1);
    expect(backend.uploads[0].path).toMatch(new RegExp(`^media/profiles/${ME}/avatar-\\d+\\.jpg$`));
    expect(backend.uploads[0].contentType).toBe("image/jpeg");
    expect(profileOf(backend, ME).avatar_url).toContain(`profiles/${ME}/avatar-`);
    await expect(page.locator(".pf-hero img")).toHaveAttribute("src", /avatar-\d+\.jpg/);
    await context.close();
  });

  test("photo : bucket introuvable et échec d'envoi, avec les messages de l'app", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Mes informations/ }).click();
    const PNG = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const pick = async () => {
      const [chooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByRole("button", { name: "Choisir une photo" }).last().click(),
      ]);
      await chooser.setFiles({ name: "moi.png", mimeType: "image/png", buffer: PNG });
    };
    backend.failNextUpload = "bucket";
    await pick();
    await expect(page.getByText("Impossible d'envoyer cette photo pour le moment. Réessaie plus tard.")).toBeVisible();
    backend.failNextUpload = true;
    await pick();
    await expect(page.getByText("Impossible d'ajouter cette photo. Vérifie les permissions et réessaie.")).toBeVisible();
    expect(profileOf(backend, ME).avatar_url).toBeNull();
    await context.close();
  });
});

// ------------------------------------------------------------------ aucun foyer

test.describe("créer un foyer et rejoindre par code", () => {
  test("créer : nom obligatoire, foyer + membre admin écrits, aucune reprise silencieuse", async ({ browser }) => {
    const backend = soloBackend();
    backend.tables.recipes.push(soloRecipe("r-solo"));
    const { page, context } = await open(backend, browser);
    await expect(page.getByText("Un foyer partage le planning")).toBeVisible();

    await page.getByRole("button", { name: "Créer le foyer" }).click();
    await expect(page.getByText("Renseigne un nom de foyer.")).toBeVisible();

    await page.getByLabel("Nom du foyer").fill("  Famille Durand ");
    await page.getByRole("button", { name: "Créer le foyer" }).click();
    // Il y a du contenu perso : le choix est proposé, jamais imposé.
    await expect(dialog(page, "Ajouter tes contenus au foyer ?")).toBeVisible();
    await dialog(page, "Ajouter tes contenus au foyer ?").getByRole("button", { name: "Garder pour moi" }).click();

    await expect(page.locator(".pf-hh-name")).toHaveText("Famille Durand");
    await expect(page.getByText("Tu es admin")).toBeVisible();
    const created = backend.tables.households.find((h) => h.name === "Famille Durand")!;
    expect(created.owner_id).toBe(ME);
    expect(membersOf(backend, created.id)).toEqual([ME]);
    expect(backend.tables.recipes[0].household_id).toBeNull();
    expect(rpcNames(backend)).not.toContain("migrate_my_data_to_household");
    await context.close();
  });

  test("créer : « Ajouter au foyer » transfère par migrate_my_data_to_household", async ({ browser }) => {
    const backend = soloBackend();
    backend.tables.recipes.push(soloRecipe("r-1"), soloRecipe("r-2"));
    const { page, context } = await open(backend, browser);
    await page.getByLabel("Nom du foyer").fill("Maison");
    await page.getByRole("button", { name: "Créer le foyer" }).click();
    const share = dialog(page, "Ajouter tes contenus au foyer ?");
    await expect(share).toContainText("Tu as déjà créé : 2 recettes.");
    await share.getByRole("button", { name: "Ajouter au foyer" }).click();
    await expect(page.locator(".pf-hh-name")).toHaveText("Maison");
    const created = backend.tables.households.find((h) => h.name === "Maison")!;
    expect(rpcOf(backend, "migrate_my_data_to_household")[0].args).toEqual({ p_household_id: created.id });
    expect(backend.tables.recipes.map((r) => r.household_id)).toEqual([created.id, created.id]);
    await context.close();
  });

  test("créer : sans contenu perso, pas de question ; échec : message de l'app, aucun foyer", async ({ browser }) => {
    const backend = soloBackend();
    const { page, context } = await open(backend, browser);
    await page.route("**/rest/v1/households*", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } })
        : route.fallback(),
    );
    await page.getByLabel("Nom du foyer").fill("Maison");
    await page.getByRole("button", { name: "Créer le foyer" }).click();
    await expect(page.getByText("Impossible de créer le foyer. Réessaie plus tard.")).toBeVisible();
    expect(backend.tables.households.filter((h) => h.name === "Maison")).toHaveLength(0);
    expect(rpcNames(backend)).not.toContain("my_solo_content_counts");
    await context.close();
  });

  test("code inconnu, trop court, puis valide en minuscules : join_household_by_code, choix « Garder pour moi »", async ({ browser }) => {
    const backend = soloBackend();
    backend.tables.recipes.push(soloRecipe("r-1"));
    const { page, context } = await open(backend, browser);
    const code = page.getByLabel("Code d'invitation");
    const join = page.getByRole("button", { name: "Rejoindre", exact: true });

    await code.fill("abc");
    await join.click();
    await expect(page.getByText("Renseigne le code d'invitation du foyer.")).toBeVisible();
    expect(rpcNames(backend)).not.toContain("join_household_by_code");

    await code.fill("zzzz99");
    await join.click();
    await expect(page.getByText("Aucun foyer associé à ce code.")).toBeVisible();
    expect(rpcOf(backend, "join_household_by_code")[0].args).toEqual({ p_code: "ZZZZ99" });

    await code.fill("  lea999 ");
    await join.click();
    const share = dialog(page, "Ajouter tes contenus au foyer ?");
    await expect(share).toBeVisible();
    await share.getByRole("button", { name: "Garder pour moi" }).click();
    await expect(page.locator(".pf-hh-name")).toHaveText("Chez Léa");
    await expect(page.getByText("Tu partages maintenant ce foyer !")).toBeVisible();
    expect(rpcOf(backend, "join_household_by_code")[1].args).toEqual({ p_code: "LEA999" });
    expect(membersOf(backend, "h-lea")).toEqual([LEA, ME]);
    expect(backend.tables.recipes[0].household_id).toBeNull();
    // Simple membre : ni renommer, ni retirer, ni e-mail.
    await expect(page.getByRole("button", { name: "Renommer le foyer" })).toHaveCount(0);
    await context.close();
  });

  test("rejoindre : « Ajouter au foyer » ; un planning que le foyer a déjà pour la semaine est gardé et signalé", async ({ browser }) => {
    const backend = soloBackend();
    backend.tables.recipes.push(soloRecipe("r-1"));
    backend.tables.weekly_menus.push(
      { id: "wm-solo-1", user_id: ME, household_id: null, year: 2026, week_number: 44, days: [] },
      { id: "wm-solo-2", user_id: ME, household_id: null, year: 2026, week_number: 45, days: [] },
    );
    backend.seedWeek("h-lea", 2026, 44, [], LEA);
    const { page, context } = await open(backend, browser);
    await page.getByLabel("Code d'invitation").fill("LEA999");
    await page.getByRole("button", { name: "Rejoindre", exact: true }).click();
    const share = dialog(page, "Ajouter tes contenus au foyer ?");
    await expect(share).toContainText("1 recette, 2 plannings");
    await share.getByRole("button", { name: "Ajouter au foyer" }).click();

    await expect(page.getByText("Plannings conservés")).toBeVisible();
    await expect(page.getByText("ce sont ceux du foyer qui sont gardés")).toBeVisible();
    expect(rpcOf(backend, "migrate_my_data_to_household")[0].args).toEqual({ p_household_id: "h-lea" });
    expect(backend.tables.recipes[0].household_id).toBe("h-lea");
    expect(backend.tables.weekly_menus.find((w) => w.id === "wm-solo-1")!.household_id).toBeNull();
    expect(backend.tables.weekly_menus.find((w) => w.id === "wm-solo-2")!.household_id).toBe("h-lea");
    await context.close();
  });

  test("rejoindre : déjà dans un foyer (23505) et échec serveur, avec les messages de l'app", async ({ browser }) => {
    const backend = soloBackend();
    const { page, context } = await open(backend, browser);
    const code = page.getByLabel("Code d'invitation");
    backend.rpcFailures.join_household_by_code = { code: "23505", status: 409, message: "Already in a household", once: true };
    await code.fill("LEA999");
    await page.getByRole("button", { name: "Rejoindre", exact: true }).click();
    await expect(page.getByText("Tu appartiens déjà à un foyer.")).toBeVisible();

    backend.rpcFailures.join_household_by_code = { code: "XX000", status: 500, once: true };
    await code.fill("LEA998");
    await page.getByRole("button", { name: "Rejoindre", exact: true }).click();
    await expect(page.getByText("Impossible de rejoindre le foyer. Vérifie le code communiqué.")).toBeVisible();
    expect(membersOf(backend, "h-lea")).toEqual([LEA]);
    await context.close();
  });

  test("rejoindre : trop d'essais (PT429) affiche le message dédié, aucun membre ajouté", async ({ browser }) => {
    const backend = soloBackend();
    backend.tables.households.find((h) => h.id === "h-lea")!.invite_code = "K7M2QX9P4WDH";
    const { page, context } = await open(backend, browser);
    const code = page.getByLabel("Code d'invitation");
    backend.rpcFailures.join_household_by_code = { code: "PT429", status: 429, message: "Too many attempts" };
    await code.fill("K7M2-QX9P-4WDH");
    await page.getByRole("button", { name: "Rejoindre", exact: true }).click();
    await expect(page.getByText("Trop d'essais. Réessaie plus tard.")).toBeVisible();
    await expect(page.getByText("Impossible de rejoindre le foyer.")).toHaveCount(0);
    expect(membersOf(backend, "h-lea")).toEqual([LEA]);

    // Le serveur ignore espaces et tirets : une fois la limite levée, le même code passe.
    delete backend.rpcFailures.join_household_by_code;
    await page.getByRole("button", { name: "Rejoindre", exact: true }).click();
    await expect(dialog(page, "Ajouter tes contenus au foyer ?").or(page.locator(".pf-hh-name"))).toBeVisible();
    expect(membersOf(backend, "h-lea")).toEqual([LEA, ME]);
    await context.close();
  });

  test("le code d'un foyer dont on connaît l'identifiant ne suffit pas : aucune insertion directe dans household_members", async ({ browser }) => {
    const backend = soloBackend();
    const { page, context } = await open(backend, browser);
    await page.getByLabel("Code d'invitation").fill("LEA999");
    await page.getByRole("button", { name: "Rejoindre", exact: true }).click();
    await expect(page.locator(".pf-hh-name")).toHaveText("Chez Léa");
    expect(backend.log.filter((entry) => entry.table === "household_members" && entry.method === "POST")).toHaveLength(0);
    await context.close();
  });
});

test.describe("invitations reçues", () => {
  const withInvite = () => {
    const backend = soloBackend();
    backend.seedInvite({ household_id: "h-lea", invited_by: LEA, email: ME_EMAIL });
    return backend;
  };

  test("affichées avec l'invitant et le foyer ; Accepter appelle accept_household_invite", async ({ browser }) => {
    const backend = withInvite();
    backend.tables.recipes.push(soloRecipe("r-1"));
    const { page, context } = await open(backend, browser);
    await expect(householdRow(page)).toContainText("Invitation reçue");
    await expect(page.getByText("Léa t'invite à rejoindre « Chez Léa »")).toBeVisible();
    await page.getByRole("button", { name: "Accepter" }).click();
    await dialog(page, "Ajouter tes contenus au foyer ?").getByRole("button", { name: "Garder pour moi" }).click();
    await expect(page.locator(".pf-hh-name")).toHaveText("Chez Léa");
    expect(rpcOf(backend, "accept_household_invite")[0].args).toEqual({ p_invite_id: backend.tables.household_invites[0].id });
    expect(backend.tables.household_invites[0].status).toBe("accepted");
    expect(membersOf(backend, "h-lea")).toEqual([LEA, ME]);
    await context.close();
  });

  test("Refuser marque l'invitation « declined » et la retire de la liste", async ({ browser }) => {
    const backend = withInvite();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Refuser" }).click();
    await expect(page.getByText("t'invite à rejoindre")).toBeHidden();
    expect(backend.tables.household_invites[0].status).toBe("declined");
    expect(backend.tables.household_invites[0].responded_at).toBeTruthy();
    expect(membersOf(backend, "h-lea")).toEqual([LEA]);
    await context.close();
  });

  test("invitation annulée entre-temps ou échec : message de l'app, aucun membre ajouté", async ({ browser }) => {
    const backend = withInvite();
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("button", { name: "Accepter" })).toBeVisible();
    backend.tables.household_invites[0].status = "cancelled";
    await page.getByRole("button", { name: "Accepter" }).click();
    await expect(page.getByText("Impossible de rejoindre ce foyer. Réessaie plus tard.")).toBeVisible();
    expect(membersOf(backend, "h-lea")).toEqual([LEA]);
    await context.close();
  });
});

// ------------------------------------------------------------------ gérer le foyer

test.describe("foyer : membres et photos", () => {
  test("rôles, « (moi) », compteur et photos des autres membres", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await expect(page.locator(".pf-hh-name")).toHaveText("Maison");
    await expect(page.locator(".pf-hh-head .ui-chip")).toHaveText("Tu es admin");
    await expect(page.getByText("3 membres").first()).toBeVisible();
    const people = page.locator(".pf-people").first().getByRole("listitem");
    await expect(people).toHaveCount(3);
    await expect(people.nth(0)).toContainText("moi (moi)");
    await expect(people.nth(0)).toContainText("Admin");
    await expect(people.nth(1)).toContainText("Léa");
    await expect(people.nth(1)).toContainText("Membre");
    // La photo de Léa est affichée, celle de Tom (sans photo) est son initiale.
    await expect(people.nth(1).locator("img")).toHaveAttribute("src", /profiles\/lea\/avatar\.jpg/);
    await expect(people.nth(2).locator("img")).toHaveCount(0);
    await expect(householdRow(page)).toContainText("3 membres · Admin");
    await context.close();
  });
});

test.describe("foyer : inviter", () => {
  test("code visible, copie du message complet, partage (si le navigateur le propose)", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser, { share: true });
    await page.getByRole("button", { name: "Inviter un membre" }).click();
    const modal = dialog(page, "Inviter dans le foyer");
    await expect(modal.locator(".pf-code")).toHaveText("ABC123");
    await modal.getByRole("button", { name: "Copier l'invitation" }).click();
    await expect(modal.getByRole("button", { name: "Invitation copiée" })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/^Rejoins notre foyer « Maison » sur Weatly\s?! Code d'invitation\s?: ABC123$/);

    await modal.getByRole("button", { name: "Partager" }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__shared?.text)).toBe(copied);
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await context.close();
  });

  for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 800 }]) {
    test(`code de 12 caractères lisible sans débordement (${viewport.width} px)`, async ({ browser }) => {
      const backend = familyBackend();
      backend.tables.households.find((h) => h.id === H)!.invite_code = "K7M2QX9P4WDH";
      const { page, context } = await open(backend, browser, { viewport });
      if (viewport.width < 768) await householdRow(page).click();
      await page.getByRole("button", { name: "Inviter un membre" }).click();
      const modal = dialog(page, "Inviter dans le foyer");
      const code = modal.locator(".pf-code");
      await expect(code).toHaveText("K7M2QX9P4WDH");
      const fits = await code.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const parent = el.parentElement!.getBoundingClientRect();
        return {
          clipped: el.scrollWidth > el.clientWidth,
          inside: box.left >= parent.left - 0.5 && box.right <= parent.right + 0.5,
          pageScroll: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      expect(fits).toEqual({ clipped: false, inside: true, pageScroll: false });
      await context.close();
    });
  }

  test("sans Web Share, pas de bouton Partager", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined, configurable: true }));
    await page.getByRole("button", { name: "Inviter un membre" }).click();
    await expect(dialog(page, "Inviter dans le foyer").getByRole("button", { name: "Partager" })).toHaveCount(0);
    await context.close();
  });

  test("par e-mail : validation, soi-même, enregistrement, doublon, annulation", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Inviter un membre" }).click();
    const modal = dialog(page, "Inviter dans le foyer");
    const email = modal.getByLabel("Email du proche");
    const send = modal.getByRole("button", { name: "Enregistrer l'invitation" });

    await send.click();
    await expect(modal.locator(".ui-field__error")).toHaveText("L'email est requis.");
    await email.fill("pas-un-mail");
    await send.click();
    await expect(modal.locator(".ui-field__error")).toBeVisible();
    expect(backend.tables.household_invites).toHaveLength(0);

    await email.fill(" MOI@example.test ");
    await send.click();
    await expect(modal.getByText("Tu es déjà dans ce foyer.")).toBeVisible();
    expect(backend.tables.household_invites).toHaveLength(0);

    await email.fill("  Proche@Example.TEST ");
    await send.click();
    await expect(modal.getByText(/^Invitation enregistrée\./)).toBeVisible();
    expect(backend.tables.household_invites).toHaveLength(1);
    expect(backend.tables.household_invites[0]).toMatchObject({
      household_id: H,
      invited_by: ME,
      email: "proche@example.test",
      status: "pending",
    });
    // Aucun ajout direct au foyer : la personne doit accepter.
    expect(membersOf(backend)).toEqual([ME, LEA, TOM]);

    await email.fill("proche@example.test");
    await send.click();
    await expect(modal.getByText("Une invitation est déjà en attente pour cet email.")).toBeVisible();
    expect(backend.tables.household_invites).toHaveLength(1);

    await page.keyboard.press("Escape");
    await expect(householdRow(page)).toContainText("1 invitation en attente");
    const pending = page.getByRole("region").filter({ hasText: "Invitations en attente" }).or(page.locator("section", { hasText: "Invitations en attente" }));
    await expect(pending.first()).toContainText("proche@example.test");
    await expect(pending.first()).toContainText("Invitation par email · en attente");
    await page.getByRole("button", { name: /^Annuler l'invitation à proche@example\.test$/ }).click();
    await expect(page.locator(".pf-person__name", { hasText: "proche@example.test" })).toBeHidden();
    expect(backend.tables.household_invites[0].status).toBe("cancelled");
    expect(backend.tables.household_invites[0].responded_at).toBeTruthy();
    await context.close();
  });

  test("échec d'enregistrement de l'invitation : message de l'app", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.route("**/rest/v1/household_invites", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } })
        : route.fallback(),
    );
    await page.getByRole("button", { name: "Inviter un membre" }).click();
    const modal = dialog(page, "Inviter dans le foyer");
    await modal.getByLabel("Email du proche").fill("proche@example.test");
    await modal.getByRole("button", { name: "Enregistrer l'invitation" }).click();
    await expect(modal.getByText("Impossible d'enregistrer cette invitation. Vérifie l'email et réessaie.")).toBeVisible();
    await context.close();
  });

  test("un simple membre voit le code mais n'a ni e-mail, ni renommer, ni membres cliquables", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser, { userId: LEA });
    await expect(page.getByText("Membre").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Renommer le foyer" })).toHaveCount(0);
    await expect(page.locator(".pf-people button")).toHaveCount(0);
    await page.getByRole("button", { name: "Inviter un membre" }).click();
    const modal = dialog(page, "Inviter dans le foyer");
    await expect(modal.locator(".pf-code")).toHaveText("ABC123");
    await expect(modal.getByLabel("Email du proche")).toHaveCount(0);
    await expect(page.getByText("Invitations en attente")).toHaveCount(0);
    await context.close();
  });
});

test.describe("foyer : renommer, retirer, transférer", () => {
  test("renommer : champ prérempli, enregistrement par id, titre mis à jour ; vide interdit ; échec", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Renommer le foyer" }).click();
    const modal = dialog(page, "Renommer le foyer");
    const name = modal.getByLabel("Nom du foyer");
    await expect(name).toHaveValue("Maison");
    await name.fill("  ");
    await expect(modal.getByRole("button", { name: "Enregistrer" })).toBeDisabled();

    await page.route("**/rest/v1/households?*", (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } })
        : route.fallback(),
    );
    await name.fill("Chez nous");
    await modal.getByRole("button", { name: "Enregistrer" }).click();
    await expect(modal.getByText("Impossible de renommer le foyer. Réessaie plus tard.")).toBeVisible();
    expect(backend.tables.households[0].name).toBe("Maison");

    await page.unroute("**/rest/v1/households?*");
    await modal.getByRole("button", { name: "Enregistrer" }).click();
    await expect(modal).toBeHidden();
    await expect(page.locator(".pf-hh-name")).toHaveText("Chez nous");
    expect(backend.tables.households[0].name).toBe("Chez nous");
    await context.close();
  });

  test("retirer un membre : confirmation, puis suppression de sa ligne ; annuler ne change rien", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /^Léa/ }).click();
    const sheet = dialog(page, "Membre du foyer");
    await sheet.getByRole("button", { name: /Retirer du foyer/ }).click();
    const confirm = dialog(page, "Retirer Léa ?");
    await expect(confirm).toContainText("Ce membre n'aura plus accès au planning, aux recettes ni aux courses du foyer.");
    await confirm.getByRole("button", { name: "Annuler" }).click();
    expect(membersOf(backend)).toEqual([ME, LEA, TOM]);

    await sheet.getByRole("button", { name: /Retirer du foyer/ }).click();
    await dialog(page, "Retirer Léa ?").getByRole("button", { name: "Retirer", exact: true }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText("2 membres").first()).toBeVisible();
    expect(membersOf(backend)).toEqual([ME, TOM]);
    await context.close();
  });

  test("retirer : échec, la boîte reste ouverte avec le message de l'app", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.route("**/rest/v1/household_members?*", (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } })
        : route.fallback(),
    );
    await page.getByRole("button", { name: /^Tom/ }).click();
    await dialog(page, "Membre du foyer").getByRole("button", { name: /Retirer du foyer/ }).click();
    const confirm = dialog(page, "Retirer Tom ?");
    await confirm.getByRole("button", { name: "Retirer", exact: true }).click();
    await expect(confirm.getByText("Impossible de retirer ce membre. Réessaie plus tard.")).toBeVisible();
    expect(membersOf(backend)).toEqual([ME, LEA, TOM]);
    await context.close();
  });

  test("nommer admin : confirmation, transfer_household_ownership, rôles inversés", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /^Léa/ }).click();
    await dialog(page, "Membre du foyer").getByRole("button", { name: /Nommer admin/ }).click();
    const confirm = dialog(page, "Nommer Léa admin ?");
    await expect(confirm).toContainText("Tu deviendras simple membre du foyer");
    await confirm.getByRole("button", { name: "Annuler" }).click();
    expect(rpcNames(backend)).not.toContain("transfer_household_ownership");

    await dialog(page, "Membre du foyer").getByRole("button", { name: /Nommer admin/ }).click();
    await dialog(page, "Nommer Léa admin ?").getByRole("button", { name: "Nommer admin" }).click();
    await expect(dialog(page, "Membre du foyer")).toBeHidden();
    expect(rpcOf(backend, "transfer_household_ownership")[0].args).toEqual({ p_household_id: H, p_new_owner_id: LEA });
    expect(backend.tables.households[0].owner_id).toBe(LEA);
    await expect(page.getByText("Tu es admin")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Renommer le foyer" })).toHaveCount(0);
    await context.close();
  });

  test("nommer admin : fonction pas encore déployée (PGRST202), message dédié", async ({ browser }) => {
    const backend = familyBackend();
    backend.missingRpc.add("transfer_household_ownership");
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /^Léa/ }).click();
    await dialog(page, "Membre du foyer").getByRole("button", { name: /Nommer admin/ }).click();
    const confirm = dialog(page, "Nommer Léa admin ?");
    await confirm.getByRole("button", { name: "Nommer admin" }).click();
    await expect(confirm.getByText("Le changement d'admin n'est pas disponible pour le moment. Réessaie plus tard.")).toBeVisible();
    expect(backend.tables.households[0].owner_id).toBe(ME);
    await context.close();
  });
});

test.describe("foyer : quitter et supprimer", () => {
  test("membre : confirmation, puis sa ligne est supprimée ; le foyer reste pour les autres", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser, { userId: LEA });
    await expect(page.getByText("Tu ne partageras plus le planning, les recettes ni les courses du foyer.")).toBeVisible();
    await page.getByRole("button", { name: "Quitter le foyer" }).click();
    const confirm = dialog(page, "Quitter le foyer ?");
    await expect(confirm).toContainText("« Maison »");
    await confirm.getByRole("button", { name: "Annuler" }).click();
    expect(membersOf(backend)).toEqual([ME, LEA, TOM]);

    await page.getByRole("button", { name: "Quitter le foyer" }).click();
    await dialog(page, "Quitter le foyer ?").getByRole("button", { name: "Quitter", exact: true }).click();
    await expect(page.getByText("Un foyer partage le planning")).toBeVisible();
    expect(membersOf(backend)).toEqual([ME, TOM]);
    expect(backend.tables.households).toHaveLength(1);
    await context.close();
  });

  test("admin avec d'autres membres : choisit le successeur, transfert puis départ", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await expect(page.getByText("Tu es admin : en quittant le foyer, tu choisis qui reprend le rôle.")).toBeVisible();
    await page.getByRole("button", { name: "Quitter le foyer" }).click();
    const sheet = dialog(page, "Quitter le foyer");
    await expect(sheet).toContainText("Tu es l'admin. Choisis qui reprend le rôle");
    await expect(sheet.getByRole("radio")).toHaveCount(2);
    await expect(sheet.getByRole("radio", { name: /Léa/ })).toBeChecked();
    await sheet.getByRole("radio", { name: /Tom/ }).check();
    await sheet.getByRole("button", { name: "Transmettre et quitter" }).click();

    await expect(page.getByText("Un foyer partage le planning")).toBeVisible();
    expect(rpcOf(backend, "transfer_household_ownership")[0].args).toEqual({ p_household_id: H, p_new_owner_id: TOM });
    expect(backend.tables.households[0].owner_id).toBe(TOM);
    expect(membersOf(backend)).toEqual([LEA, TOM]);
    await context.close();
  });

  test("admin avec d'autres membres : si le transfert échoue, il ne quitte pas le foyer", async ({ browser }) => {
    const backend = familyBackend();
    backend.rpcFailures.transfer_household_ownership = { code: "XX000", status: 500 };
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Quitter le foyer" }).click();
    const sheet = dialog(page, "Quitter le foyer");
    await sheet.getByRole("button", { name: "Transmettre et quitter" }).click();
    await expect(sheet.getByText("Impossible de transmettre le rôle d'admin. Réessaie plus tard.")).toBeVisible();
    expect(membersOf(backend)).toEqual([ME, LEA, TOM]);
    expect(backend.tables.households[0].owner_id).toBe(ME);
    await context.close();
  });

  test("admin seul : « Supprimer le foyer » demande confirmation, delete_my_household, le contenu redevient perso", async ({ browser }) => {
    const backend = aloneBackend();
    backend.tables.recipes.push(soloRecipe("r-h", { household_id: H }));
    const { page, context } = await open(backend, browser);
    await expect(page.getByText("Tu es seul dans ce foyer.")).toBeVisible();
    await page.getByRole("button", { name: "Supprimer le foyer" }).click();
    const confirm = dialog(page, "Supprimer le foyer ?");
    await expect(confirm).toContainText("« Maison » sera définitivement supprimé. Tes recettes et ton planning resteront disponibles en solo.");
    await confirm.getByRole("button", { name: "Annuler" }).click();
    expect(rpcNames(backend)).not.toContain("delete_my_household");
    expect(backend.tables.households).toHaveLength(1);

    await page.getByRole("button", { name: "Supprimer le foyer" }).click();
    await dialog(page, "Supprimer le foyer ?").getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(page.getByText("Un foyer partage le planning")).toBeVisible();
    expect(rpcOf(backend, "delete_my_household")).toHaveLength(1);
    expect(backend.tables.households).toHaveLength(0);
    expect(backend.tables.recipes[0].household_id).toBeNull();
    await context.close();
  });

  test("supprimer le foyer : échec, la boîte reste ouverte avec le message de l'app", async ({ browser }) => {
    const backend = aloneBackend();
    backend.rpcFailures.delete_my_household = { code: "XX000", status: 500 };
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: "Supprimer le foyer" }).click();
    const confirm = dialog(page, "Supprimer le foyer ?");
    await confirm.getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(confirm.getByText("Impossible de supprimer le foyer. Réessaie plus tard.")).toBeVisible();
    expect(backend.tables.households).toHaveLength(1);
    await context.close();
  });

  test("le chargement du foyer échoue : erreur avec « Réessayer », ni création ni code proposés", async ({ browser }) => {
    const backend = familyBackend();
    const context = await browser.newContext({ locale: "fr-FR", viewport: { width: 1280, height: 900 } });
    await backend.install(context, ME, ME_EMAIL);
    let fail = true;
    await context.route("**/rest/v1/households?*", (route) =>
      fail ? route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } }) : route.fallback(),
    );
    const page = await context.newPage();
    await page.goto("/profile");
    await expect(page.getByText("Impossible de charger le foyer.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Créer le foyer" })).toHaveCount(0);
    fail = false;
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect(page.locator(".pf-hh-name")).toHaveText("Maison");
    await context.close();
  });
});

// ------------------------------------------------------------------ paramètres

test.describe("paramètres", () => {
  test("langue Navigateur / Français / English, mémorisée sous weatly.languagePreference", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await expect(page.getByRole("radio", { name: "Navigateur" })).toBeChecked();
    await expect(page.getByText("Suit la langue de ton navigateur (Français).")).toBeVisible();

    await page.getByRole("radio", { name: "English" }).check();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 2, name: "Settings" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("weatly.languagePreference"))).toBe("en");

    await page.getByRole("button", { name: /My household/ }).click();
    await expect(page.getByRole("button", { name: "Invite a member" })).toBeVisible();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.getByRole("button", { name: /Settings/ }).click();
    await page.getByRole("radio", { name: "Français" }).check();
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    expect(await page.evaluate(() => localStorage.getItem("weatly.languagePreference"))).toBe("fr");
    await page.getByRole("radio", { name: "Navigateur" }).check();
    expect(await page.evaluate(() => localStorage.getItem("weatly.languagePreference"))).toBe("system");
    await context.close();
  });

  test("aide et confidentialité : liens vers les pages publiques de la langue affichée", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Paramètres/ }).click();
    const links = page.locator(".pf-links");
    await expect(links.getByRole("link", { name: "Aide et contact" })).toHaveAttribute("href", "/support");
    await expect(links.getByRole("link", { name: "Politique de confidentialité" })).toHaveAttribute("href", "/privacy");
    await context.close();
  });

  test("déconnexion : appelle logout puis retour à la connexion", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page).toHaveURL(/\/login/);
    expect(backend.events).toContain("auth:logout");
    await context.close();
  });

  test("effacer mes données : double confirmation, detach_me_from_household avant les suppressions, foyer des autres intact", async ({ browser }) => {
    const backend = familyBackend();
    const photoUrl = (name: string) => `https://example.supabase.co/storage/v1/object/public/media/recipes/${ME}/${name}`;
    const MY_PHOTO = photoUrl("mine.jpg");
    const KEPT_PHOTO = photoUrl("household.jpg");
    backend.tables.recipes.push(soloRecipe("r-h", { household_id: H, image_urls: [KEPT_PHOTO] }), soloRecipe("r-solo", { image_urls: [MY_PHOTO] }));
    backend.storedMedia.push(MY_PHOTO, KEPT_PHOTO);
    backend.tables.shopping_list_items.push({ id: "s-1", user_id: ME, household_id: null, name: "Lait" });
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await expect(page.getByText("Ces actions sont définitives et ne peuvent pas être annulées.")).toBeVisible();

    await page.getByRole("button", { name: "Effacer toutes mes données" }).click();
    const first = dialog(page, "Effacer toutes mes données ?");
    await expect(first).toContainText("Ce que tu y as ajouté reste disponible pour les autres membres.");
    await first.getByRole("button", { name: "Annuler" }).click();
    expect(rpcNames(backend)).not.toContain("detach_me_from_household");

    await page.getByRole("button", { name: "Effacer toutes mes données" }).click();
    await dialog(page, "Effacer toutes mes données ?").getByRole("button", { name: "Effacer", exact: true }).click();
    const final = dialog(page, "Confirmer l'effacement");
    await expect(final).toContainText("Cette action est irréversible.");
    // Fermer la seconde confirmation n'efface rien.
    await final.getByRole("button", { name: "Annuler" }).click();
    expect(rpcNames(backend)).not.toContain("detach_me_from_household");
    expect(backend.tables.recipes).toHaveLength(2);

    await page.getByRole("button", { name: "Effacer toutes mes données" }).click();
    await dialog(page, "Effacer toutes mes données ?").getByRole("button", { name: "Effacer", exact: true }).click();
    await dialog(page, "Confirmer l'effacement").getByRole("button", { name: "Tout effacer" }).click();
    await expect(page.getByText("Données effacées")).toBeVisible();
    await expect(page.getByText("Ton compte reste actif.")).toBeVisible();

    expect(rpcNames(backend)).toContain("detach_me_from_household");
    expect(backend.tables.recipes.map((r) => r.id)).toEqual(["r-h"]);
    expect(backend.tables.recipes[0].user_id).not.toBe(ME);
    // purgeMine part après la suppression des recettes ; la photo de la recette gardée pour le foyer reste.
    expect(backend.functionCalls).toEqual([
      expect.objectContaining({ name: "recipe-media", authorized: true, body: { action: "purgeMine" } }),
    ]);
    expect(backend.removedMedia).toEqual([MY_PHOTO]);
    expect(backend.tables.shopping_list_items).toHaveLength(0);
    // Le foyer et ses autres membres sont intacts, l'admin est passé à Léa, le profil reste.
    expect(membersOf(backend)).toEqual([LEA, TOM]);
    expect(backend.tables.households[0].owner_id).toBe(LEA);
    expect(profileOf(backend, ME)).toBeTruthy();
    await context.close();
  });

  test("effacer mes données : l'échec de recipe-media (500) ou son absence (404) ne bloque pas l'effacement", async ({ browser }) => {
    for (const mode of ["fail", "missing"] as const) {
      const backend = familyBackend();
      backend.recipeMediaMode = mode;
      backend.tables.recipes.push(soloRecipe("r-solo"));
      const { page, context } = await open(backend, browser);
      await page.getByRole("button", { name: /Paramètres/ }).click();
      await page.getByRole("button", { name: "Effacer toutes mes données" }).click();
      await dialog(page, "Effacer toutes mes données ?").getByRole("button", { name: "Effacer", exact: true }).click();
      await dialog(page, "Confirmer l'effacement").getByRole("button", { name: "Tout effacer" }).click();
      await expect(page.getByText("Données effacées")).toBeVisible();
      expect(backend.tables.recipes).toHaveLength(0);
      expect(backend.functionCalls.map((call) => call.name)).toEqual(["recipe-media"]);
      await context.close();
    }
  });

  test("effacer mes données : si le détachement échoue, rien n'est supprimé et le message de l'app s'affiche", async ({ browser }) => {
    const backend = familyBackend();
    backend.tables.recipes.push(soloRecipe("r-solo"));
    backend.rpcFailures.detach_me_from_household = { code: "XX000", status: 500 };
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await page.getByRole("button", { name: "Effacer toutes mes données" }).click();
    await dialog(page, "Effacer toutes mes données ?").getByRole("button", { name: "Effacer", exact: true }).click();
    const final = dialog(page, "Confirmer l'effacement");
    await final.getByRole("button", { name: "Tout effacer" }).click();
    await expect(final.getByText("Impossible d'effacer toutes les données pour le moment. Réessaie plus tard.")).toBeVisible();
    expect(backend.tables.recipes).toHaveLength(1);
    expect(backend.functionCalls).toHaveLength(0);
    expect(membersOf(backend)).toEqual([ME, LEA, TOM]);
    await context.close();
  });

  test("supprimer mon compte : double confirmation, session rafraîchie AVANT delete-account, puis déconnexion", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser);
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await page.getByRole("button", { name: "Supprimer mon compte" }).click();
    const first = dialog(page, "Supprimer mon compte ?");
    await expect(first).toContainText("Cette action est définitive.");
    await first.getByRole("button", { name: "Annuler" }).click();
    expect(backend.functionCalls).toHaveLength(0);

    await page.getByRole("button", { name: "Supprimer mon compte" }).click();
    await dialog(page, "Supprimer mon compte ?").getByRole("button", { name: "Supprimer", exact: true }).click();
    const final = dialog(page, "Confirmer la suppression");
    await expect(final).toContainText("Dernière étape");
    await final.getByRole("button", { name: "Annuler" }).click();
    expect(backend.functionCalls).toHaveLength(0);
    expect(backend.events).not.toContain("auth:refresh");

    await page.getByRole("button", { name: "Supprimer mon compte" }).click();
    await dialog(page, "Supprimer mon compte ?").getByRole("button", { name: "Supprimer", exact: true }).click();
    await dialog(page, "Confirmer la suppression").getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page).toHaveURL(/\/login/);

    expect(backend.events.filter((e) => e !== "auth:logout")).toEqual(["auth:refresh", "function:delete-account"]);
    expect(backend.events.indexOf("auth:refresh")).toBeLessThan(backend.events.indexOf("function:delete-account"));
    expect(backend.events).toContain("auth:logout");
    expect(backend.functionCalls[0]).toMatchObject({ name: "delete-account", method: "POST", authorized: true });
    expect(profileOf(backend, ME)).toBeUndefined();
    expect(membersOf(backend)).toEqual([LEA, TOM]);
    await context.close();
  });

  const runDeleteAccount = async (page: Page) => {
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await page.getByRole("button", { name: "Supprimer mon compte" }).click();
    await dialog(page, "Supprimer mon compte ?").getByRole("button", { name: "Supprimer", exact: true }).click();
    await dialog(page, "Confirmer la suppression").getByRole("button", { name: "Supprimer définitivement" }).click();
  };

  test("supprimer mon compte : session impossible à renouveler hors ligne, message de l'app, delete-account jamais appelée", async ({ browser }) => {
    // supabase-js retente le renouvellement jusqu'à ~30 s avant d'abandonner : délai long assumé.
    test.setTimeout(90_000);
    const backend = familyBackend();
    backend.refreshMode = "offline";
    const { page, context } = await open(backend, browser);
    await runDeleteAccount(page);
    await expect(dialog(page, "Confirmer la suppression")).toContainText("Tu sembles hors ligne. Vérifie ta connexion puis réessaie.", {
      timeout: 60_000,
    });
    expect(backend.functionCalls).toHaveLength(0);
    expect(profileOf(backend, ME)).toBeTruthy();
    await context.close();
  });

  test("supprimer mon compte : session expirée, delete-account n'est jamais appelée et l'utilisateur est renvoyé à la connexion", async ({ browser }) => {
    const backend = familyBackend();
    backend.refreshMode = "expired";
    const { page, context } = await open(backend, browser);
    await runDeleteAccount(page);
    // Le renouvellement refusé met fin à la session : le garde des pages privées renvoie à /login.
    await expect(page).toHaveURL(/\/login/);
    expect(backend.functionCalls).toHaveLength(0);
    expect(profileOf(backend, ME)).toBeTruthy();
    await context.close();
  });

  test("supprimer mon compte : échec de la fonction, message de l'app, compte et session intacts", async ({ browser }) => {
    const backend = familyBackend();
    backend.deleteAccountMode = "fail";
    const { page, context } = await open(backend, browser);
    await runDeleteAccount(page);
    await expect(dialog(page, "Confirmer la suppression")).toContainText("Impossible de supprimer le compte pour le moment. Réessaie plus tard.");
    expect(backend.functionCalls).toHaveLength(1);
    expect(profileOf(backend, ME)).toBeTruthy();
    expect(backend.events).not.toContain("auth:logout");
    await expect(page).toHaveURL(/\/profile/);
    // Réessayer après l'échec : la boîte reste utilisable.
    backend.deleteAccountMode = "ok";
    await dialog(page, "Confirmer la suppression").getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page).toHaveURL(/\/login/);
    expect(profileOf(backend, ME)).toBeUndefined();
    await context.close();
  });
});

// ------------------------------------------------------------------ anglais et mobile

test.describe("anglais et mobile", () => {
  test("anglais : écran du foyer, invitation et confirmations", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser, { locale: "en-US" });
    await expect(page.getByRole("heading", { level: 2, name: "My household" })).toBeVisible();
    await expect(page.locator(".pf-hh-head .ui-chip")).toHaveText("You're the admin");
    await page.getByRole("button", { name: "Invite a member" }).click();
    const modal = dialog(page, "Invite to the household");
    await modal.getByRole("button", { name: "Copy invite" }).click();
    await expect(modal.getByRole("button", { name: "Invite copied" })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe('Join our household "Maison" on Weatly! Invite code: ABC123');
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Leave household" }).click();
    await expect(dialog(page, "Leave household")).toContainText("You're the admin. Choose who takes over the role");
    await expect(dialog(page, "Leave household").getByRole("button", { name: "Pass on and leave" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Settings/ }).click();
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(dialog(page, "Delete my account?")).toBeVisible();
    await context.close();
  });

  test("mobile 375 px : créer, rejoindre et inviter restent utilisables sans défilement horizontal", async ({ browser }) => {
    const backend = soloBackend();
    const { page, context } = await open(backend, browser, { viewport: { width: 375, height: 800 } });
    await householdRow(page).click();
    await page.getByLabel("Code d'invitation").fill("LEA999");
    await page.getByRole("button", { name: "Rejoindre", exact: true }).click();
    await expect(page.locator(".pf-hh-name")).toHaveText("Chez Léa");
    await page.getByRole("button", { name: "Inviter un membre" }).click();
    const modal = dialog(page, "Inviter dans le foyer");
    await expect(modal).toBeVisible();
    const box = await modal.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await context.close();
  });
});

// ------------------------------------------------------------------ axe-core

test.describe("accessibilité (axe-core)", () => {
  const scan = async (page: Page) => {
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

  test("foyer (admin), invitation, membre, successeur et confirmations sans violation", async ({ browser }) => {
    const backend = familyBackend();
    backend.seedInvite({ household_id: H, invited_by: ME, email: "proche@example.test" });
    const { page, context } = await open(backend, browser);
    await expect(page.locator(".pf-person__name", { hasText: "proche@example.test" })).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: "Inviter un membre" }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /^Léa/ }).click();
    expect(await scan(page)).toEqual([]);
    await dialog(page, "Membre du foyer").getByRole("button", { name: /Retirer du foyer/ }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Quitter le foyer" }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Renommer le foyer" }).click();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });

  test("aucun foyer (invitation reçue), infos, paramètres et zone sensible sans violation", async ({ browser }) => {
    const backend = soloBackend();
    backend.seedInvite({ household_id: "h-lea", invited_by: LEA, email: ME_EMAIL });
    const { page, context } = await open(backend, browser);
    await expect(page.getByRole("button", { name: "Accepter" })).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: /Mes informations/ }).click();
    await page.getByLabel("Pseudo").fill("Léa");
    await expect(page.getByText("Ce pseudo est déjà pris.")).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.getByLabel("Pseudo").fill("chef_lucie");
    await expect(page.getByText("Disponible")).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await page.getByRole("button", { name: /Paramètres/ }).click();
    expect(await scan(page)).toEqual([]);
    await page.getByRole("button", { name: "Effacer toutes mes données" }).click();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Supprimer mon compte" }).click();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });

  test("anglais, mobile 375 px : liste et détail sans violation", async ({ browser }) => {
    const backend = familyBackend();
    const { page, context } = await open(backend, browser, { locale: "en-US", viewport: { width: 375, height: 800 } });
    expect(await scan(page)).toEqual([]);
    await householdRow(page).click();
    expect(await scan(page)).toEqual([]);
    await context.close();
  });
});

// ------------------------------------------------------------------ adresse et pseudo longs, avatar

test.describe("adresse et pseudo longs", () => {
  const LONG_EMAIL = "abcdefghij1234567890klmnopqrstuvwxyz@privaterelay.appleid.com";
  const LONG_PSEUDO = "UnPseudoVraimentTresLongSansEspaceAucun";

  for (const width of [375, 768, 1024, 1280, 1920]) {
    test(`${width} px : la carte d'identité garde l'adresse et le pseudo entiers, à la ligne`, async ({ browser }) => {
      const backend = aloneBackend();
      profileOf(backend, ME).pseudo = LONG_PSEUDO;
      const { page, context } = await open(backend, browser, { email: LONG_EMAIL, viewport: { width, height: 900 } });
      const card = page.locator(".pf-hero").locator("xpath=..");
      const email = page.locator(".pf-hero__email");
      const name = page.locator(".pf-hero__name");
      await expect(email).toHaveText(LONG_EMAIL);
      await expect(name).toHaveText(LONG_PSEUDO);
      const box = (await card.boundingBox())!;
      for (const el of [email, name]) {
        const b = (await el.boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
        // rien n'est coupé : le contenu tient dans la boîte
        expect(await el.evaluate((n) => n.scrollWidth <= n.clientWidth)).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await context.close();
    });
  }

  test("avatar : l'initiale reste visible tant que la photo ne s'est pas chargée", async ({ browser }) => {
    const backend = aloneBackend();
    profileOf(backend, ME).pseudo = "jibustest";
    profileOf(backend, ME).avatar_url = `${SUPABASE_ORIGIN}/storage/v1/object/public/media/profiles/me/avatar.jpg`;
    const context = await browser.newContext({ locale: "fr-FR", viewport: { width: 1280, height: 900 } });
    await backend.install(context, ME, ME_EMAIL);
    // la photo ne répond jamais
    await context.route("**/storage/v1/object/public/**", () => undefined);
    const page = await context.newPage();
    await page.goto("/profile");
    const avatar = page.locator(".pf-hero__photo .ui-avatar");
    await expect(avatar).toContainText("J");
    await expect(avatar.locator("span")).toBeVisible();
    await context.close();
  });
});
