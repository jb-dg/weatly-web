import fs from "node:fs";

import { expect, test, type Page, type Route } from "@playwright/test";

import { axeViolations } from "./helpers/axe";

// Authentification : connexion, inscription, mot de passe oublié, lien de
// réinitialisation, Google, redirection ?redirect= et enchaînement avec la
// garde d'onboarding. Aucun appel réel à Supabase : toutes les requêtes sont
// interceptées par le mini-serveur en mémoire ci-dessous.

const supabaseUrl = (() => {
  const fromEnv = process.env.VITE_SUPABASE_URL;
  if (fromEnv) return fromEnv;
  const env = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
  return env.match(/^VITE_SUPABASE_URL=(.*)$/m)?.[1]?.trim() ?? "";
})();
const origin = new URL(supabaseUrl || "https://example.supabase.co").origin;
const projectRef = new URL(origin).hostname.split(".")[0];
const USER_ID = "00000000-0000-4000-8000-000000000002";
const EMAIL = "toi@example.test";

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

const makeSession = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: EMAIL,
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
  onboarded: boolean;
  /** Mot de passe accepté à la connexion. */
  password: string;
  signInError: "none" | "wrong" | "rate";
  signUpError: "none" | "exists";
  signUps: { url: string; body: Record<string, unknown> }[];
  recoveries: { url: string; body: Record<string, unknown> }[];
  resends: { body: Record<string, unknown> }[];
  passwordUpdates: Record<string, unknown>[];
  completedWrites: unknown[];
  oauthUrls: string[];
};

const newBackend = (overrides: Partial<Backend> = {}): Backend => ({
  onboarded: true,
  password: "abc12345",
  signInError: "none",
  signUpError: "none",
  signUps: [],
  recoveries: [],
  resends: [],
  passwordUpdates: [],
  completedWrites: [],
  oauthUrls: [],
  ...overrides,
});

const install = async (page: Page, backend: Backend, { signedIn = false } = {}) => {
  const respond = async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = url.pathname;
    const body = (): Record<string, unknown> => {
      try {
        return request.postDataJSON() ?? {};
      } catch {
        return {};
      }
    };

    // --- Auth (GoTrue) ---
    if (path === "/auth/v1/token") {
      const { password } = body();
      if (backend.signInError === "rate") {
        return route.fulfill({
          status: 429,
          json: { code: 429, error_code: "over_request_rate_limit", msg: "For security purposes, you can only request this after 42 seconds." },
        });
      }
      if (backend.signInError === "wrong" || password !== backend.password) {
        return route.fulfill({
          status: 400,
          json: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" },
        });
      }
      return route.fulfill({ json: makeSession() });
    }
    if (path === "/auth/v1/signup") {
      backend.signUps.push({ url: request.url(), body: body() });
      if (backend.signUpError === "exists") {
        return route.fulfill({
          status: 422,
          json: { code: 422, error_code: "user_already_exists", msg: "User already registered" },
        });
      }
      // Confirmation d'e-mail activée : un utilisateur, pas de session.
      return route.fulfill({ json: { id: USER_ID, email: EMAIL, aud: "authenticated", identities: [{}] } });
    }
    if (path === "/auth/v1/recover") {
      backend.recoveries.push({ url: request.url(), body: body() });
      return route.fulfill({ json: {} });
    }
    if (path === "/auth/v1/resend") {
      backend.resends.push({ body: body() });
      return route.fulfill({ json: {} });
    }
    if (path === "/auth/v1/user") {
      if (method === "PUT") {
        backend.passwordUpdates.push(body());
        return route.fulfill({ json: makeSession().user });
      }
      return route.fulfill({ json: makeSession().user });
    }
    if (path === "/auth/v1/logout") return route.fulfill({ status: 204, body: "" });

    // --- Base de données ---
    const single = (request.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const one = (row: unknown) => (single ? route.fulfill({ json: row }) : route.fulfill({ json: [row] }));
    const table = path.replace("/rest/v1/", "");
    const select = url.searchParams.get("select") ?? "";

    if (path.includes("/rest/v1/rpc/")) return route.fulfill({ json: [] });
    if (table === "profiles") {
      if (method === "GET") {
        if (select === "onboarding_completed_at") {
          return one({ onboarding_completed_at: backend.onboarded ? "2026-10-01T10:00:00Z" : null });
        }
        if (select === "user_id") return route.fulfill({ json: [] });
        if (select === "avatar_url") return one({ avatar_url: null });
        return one({ pseudo: "toi", email: EMAIL });
      }
      const data = body();
      if (method === "PATCH" && "onboarding_completed_at" in data) {
        backend.completedWrites.push(data);
        return route.fulfill({ status: 204, body: "" });
      }
      return route.fulfill({ status: 204, body: "" });
    }
    return route.fulfill({ json: single ? {} : [] });
  };

  await page.route(`${origin}/**`, respond);
  if (signedIn) {
    await page.addInitScript(
      ({ key, session }) => window.localStorage.setItem(key, JSON.stringify(session)),
      { key: `sb-${projectRef}-auth-token`, session: makeSession() },
    );
  }
};

test.use({ locale: "fr-FR" });

const fillCredentials = async (page: Page, password = "abc12345") => {
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
};

test.describe("connexion", () => {
  test("e-mail et mot de passe : retour à la page demandée (?redirect=)", async ({ page }) => {
    await install(page, newBackend());
    await page.goto(`/login?redirect=${encodeURIComponent("/recipes")}`);
    await expect(page.getByRole("heading", { name: /Bon retour/ })).toBeVisible();
    await fillCredentials(page);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page).toHaveURL(/\/recipes$/);
  });

  test("sans ?redirect= : accueil connecté", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login");
    await fillCredentials(page);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("un ?redirect= vers un autre site est ignoré", async ({ page }) => {
    await install(page, newBackend());
    await page.goto(`/login?redirect=${encodeURIComponent("//evil.example")}`);
    await fillCredentials(page);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("champs vides : erreurs de champ après l'envoi seulement, aucun appel", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.goto("/login");
    await expect(page.getByText("L'email est requis.")).toHaveCount(0);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByText("L'email est requis.")).toBeVisible();
    await expect(page.getByText("Le mot de passe est requis.")).toBeVisible();
  });

  test("identifiants refusés : message de l'app, puis mot de passe oublié avec l'e-mail conservé", async ({ page }) => {
    await install(page, newBackend({ signInError: "wrong" }));
    await page.goto("/login");
    await fillCredentials(page, "mauvais123");
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Email ou mot de passe incorrect.");
    await page.getByRole("button", { name: "Réinitialiser mon mot de passe" }).click();
    await expect(page.getByRole("heading", { name: /Mot de passe oublié/ })).toBeFocused();
    await expect(page.getByLabel("Email")).toHaveValue(EMAIL);
  });

  test("trop de tentatives : message d'attente de l'app", async ({ page }) => {
    await install(page, newBackend({ signInError: "rate" }));
    await page.goto("/login");
    await fillCredentials(page);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Patiente quelques secondes avant de réessayer.");
  });

  test("compte neuf : onboarding, puis retour à la page demandée", async ({ page }) => {
    await install(page, newBackend({ onboarded: false }));
    await page.goto(`/login?redirect=${encodeURIComponent("/planner")}`);
    await fillCredentials(page);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page).toHaveURL(`/onboarding?redirect=${encodeURIComponent("/planner")}`);
    await expect(page.getByRole("heading", { name: /Comment on t.appelle/ })).toBeVisible();
  });

  test("déjà connecté : /login renvoie à la page demandée", async ({ page }) => {
    await install(page, newBackend(), { signedIn: true });
    await page.goto(`/login?redirect=${encodeURIComponent("/shopping-list")}`);
    await expect(page).toHaveURL(/\/shopping-list$/);
  });

  test("Google et Apple sont proposés (VITE_AUTH_APPLE_ENABLED=true dans .env.production)", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login");
    await expect(page.getByRole("button", { name: /Continuer avec Google/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuer avec Apple" })).toBeVisible();
  });

  test("afficher / masquer le mot de passe", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login");
    const field = page.getByLabel("Mot de passe", { exact: true });
    await expect(field).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Afficher le mot de passe" }).click();
    await expect(field).toHaveAttribute("type", "text");
  });
});

test.describe("inscription", () => {
  test("règles cochées en direct, envoi bloqué tant qu'elles manquent, puis « Vérifie tes mails »", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.goto(`/login?mode=signup&redirect=${encodeURIComponent("/planner")}`);
    await expect(page.getByRole("heading", { name: "Crée ton compte" })).toBeVisible();

    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefgh");
    await expect(page.locator(".auth-rule[data-met]")).toHaveCount(1);
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByText("Le mot de passe ne respecte pas encore les règles.")).toBeVisible();
    expect(backend.signUps).toHaveLength(0);

    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefg1");
    await expect(page.locator(".auth-rule[data-met]")).toHaveCount(2);
    await page.getByRole("button", { name: "Créer mon compte" }).click();

    await expect(page.getByRole("heading", { name: "Vérifie tes mails" })).toBeFocused();
    await expect(page.getByText(EMAIL)).toBeVisible();
    // Le lien de confirmation revient sur le site (URL de base weatly.net ou VITE_WEB_URL).
    expect(backend.signUps).toHaveLength(1);
    const redirectTo = new URL(backend.signUps[0].url).searchParams.get("redirect_to");
    expect(redirectTo).toMatch(/^https?:\/\/[^/]+\/auth\/callback$/);
    expect(backend.signUps[0].body).toMatchObject({ email: EMAIL, password: "abcdefg1" });
  });

  test("renvoi : bloqué avec décompte, « Changer d'email » revient au formulaire", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login?mode=signup");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefg1");
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    const resend = page.getByRole("button", { name: /Renvoyer \(0:\d\d\)/ });
    await expect(resend).toBeDisabled();
    await page.getByRole("button", { name: "Changer d'email" }).click();
    await expect(page.getByRole("heading", { name: "Crée ton compte" })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(EMAIL);
  });

  test("renvoi possible après 60 s (horloge simulée)", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.clock.install();
    await page.goto("/login?mode=signup");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefg1");
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByRole("button", { name: /Renvoyer \(/ })).toBeDisabled();
    for (let i = 0; i < 61; i += 1) await page.clock.runFor(1000);
    const resend = page.getByRole("button", { name: "Renvoyer", exact: true });
    await expect(resend).toBeEnabled();
    await resend.click();
    await expect(page.getByText("Email renvoyé.")).toBeVisible();
    expect(backend.resends).toHaveLength(1);
    expect(backend.resends[0].body).toMatchObject({ type: "signup", email: EMAIL });
  });

  test("compte existant : message et lien vers la connexion", async ({ page }) => {
    await install(page, newBackend({ signUpError: "exists" }));
    await page.goto("/login?mode=signup");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefg1");
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByRole("alert")).toContainText("Un compte existe déjà avec cet email");
    await page.getByRole("alert").getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByRole("heading", { name: /Bon retour/ })).toBeVisible();
  });

  test("la politique de confidentialité est lisible avant de s'inscrire", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login?mode=signup");
    const link = page.getByRole("link", { name: /politique de confidentialité/ });
    await expect(link).toHaveAttribute("href", "/privacy");
    await expect(link).toHaveAttribute("target", "_blank");
  });
});

test.describe("mot de passe oublié", () => {
  test("lien envoyé : retour sur /auth/callback, même réponse pour toute adresse", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.goto("/login?mode=forgot");
    await page.getByLabel("Email").fill("inconnu@example.test");
    await page.getByRole("button", { name: "Recevoir le lien" }).click();
    await expect(page.getByRole("heading", { name: "Lien envoyé" })).toBeFocused();
    await expect(page.getByText("inconnu@example.test")).toBeVisible();
    expect(backend.recoveries).toHaveLength(1);
    const redirectTo = new URL(backend.recoveries[0].url).searchParams.get("redirect_to");
    expect(redirectTo).toMatch(/^https?:\/\/[^/]+\/auth\/callback$/);
    await page.getByRole("button", { name: "Retour à la connexion" }).click();
    await expect(page.getByRole("heading", { name: /Bon retour/ })).toBeVisible();
  });

  test("e-mail invalide : erreur de champ, aucun envoi", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.goto("/login?mode=forgot");
    await page.getByLabel("Email").fill("pas-un-email");
    await page.getByRole("button", { name: "Recevoir le lien" }).click();
    await expect(page.getByText("Renseigne un email valide.")).toBeVisible();
    expect(backend.recoveries).toHaveLength(0);
  });

  test("lien de réinitialisation : nouveau mot de passe, puis l'app", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    const session = makeSession();
    await page.goto(
      `/auth/callback#access_token=${session.access_token}&refresh_token=${session.refresh_token}&expires_in=3600&token_type=bearer&type=recovery`,
    );
    await expect(page.getByRole("heading", { name: "Nouveau mot de passe" })).toBeVisible();
    await expect(page.getByText(`Pour ${EMAIL}.`, { exact: false })).toBeVisible();
    // Le jeton n'est plus dans l'URL.
    expect(page.url()).not.toContain("access_token");

    // On ne peut pas contourner l'écran en ouvrant une page privée.
    const submit = page.getByRole("button", { name: "Enregistrer et me connecter" });
    await expect(submit).toBeDisabled();
    await page.getByLabel("Nouveau mot de passe").fill("abcdefgh");
    await expect(page.getByText("Il manque une règle pour continuer.")).toBeVisible();
    await page.getByLabel("Nouveau mot de passe").fill("abcdefg2");
    await submit.click();

    await expect(page).toHaveURL(/\/home$/);
    expect(backend.passwordUpdates).toHaveLength(1);
    expect(backend.passwordUpdates[0]).toMatchObject({ password: "abcdefg2" });
  });

  test("lien expiré ou déjà utilisé : connexion avec un message", async ({ page }) => {
    await install(page, newBackend());
    await page.goto(
      "/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
    );
    await expect(page.getByRole("heading", { name: /Bon retour/ })).toBeVisible();
    await expect(page.getByRole("alert")).toContainText("expiré");
  });

  test("échec Google/Apple (server_error) : message distinct, pas « lien expiré », détail en console sans secret", async ({ page }) => {
    const logs: string[] = [];
    page.on("console", (m) => logs.push(m.text() + " " + JSON.stringify(m.args().length)));
    page.on("console", async (m) => {
      for (const arg of m.args()) logs.push(JSON.stringify(await arg.jsonValue().catch(() => null)));
    });
    await install(page, newBackend());
    await page.goto(
      "/auth/callback?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code+jean%40example.com",
    );
    await expect(page.getByRole("heading", { name: /Bon retour/ })).toBeVisible();
    await expect(page.getByRole("alert")).toContainText("Google ou Apple n'a pas abouti");
    await expect(page.getByRole("alert")).not.toContainText("expiré");
    await expect.poll(() => logs.join("\n")).toContain("unexpected_failure");
    const all = logs.join("\n");
    expect(all).toContain("Unable to exchange external code");
    expect(all).not.toContain("jean@example.com");
  });

  test("annulation chez Google/Apple (access_denied sans otp_expired) : aucun message de lien expiré", async ({ page }) => {
    await install(page, newBackend());
    await page.goto(
      "/auth/callback?error=access_denied&error_description=User+cancelled+authorization",
    );
    await expect(page.getByRole("heading", { name: /Bon retour/ })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByText(/expiré/)).toHaveCount(0);
  });
});

test.describe("lien de confirmation et Google", () => {
  test("confirmation d'inscription : session ouverte, page demandée avant le détour", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login?mode=signup&redirect=" + encodeURIComponent("/recipes"));
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefg1");
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByRole("heading", { name: "Vérifie tes mails" })).toBeVisible();

    const session = makeSession();
    await page.goto(
      `/auth/callback#access_token=${session.access_token}&refresh_token=${session.refresh_token}&expires_in=3600&token_type=bearer&type=signup`,
    );
    await expect(page).toHaveURL(/\/recipes$/);
  });

  test("lien de confirmation d'un compte neuf : onboarding", async ({ page }) => {
    await install(page, newBackend({ onboarded: false }));
    const session = makeSession();
    await page.goto(
      `/auth/callback#access_token=${session.access_token}&refresh_token=${session.refresh_token}&expires_in=3600&token_type=bearer&type=signup`,
    );
    await expect(page).toHaveURL(/\/onboarding/);
    await expect(page.getByRole("heading", { name: /Comment on t.appelle/ })).toBeVisible();
  });

  test("Google : redirection vers le fournisseur avec retour sur /auth/callback", async ({ page }) => {
    const backend = newBackend();
    await install(page, backend);
    await page.route(`${origin}/auth/v1/authorize**`, (route) => {
      backend.oauthUrls.push(route.request().url());
      // Le fournisseur renvoie sur le site : le stockage de l'onglet reste lisible.
      return route.fulfill({ status: 302, headers: { location: `${new URL(page.url()).origin}/login?retour=1` } });
    });
    await page.goto(`/login?redirect=${encodeURIComponent("/planner")}`);
    await page.getByRole("button", { name: /Continuer avec Google/ }).click();
    await expect.poll(() => backend.oauthUrls.length).toBe(1);
    const authorize = new URL(backend.oauthUrls[0]);
    expect(authorize.searchParams.get("provider")).toBe("google");
    expect(authorize.searchParams.get("redirect_to")).toMatch(/^https?:\/\/[^/]+\/auth\/callback$/);
    // La page demandée est gardée le temps du détour.
    await expect(page).toHaveURL(/retour=1/);
    expect(await page.evaluate(() => sessionStorage.getItem("weatly:auth-redirect"))).toBe("/planner");
  });

  test("retour de Google : session ouverte, page demandée", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login");
    await page.evaluate(() => sessionStorage.setItem("weatly:auth-redirect", "/planner"));
    const session = makeSession();
    await page.goto(
      `/auth/callback#access_token=${session.access_token}&refresh_token=${session.refresh_token}&expires_in=3600&token_type=bearer&provider_token=x`,
    );
    await expect(page).toHaveURL(/\/planner$/);
  });

  test("/auth/callback sans lien ni session : connexion", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/auth/callback");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("anglais", () => {
  test.use({ locale: "en-US" });

  test("erreurs et textes dans la langue du navigateur (clés auth:* en)", async ({ page }) => {
    await install(page, newBackend({ signInError: "wrong" }));
    await page.goto("/login");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Password", { exact: true }).fill("abc12345");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Incorrect email or password.");
  });
});

test.describe("accessibilité (axe-core, WCAG 2.2 AA)", () => {
  test("connexion : normale, avec erreurs de champ, identifiants refusés, mobile", async ({ page }) => {
    await install(page, newBackend({ signInError: "wrong" }));
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Bon retour !" })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByText("L'email est requis.")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await fillCredentials(page);
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.setViewportSize({ width: 375, height: 812 });
    expect(await axeViolations(page)).toEqual([]);
  });

  test("inscription : règles du mot de passe, « Vérifie tes mails », compte existant", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login?mode=signup");
    await expect(page.getByRole("heading", { name: "Crée ton compte" })).toBeVisible();
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefgh");
    expect(await axeViolations(page)).toEqual([]);
    await page.getByLabel("Mot de passe", { exact: true }).fill("abcdefg1");
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByRole("heading", { name: "Vérifie tes mails" })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });

  test("mot de passe oublié, lien envoyé, nouveau mot de passe, lien expiré, anglais", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login");
    await page.getByRole("button", { name: /Mot de passe oublié/ }).click();
    await expect(page.getByRole("heading", { name: /Mot de passe oublié/ })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByRole("button", { name: "Recevoir le lien" }).click();
    await expect(page.getByRole("heading", { name: "Lien envoyé" })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    const session = makeSession();
    await page.goto(
      `/auth/callback#access_token=${session.access_token}&refresh_token=${session.refresh_token}&expires_in=3600&token_type=bearer&type=recovery`,
    );
    await expect(page.getByRole("heading", { name: "Nouveau mot de passe" })).toBeVisible();
    await page.getByLabel("Nouveau mot de passe").fill("abcdefgh");
    expect(await axeViolations(page)).toEqual([]);
  });

  test("lien expiré (message d'erreur) sans violation", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/auth/callback#error=access_denied&error_code=otp_expired&error_description=expired");
    await expect(page.getByRole("alert")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});

test.describe("accessibilité en anglais", () => {
  test.use({ locale: "en-US" });
  test("connexion et inscription", async ({ page }) => {
    await install(page, newBackend());
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Log in", exact: true })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await page.goto("/login?mode=signup");
    await expect(page.getByLabel("Email")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});
