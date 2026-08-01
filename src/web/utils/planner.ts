import type { Session } from "@supabase/supabase-js";
import { format, getISOWeek, getYear } from "date-fns";
import { fr } from "date-fns/locale";

import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";
import type { DayPlan } from "@/web/types";

export const defaultDays = (): DayPlan[] =>
  ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map(
    (label) => ({
      label,
      lunch: { recipe: "" },
      dinner: { recipe: "" },
    }),
  );

const normalizeMeal = (meal: unknown): { recipe: string } => {
  if (typeof meal === "string") return { recipe: meal };
  if (meal && typeof meal === "object" && "recipe" in meal) {
    const recipe = (meal as { recipe?: unknown }).recipe;
    return { recipe: typeof recipe === "string" ? recipe : "" };
  }
  return { recipe: "" };
};

export const normalizeDays = (value: unknown): DayPlan[] => {
  const fallback = defaultDays();
  if (!Array.isArray(value)) return fallback;

  return fallback.map((fallbackDay, index) => {
    const source = value[index];
    if (!source || typeof source !== "object") return fallbackDay;

    const day = source as {
      label?: unknown;
      name?: unknown;
      lunch?: unknown;
      dinner?: unknown;
    };
    const label =
      typeof day.label === "string" && day.label.trim()
        ? day.label
        : typeof day.name === "string" && day.name.trim()
          ? day.name
          : fallbackDay.label;

    return {
      label,
      lunch: normalizeMeal(day.lunch),
      dinner: normalizeMeal(day.dinner),
    };
  });
};

export async function loadWeek(session: Session, weekStart: Date) {
  const scope = await fetchHouseholdScope(session.user.id);
  const { data, error } = await supabase
    .from("weekly_menus")
    .select("days")
    .eq(scope.filterColumn, scope.filterValue)
    .eq("year", getYear(weekStart))
    .eq("week_number", getISOWeek(weekStart))
    .limit(1)
    .maybeSingle();

  if (error && error.code !== "PGRST116") {
    console.error(error);
    return null;
  }

  return Array.isArray(data?.days) ? normalizeDays(data.days) : null;
}

export async function saveWeek(session: Session, weekStart: Date, days: DayPlan[]) {
  const scope: HouseholdScope = await fetchHouseholdScope(session.user.id);
  const month = format(weekStart, "MMMM", { locale: fr });
  const year = getYear(weekStart);
  const week_number = getISOWeek(weekStart);
  const existing = await supabase
    .from("weekly_menus")
    .select("id")
    .eq(scope.filterColumn, scope.filterValue)
    .eq("year", year)
    .eq("week_number", week_number)
    .limit(1)
    .maybeSingle();

  const payload = {
    user_id: session.user.id,
    household_id: scope.householdId,
    year,
    month,
    week_number,
    days: normalizeDays(days),
  };

  if (existing.data?.id) {
    const { error } = await supabase
      .from("weekly_menus")
      .update(payload)
      .eq("id", existing.data.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("weekly_menus").insert(payload);
  if (error) throw error;
}
