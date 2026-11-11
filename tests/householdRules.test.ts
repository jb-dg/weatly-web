import { describe, expect, it } from "vitest";

import i18n from "@/lib/i18n";
import {
  checkInviteEmail,
  describeSoloContent,
  hasSoloContent,
  isHouseholdOwner,
  isJoinCodeComplete,
  leaveAction,
  memberLabel,
  normalizeJoinCode,
} from "@/lib/householdRules";

const t = i18n.t.bind(i18n) as never;

// Rôles et règles du foyer : mêmes que l'app (HouseholdScreen, useProfileScreenState).
describe("rôles", () => {
  it("l'admin est le propriétaire du foyer, personne d'autre", () => {
    const household = { owner_id: "u-1" };
    expect(isHouseholdOwner(household, "u-1")).toBe(true);
    expect(isHouseholdOwner(household, "u-2")).toBe(false);
    expect(isHouseholdOwner(null, "u-1")).toBe(false);
    expect(isHouseholdOwner(household, undefined)).toBe(false);
  });
});

describe("bouton « quitter » du foyer", () => {
  it("un membre quitte", () => {
    expect(leaveAction(false, 1)).toBe("leave");
    expect(leaveAction(false, 4)).toBe("leave");
  });
  it("l'admin avec d'autres membres choisit son successeur avant de partir", () => {
    expect(leaveAction(true, 2)).toBe("transfer");
    expect(leaveAction(true, 5)).toBe("transfer");
  });
  it("l'admin seul supprime le foyer (jamais un foyer à plusieurs)", () => {
    expect(leaveAction(true, 1)).toBe("delete");
  });
});

describe("code d'invitation à saisir", () => {
  it("est mis en majuscules et débarrassé des espaces aux bords", () => {
    expect(normalizeJoinCode("  ab12cd ")).toBe("AB12CD");
  });
  it("demande au moins 4 caractères", () => {
    expect(isJoinCodeComplete("ABC")).toBe(false);
    expect(isJoinCodeComplete("ABCD")).toBe(true);
    expect(isJoinCodeComplete(normalizeJoinCode("   "))).toBe(false);
  });
});

describe("e-mail à inviter", () => {
  it("refuse un e-mail vide ou mal formé avec le message de l'app", async () => {
    await i18n.changeLanguage("fr");
    expect(checkInviteEmail("", "moi@example.test")).toEqual({
      ok: false,
      reason: "invalid",
      message: i18n.t("auth:validation.emailRequired"),
    });
    expect(checkInviteEmail("pas-un-mail", "moi@example.test")).toMatchObject({
      ok: false,
      reason: "invalid",
      message: i18n.t("auth:validation.emailInvalid"),
    });
  });
  it("refuse de s'inviter soi-même, sans tenir compte de la casse", () => {
    expect(checkInviteEmail("  Moi@Example.test ", "moi@example.test")).toEqual({
      ok: false,
      reason: "self",
    });
  });
  it("normalise l'adresse acceptée (minuscules, sans espaces)", () => {
    expect(checkInviteEmail("  Proche@Example.TEST ", "moi@example.test")).toEqual({
      ok: true,
      email: "proche@example.test",
    });
  });
});

describe("contenu personnel proposé au partage", () => {
  const counts = { recipes: 2, books: 0, shopping: 1, menus: 3 };
  it("liste seulement ce qui existe, avec les pluriels de l'app", async () => {
    await i18n.changeLanguage("fr");
    expect(describeSoloContent(t, counts)).toBe("2 recettes, 1 article de courses, 3 plannings");
    await i18n.changeLanguage("en");
    expect(describeSoloContent(t, counts)).toMatch(/^2 recipes, 1 shopping item, 3 /);
    await i18n.changeLanguage("fr");
  });
  it("sait s'il y a quelque chose à proposer", () => {
    expect(hasSoloContent(counts)).toBe(true);
    expect(hasSoloContent({ recipes: 0, books: 0, shopping: 0, menus: 0 })).toBe(false);
  });
});

describe("nom d'un membre dans les confirmations", () => {
  it("retombe sur « ce membre » sans pseudo", async () => {
    await i18n.changeLanguage("fr");
    expect(memberLabel(t, "Léa")).toBe("Léa");
    expect(memberLabel(t, null)).toBe("ce membre");
  });
});
