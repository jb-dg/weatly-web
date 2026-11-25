import fs from "node:fs";

import { axeViolations } from "./helpers/axe";
import { expect, test, type Page, type Route } from "@playwright/test";

// Onboarding : garde d'authentification, parcours en 4 étapes, écriture unique de
// profiles.onboarding_completed_at. Aucun appel réel à Supabase : les requêtes sont
// interceptées (mini-serveur en mémoire ci-dessous) et la session est factice.

const supabaseUrl = (() => {
  const fromEnv = process.env.VITE_SUPABASE_URL;
  if (fromEnv) return fromEnv;
  const env = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
  return env.match(/^VITE_SUPABASE_URL=(.*)$/m)?.[1]?.trim() ?? "";
})();
const origin = new URL(supabaseUrl || "https://example.supabase.co").origin;
const projectRef = new URL(origin).hostname.split(".")[0];
const USER_ID = "00000000-0000-4000-8000-000000000001";

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

const fakeSession = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: "nouveau@example.test",
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  return {
    access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: USER_ID, exp, role: "authenticated" })}.test`,
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    user,
  };
};

type Backend = {
  profile: { pseudo: string; email: string; avatar_url: string | null; onboarding_completed_at: string | null } | null;
  household: { id: string; name: string; owner_id: string; invite_code: string } | null;
  takenPseudos: string[];
  statusCheck: "ok" | "fail";
  completedWrites: unknown[];
  pseudoWrites: string[];
  invites: { id: string; email: string; created_at: string }[];
  /** Réponse de `join_household_by_code` : un foyer rejoint, ou l'erreur PT429 (trop d'essais). */
  joinResult: "joined" | "tooMany";
  joinCalls: string[];
};

const newBackend = (overrides: Partial<Backend> = {}): Backend => ({
  profile: { pseudo: "nouveau", email: "nouveau@example.test", avatar_url: null, onboarding_completed_at: null },
  household: null,
  takenPseudos: [],
  statusCheck: "ok",
  completedWrites: [],
  pseudoWrites: [],
  invites: [],
  joinResult: "joined",
  joinCalls: [],
  ...overrides,
});

const install = async (page: Page, backend: Backend, { signedIn = true } = {}) => {
  const respond = async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const single = (request.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    // maybeSingle() sur un GET lit un tableau (Accept: application/json) ; single() lit un objet.
    const one = (row: unknown) =>
      single
        ? row
          ? route.fulfill({ json: row })
          : route.fulfill({ status: 406, json: { code: "PGRST116" } })
        : route.fulfill({ json: row ? [row] : [] });
    const table = url.pathname.replace("/rest/v1/", "");
    const select = url.searchParams.get("select") ?? "";

    if (url.pathname.endsWith("/rpc/join_household_by_code")) {
      backend.joinCalls.push(request.postDataJSON().p_code);
      if (backend.joinResult === "tooMany") {
        return route.fulfill({ status: 429, json: { code: "PT429", message: "Too many attempts", details: null, hint: null } });
      }
      backend.household = { id: "h9", name: "Chez Zoé", owner_id: "autre", invite_code: "K7M2QX9P4WDH" };
      return route.fulfill({ json: "h9" });
    }
    if (url.pathname.includes("/rest/v1/rpc/")) return route.fulfill({ json: [] });

    if (table === "profiles") {
      if (method === "GET") {
        if (select === "onboarding_completed_at") {
          if (backend.statusCheck === "fail") return route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } });
          return one(backend.profile && { onboarding_completed_at: backend.profile.onboarding_completed_at });
        }
        if (select === "user_id") {
          const pseudo = (url.searchParams.get("pseudo") ?? "").replace(/^eq\./, "");
          return route.fulfill({ json: backend.takenPseudos.includes(pseudo) ? [{ user_id: "autre" }] : [] });
        }
        if (select === "avatar_url") return one(backend.profile && { avatar_url: backend.profile.avatar_url });
        return one(backend.profile && { pseudo: backend.profile.pseudo, email: backend.profile.email });
      }
      const body = request.postDataJSON() ?? {};
      if (method === "PATCH" && "onboarding_completed_at" in body) {
        backend.completedWrites.push(body);
        if (backend.profile) backend.profile.onboarding_completed_at = body.onboarding_completed_at;
        return route.fulfill({ status: 204, body: "" });
      }
      if (method === "POST" && body.pseudo) {
        backend.pseudoWrites.push(body.pseudo);
        if (backend.profile) backend.profile.pseudo = body.pseudo;
        return route.fulfill({ status: 201, json: { user_id: USER_ID } });
      }
      return route.fulfill({ status: 204, body: "" });
    }

    if (table === "household_members") {
      if (method === "GET") return one(backend.household && { household_id: backend.household.id });
      return route.fulfill({ status: 201, body: "" });
    }
    if (table === "households") {
      if (method === "POST") {
        backend.household = { id: "h1", name: request.postDataJSON().name, owner_id: USER_ID, invite_code: "K7M2QX9P4WDH" };
        return route.fulfill({ status: 201, json: backend.household });
      }
      return one(backend.household);
    }
    if (table === "household_invites") {
      if (method === "POST") {
        backend.invites.push({ id: `i${backend.invites.length}`, email: request.postDataJSON().email, created_at: "2026-10-28T10:00:00Z" });
        return route.fulfill({ status: 201, body: "" });
      }
      return route.fulfill({ json: backend.invites });
    }

    return route.fulfill({ json: single ? {} : [] });
  };

  await page.route(`${origin}/**`, respond);
  if (signedIn) {
    await page.addInitScript(
      ({ key, session }) => window.localStorage.setItem(key, JSON.stringify(session)),
      { key: `sb-${projectRef}-auth-token`, session: fakeSession() },
    );
  }
};

test.use({ locale: "fr-FR" });

test.describe("garde d'authentification", () => {
  test("déconnecté : /onboarding renvoie à la connexion", async ({ page }) => {
    await install(page, newBackend(), { signedIn: false });
    await page.goto("/onboarding");
    await expect(page).toHaveURL(`/login?redirect=${encodeURIComponent("/onboarding")}`);
  });

  test("compte neuf : une page privée renvoie à l'onboarding puis y revient", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.goto("/planner");
    await expect(page).toHaveURL(`/onboarding?redirect=${encodeURIComponent("/planner")}`);
    await expect(page.getByRole("heading", { name: /Comment on t.appelle/ })).toBeVisible();
    await expect(page.getByText("Étape 1 sur 4")).toBeVisible();
  });

  test("ligne profiles absente (tout nouveau compte) : onboarding", async ({ page }) => {
    await install(page, newBackend({ profile: null }));
    await page.goto("/home");
    await expect(page).toHaveURL(/\/onboarding$/);
  });

  test("compte existant (colonne remplie) : pas de parcours, et /onboarding le renvoie à l'app", async ({ page }) => {
    const backend = newBackend();
    backend.profile!.onboarding_completed_at = "2026-10-01T10:00:00Z";
    await install(page, backend);
    await page.goto("/planner");
    await expect(page).toHaveURL(/\/planner$/);
    await page.goto("/onboarding?redirect=%2Frecipes");
    await expect(page).toHaveURL(/\/recipes$/);
    expect(backend.completedWrites).toHaveLength(0);
  });

  test("vérification impossible (erreur serveur) : l'accès à l'app n'est pas bloqué", async ({ page }) => {
    await install(page, newBackend({ statusCheck: "fail" }));
    await page.goto("/planner");
    await expect(page).toHaveURL(/\/planner$/);
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
  });

  test("réseau coupé : l'accès à l'app n'est pas bloqué", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.route(`${origin}/rest/v1/profiles*`, (route) => route.abort("internetdisconnected"));
    await page.goto("/planner");
    await expect(page).toHaveURL(/\/planner$/);
  });
});

test.describe("parcours", () => {
  test("pseudo, photo et foyer passés : colonne écrite une fois, retour à la page demandée", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.goto("/planner");

    // 1. Pseudo pré-rempli (celui de l'inscription), disponibilité, Continuer.
    const pseudo = page.getByLabel("Pseudo");
    await expect(pseudo).toBeFocused();
    await expect(pseudo).toHaveValue("nouveau");
    await pseudo.fill("chef_lucie");
    await expect(page.getByText("Disponible", { exact: true })).toBeVisible();
    await pseudo.press("Enter");
    await expect.poll(() => backend.pseudoWrites).toEqual(["chef_lucie"]);

    // 2. Photo facultative.
    await expect(page.getByText("Étape 2 sur 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ajoute une photo" })).toBeFocused();
    await page.getByRole("button", { name: "Passer cette étape" }).click();

    // 3. Foyer facultatif : « Plus tard ».
    await expect(page.getByText("Étape 3 sur 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Tu cuisines à plusieurs/ })).toBeVisible();
    expect(backend.completedWrites).toHaveLength(0);
    await page.getByRole("button", { name: "Plus tard — je cuisine seul" }).click();

    await expect(page).toHaveURL(/\/planner$/);
    expect(backend.completedWrites).toHaveLength(1);
    expect(backend.completedWrites[0]).toHaveProperty("onboarding_completed_at");
  });

  test("retour aux étapes 2 et 3 seulement", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/onboarding");
    await expect(page.getByRole("button", { name: "Étape précédente" })).toHaveCount(0);
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText("Étape 2 sur 4")).toBeVisible();
    await page.getByRole("button", { name: "Étape précédente" }).click();
    await expect(page.getByText("Étape 1 sur 4")).toBeVisible();
  });

  test("pseudo déjà pris : message et Continuer désactivé; trop court aussi", async ({ page }) => {
    await install(page, newBackend({ takenPseudos: ["lucie"] }));
    await page.goto("/onboarding");
    const pseudo = page.getByLabel("Pseudo");
    await pseudo.fill("lucie");
    await expect(page.getByText("Ce pseudo est déjà pris.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuer" })).toBeDisabled();
    await pseudo.fill("ab");
    await expect(page.getByRole("button", { name: "Continuer" })).toBeDisabled();
  });

  test("créer un foyer mène à Inviter (sans retour) ; Terminer écrit la colonne une fois", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.goto("/onboarding");
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.getByRole("button", { name: "Passer cette étape" }).click();

    await expect(page.getByRole("button", { name: "Créer le foyer" })).toBeDisabled();
    await page.getByPlaceholder(/^Nom du foyer/).fill("Famille Durand");
    await page.getByRole("button", { name: "Créer le foyer" }).click();

    await expect(page.getByText("Étape 4 sur 4")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Invite tes proches" })).toBeVisible();
    await expect(page.getByTestId("invite-code")).toHaveText("K7M2QX9P4WDH");
    await expect(page.getByRole("button", { name: "Étape précédente" })).toHaveCount(0);

    await page.getByPlaceholder("Email du proche").fill("proche@example.test");
    await page.getByRole("button", { name: "Enregistrer l'invitation" }).click();
    await expect(page.getByText("proche@example.test")).toBeVisible();
    await expect(page.getByText("en attente")).toBeVisible();
    // Une invitation envoyée : « Inviter plus tard » disparaît.
    await expect(page.getByRole("button", { name: "Inviter plus tard" })).toHaveCount(0);

    // Retour navigateur : on reste sur « Inviter ».
    await page.goBack().catch(() => {});
    await expect(page.getByText("Étape 4 sur 4")).toBeVisible();

    await page.getByRole("button", { name: "Terminer" }).click();
    await expect(page).toHaveURL(/\/home$/);
    expect(backend.completedWrites).toHaveLength(1);
  });

  test("« J'ai un code » : trop d'essais (PT429) affiche le message dédié, on reste sur l'étape foyer", async ({ page }) => {
    const backend = newBackend({ joinResult: "tooMany" });
    await install(page, backend);
    await page.goto("/onboarding");
    await page.getByRole("button", { name: "Continuer" }).click();
    await page.getByRole("button", { name: "Passer cette étape" }).click();
    await expect(page.getByText("Étape 3 sur 4")).toBeVisible();

    await page.getByText("J'ai un code", { exact: true }).click();
    await page.getByLabel(/^Code/).fill("K7M2-QX9P-4WDH");
    await page.getByRole("button", { name: "Rejoindre le foyer" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Trop d'essais. Réessaie plus tard." })).toBeVisible();
    await expect(page.getByText("Impossible de rejoindre")).toHaveCount(0);
    await expect(page.getByText("Étape 3 sur 4")).toBeVisible();
    expect(backend.joinCalls).toEqual(["K7M2-QX9P-4WDH"]);
    expect(backend.completedWrites).toHaveLength(0);
    expect(await axeViolations(page)).toEqual([]);
  });

  for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 812 }]) {
    test(`code de 12 caractères lisible sans débordement (${viewport.width} px)`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await install(page, newBackend());
      await page.goto("/onboarding");
      await page.getByRole("button", { name: "Continuer" }).click();
      await page.getByRole("button", { name: "Passer cette étape" }).click();
      await page.getByPlaceholder(/^Nom du foyer/).fill("Famille Durand");
      await page.getByRole("button", { name: "Créer le foyer" }).click();
      const code = page.getByTestId("invite-code");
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
    });
  }

  test("anglais : textes de l'app en anglais", async ({ page }) => {
    await install(page, newBackend());
    await page.addInitScript(() => window.localStorage.setItem("weatly.languagePreference", "en"));
    await page.goto("/onboarding");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByText("Step 1 of 4")).toBeVisible();
  });
});

test.describe("mise en page", () => {
  test("mobile : une colonne, sans défilement horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await install(page, newBackend());
    await page.goto("/onboarding?step=3");
    await expect(page.getByRole("heading", { name: /Tu cuisines à plusieurs/ })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("grand écran : introduction à gauche, formulaire à droite", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await install(page, newBackend());
    await page.goto("/onboarding");
    const title = await page.getByRole("heading", { name: /Comment on t.appelle/ }).boundingBox();
    const field = await page.getByLabel("Pseudo").boundingBox();
    expect(title!.x + title!.width).toBeLessThanOrEqual(field!.x);
  });
});

test.describe("accessibilité (axe-core, WCAG 2.2 AA)", () => {
  test("les quatre étapes (pseudo, photo, foyer, invitation), bureau et mobile", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/onboarding");
    await expect(page.getByText("Étape 1 sur 4")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.setViewportSize({ width: 375, height: 812 });
    expect(await axeViolations(page)).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText("Étape 2 sur 4")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole("button", { name: "Passer cette étape" }).click();
    await expect(page.getByText("Étape 3 sur 4")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByPlaceholder(/^Nom du foyer/).fill("Famille Durand");
    await page.getByRole("button", { name: "Créer le foyer" }).click();
    await expect(page.getByText("Étape 4 sur 4")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });

  test("pseudo déjà pris (message d'erreur) sans violation", async ({ page }) => {
    await install(page, newBackend({ takenPseudos: ["lucie"] }));
    await page.goto("/onboarding");
    await page.getByLabel("Pseudo").fill("lucie");
    await expect(page.getByText("Ce pseudo est déjà pris.")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});
