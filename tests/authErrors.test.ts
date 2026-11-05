import { describe, expect, it } from "vitest";

import i18n from "@/lib/i18n";
import type { AppT } from "@/lib/i18n/useT";
import { authErrorKey, formatAuthError } from "@/web/utils/auth";

const t = i18n.t.bind(i18n) as unknown as AppT;

describe("erreurs d'authentification (clés auth:errors.*)", () => {
  it("reconnaît les messages Supabase utilisés par l'app", () => {
    const cases: [string, string][] = [
      ["Invalid login credentials", "auth:errors.wrongCredentials"],
      ["User already registered", "auth:errors.accountExists"],
      ["Email rate limit exceeded", "auth:errors.emailRateLimit"],
      ["Email not confirmed", "auth:errors.emailNotConfirmed"],
      ["Auth session missing!", "auth:errors.sessionMissing"],
      ["New password should be different from the old password.", "auth:errors.samePassword"],
      ["For security purposes, you can only request this after 42 seconds.", "auth:errors.waitBeforeRetry"],
    ];
    for (const [message, key] of cases) {
      expect(authErrorKey(new Error(message))).toBe(key);
    }
  });

  it("reconnaît les codes d'erreur (stables) avant le message", () => {
    expect(authErrorKey({ message: "autre texte", code: "invalid_credentials" })).toBe(
      "auth:errors.wrongCredentials",
    );
    expect(authErrorKey({ message: "x", code: "user_already_exists" })).toBe("auth:errors.accountExists");
    expect(authErrorKey({ message: "x", code: "over_email_send_rate_limit" })).toBe(
      "auth:errors.emailRateLimit",
    );
    expect(authErrorKey({ message: "x", code: "over_request_rate_limit" })).toBe(
      "auth:errors.waitBeforeRetry",
    );
    expect(authErrorKey({ message: "x", code: "same_password" })).toBe("auth:errors.samePassword");
  });

  it("traduit en français et en anglais avec les textes de l'app", async () => {
    await i18n.changeLanguage("fr");
    expect(formatAuthError(t, new Error("Invalid login credentials"))).toBe(
      "Email ou mot de passe incorrect.",
    );
    await i18n.changeLanguage("en");
    expect(formatAuthError(t, new Error("Invalid login credentials"))).toBe(i18n.t("auth:errors.wrongCredentials"));
    expect(i18n.t("auth:errors.wrongCredentials")).not.toBe("Email ou mot de passe incorrect.");
    await i18n.changeLanguage("fr");
  });

  it("message inconnu : affiché tel quel; message vide : erreur générique (comme l'app)", async () => {
    await i18n.changeLanguage("fr");
    expect(formatAuthError(t, new Error("Something odd"))).toBe("Something odd");
    expect(formatAuthError(t, new Error(""))).toBe("Une erreur est survenue. Réessaie plus tard.");
    expect(formatAuthError(t, null)).toBe("Une erreur est survenue. Réessaie plus tard.");
  });
});
