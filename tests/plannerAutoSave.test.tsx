// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { Session } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const saveWeekDays = vi.fn();
vi.mock("@/features/planner/api", () => ({ saveWeekDays: (...args: unknown[]) => saveWeekDays(...args) }));

import { useAutoSave } from "@/features/planner/hooks/useAutoSave";
import { getWeekKey, type ExpectedEchoes, type SyncedWeeks } from "@/features/planner/sync";
import { defaultDays } from "@/web/utils/planDays";
import type { DayPlan } from "@/web/types";

const session = { user: { id: "u-1" } } as Session;
const MONDAY = new Date(2026, 9, 26);
const NEXT_MONDAY = new Date(2026, 10, 2);

const withLunch = (text: string): DayPlan[] => {
  const days = defaultDays();
  days[0].lunch = { recipe: text };
  return days;
};

const deferred = () => {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const setup = (referenceDate = MONDAY) => {
  const syncedRef = { current: new Map() as SyncedWeeks };
  const missedRemoteRef = { current: false };
  const expectedEchoesRef = { current: new Map() as ExpectedEchoes };
  const refresh = vi.fn(async () => {});
  const hook = renderHook(
    ({ date }) => useAutoSave(session, date, { syncedRef, missedRemoteRef, expectedEchoesRef, refresh }),
    { initialProps: { date: referenceDate } },
  );
  return { ...hook, syncedRef, missedRemoteRef, expectedEchoesRef, refresh };
};

beforeEach(() => {
  vi.useFakeTimers();
  saveWeekDays.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useAutoSave", () => {
  it("enregistre, passe par « saving » puis « saved », puis revient au repos", async () => {
    const gate = deferred();
    saveWeekDays.mockReturnValueOnce(gate.promise);
    const { result, syncedRef } = setup();

    act(() => result.current.save(withLunch("Gratin")));
    expect(result.current.saveStatus).toBe("saving");
    expect(result.current.hasLocalChangesRef.current).toBe(true);

    await act(async () => gate.resolve());
    expect(result.current.saveStatus).toBe("saved");
    expect(result.current.hasLocalChangesRef.current).toBe(false);
    expect(saveWeekDays).toHaveBeenCalledWith("u-1", MONDAY, withLunch("Gratin"));
    expect(syncedRef.current.get(getWeekKey(2026, 44))).toEqual(withLunch("Gratin"));

    await act(async () => void vi.advanceTimersByTime(2100));
    expect(result.current.saveStatus).toBe("idle");
  });

  it("n'envoie rien quand les données égalent déjà le serveur", async () => {
    const { result, syncedRef } = setup();
    syncedRef.current.set(getWeekKey(2026, 44), withLunch("Gratin"));
    act(() => result.current.save(withLunch("Gratin")));
    expect(saveWeekDays).not.toHaveBeenCalled();
    expect(result.current.saveStatus).toBe("idle");
  });

  it("met en file ce qui arrive pendant un envoi et n'envoie que la dernière version", async () => {
    const first = deferred();
    saveWeekDays.mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    const { result } = setup();

    act(() => result.current.save(withLunch("v1")));
    act(() => result.current.save(withLunch("v2")));
    act(() => result.current.save(withLunch("v3")));
    expect(saveWeekDays).toHaveBeenCalledTimes(1);

    await act(async () => first.resolve());
    expect(saveWeekDays).toHaveBeenCalledTimes(2);
    expect(saveWeekDays.mock.calls[1][2]).toEqual(withLunch("v3"));
    expect(result.current.hasLocalChangesRef.current).toBe(false);
  });

  it("enregistre chaque entrée pour sa propre semaine, même après un changement de semaine", async () => {
    const first = deferred();
    saveWeekDays.mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    const { result, rerender } = setup();

    act(() => result.current.save(withLunch("semaine 44")));
    rerender({ date: NEXT_MONDAY });
    act(() => result.current.save(withLunch("semaine 45")));
    await act(async () => first.resolve());

    expect(saveWeekDays.mock.calls[0][1]).toEqual(MONDAY);
    expect(saveWeekDays.mock.calls[1][1]).toEqual(NEXT_MONDAY);
    expect(saveWeekDays.mock.calls[1][2]).toEqual(withLunch("semaine 45"));
  });

  it("recharge à la fin de l'envoi si un événement distant a été ignoré pendant celui-ci", async () => {
    const gate = deferred();
    saveWeekDays.mockReturnValueOnce(gate.promise);
    const { result, missedRemoteRef, refresh } = setup();

    act(() => result.current.save(withLunch("local")));
    missedRemoteRef.current = true; // posé par usePlannerRealtime
    await act(async () => gate.resolve());

    expect(missedRemoteRef.current).toBe(false);
    expect(refresh).toHaveBeenCalledTimes(1);
    // Le rechargement ne s'applique que s'il n'y a plus de modification locale.
    const canApply = (refresh.mock.calls[0] as unknown as [() => boolean])[0];
    expect(canApply()).toBe(true);
  });

  it("après un échec : erreur affichée, modifications gardées (jamais écrasées), réessai possible", async () => {
    saveWeekDays.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(undefined);
    const { result, syncedRef } = setup();

    await act(async () => result.current.save(withLunch("important")));
    expect(result.current.saveStatus).toBe("error");
    expect(result.current.hasError).toBe(true);
    // Le temps réel ne doit pas écraser ce qui n'est pas parti.
    expect(result.current.hasLocalChangesRef.current).toBe(true);
    // L'erreur ne disparaît pas toute seule.
    await act(async () => void vi.advanceTimersByTime(10_000));
    expect(result.current.saveStatus).toBe("error");

    await act(async () => result.current.retry());
    expect(saveWeekDays).toHaveBeenCalledTimes(2);
    expect(saveWeekDays.mock.calls[1][2]).toEqual(withLunch("important"));
    expect(result.current.saveStatus).toBe("saved");
    expect(result.current.hasLocalChangesRef.current).toBe(false);
    expect(syncedRef.current.get(getWeekKey(2026, 44))).toEqual(withLunch("important"));
  });

  it("une nouvelle modification après un échec remplace l'entrée en échec de la même semaine", async () => {
    saveWeekDays.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(undefined);
    const { result } = setup();

    await act(async () => result.current.save(withLunch("v1")));
    await act(async () => result.current.save(withLunch("v2")));

    expect(saveWeekDays.mock.calls[1][2]).toEqual(withLunch("v2"));
    expect(result.current.saveStatus).toBe("saved");
    // Plus rien en attente : retry est sans effet.
    await act(async () => result.current.retry());
    expect(saveWeekDays).toHaveBeenCalledTimes(2);
  });

  it("note l'écho attendu avant même la réponse du serveur", async () => {
    const gate = deferred();
    saveWeekDays.mockReturnValueOnce(gate.promise);
    const { result, expectedEchoesRef } = setup();
    act(() => result.current.save(withLunch("Gratin")));
    expect(expectedEchoesRef.current.get(getWeekKey(2026, 44))).toEqual([withLunch("Gratin")]);
    await act(async () => gate.resolve());
  });
});
