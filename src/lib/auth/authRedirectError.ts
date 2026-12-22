/**
 * Pourquoi le retour d'URL a échoué :
 * - expired : lien d'e-mail expiré ou déjà utilisé, code ou jeton refusé ;
 * - cancelled : l'utilisateur a annulé chez Google/Apple (access_denied sans otp_expired) ;
 * - signin : échec de la connexion Google/Apple (server_error, secret refusé…).
 */
export type AuthLinkFailure = "expired" | "cancelled" | "signin";

// Description d'erreur pour la console : jamais d'e-mail ni de jeton.
export const scrub = (value: string | null): string | null =>
  value
    ? value
        .replace(/[^\s@]+@[^\s@]+/g, "[e-mail]")
        .replace(/\b[\w-]{24,}\b/g, "[masqué]")
        .slice(0, 300)
    : null;

export const classifyUrlError = (errorCode: string | null, error: string | null): AuthLinkFailure => {
  if (errorCode === "otp_expired") return "expired";
  if (error === "access_denied") return "cancelled";
  return "signin";
};
