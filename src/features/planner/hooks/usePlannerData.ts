import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getISOWeek, getYear } from "date-fns";

import { fetchWeekDays } from "@/features/planner/api";
import { getWeekKey, type ExpectedEchoes, type SyncedWeeks } from "@/features/planner/sync";
import type { DayPlan } from "@/web/types";
import { defaultDays } from "@/web/utils/planDays";

export type WeekStatus = "loading" | "ready" | "error";

/**
 * Semaine affichée (port de usePlannerData.ts de l'app). Différence voulue avec
 * l'app : tant que le chargement n'a pas réussi (en cours ou échoué), la semaine
 * n'est ni modifiable (`setDays` sans effet) ni enregistrable, pour ne jamais
 * écraser la vraie semaine par une semaine vide (lot 0).
 */
export const usePlannerData = (session: Session | null, referenceDate: Date) => {
  const [days, setDaysState] = useState<DayPlan[]>(defaultDays);
  const [status, setStatus] = useState<WeekStatus>("loading");
  // Échec d'un rechargement (temps réel, retour sur l'onglet) alors que la
  // semaine affichée est valide : non bloquant.
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Dernier état serveur connu par semaine : permet à useAutoSave de distinguer
  // « rien à enregistrer » de « identique à ce que j'ai enregistré avant que
  // quelqu'un d'autre ne change ».
  const syncedRef = useRef<SyncedWeeks>(new Map());
  // Posé par usePlannerRealtime quand un événement distant arrive pendant un enregistrement local.
  const missedRemoteRef = useRef(false);
  // Échos attendus de nos propres enregistrements, par semaine (voir usePlannerRealtime).
  const expectedEchoesRef = useRef<ExpectedEchoes>(new Map());
  const statusRef = useRef<WeekStatus>("loading");

  const weekNumber = getISOWeek(referenceDate);
  const year = getYear(referenceDate);
  const weekKey = getWeekKey(year, weekNumber);
  const userId = session?.user.id ?? null;

  const updateStatus = useCallback((next: WeekStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  // Changement de semaine ou de compte : retour à l'état « chargement » dès le rendu.
  const [prevParams, setPrevParams] = useState<{ userId: string | null; weekKey: string } | null>(null);
  if (!prevParams || prevParams.userId !== userId || prevParams.weekKey !== weekKey) {
    setPrevParams({ userId, weekKey });
    statusRef.current = "loading";
    setStatus("loading");
    setRefreshFailed(false);
  }

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchWeekDays(userId, year, weekNumber)
      .then((loaded) => {
        if (cancelled) return;
        syncedRef.current.set(weekKey, loaded);
        setDaysState(loaded);
        updateStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("fetch planner", error);
        updateStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, year, weekNumber, weekKey, attempt, updateStatus]);

  const retry = useCallback(() => {
    updateStatus("loading");
    setRefreshFailed(false);
    setAttempt((value) => value + 1);
  }, [updateStatus]);

  // Dernière clé demandée : écarte une réponse de rechargement arrivée après un changement de semaine.
  const weekKeyRef = useRef(weekKey);
  useEffect(() => {
    weekKeyRef.current = weekKey;
  }, [weekKey]);

  // Rechargement de la semaine courante sans toucher à `status`. `canApply` est
  // revérifié une fois la réponse reçue : les modifications locales faites
  // entre-temps ne sont jamais écrasées.
  const refresh = useCallback(
    async (canApply: () => boolean) => {
      if (!userId) return;
      const requestedKey = weekKey;
      try {
        const next = await fetchWeekDays(userId, year, weekNumber);
        if (weekKeyRef.current !== requestedKey || !canApply()) return;
        syncedRef.current.set(requestedKey, next);
        setDaysState(next);
        updateStatus("ready");
        setRefreshFailed(false);
      } catch (error) {
        console.error("refresh planner", error);
        if (weekKeyRef.current === requestedKey) setRefreshFailed(true);
      }
    },
    [userId, year, weekNumber, weekKey, updateStatus],
  );

  // Modification locale : sans effet tant que la semaine n'est pas chargée.
  const setDays = useCallback((next: DayPlan[]) => {
    if (statusRef.current !== "ready") return;
    setDaysState(next);
  }, []);

  // Semaine reçue d'un autre membre (temps réel) : c'est une vraie semaine, donc valide.
  const applyRemoteDays = useCallback(
    (next: DayPlan[]) => {
      setDaysState(next);
      updateStatus("ready");
      setRefreshFailed(false);
    },
    [updateStatus],
  );

  return {
    days,
    setDays,
    applyRemoteDays,
    status,
    editable: status === "ready",
    refreshFailed,
    retry,
    refresh,
    syncedRef,
    missedRemoteRef,
    expectedEchoesRef,
    weekNumber,
    year,
  };
};
