import fs from "node:fs";

import { expect, test, type Page } from "@playwright/test";

// Pages privées : garde d'authentification, rafraîchissement direct, langue
// (préférence / navigateur) et sélecteur de langue du profil. Aucun appel réel
// à Supabase : les requêtes sont interceptées, la session est factice.

const supabaseUrl = (() => {
  const fromEnv = process.env.VITE_SUPABASE_URL;
  if (fromEnv) return fromEnv;
  const env = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
  return env.match(/^VITE_SUPABASE_URL=(.*)$/m)?.[1]?.trim() ?? "";
})();
const projectRef = new URL(supabaseUrl || "https://example.supabase.co").hostname.split(".")[0];

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

const fakeSession = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    aud: "authenticated",
    role: "authenticated",
    email: "test@example.test",
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  return {
    access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: user.id, exp, role: "authenticated" })}.test`,
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    user,
  };
};

const mockSupabase = async (page: Page) => {
  await page.route(`${new URL(supabaseUrl || "https://example.supabase.co").origin}/**`, (route) => {
    const url = route.request().url();
    if (url.includes("/rest/v1/rpc/")) return route.fulfill({ json: [] });
    // Compte déjà onboardé (colonne remplie) : ces pages ne passent pas par le parcours.
    if (url.includes("/rest/v1/profiles") && url.includes("select=onboarding_completed_at")) {
      // maybeSingle() lit un tableau (Accept: application/json).
      return route.fulfill({ json: [{ onboarding_completed_at: "2026-10-01T10:00:00Z" }] });
    }
    if (url.includes("/rest/v1/")) {
      const single = (route.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
      return route.fulfill(single ? { status: 406, json: { code: "PGRST116" } } : { json: [] });
    }
    return route.fulfill({ json: {} });
  });
};

const signIn = async (page: Page, extraStorage: Record<string, string> = {}) => {
  await mockSupabase(page);
  await page.addInitScript(
    ({ key, session, extra }) => {
      window.localStorage.setItem(key, JSON.stringify(session));
      for (const [name, value] of Object.entries(extra)) window.localStorage.setItem(name, value);
    },
    { key: `sb-${projectRef}-auth-token`, session: fakeSession(), extra: extraStorage },
  );
};

test.describe("déconnecté", () => {
  test.use({ locale: "fr-FR" });

  for (const path of ["/planner", "/recipes/abc", "/profile", "/shopping-list", "/home"]) {
    test(`${path} en accès direct renvoie à la connexion puis y revient`, async ({ page }) => {
      await mockSupabase(page);
      await page.goto(path);
      await expect(page).toHaveURL(`/login?redirect=${encodeURIComponent(path)}`);
      await expect(page.getByRole("heading", { name: "Bon retour !" })).toBeVisible();
    });
  }

  test("un chemin inconnu affiche la page 404", async ({ page }) => {
    await page.goto("/nimporte-quoi");
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  });
});

test.describe("langue par défaut des pages privées = langue du navigateur", () => {
  test.describe("navigateur en allemand", () => {
    test.use({ locale: "de-DE" });
    test("non géré : anglais, comme l'app", async ({ page }) => {
      await mockSupabase(page);
      await page.goto("/login");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.getByRole("button", { name: "Log in", exact: true })).toBeVisible();
    });
  });

  test.describe("navigateur en français", () => {
    test.use({ locale: "fr-FR" });
    test("français", async ({ page }) => {
      await mockSupabase(page);
      await page.goto("/login");
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await expect(page.getByRole("button", { name: "Se connecter", exact: true })).toBeVisible();
    });

    test("une préférence enregistrée l'emporte", async ({ page }) => {
      await mockSupabase(page);
      await page.addInitScript(() => window.localStorage.setItem("weatly.languagePreference", "en"));
      await page.goto("/login");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  });
});

test.describe("connecté", () => {
  test.use({ locale: "fr-FR" });

  test("rafraîchissement direct sur /planner et /recipes/<id>", async ({ page }) => {
    await signIn(page);
    await page.goto("/planner");
    await expect(page).toHaveURL(/\/planner$/);
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/\/planner$/);
    await page.goto("/recipes/inconnue");
    await expect(page.getByText("Recette introuvable.")).toBeVisible();
  });

  test("« / » renvoie un utilisateur connecté vers /home", async ({ page }) => {
    await signIn(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/home$/);
  });

  test("sélecteur de langue du profil : Navigateur / Français / English, mémorisé", async ({ page }) => {
    await signIn(page);
    await page.goto("/profile");
    await page.getByRole("button", { name: /Paramètres/ }).click();
    await expect(page.getByRole("radio", { name: "Navigateur" })).toBeChecked();
    await expect(page.getByText("Suit la langue de ton navigateur (Français).")).toBeVisible();

    await page.getByRole("radio", { name: "English" }).check();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 2, name: "Settings" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("weatly.languagePreference"))).toBe("en");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "Planner" })).toBeVisible();

    await page.getByRole("button", { name: /Settings/ }).click();
    await page.getByRole("radio", { name: "Browser" }).check();
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    expect(await page.evaluate(() => localStorage.getItem("weatly.languagePreference"))).toBe("system");
  });
});
