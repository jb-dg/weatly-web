import { beforeEach, describe, expect, it, vi } from "vitest";

// Faux client Supabase : enregistre les requêtes et renvoie des réponses scriptées par table.
type Call = { table: string; op: string; filters: Record<string, unknown>; payload?: unknown; select?: string };
const calls: Call[] = [];
let handler: (call: Call) => { data?: unknown; error?: { code?: string } | null } = () => ({ data: null, error: null });

const builder = (table: string, op: string, payload?: unknown, select?: string) => {
  const call: Call = { table, op, filters: {}, payload, select };
  const chain: Record<string, unknown> = {};
  const done = () => {
    calls.push(call);
    return Promise.resolve({ data: null, error: null, ...handler(call) });
  };
  for (const name of ["eq", "limit"]) {
    chain[name] = (...args: unknown[]) => {
      if (name === "eq") call.filters[String(args[0])] = args[1];
      return chain;
    };
  }
  chain.maybeSingle = done;
  chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => done().then(resolve, reject);
  return chain;
};

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      select: (columns: string) => builder(table, "select", undefined, columns),
      insert: (payload: unknown) => builder(table, "insert", payload),
      update: (payload: unknown) => builder(table, "update", payload),
    }),
  },
}));

import { fetchWeekDays, saveWeekDays } from "@/features/planner/api";
import { defaultDays } from "@/web/utils/planDays";

const HOUSEHOLD = "h-1";
const USER = "u-1";
const MONDAY = new Date(2026, 9, 26); // semaine ISO 44

const membership = (call: Call) =>
  call.table === "household_members" ? { data: { household_id: HOUSEHOLD } } : undefined;

beforeEach(() => {
  calls.length = 0;
  handler = (call) => membership(call) ?? { data: null, error: null };
});

describe("fetchWeekDays", () => {
  it("lit la ligne du foyer pour l'année et la semaine", async () => {
    handler = (call) =>
      membership(call) ?? {
        data: { days: [{ day: "Lundi", lunch: { recipe: "Gratin", recipeId: "r-1" }, dinner: { recipe: "" } }] },
      };
    const days = await fetchWeekDays(USER, 2026, 44);
    expect(days[0].lunch).toEqual({ recipe: "Gratin", recipeId: "r-1" });
    const read = calls.find((c) => c.table === "weekly_menus");
    expect(read?.filters).toEqual({ household_id: HOUSEHOLD, year: 2026, week_number: 44 });
  });

  it("une semaine sans ligne est une semaine vide valide", async () => {
    const days = await fetchWeekDays(USER, 2026, 44);
    expect(days).toEqual(defaultDays());
  });

  it("une erreur de chargement est remontée (jamais une semaine vide)", async () => {
    handler = (call) => membership(call) ?? { error: { code: "500" } };
    await expect(fetchWeekDays(USER, 2026, 44)).rejects.toMatchObject({ code: "500" });
  });
});

describe("saveWeekDays", () => {
  const days = () => {
    const d = defaultDays();
    d[0].lunch = { recipe: "  Gratin ", recipeId: "r-1" };
    d[1].dinner = { recipe: "Restes", status: "tentative" };
    return d;
  };

  it("insère quand aucune ligne n'existe, avec la charge utile de l'app", async () => {
    await saveWeekDays(USER, MONDAY, days());
    const insert = calls.find((c) => c.op === "insert");
    expect(insert?.payload).toMatchObject({
      user_id: USER,
      household_id: HOUSEHOLD,
      year: 2026,
      week_number: 44,
      month: "octobre", // mois en français, quelle que soit la langue
    });
    const sent = (insert?.payload as { days: ReturnType<typeof days> }).days;
    expect(sent[0].lunch).toEqual({ recipe: "Gratin", recipeId: "r-1" });
    expect(sent[1].dinner).toEqual({ recipe: "Restes", status: "tentative" });
  });

  it("met à jour la ligne existante du foyer", async () => {
    handler = (call) =>
      membership(call) ??
      (call.table === "weekly_menus" && call.op === "select" ? { data: { id: "row-9" } } : { error: null });
    await saveWeekDays(USER, MONDAY, days());
    const update = calls.find((c) => c.op === "update");
    expect(update?.filters).toEqual({ id: "row-9" });
    expect(calls.some((c) => c.op === "insert")).toBe(false);
  });

  it("retrouve une ligne d'avant la migration foyer par user_id", async () => {
    handler = (call) => {
      const m = membership(call);
      if (m) return m;
      if (call.op === "select" && "user_id" in call.filters) return { data: { id: "legacy-1" } };
      return { data: null, error: null };
    };
    await saveWeekDays(USER, MONDAY, days());
    expect(calls.find((c) => c.op === "update")?.filters).toEqual({ id: "legacy-1" });
  });

  it("reprend sur doublon (23505) en mettant à jour la ligne trouvée", async () => {
    handler = (call) => {
      const m = membership(call);
      if (m) return m;
      if (call.op === "insert") return { error: { code: "23505" } };
      if (call.op === "select" && call.filters.household_id && !("month" in call.filters)) return { data: { id: "dup-1" } };
      return { data: null, error: null };
    };
    await saveWeekDays(USER, MONDAY, days());
    expect(calls.find((c) => c.op === "update")?.filters).toEqual({ id: "dup-1" });
  });

  it("une erreur d'écriture est remontée", async () => {
    handler = (call) => membership(call) ?? (call.op === "insert" ? { error: { code: "42501" } } : { data: null, error: null });
    await expect(saveWeekDays(USER, MONDAY, days())).rejects.toMatchObject({ code: "42501" });
  });
});
