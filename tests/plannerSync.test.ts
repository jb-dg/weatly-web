import { describe, expect, it } from "vitest";

import {
  consumeEcho,
  daysEqual,
  enqueueSave,
  expectEcho,
  getWeekKey,
  isAlreadySynced,
  takeNextSave,
  type ExpectedEchoes,
  type SaveEntry,
  type SyncedWeeks,
} from "@/features/planner/sync";
import { defaultDays } from "@/web/utils/planDays";
import type { DayPlan } from "@/web/types";

const week = (patch: (days: DayPlan[]) => void = () => {}): DayPlan[] => {
  const days = structuredClone(defaultDays());
  patch(days);
  return days;
};
const entry = (weekKey: string, days: DayPlan[]): SaveEntry => ({ weekKey, referenceDate: new Date(2026, 9, 26), days });

describe("daysEqual (comme sync.ts de l'app)", () => {
  it("égal pour deux semaines identiques", () => {
    expect(daysEqual(week(), week())).toBe(true);
  });

  it("voit un texte, un lien, un statut ou une note différents", () => {
    const base = week();
    expect(daysEqual(base, week((d) => (d[0].lunch.recipe = "Gratin")))).toBe(false);
    expect(daysEqual(base, week((d) => (d[1].dinner.recipeId = "r-1")))).toBe(false);
    expect(daysEqual(base, week((d) => (d[2].lunch.status = "tentative")))).toBe(false);
    expect(daysEqual(base, week((d) => (d[3].notes = "pain")))).toBe(false);
  });

  it("une note vide égale une note absente", () => {
    expect(daysEqual(week(), week((d) => (d[0].notes = "")))).toBe(true);
  });
});

describe("état serveur par semaine", () => {
  it("n'ignore un enregistrement que s'il égale l'état de CETTE semaine", () => {
    const synced: SyncedWeeks = new Map();
    const a = week((d) => (d[0].lunch.recipe = "A"));
    synced.set(getWeekKey(2026, 44), a);
    expect(isAlreadySynced(synced, "2026-44", a)).toBe(true);
    expect(isAlreadySynced(synced, "2026-45", a)).toBe(false);
    expect(isAlreadySynced(synced, "2026-44", week())).toBe(false);
  });
});

describe("file d'enregistrement", () => {
  it("garde la dernière entrée de chaque semaine, dans l'ordre d'arrivée", () => {
    let queue: SaveEntry[] = [];
    const v1 = week((d) => (d[0].lunch.recipe = "1"));
    const v2 = week((d) => (d[0].lunch.recipe = "2"));
    queue = enqueueSave(queue, entry("2026-44", v1));
    queue = enqueueSave(queue, entry("2026-45", v1));
    queue = enqueueSave(queue, entry("2026-44", v2));
    expect(queue.map((e) => e.weekKey)).toEqual(["2026-45", "2026-44"]);
    expect(queue[1].days).toBe(v2);
  });

  it("saute ce qui égale déjà le serveur", () => {
    const same = week((d) => (d[0].lunch.recipe = "x"));
    const other = week((d) => (d[1].lunch.recipe = "y"));
    const synced: SyncedWeeks = new Map([["2026-44", same]]);
    const queue = [entry("2026-44", same), entry("2026-45", other)];
    const { next, rest } = takeNextSave(queue, synced);
    expect(next?.weekKey).toBe("2026-45");
    expect(rest).toEqual([]);
  });

  it("renvoie null quand tout est synchronisé", () => {
    const same = week();
    const synced: SyncedWeeks = new Map([["2026-44", same]]);
    expect(takeNextSave([entry("2026-44", same)], synced)).toEqual({ next: null, rest: [] });
  });
});

describe("échos de nos propres enregistrements (ajout du web)", () => {
  it("consomme l'écho attendu, et les plus anciens avec lui", () => {
    const echoes: ExpectedEchoes = new Map();
    const v1 = week((d) => (d[0].lunch.recipe = "1"));
    const v2 = week((d) => (d[0].lunch.recipe = "2"));
    expectEcho(echoes, "2026-44", v1);
    expectEcho(echoes, "2026-44", v2);
    expect(consumeEcho(echoes, "2026-44", v2)).toBe(true);
    expect(echoes.get("2026-44")).toEqual([]);
  });

  it("ne confond pas une modification d'un autre navigateur du même compte avec un écho", () => {
    const echoes: ExpectedEchoes = new Map();
    expectEcho(echoes, "2026-44", week((d) => (d[0].lunch.recipe = "mien")));
    expect(consumeEcho(echoes, "2026-44", week((d) => (d[0].lunch.recipe = "autre")))).toBe(false);
    expect(echoes.get("2026-44")).toHaveLength(1);
  });

  it("borne la file", () => {
    const echoes: ExpectedEchoes = new Map();
    for (let i = 0; i < 20; i++) expectEcho(echoes, "k", week((d) => (d[0].lunch.recipe = String(i))));
    expect(echoes.get("k")).toHaveLength(8);
  });
});
