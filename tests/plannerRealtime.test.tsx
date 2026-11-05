// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { Session } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (payload: Record<string, unknown>) => void;
const channels: Array<{ name: string; handler: Handler | null; status: ((s: string) => void) | null; removed: boolean }> = [];

vi.mock("@/lib/supabase", () => ({
  supabase: {
    channel: (name: string) => {
      const record = { name, handler: null as Handler | null, status: null as ((s: string) => void) | null, removed: false };
      channels.push(record);
      const chain = {
        on: (_type: string, _filter: unknown, handler: Handler) => {
          record.handler = handler;
          return chain;
        },
        subscribe: (cb: (s: string) => void) => {
          record.status = cb;
          return chain;
        },
      };
      return chain;
    },
    removeChannel: (chain: unknown) => {
      void chain;
      channels[channels.length - 1].removed = true;
      return Promise.resolve("ok");
    },
  },
}));

let scope = { householdId: "h-1" as string | null, filterColumn: "household_id" as const, filterValue: "h-1" };
vi.mock("@/lib/households", () => ({ fetchHouseholdScope: async () => scope }));

import { RELOAD_DEBOUNCE_MS, usePlannerRealtime } from "@/features/planner/hooks/usePlannerRealtime";
import { expectEcho, getWeekKey, type ExpectedEchoes, type SyncedWeeks } from "@/features/planner/sync";
import { defaultDays } from "@/web/utils/planDays";
import type { DayPlan } from "@/web/types";

const session = { user: { id: "me" } } as Session;
const MONDAY = new Date(2026, 9, 26); // 2026 / semaine 44

const lunch = (text: string): DayPlan[] => {
  const days = defaultDays();
  days[0].lunch = { recipe: text };
  return days;
};

const event = (record: Record<string, unknown>, eventType = "UPDATE") => ({ eventType, new: record, old: {} });
const record = (over: Record<string, unknown> = {}) => ({
  user_id: "other",
  household_id: "h-1",
  year: 2026,
  week_number: 44,
  days: lunch("distant"),
  ...over,
});

const setup = (hasLocal = false) => {
  const applyRemoteDays = vi.fn();
  const hasLocalChangesRef = { current: hasLocal };
  const syncedRef = { current: new Map() as SyncedWeeks };
  const missedRemoteRef = { current: false };
  const expectedEchoesRef = { current: new Map() as ExpectedEchoes };
  const refresh = vi.fn(async () => {});
  const hook = renderHook(() =>
    usePlannerRealtime(session, MONDAY, applyRemoteDays, hasLocalChangesRef, {
      syncedRef,
      missedRemoteRef,
      expectedEchoesRef,
      refresh,
    }),
  );
  return { ...hook, applyRemoteDays, hasLocalChangesRef, syncedRef, missedRemoteRef, expectedEchoesRef, refresh };
};

const flush = () => act(async () => void (await Promise.resolve()));
const current = () => channels[channels.length - 1];

beforeEach(() => {
  vi.useFakeTimers();
  channels.length = 0;
  scope = { householdId: "h-1", filterColumn: "household_id", filterValue: "h-1" };
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("usePlannerRealtime", () => {
  it("s'abonne à un canal propre au foyer et à la semaine", async () => {
    setup();
    await flush();
    expect(current().name).toBe("planner_household_id_h-1_2026_w44");
  });

  it("applique la semaine d'un autre membre et la mémorise comme état serveur", async () => {
    const { applyRemoteDays, syncedRef } = setup();
    await flush();
    act(() => current().handler?.(event(record())));
    expect(applyRemoteDays).toHaveBeenCalledWith(lunch("distant"));
    expect(syncedRef.current.get(getWeekKey(2026, 44))).toEqual(lunch("distant"));
  });

  it("ignore les autres semaines et les autres foyers", async () => {
    const { applyRemoteDays } = setup();
    await flush();
    act(() => current().handler?.(event(record({ week_number: 45 }))));
    act(() => current().handler?.(event(record({ year: 2025 }))));
    act(() => current().handler?.(event(record({ household_id: "h-2" }))));
    expect(applyRemoteDays).not.toHaveBeenCalled();
  });

  it("sans foyer, ne retient que les lignes de l'utilisateur", async () => {
    scope = { householdId: null, filterColumn: "user_id" as never, filterValue: "me" };
    const { applyRemoteDays } = setup();
    await flush();
    act(() => current().handler?.(event(record({ household_id: null, user_id: "other" }))));
    expect(applyRemoteDays).not.toHaveBeenCalled();
    act(() => current().handler?.(event(record({ household_id: null, user_id: "me", days: lunch("autre onglet") }))));
    expect(applyRemoteDays).toHaveBeenCalledWith(lunch("autre onglet"));
  });

  it("ignore l'écho de ses propres enregistrements", async () => {
    const { applyRemoteDays, expectedEchoesRef } = setup();
    await flush();
    expectEcho(expectedEchoesRef.current, getWeekKey(2026, 44), lunch("mien"));
    act(() => current().handler?.(event(record({ user_id: "me", days: lunch("mien") }))));
    expect(applyRemoteDays).not.toHaveBeenCalled();
  });

  it("reçoit une modification du même compte faite dans un autre navigateur (écart avec l'app)", async () => {
    const { applyRemoteDays, expectedEchoesRef } = setup();
    await flush();
    expectEcho(expectedEchoesRef.current, getWeekKey(2026, 44), lunch("mien"));
    act(() => current().handler?.(event(record({ user_id: "me", days: lunch("autre navigateur") }))));
    expect(applyRemoteDays).toHaveBeenCalledWith(lunch("autre navigateur"));
  });

  it("n'écrase jamais des modifications locales : mémorise le raté", async () => {
    const { applyRemoteDays, missedRemoteRef } = setup(true);
    await flush();
    act(() => current().handler?.(event(record())));
    expect(applyRemoteDays).not.toHaveBeenCalled();
    expect(missedRemoteRef.current).toBe(true);
  });

  it("recharge la semaine (anti-rebond) pour un DELETE ou un `days` absent", async () => {
    const { refresh, applyRemoteDays } = setup();
    await flush();
    act(() => current().handler?.(event({ id: "row" }, "DELETE")));
    act(() => current().handler?.(event(record({ days: undefined }))));
    expect(refresh).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(RELOAD_DEBOUNCE_MS + 10));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(applyRemoteDays).not.toHaveBeenCalled();
  });

  it("rattrape les événements manqués à la (re)souscription et au retour sur l'onglet", async () => {
    const { refresh } = setup();
    await flush();
    act(() => current().status?.("SUBSCRIBED"));
    await act(async () => void vi.advanceTimersByTime(RELOAD_DEBOUNCE_MS + 10));
    expect(refresh).toHaveBeenCalledTimes(1);

    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await act(async () => void vi.advanceTimersByTime(RELOAD_DEBOUNCE_MS + 10));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("ne recharge pas par-dessus des modifications locales en cours", async () => {
    const { refresh, missedRemoteRef } = setup(true);
    await flush();
    act(() => current().status?.("SUBSCRIBED"));
    await act(async () => void vi.advanceTimersByTime(RELOAD_DEBOUNCE_MS + 10));
    expect(refresh).not.toHaveBeenCalled();
    expect(missedRemoteRef.current).toBe(true);
  });

  it("retire le canal au démontage", async () => {
    const { unmount } = setup();
    await flush();
    unmount();
    expect(current().removed).toBe(true);
  });
});
