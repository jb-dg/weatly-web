// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Session } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchWeekDays = vi.fn();
vi.mock("@/features/planner/api", () => ({ fetchWeekDays: (...a: unknown[]) => fetchWeekDays(...a) }));

import { usePlannerData } from "@/features/planner/hooks/usePlannerData";
import { getWeekKey } from "@/features/planner/sync";
import { defaultDays } from "@/web/utils/planDays";
import type { DayPlan } from "@/web/types";

const session = { user: { id: "u-1" } } as Session;
const MONDAY = new Date(2026, 9, 26);
const NEXT = new Date(2026, 10, 2);

const lunch = (text: string): DayPlan[] => {
  const days = defaultDays();
  days[0].lunch = { recipe: text };
  return days;
};

beforeEach(() => {
  fetchWeekDays.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("usePlannerData", () => {
  it("charge la semaine puis devient modifiable", async () => {
    fetchWeekDays.mockResolvedValue(lunch("Gratin"));
    const { result } = renderHook(() => usePlannerData(session, MONDAY));
    expect(result.current.status).toBe("loading");
    expect(result.current.editable).toBe(false);

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(fetchWeekDays).toHaveBeenCalledWith("u-1", 2026, 44);
    expect(result.current.days).toEqual(lunch("Gratin"));
    expect(result.current.syncedRef.current.get(getWeekKey(2026, 44))).toEqual(lunch("Gratin"));
    expect(result.current.weekNumber).toBe(44);
  });

  it("tant que le chargement n'a pas réussi, la semaine n'est pas modifiable (jamais écrasée par une semaine vide)", async () => {
    fetchWeekDays.mockRejectedValue(new Error("hors ligne"));
    const { result } = renderHook(() => usePlannerData(session, MONDAY));
    await waitFor(() => expect(result.current.status).toBe("error"));

    act(() => result.current.setDays(lunch("perdu")));
    expect(result.current.days).toEqual(defaultDays());

    // Réessayer recharge, puis la semaine devient modifiable.
    fetchWeekDays.mockResolvedValue(lunch("Gratin"));
    act(() => result.current.retry());
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    act(() => result.current.setDays(lunch("modifié")));
    expect(result.current.days).toEqual(lunch("modifié"));
  });

  it("repasse en chargement au changement de semaine et ignore une réponse périmée", async () => {
    let resolveFirst!: (d: DayPlan[]) => void;
    fetchWeekDays
      .mockReturnValueOnce(new Promise((res) => (resolveFirst = res)))
      .mockResolvedValueOnce(lunch("semaine 45"));
    const { result, rerender } = renderHook(({ date }) => usePlannerData(session, date), {
      initialProps: { date: MONDAY },
    });

    rerender({ date: NEXT });
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.days).toEqual(lunch("semaine 45"));

    await act(async () => resolveFirst(lunch("semaine 44")));
    expect(result.current.days).toEqual(lunch("semaine 45"));
  });

  it("refresh n'applique rien si des modifications locales sont apparues entre-temps", async () => {
    fetchWeekDays.mockResolvedValue(lunch("Gratin"));
    const { result } = renderHook(() => usePlannerData(session, MONDAY));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    fetchWeekDays.mockResolvedValue(lunch("distant"));
    await act(async () => result.current.refresh(() => false));
    expect(result.current.days).toEqual(lunch("Gratin"));

    await act(async () => result.current.refresh(() => true));
    expect(result.current.days).toEqual(lunch("distant"));
    expect(result.current.syncedRef.current.get(getWeekKey(2026, 44))).toEqual(lunch("distant"));
  });

  it("un échec de rechargement garde la semaine affichée et le signale sans bloquer", async () => {
    fetchWeekDays.mockResolvedValue(lunch("Gratin"));
    const { result } = renderHook(() => usePlannerData(session, MONDAY));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    fetchWeekDays.mockRejectedValue(new Error("hors ligne"));
    await act(async () => result.current.refresh(() => true));
    expect(result.current.refreshFailed).toBe(true);
    expect(result.current.status).toBe("ready");
    expect(result.current.days).toEqual(lunch("Gratin"));
  });

  it("une semaine reçue d'un autre membre est une vraie semaine, même après un échec", async () => {
    fetchWeekDays.mockRejectedValue(new Error("hors ligne"));
    const { result } = renderHook(() => usePlannerData(session, MONDAY));
    await waitFor(() => expect(result.current.status).toBe("error"));
    act(() => result.current.applyRemoteDays(lunch("distant")));
    expect(result.current.status).toBe("ready");
    expect(result.current.days).toEqual(lunch("distant"));
  });
});
