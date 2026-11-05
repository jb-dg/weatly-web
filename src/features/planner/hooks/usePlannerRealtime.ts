import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { Session } from "@supabase/supabase-js";
import { getISOWeek, getYear } from "date-fns";

import { consumeEcho, getWeekKey, type ExpectedEchoes, type SyncedWeeks } from "@/features/planner/sync";
import { fetchHouseholdScope, type HouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";
import type { DayPlan } from "@/web/types";
import { normalizeDays } from "@/web/utils/planDays";

// Regroupe les rafales (SUBSCRIBED + retour sur l'onglet + plusieurs événements) en un rechargement.
export const RELOAD_DEBOUNCE_MS = 400;

type ScopeState = { userId: string; scope: HouseholdScope };

/**
 * Temps réel de `weekly_menus` pour la semaine affichée (port de
 * usePlannerRealtime.ts de l'app). Quand un autre membre enregistre, la semaine
 * locale est mise à jour, mais seulement s'il n'y a aucune modification locale
 * non enregistrée (`hasLocalChangesRef` faux). Les événements ignorés pour cette
 * raison sont mémorisés (`missedRemoteRef`) et la semaine est rechargée à la
 * fin de l'enregistrement local.
 *
 * La semaine est aussi rechargée à la (re)souscription du canal, au retour de
 * l'onglet au premier plan et au retour du réseau, car les événements sont
 * perdus tant que la connexion est coupée ou l'onglet en veille.
 *
 * Les échos des enregistrements de cet onglet sont ignorés (voir `consumeEcho`).
 */
export const usePlannerRealtime = (
  session: Session | null,
  referenceDate: Date,
  applyRemoteDays: (days: DayPlan[]) => void,
  hasLocalChangesRef: MutableRefObject<boolean>,
  sync: {
    syncedRef: MutableRefObject<SyncedWeeks>;
    missedRemoteRef: MutableRefObject<boolean>;
    expectedEchoesRef: MutableRefObject<ExpectedEchoes>;
    refresh: (canApply: () => boolean) => Promise<void>;
  },
) => {
  const { syncedRef, missedRemoteRef, expectedEchoesRef, refresh } = sync;
  const weekNumber = getISOWeek(referenceDate);
  const year = getYear(referenceDate);

  // Dépend du seul id : un renouvellement de jeton donne un nouvel objet session
  // et ne doit pas défaire ni recréer le canal.
  const userId = session?.user.id;

  const [scopeState, setScopeState] = useState<ScopeState | null>(null);

  // Ne change l'état que si le périmètre a changé : un changement de foyer
  // recrée le canal, un périmètre identique non.
  const applyScope = useCallback(
    (scope: HouseholdScope) => {
      if (!userId) return;
      setScopeState((prev) =>
        prev &&
        prev.userId === userId &&
        prev.scope.filterColumn === scope.filterColumn &&
        prev.scope.filterValue === scope.filterValue
          ? prev
          : { userId, scope },
      );
    },
    [userId],
  );

  const loadScope = useCallback(() => {
    if (!userId) return;
    fetchHouseholdScope(userId)
      .then(applyScope)
      .catch((err) => {
        console.warn("usePlannerRealtime: could not fetch household scope", err);
      });
  }, [userId, applyScope]);

  useEffect(() => {
    loadScope();
  }, [loadScope]);

  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // N'écrase jamais des modifications locales : si l'une est en attente,
  // mémorise le raté pour que useAutoSave recharge à la fin de son envoi.
  const canApplyRemote = useCallback(() => {
    if (hasLocalChangesRef.current) {
      missedRemoteRef.current = true;
      return false;
    }
    return true;
  }, [hasLocalChangesRef, missedRemoteRef]);

  const scheduleReload = useCallback(() => {
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => {
      reloadTimerRef.current = null;
      if (!canApplyRemote()) return;
      void refreshRef.current(canApplyRemote);
    }, RELOAD_DEBOUNCE_MS);
  }, [canApplyRemote]);

  useEffect(
    () => () => {
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    },
    [],
  );

  // Onglet de retour au premier plan / fenêtre refocalisée / réseau revenu :
  // la connexion a pu être suspendue.
  useEffect(() => {
    if (!userId) return;
    const onWake = () => {
      if (document.visibilityState === "hidden") return;
      loadScope();
      scheduleReload();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
    };
  }, [userId, loadScope, scheduleReload]);

  const scope = scopeState && scopeState.userId === userId ? scopeState.scope : null;
  const scopeColumn = scope?.filterColumn;
  const scopeValue = scope?.filterValue;
  const householdId = scope?.householdId ?? null;

  useEffect(() => {
    if (!userId || !scopeColumn || !scopeValue) return;

    const weekKey = getWeekKey(year, weekNumber);

    // Nom du canal unique par foyer/utilisateur + semaine.
    const channelName = `planner_${scopeColumn}_${scopeValue}_${year}_w${weekNumber}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "weekly_menus" },
        (payload) => {
          // Sans REPLICA IDENTITY FULL, un DELETE ne porte que l'id : impossible
          // à filtrer, on recharge la semaine.
          if (payload.eventType === "DELETE") {
            scheduleReload();
            return;
          }

          const record = payload.new as Record<string, any>;
          if (!record) return;

          // Seulement la semaine affichée.
          if (record.week_number !== weekNumber || record.year !== year) return;

          // Seulement le foyer ou l'utilisateur du périmètre.
          if (householdId) {
            if (record.household_id !== householdId) return;
          } else if (record.user_id !== userId) {
            return;
          }

          // Une colonne TOAST inchangée peut être omise : un `days` absent n'est
          // jamais une semaine vide, on le recharge.
          if (!Array.isArray(record.days)) {
            scheduleReload();
            return;
          }

          const remoteDays = normalizeDays(record.days);

          // Écart avec l'app (qui ignore tout `user_id` égal au sien) : on ignore
          // seulement l'écho de NOS enregistrements, pour recevoir aussi ceux du
          // même compte dans un autre navigateur ou sur l'app.
          if (record.user_id === userId && consumeEcho(expectedEchoesRef.current, weekKey, remoteDays)) {
            return;
          }

          // Des modifications locales en cours ne sont jamais écrasées.
          if (!canApplyRemote()) return;

          syncedRef.current.set(weekKey, remoteDays);
          applyRemoteDays(remoteDays);
        },
      )
      .subscribe((status) => {
        // SUBSCRIBED survient aussi après la reconnexion d'un canal en erreur :
        // on recharge pour rattraper les événements manqués.
        if (status === "SUBSCRIBED") {
          scheduleReload();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("usePlannerRealtime: channel", status);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [
    userId,
    scopeColumn,
    scopeValue,
    householdId,
    weekNumber,
    year,
    applyRemoteDays,
    syncedRef,
    expectedEchoesRef,
    canApplyRemote,
    scheduleReload,
  ]);
};
