import type { AuthError } from "@supabase/supabase-js";

import type { AppT } from "@/lib/i18n/useT";

type ErrorLike = Pick<AuthError | Error, "message"> & { code?: string; name?: string };

/** Clés `auth:errors.*` (ou `errors:generic`) pour une erreur Supabase, comme l'app. */
export type AuthErrorKey =
  | "auth:errors.waitBeforeRetry"
  | "auth:errors.wrongCredentials"
  | "auth:errors.accountExists"
  | "auth:errors.emailRateLimit"
  | "auth:errors.emailNotConfirmed"
  | "auth:errors.sessionMissing"
  | "auth:errors.samePassword"
  | "errors:generic";

// Le code d'erreur (stable) d'abord, le message (anglais, utilisé par l'app)
// ensuite. Null : message inconnu, affiché tel quel (comme l'app).
export const authErrorKey = (error: ErrorLike | null | undefined): AuthErrorKey | null => {
  if (!error) return null;
  const message = error.message ?? "";
  switch (error.code) {
    case "invalid_credentials":
      return "auth:errors.wrongCredentials";
    case "user_already_exists":
    case "email_exists":
      return "auth:errors.accountExists";
    case "over_email_send_rate_limit":
      return "auth:errors.emailRateLimit";
    case "over_request_rate_limit":
      return "auth:errors.waitBeforeRetry";
    case "email_not_confirmed":
      return "auth:errors.emailNotConfirmed";
    case "session_not_found":
    case "session_expired":
      return "auth:errors.sessionMissing";
    case "same_password":
      return "auth:errors.samePassword";
    default:
      break;
  }
  // « For security purposes, you can only request this after 42 seconds. »
  if (message.startsWith("For security purposes")) return "auth:errors.waitBeforeRetry";
  switch (message) {
    case "Invalid login credentials":
      return "auth:errors.wrongCredentials";
    case "User already registered":
      return "auth:errors.accountExists";
    case "Email rate limit exceeded":
      return "auth:errors.emailRateLimit";
    case "Email not confirmed":
      return "auth:errors.emailNotConfirmed";
    case "Auth session missing!":
      return "auth:errors.sessionMissing";
    case "New password should be different from the old password.":
      return "auth:errors.samePassword";
    default:
      return null;
  }
};

// Erreurs Supabase traduites avec les clés de l'app (auth:errors.*).
export const formatAuthError = (t: AppT, error: ErrorLike | null): string => {
  const key = authErrorKey(error);
  if (key) return t(key);
  return error?.message || t("errors:generic");
};
