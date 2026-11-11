import { describe, expect, it } from "vitest";

import {
  clearEchoes,
  consumeToggleEcho,
  createEchoes,
  expectToggle,
  forgetToggle,
  markDeleted,
  unmarkDeleted,
  wasDeleted,
} from "@/features/shoppingList/echo";

describe("échos des bascules", () => {
  it("reconnaît l'écho de sa propre bascule une seule fois", () => {
    const echoes = createEchoes();
    expectToggle(echoes, "a", true);
    expect(consumeToggleEcho(echoes, "a", true)).toBe(true);
    expect(consumeToggleEcho(echoes, "a", true)).toBe(false);
  });

  it("deux bascules rapides : les deux échos sont reconnus dans l'ordre", () => {
    const echoes = createEchoes();
    expectToggle(echoes, "a", true);
    expectToggle(echoes, "a", false);
    expect(consumeToggleEcho(echoes, "a", true)).toBe(true);
    expect(consumeToggleEcho(echoes, "a", false)).toBe(true);
  });

  it("un événement qui ne ressemble à aucune attente est appliqué et vide la file", () => {
    const echoes = createEchoes();
    expectToggle(echoes, "a", true);
    expect(consumeToggleEcho(echoes, "a", false)).toBe(false);
    // L'attente périmée ne masque plus un vrai changement ultérieur.
    expect(consumeToggleEcho(echoes, "a", true)).toBe(false);
  });

  it("n'attend rien d'une écriture en échec ni d'un autre article", () => {
    const echoes = createEchoes();
    expectToggle(echoes, "a", true);
    forgetToggle(echoes, "a", true);
    expect(consumeToggleEcho(echoes, "a", true)).toBe(false);
    expectToggle(echoes, "b", true);
    expect(consumeToggleEcho(echoes, "c", true)).toBe(false);
  });

  it("borne la file d'un article", () => {
    const echoes = createEchoes();
    for (let i = 0; i < 20; i += 1) expectToggle(echoes, "a", i % 2 === 0);
    expect(echoes.toggles.get("a")!.length).toBeLessThanOrEqual(6);
  });

  it("clearEchoes oublie tout", () => {
    const echoes = createEchoes();
    expectToggle(echoes, "a", true);
    markDeleted(echoes, ["b"]);
    clearEchoes(echoes);
    expect(consumeToggleEcho(echoes, "a", true)).toBe(false);
    expect(wasDeleted(echoes, "b")).toBe(false);
  });
});

describe("lignes supprimées", () => {
  it("retient les suppressions locales et les oublie si elles échouent", () => {
    const echoes = createEchoes();
    markDeleted(echoes, ["a", "b"]);
    expect(wasDeleted(echoes, "a")).toBe(true);
    unmarkDeleted(echoes, ["a"]);
    expect(wasDeleted(echoes, "a")).toBe(false);
    expect(wasDeleted(echoes, "b")).toBe(true);
  });

  it("supprimer un article abandonne ses échos de bascule", () => {
    const echoes = createEchoes();
    expectToggle(echoes, "a", true);
    markDeleted(echoes, ["a"]);
    expect(echoes.toggles.has("a")).toBe(false);
  });

  it("borne la mémoire des suppressions en gardant les plus récentes", () => {
    const echoes = createEchoes();
    markDeleted(echoes, Array.from({ length: 80 }, (_, i) => `id-${i}`));
    expect(echoes.deleted.size).toBe(50);
    expect(wasDeleted(echoes, "id-79")).toBe(true);
    expect(wasDeleted(echoes, "id-0")).toBe(false);
  });
});
