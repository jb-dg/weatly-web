import { WEB_URL } from "@/lib/appConfig";

/** Pages d'authentification : jamais une destination après connexion (boucle). */
const AUTH_PATHS = ["/login", "/auth"];

const isAuthPath = (path: string) =>
  AUTH_PATHS.some((prefix) => path === prefix || ["/", "?", "#"].some((c) => path.startsWith(prefix + c)));

/**
 * Chemin à rouvrir après la connexion : chemin interne uniquement (pas de
 * //hôte, pas de caractère de contrôle, pas de retour vers /login ou /auth).
 */
export const safeRedirectPath = (value: string | null | undefined): string | null => {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return null;
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  if (isAuthPath(value)) return null;
  return value;
};

/** Chemin de la page qui reçoit les liens des e-mails et le retour OAuth. */
export const AUTH_CALLBACK_PATH = "/auth/callback";

/**
 * URL absolue à donner à Supabase (`emailRedirectTo`, `redirectTo`) : sans
 * paramètre, pour correspondre à une entrée de la liste « Redirect URLs ».
 * `base` : https://weatly.net en production (voir WEB_URL).
 */
export const authCallbackUrl = (base: string = WEB_URL): string =>
  `${base.replace(/\/+$/, "")}${AUTH_CALLBACK_PATH}`;

/** Lien vers la connexion, avec retour à la page demandée. */
export const loginPath = (redirect?: string | null, mode?: "signup" | "forgot"): string => {
  const params = new URLSearchParams();
  const safe = safeRedirectPath(redirect);
  if (safe) params.set("redirect", safe);
  if (mode) params.set("mode", mode);
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
};

// Le lien d'un e-mail ou le retour OAuth ne peut pas porter la page demandée
// (l'URL de retour doit rester exacte côté Supabase) : on la garde le temps
// du détour, dans la session de l'onglet.
const REMEMBER_KEY = "weatly:auth-redirect";

export const rememberRedirect = (path: string | null | undefined): void => {
  try {
    const safe = safeRedirectPath(path);
    if (safe) window.sessionStorage.setItem(REMEMBER_KEY, safe);
    else window.sessionStorage.removeItem(REMEMBER_KEY);
  } catch {
    // stockage indisponible (navigation privée) : retour à l'accueil connecté
  }
};

/** Lit la page mémorisée par rememberRedirect, sans l'effacer (rendu : pas d'effet de bord). */
export const peekRememberedRedirect = (): string | null => {
  try {
    return safeRedirectPath(window.sessionStorage.getItem(REMEMBER_KEY));
  } catch {
    return null;
  }
};

export const forgetRememberedRedirect = (): void => {
  try {
    window.sessionStorage.removeItem(REMEMBER_KEY);
  } catch {
    // sans effet
  }
};
