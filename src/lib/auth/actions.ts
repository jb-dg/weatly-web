import type { AuthError, SupabaseClient } from "@supabase/supabase-js";

import { authCallbackUrl } from "./redirect";

// Actions d'authentification du web, équivalentes à celles de AuthContext de
// l'app (signIn, signUp, requestPasswordReset, resendSignupConfirmation,
// updatePassword, signInWithProvider). Le client Supabase est injecté (tests).
// Aucune ne lève : l'erreur est rendue telle quelle, l'écran la traduit avec
// formatAuthError (clés auth:errors.*, langue du moment).

export type AuthClient = Pick<
  SupabaseClient["auth"],
  "signInWithPassword" | "signUp" | "resetPasswordForEmail" | "resend" | "updateUser" | "signInWithOAuth"
>;

export type AuthActionResult = { ok: true } | { ok: false; error: AuthError | Error };

export type OAuthProvider = "google" | "apple";

export type AuthCredentials = { email: string; password: string };

const run = async (call: () => Promise<{ error: AuthError | null }>): Promise<AuthActionResult> => {
  try {
    const { error } = await call();
    return error ? { ok: false, error } : { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error : new Error(String(error)) };
  }
};

/** `redirectUrl` : URL de retour des e-mails et d'OAuth (authCallbackUrl() par défaut). */
export const createAuthActions = (
  client: AuthClient,
  redirectUrl: () => string = authCallbackUrl,
) => ({
  signIn: ({ email, password }: AuthCredentials) =>
    run(() => client.signInWithPassword({ email: email.trim(), password })),

  signUp: ({ email, password }: AuthCredentials) =>
    run(() =>
      client.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: redirectUrl() },
      }),
    ),

  requestPasswordReset: (email: string) =>
    run(() => client.resetPasswordForEmail(email.trim(), { redirectTo: redirectUrl() })),

  /** « Renvoyer » de l'écran « Vérifie tes mails » après l'inscription. */
  resendSignupConfirmation: (email: string) =>
    run(() =>
      client.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: redirectUrl() },
      }),
    ),

  updatePassword: (password: string) => run(() => client.updateUser({ password })),

  /** Redirige le navigateur vers le fournisseur ; la session arrive sur /auth/callback. */
  signInWithProvider: (provider: OAuthProvider) =>
    run(() => client.signInWithOAuth({ provider, options: { redirectTo: redirectUrl() } })),
});

export type AuthActions = ReturnType<typeof createAuthActions>;
