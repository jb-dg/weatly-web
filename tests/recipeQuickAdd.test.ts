import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchWeekDays = vi.fn();
const saveWeekDays = vi.fn();
vi.mock("@/features/planner/api", () => ({
  fetchWeekDays: (...args: unknown[]) => fetchWeekDays(...args),
  saveWeekDays: (...args: unknown[]) => saveWeekDays(...args),
}));

import { enUS, fr } from "date-fns/locale";

import {
  currentWeekStart,
  placeRecipeInSlot,
  saveRecipeToCurrentWeekSlot,
  weekDayLabels,
  weekRangeLabel,
} from "@/features/planner/quickAdd";
import { defaultDays } from "@/web/utils/planDays";

// Mercredi 28 octobre 2026 : semaine ISO 44, du lundi 26 au dimanche 1er novembre.
const NOW = new Date(2026, 9, 28, 10, 0, 0);

beforeEach(() => {
  fetchWeekDays.mockReset();
  saveWeekDays.mockReset();
});

describe("ajouter au planning (semaine en cours)", () => {
  it("la semaine commence le lundi", () => {
    expect(currentWeekStart(NOW)).toEqual(new Date(2026, 9, 26));
    expect(currentWeekStart(new Date(2026, 10, 1, 23, 0))).toEqual(new Date(2026, 9, 26));
  });

  it("libellés des jours : identifiant stocké en français, nom dans la langue de l'interface", () => {
    const monday = currentWeekStart(NOW);
    const french = weekDayLabels(monday, fr, "d MMM");
    const english = weekDayLabels(monday, enUS, "MMM d");
    expect(french[0]).toEqual({ day: "Lundi", dayName: "Lundi", dateLabel: "26 oct." });
    expect(english[0]).toMatchObject({ day: "Lundi", dayName: "Monday" });
    expect(french).toHaveLength(7);
    expect(weekRangeLabel(monday, fr, "d MMM")).toBe("26 oct. → 1 nov.");
  });

  it("place la recette dans le créneau sans toucher au reste de la semaine", () => {
    const days = defaultDays();
    days[1].dinner = { recipe: "Restes", status: "tentative" };
    const next = placeRecipeInSlot(days, 2, "lunch", { id: "r-1", title: "Gratin" });
    expect(next[2].lunch).toEqual({ recipe: "Gratin", recipeId: "r-1" });
    expect(next[1].dinner).toEqual({ recipe: "Restes", status: "tentative" });
    expect(days[2].lunch).toEqual({ recipe: "" }); // pas de mutation
  });

  it("relit la semaine en cours, y écrit la recette et enregistre une fois (lundi de la semaine)", async () => {
    const stored = defaultDays();
    stored[0].dinner = { recipe: "Pâtes" }; // posé ailleurs entre-temps : ne doit pas être écrasé
    fetchWeekDays.mockResolvedValue(stored);
    saveWeekDays.mockResolvedValue(undefined);

    const saved = await saveRecipeToCurrentWeekSlot("u-1", 3, "dinner", { id: "r-1", title: "Gratin" }, NOW);

    expect(fetchWeekDays).toHaveBeenCalledWith("u-1", 2026, 44);
    expect(saveWeekDays).toHaveBeenCalledTimes(1);
    const [userId, monday, days] = saveWeekDays.mock.calls[0];
    expect(userId).toBe("u-1");
    expect(monday).toEqual(new Date(2026, 9, 26));
    expect(days[3].dinner).toEqual({ recipe: "Gratin", recipeId: "r-1" });
    expect(days[0].dinner).toEqual({ recipe: "Pâtes" });
    expect(saved).toBe(days);
  });

  it("n'écrit rien si la semaine n'a pas pu être lue", async () => {
    fetchWeekDays.mockRejectedValue(new Error("boom"));
    await expect(saveRecipeToCurrentWeekSlot("u-1", 0, "lunch", { id: "r", title: "T" }, NOW)).rejects.toThrow("boom");
    expect(saveWeekDays).not.toHaveBeenCalled();
  });
});
