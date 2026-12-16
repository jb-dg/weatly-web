import { describe, expect, it } from "vitest";

import i18n from "@/lib/i18n";
import { formatCountdown, RESEND_DELAY_S } from "@/lib/auth/mailSent";
import {
  allPasswordRulesMet,
  passwordRules,
  validateConfirmPassword,
  validateEmail,
  validatePassword,
  validatePasswordPresence,
} from "@/lib/validation/auth";

// Règles du mot de passe et de l'e-mail : mêmes que l'app (lib/validation/auth.ts).
describe("règles de mot de passe", () => {
  it("exige 8 caractères, des lettres et au moins un chiffre", () => {
    expect(allPasswordRulesMet("abc12345")).toBe(true);
    expect(allPasswordRulesMet("Abcdef1!")).toBe(true);
    expect(allPasswordRulesMet("abc1234")).toBe(false); // 7 caractères
    expect(allPasswordRulesMet("abcdefgh")).toBe(false); // pas de chiffre
    expect(allPasswordRulesMet("12345678")).toBe(false); // pas de lettre
    expect(allPasswordRulesMet("")).toBe(false);
  });

  it("coche chaque règle séparément pendant la frappe", () => {
    expect(passwordRules("abcdefgh").map((rule) => rule.met)).toEqual([true, false]);
    expect(passwordRules("a1").map((rule) => rule.met)).toEqual([false, true]);
    expect(passwordRules("abcdefg1").map((rule) => rule.met)).toEqual([true, true]);
  });

  it("donne le message de la première règle manquée (auth:validation.*)", async () => {
    await i18n.changeLanguage("fr");
    expect(validatePassword("")).toBe("Le mot de passe est requis.");
    expect(validatePassword("a1")).toBe("Au moins 8 caractères.");
    expect(validatePassword("abcdefgh")).toBe("Ajoute des lettres et au moins un chiffre.");
    expect(validatePassword("abcdefg1")).toBeNull();
  });

  it("à la connexion, seul un mot de passe vide est refusé (comptes plus anciens que les règles)", () => {
    expect(validatePasswordPresence("")).not.toBeNull();
    expect(validatePasswordPresence("court")).toBeNull();
  });

  it("vérifie la confirmation", () => {
    expect(validateConfirmPassword("abc12345", "abc12345")).toBeNull();
    expect(validateConfirmPassword("abc12345", "abc1234")).not.toBeNull();
    expect(validateConfirmPassword("abc12345", "")).not.toBeNull();
  });
});

describe("e-mail", () => {
  it("refuse un e-mail vide ou mal formé, ignore les espaces autour", () => {
    expect(validateEmail("")).not.toBeNull();
    expect(validateEmail("   ")).not.toBeNull();
    expect(validateEmail("toi@exemple")).not.toBeNull();
    expect(validateEmail("toi@exemple.fr")).toBeNull();
    expect(validateEmail("  toi@exemple.fr ")).toBeNull();
  });
});

describe("renvoi de l'e-mail", () => {
  it("attend 60 secondes et affiche le décompte m:ss", () => {
    expect(RESEND_DELAY_S).toBe(60);
    expect(formatCountdown(60)).toBe("1:00");
    expect(formatCountdown(42)).toBe("0:42");
    expect(formatCountdown(5)).toBe("0:05");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-3)).toBe("0:00");
  });
});
