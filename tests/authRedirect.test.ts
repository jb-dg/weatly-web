// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import { APP_URL, WEB_URL } from "@/lib/appConfig";
import {
  authCallbackUrl,
  forgetRememberedRedirect,
  loginPath,
  peekRememberedRedirect,
  rememberRedirect,
  safeRedirectPath,
} from "@/lib/auth/redirect";

describe("URL de retour des e-mails et d'OAuth", () => {
  it("a pour base https://weatly.net sans configuration", () => {
    expect(APP_URL).toBe("https://weatly.net");
    // Sans VITE_WEB_URL (build de production par défaut) ; avec, la valeur configurée.
    expect(WEB_URL).toBe((import.meta.env.VITE_WEB_URL?.trim() || APP_URL).replace(/\/+$/, ""));
    expect(authCallbackUrl("https://weatly.net")).toBe("https://weatly.net/auth/callback");
  });

  it("ignore la barre finale de la base et n'ajoute aucun paramètre", () => {
    expect(authCallbackUrl("https://weatly.net/")).toBe("https://weatly.net/auth/callback");
    expect(authCallbackUrl("http://localhost:5173")).toBe("http://localhost:5173/auth/callback");
    expect(authCallbackUrl("https://weatly.net")).not.toContain("?");
  });
});

describe("page à rouvrir après la connexion (?redirect=)", () => {
  it("n'accepte que des chemins internes", () => {
    expect(safeRedirectPath("/recipes/abc?x=1")).toBe("/recipes/abc?x=1");
    expect(safeRedirectPath("/planner")).toBe("/planner");
    expect(safeRedirectPath("//evil.example")).toBeNull();
    expect(safeRedirectPath("/\\evil.example")).toBeNull();
    expect(safeRedirectPath("https://evil.example")).toBeNull();
    expect(safeRedirectPath("javascript:alert(1)")).toBeNull();
    expect(safeRedirectPath("/\t/evil.example")).toBeNull();
    expect(safeRedirectPath("")).toBeNull();
    expect(safeRedirectPath(null)).toBeNull();
    expect(safeRedirectPath(undefined)).toBeNull();
  });

  it("ne renvoie jamais vers la connexion ou le retour d'e-mail (boucle)", () => {
    expect(safeRedirectPath("/login")).toBeNull();
    expect(safeRedirectPath("/login?redirect=%2Fhome")).toBeNull();
    expect(safeRedirectPath("/auth/callback")).toBeNull();
    // Un chemin qui commence seulement par les mêmes lettres reste valide.
    expect(safeRedirectPath("/loginfo")).toBe("/loginfo");
    expect(safeRedirectPath("/authors")).toBe("/authors");
  });

  it("construit le lien de connexion en gardant le retour et le mode", () => {
    expect(loginPath()).toBe("/login");
    expect(loginPath("/planner")).toBe("/login?redirect=%2Fplanner");
    expect(loginPath("/recipes/a?b=1", "signup")).toBe("/login?redirect=%2Frecipes%2Fa%3Fb%3D1&mode=signup");
    expect(loginPath("//evil.example", "forgot")).toBe("/login?mode=forgot");
  });
});

describe("page mémorisée pendant le détour par l'e-mail ou Google", () => {
  afterEach(() => window.sessionStorage.clear());

  it("garde la page demandée, la relit sans l'effacer, puis l'oublie", () => {
    rememberRedirect("/recipes/abc");
    expect(peekRememberedRedirect()).toBe("/recipes/abc");
    expect(peekRememberedRedirect()).toBe("/recipes/abc");
    forgetRememberedRedirect();
    expect(peekRememberedRedirect()).toBeNull();
  });

  it("n'enregistre pas un chemin douteux et efface l'ancien quand il n'y a pas de page", () => {
    rememberRedirect("/planner");
    rememberRedirect("https://evil.example");
    expect(peekRememberedRedirect()).toBeNull();
    rememberRedirect("/planner");
    rememberRedirect(null);
    expect(peekRememberedRedirect()).toBeNull();
  });
});
