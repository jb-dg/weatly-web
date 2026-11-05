import type { EmailOtpType } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";

const EMAIL_OTP_TYPES: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

const isEmailOtpType = (value: string): value is EmailOtpType =>
  EMAIL_OTP_TYPES.includes(value as EmailOtpType);

const extractAuthParams = (href: string): URLSearchParams => {
  const params = new URLSearchParams();
  const url = new URL(href);

  url.searchParams.forEach((value, key) => params.set(key, value));

  const hash = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
  if (hash) {
    new URLSearchParams(hash).forEach((value, key) => params.set(key, value));
  }

  return params;
};

export type AuthRedirectOutcome = {
  /** Un lien (code, jetons, token_hash) a été trouvé dans l'URL. */
  found: boolean;
  /** Lien de réinitialisation du mot de passe (type=recovery) accepté : choisir un nouveau mot de passe. */
  recovery: boolean;
  /** Lien refusé : expiré, déjà utilisé, ou erreur renvoyée par Supabase dans l'URL. */
  failed: boolean;
};

const NOTHING: AuthRedirectOutcome = { found: false, recovery: false, failed: false };

export const consumeAuthRedirect = async (): Promise<AuthRedirectOutcome> => {
  if (typeof window === "undefined") return NOTHING;

  const params = extractAuthParams(window.location.href);
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const canVerifyOtp = Boolean(tokenHash && type && isEmailOtpType(type));
  // Lien expiré ou déjà utilisé : Supabase renvoie #error=access_denied&error_code=otp_expired…
  const urlError =
    params.get("error_code") || (params.get("error") && params.get("error_description"));

  if (!code && !canVerifyOtp && !(accessToken && refreshToken) && !urlError) return NOTHING;

  let failed = Boolean(urlError);
  try {
    if (urlError) {
      // rien à échanger
    } else if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      failed = Boolean(error);
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      failed = Boolean(error);
    } else if (tokenHash && type && isEmailOtpType(type)) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      failed = Boolean(error);
    }
  } catch (error) {
    console.error("auth redirect error", error);
    failed = true;
  } finally {
    // Garde l'état d'historique de React Router (clé, index).
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }
  return { found: true, recovery: !failed && type === "recovery", failed };
};
