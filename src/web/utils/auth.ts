import type { AuthError, EmailOtpType } from "@supabase/supabase-js";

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

export const formatAuthError = (error: AuthError | Error | null): string => {
  const fallback = "Impossible de traiter la requête.";
  const message = error?.message ?? fallback;
  switch (message) {
    case "Invalid login credentials":
      return "Identifiants invalides.";
    case "Email not confirmed":
      return "Confirme ton email avant de te connecter.";
    case "Auth session missing!":
      return "Session invalide. Recommence depuis le lien reçu par email.";
    case "New password should be different from the old password.":
      return "Choisis un mot de passe différent de l'ancien.";
    default:
      return message || fallback;
  }
};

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

export const consumeAuthRedirect = async (): Promise<void> => {
  if (typeof window === "undefined") return;

  const params = extractAuthParams(window.location.href);
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const canVerifyOtp = Boolean(tokenHash && type && isEmailOtpType(type));

  if (!code && !canVerifyOtp && !(accessToken && refreshToken)) return;

  try {
    if (accessToken && refreshToken) {
      await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    } else if (code) {
      await supabase.auth.exchangeCodeForSession(code);
    } else if (tokenHash && type && isEmailOtpType(type)) {
      await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    }
  } catch (error) {
    console.error("auth redirect error", error);
  } finally {
    window.history.replaceState(null, "", window.location.pathname);
  }
};
