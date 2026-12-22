// Sign in with Apple et suppression de compte (Apple TN3194). Le web ne peut
// pas révoquer l'accès lui-même : après la suppression, la page de connexion
// indique à l'utilisateur comment le faire. Le drapeau passe par
// sessionStorage, car la déconnexion change de page.

export const APPLE_REVOKE_HELP_URL = "https://support.apple.com/102571";

const KEY = "weatly:apple-revoke-help";

type AuthUser = { app_metadata?: { provider?: string; providers?: string[] } } | null | undefined;

export const isAppleLinked = (user: AuthUser) =>
  user?.app_metadata?.provider === "apple" ||
  Boolean(user?.app_metadata?.providers?.includes("apple"));

// Stockage bloqué (navigation privée, réglages) : on perd le message, jamais
// la suppression.
export function rememberAppleRevocation() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // rien
  }
}

export function hasAppleRevocationPending() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function clearAppleRevocation() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // rien
  }
}
