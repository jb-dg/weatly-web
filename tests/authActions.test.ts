import { describe, expect, it, vi } from "vitest";

import { createAuthActions, type AuthClient } from "@/lib/auth/actions";
import { authCallbackUrl } from "@/lib/auth/redirect";

const ok = { data: {}, error: null };

const makeClient = (overrides: Partial<Record<keyof AuthClient, unknown>> = {}) => {
  const client = {
    signInWithPassword: vi.fn(async () => ok),
    signUp: vi.fn(async () => ok),
    resetPasswordForEmail: vi.fn(async () => ok),
    resend: vi.fn(async () => ok),
    updateUser: vi.fn(async () => ok),
    signInWithOAuth: vi.fn(async () => ok),
    ...overrides,
  };
  return client as unknown as AuthClient & typeof client;
};

const BASE = "https://weatly.net/auth/callback";

describe("actions d'authentification du web", () => {
  it("connexion : e-mail nettoyé, mot de passe intact", async () => {
    const client = makeClient();
    const result = await createAuthActions(client, () => BASE).signIn({
      email: "  toi@exemple.fr ",
      password: " Mdp 12345 ",
    });
    expect(result).toEqual({ ok: true });
    expect(client.signInWithPassword).toHaveBeenCalledWith({
      email: "toi@exemple.fr",
      password: " Mdp 12345 ",
    });
  });

  it("inscription, renvoi et mot de passe oublié reviennent sur https://weatly.net/auth/callback", async () => {
    const client = makeClient();
    const actions = createAuthActions(client, () => authCallbackUrl("https://weatly.net/"));
    await actions.signUp({ email: "toi@exemple.fr", password: "abc12345" });
    await actions.resendSignupConfirmation("toi@exemple.fr");
    await actions.requestPasswordReset(" toi@exemple.fr ");
    expect(client.signUp).toHaveBeenCalledWith({
      email: "toi@exemple.fr",
      password: "abc12345",
      options: { emailRedirectTo: BASE },
    });
    expect(client.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "toi@exemple.fr",
      options: { emailRedirectTo: BASE },
    });
    expect(client.resetPasswordForEmail).toHaveBeenCalledWith("toi@exemple.fr", { redirectTo: BASE });
  });

  it("Google : redirection OAuth vers la même page de retour", async () => {
    const client = makeClient();
    await createAuthActions(client, () => BASE).signInWithProvider("google");
    expect(client.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: BASE },
    });
  });

  it("nouveau mot de passe : updateUser({ password })", async () => {
    const client = makeClient();
    await createAuthActions(client, () => BASE).updatePassword("abc12345");
    expect(client.updateUser).toHaveBeenCalledWith({ password: "abc12345" });
  });

  it("rend l'erreur de Supabase, sans lever", async () => {
    const error = new Error("Invalid login credentials");
    const client = makeClient({ signInWithPassword: vi.fn(async () => ({ data: {}, error })) });
    const result = await createAuthActions(client, () => BASE).signIn({ email: "a@b.fr", password: "x" });
    expect(result).toEqual({ ok: false, error });
  });

  it("rend aussi une panne réseau (exception) comme une erreur", async () => {
    const client = makeClient({
      resetPasswordForEmail: vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    });
    const result = await createAuthActions(client, () => BASE).requestPasswordReset("a@b.fr");
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.message).toBe("Failed to fetch");
  });
});
