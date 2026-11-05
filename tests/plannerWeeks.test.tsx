// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { getISOWeek, getYear } from "date-fns";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";

import i18n from "@/lib/i18n";
import { useWeekNavigation } from "@/features/planner/hooks/useWeekNavigation";

const wrapper = ({ children }: { children: ReactNode }) => (
  <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
);

describe("navigation de semaines (useWeekNavigation)", () => {
  it("la semaine commence le lundi", () => {
    const { result } = renderHook(() => useWeekNavigation(new Date(2026, 9, 28)), { wrapper }); // mercredi
    expect(result.current.referenceDate).toEqual(new Date(2026, 9, 26));
    expect(result.current.weekRangeLabel).toBe("26 oct. → 1 nov.");
  });

  it("précédente / suivante / aujourd'hui", () => {
    const { result } = renderHook(() => useWeekNavigation(new Date(2026, 9, 28)), { wrapper });
    act(() => result.current.handleNavigate("next"));
    expect(result.current.referenceDate).toEqual(new Date(2026, 10, 2));
    act(() => result.current.handleNavigate("prev"));
    act(() => result.current.handleNavigate("prev"));
    expect(result.current.referenceDate).toEqual(new Date(2026, 9, 19));
    act(() => result.current.handleGoToToday());
    const today = new Date();
    expect(result.current.selectedDate.toDateString()).toBe(today.toDateString());
  });

  it("choisir un jour du calendrier ouvre sa semaine et suit le mois", () => {
    const { result } = renderHook(() => useWeekNavigation(new Date(2026, 9, 28)), { wrapper });
    act(() => result.current.setSelectedDate(new Date(2026, 11, 31)));
    expect(result.current.referenceDate).toEqual(new Date(2026, 11, 28));
    expect(result.current.calendarMonth).toEqual(new Date(2026, 11, 1));
    expect(result.current.selectedDayLabel).toBe("Jeu. 31 déc.");
  });

  it("le jour sélectionné est capitalisé sans toucher au mois", () => {
    const { result } = renderHook(() => useWeekNavigation(new Date(2026, 6, 27)), { wrapper });
    expect(result.current.selectedDayLabel).toBe("Lun. 27 juil.");
  });
});

describe("clé de semaine enregistrée (identique à l'app)", () => {
  // L'app range une semaine sous (année du lundi, semaine ISO) : à cheval sur
  // deux années, le lundi du 30/12/2024 donne (2024, 1). Le web fait pareil.
  it("année du lundi + semaine ISO", () => {
    const monday = new Date(2024, 11, 30);
    expect([getYear(monday), getISOWeek(monday)]).toEqual([2024, 1]);
    const lastWeek = new Date(2026, 11, 28);
    expect([getYear(lastWeek), getISOWeek(lastWeek)]).toEqual([2026, 53]);
  });
});
