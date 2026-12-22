import { describe, expect, it } from "vitest";

import { classifyUrlError, scrub } from "@/lib/auth/authRedirectError";

describe("erreur renvoyée par Supabase dans l'URL", () => {
  it("lien d'e-mail expiré ou déjà utilisé", () => {
    expect(classifyUrlError("otp_expired", "access_denied")).toBe("expired");
  });
  it("annulation chez Google ou Apple : pas un lien expiré", () => {
    expect(classifyUrlError(null, "access_denied")).toBe("cancelled");
  });
  it("échec de la connexion (secret Apple refusé, etc.)", () => {
    expect(classifyUrlError("unexpected_failure", "server_error")).toBe("signin");
    expect(classifyUrlError(null, "server_error")).toBe("signin");
    expect(classifyUrlError("bad_oauth_callback", "invalid_request")).toBe("signin");
  });
  it("la description écrite en console ne contient ni e-mail ni jeton", () => {
    const out = scrub("Unable to exchange external code for jean@example.com abcdefghijklmnopqrstuvwxyz123456");
    expect(out).not.toContain("jean@example.com");
    expect(out).not.toContain("abcdefghijklmnopqrstuvwxyz123456");
    expect(out).toContain("Unable to exchange external code");
    expect(scrub(null)).toBeNull();
  });
});
