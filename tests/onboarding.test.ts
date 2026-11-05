import { beforeEach, describe, expect, it, vi } from "vitest";

// Client Supabase simulé : on pilote la réponse de profiles.select(...).maybeSingle()
// et on enregistre ce que profiles.update(...) reçoit.
const state = vi.hoisted(() => ({
  selectResult: { data: null, error: null } as { data: unknown; error: unknown },
  updateResult: { error: null } as { error: unknown },
  selects: [] as string[],
  updates: [] as { values: unknown; column: string; value: string }[],
  usersByPseudo: [] as { user_id: string }[],
  usersResult: null as { data: unknown; error: unknown } | null,
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      expect(table).toBe("profiles");
      return {
        select: (columns: string) => {
          state.selects.push(columns);
          const chain: Record<string, unknown> = {
            eq: () => chain,
            neq: () => chain,
            limit: () => Promise.resolve(state.usersResult ?? { data: state.usersByPseudo, error: null }),
            maybeSingle: () => Promise.resolve(state.selectResult),
          };
          return chain;
        },
        update: (values: unknown) => ({
          eq: (column: string, value: string) => {
            state.updates.push({ values, column, value });
            return Promise.resolve(state.updateResult);
          },
        }),
      };
    },
  },
}));

import {
  fetchOnboardingCompleted,
  isOnboardingKnownCompleted,
  markOnboardingCompleted,
  onboardingPath,
  resetOnboardingMemory,
} from "@/lib/onboarding";
import { isPseudoTaken } from "@/lib/pseudo";

beforeEach(() => {
  resetOnboardingMemory();
  state.selectResult = { data: null, error: null };
  state.updateResult = { error: null };
  state.selects = [];
  state.updates = [];
  state.usersByPseudo = [];
  state.usersResult = null;
});

describe("règle onboarding_completed_at (identique à l'app)", () => {
  it("colonne remplie : terminé, et mémorisé sans nouvel appel", async () => {
    state.selectResult = { data: { onboarding_completed_at: "2026-10-01T10:00:00Z" }, error: null };
    expect(await fetchOnboardingCompleted("u1")).toBe(true);
    expect(isOnboardingKnownCompleted("u1")).toBe(true);
    expect(await fetchOnboardingCompleted("u1")).toBe(true);
    expect(state.selects).toEqual(["onboarding_completed_at"]);
  });

  it("colonne vide : parcours à faire (non mémorisé)", async () => {
    state.selectResult = { data: { onboarding_completed_at: null }, error: null };
    expect(await fetchOnboardingCompleted("u1")).toBe(false);
    expect(isOnboardingKnownCompleted("u1")).toBe(false);
  });

  it("ligne profiles absente (compte neuf) : parcours à faire", async () => {
    state.selectResult = { data: null, error: null };
    expect(await fetchOnboardingCompleted("u1")).toBe(false);
  });

  it("colonne absente (42703, migration non appliquée) : considéré comme fait", async () => {
    state.selectResult = { data: null, error: { code: "42703", message: "column does not exist" } };
    expect(await fetchOnboardingCompleted("u1")).toBe(true);
  });

  it("autre erreur (réseau, RLS) : l'erreur remonte, le hook laisse alors passer", async () => {
    state.selectResult = { data: null, error: { code: "42501", message: "denied" } };
    await expect(fetchOnboardingCompleted("u1")).rejects.toMatchObject({ code: "42501" });
    expect(isOnboardingKnownCompleted("u1")).toBe(false);
  });
});

describe("markOnboardingCompleted", () => {
  it("écrit la date sur la ligne de l'utilisateur et le mémorise", async () => {
    await markOnboardingCompleted("u1");
    expect(state.updates).toHaveLength(1);
    expect(state.updates[0]).toMatchObject({ column: "user_id", value: "u1" });
    const values = state.updates[0].values as { onboarding_completed_at: string };
    expect(Number.isNaN(Date.parse(values.onboarding_completed_at))).toBe(false);
    expect(isOnboardingKnownCompleted("u1")).toBe(true);
  });

  it("ignore 42703, remonte les autres erreurs (l'appelant laisse entrer)", async () => {
    state.updateResult = { error: { code: "42703" } };
    await expect(markOnboardingCompleted("u1")).resolves.toBeUndefined();
    state.updateResult = { error: { code: "42501" } };
    await expect(markOnboardingCompleted("u2")).rejects.toMatchObject({ code: "42501" });
  });
});

describe("chemin de l'onboarding", () => {
  it("retient la page demandée, sauf l'accueil", () => {
    expect(onboardingPath("/recipes/abc?x=1")).toBe("/onboarding?redirect=%2Frecipes%2Fabc%3Fx%3D1");
    expect(onboardingPath("/home")).toBe("/onboarding");
    expect(onboardingPath("/")).toBe("/onboarding");
    expect(onboardingPath(null)).toBe("/onboarding");
    expect(onboardingPath("/onboarding?step=2")).toBe("/onboarding");
  });
});

describe("disponibilité du pseudo", () => {
  it("pris par un autre / libre / vérification impossible", async () => {
    state.usersByPseudo = [{ user_id: "autre" }];
    expect(await isPseudoTaken("chef", "u1")).toBe(true);
    state.usersByPseudo = [];
    expect(await isPseudoTaken("chef", "u1")).toBe(false);
    state.usersResult = { data: null, error: { code: "500" } };
    expect(await isPseudoTaken("chef", "u1")).toBeNull();
  });
});
