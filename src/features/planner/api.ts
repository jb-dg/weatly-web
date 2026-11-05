// Lecture et écriture de `weekly_menus`, portées de usePlannerData.ts et
// useAutoSave.ts de l'app (cook-planner/features/planner/hooks). Mêmes requêtes,
// même charge utile, même repli sur les lignes d'avant la migration foyer et
// même reprise sur doublon (23505). Aucun changement de format de donnée.
import { format, getISOWeek, getYear } from "date-fns";
import { fr } from "date-fns/locale";

import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";
import type { DayPlan } from "@/web/types";
import { normalizeDays, sanitizeDays } from "@/web/utils/planDays";

/**
 * Jours d'une semaine (semaine vide si aucune ligne n'existe). Lève une erreur
 * si le chargement échoue : l'appelant ne doit alors ni afficher une semaine
 * vide modifiable, ni enregistrer par-dessus la vraie semaine.
 */
export const fetchWeekDays = async (
  userId: string,
  year: number,
  weekNumber: number,
): Promise<DayPlan[]> => {
  const scope = await fetchHouseholdScope(userId);
  const { data, error } = await supabase
    .from("weekly_menus")
    .select("days")
    .eq(scope.filterColumn, scope.filterValue)
    .eq("year", year)
    .eq("week_number", weekNumber)
    .limit(1)
    .maybeSingle();

  if (error && error.code !== "PGRST116") throw error;

  return normalizeDays(data?.days);
};

type RowScopeColumn = "household_id" | "user_id";

/**
 * Enregistre une semaine (celle de `referenceDate`, un lundi). Le foyer est relu
 * à chaque enregistrement : il a pu changer depuis le précédent.
 */
export const saveWeekDays = async (
  userId: string,
  referenceDate: Date,
  days: DayPlan[],
): Promise<void> => {
  const weekNumber = getISOWeek(referenceDate);
  // Stocké avec la semaine : en français, quelle que soit la langue de l'interface.
  const month = format(referenceDate, "MMMM", { locale: fr });
  const year = getYear(referenceDate);

  const scope: HouseholdScope = await fetchHouseholdScope(userId);

  const payload = {
    user_id: userId,
    household_id: scope.householdId,
    week_number: weekNumber,
    month,
    year,
    days: sanitizeDays(days),
  };

  const { data: existing, error: fetchError } = await supabase
    .from("weekly_menus")
    .select("id")
    .eq(scope.filterColumn, scope.filterValue)
    .eq("year", year)
    .eq("week_number", weekNumber)
    .limit(1)
    .maybeSingle();

  if (fetchError && fetchError.code !== "PGRST116") throw fetchError;
  let existingId: string | null = existing?.id ?? null;

  // Compatibilité : la ligne de cet utilisateur pour cette semaine peut exister
  // avec un autre périmètre (household_id vide avant la migration).
  if (!existingId) {
    const { data: userWeekExisting, error: userWeekError } = await supabase
      .from("weekly_menus")
      .select("id")
      .eq("user_id", userId)
      .eq("year", year)
      .eq("week_number", weekNumber)
      .limit(1)
      .maybeSingle();
    if (userWeekError && userWeekError.code !== "PGRST116") throw userWeekError;
    existingId = userWeekExisting?.id ?? null;
  }

  let { error: saveError } = existingId
    ? await supabase.from("weekly_menus").update(payload).eq("id", existingId)
    : await supabase.from("weekly_menus").insert(payload);

  // Course ou contrainte d'unicité : si l'insertion a heurté la clé de la
  // semaine, retrouve la ligne (même avec un autre mois enregistré) et la met à jour.
  if (saveError?.code === "23505") {
    const fetchDuplicateByScope = async (column: RowScopeColumn, value: string, withMonth: boolean) => {
      let query = supabase
        .from("weekly_menus")
        .select("id")
        .eq(column, value)
        .eq("year", year)
        .eq("week_number", weekNumber);
      if (withMonth) query = query.eq("month", month);
      return query.limit(1).maybeSingle();
    };

    const findDuplicateId = async (column: RowScopeColumn, value: string) => {
      for (const withMonth of [true, false]) {
        const { data, error } = await fetchDuplicateByScope(column, value, withMonth);
        if (error && error.code !== "PGRST116") throw error;
        if (data?.id) return data.id as string;
      }
      return null;
    };

    let duplicateId = await findDuplicateId(scope.filterColumn, scope.filterValue);
    if (!duplicateId && scope.filterColumn === "user_id") {
      duplicateId = await findDuplicateId("user_id", userId);
    }

    if (duplicateId) {
      const { error: updateAfterDuplicateError } = await supabase
        .from("weekly_menus")
        .update(payload)
        .eq("id", duplicateId);
      saveError = updateAfterDuplicateError ?? null;
    }
  }

  if (saveError) throw saveError;
};
