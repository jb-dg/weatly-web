import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { Session } from "@supabase/supabase-js";
import { getISOWeek, getYear } from "date-fns";

import { saveWeekDays } from "@/features/planner/api";
import {
  enqueueSave,
  expectEcho,
  getWeekKey,
  isAlreadySynced,
  takeNextSave,
  type ExpectedEchoes,
  type SaveEntry,
  type SyncedWeeks,
} from "@/features/planner/sync";
import type { SaveStatus } from "@/components/ui";
import type { DayPlan } from "@/web/types";

export type PlannerSync = {
  // Dernier état serveur connu par semaine (partagé avec usePlannerData / temps réel).
  syncedRef: MutableRefObject<SyncedWeeks>;
  // Posé par usePlannerRealtime quand un événement distant arrive pendant un enregistrement.
  missedRemoteRef: MutableRefObject<boolean>;
  expectedEchoesRef: MutableRefObject<ExpectedEchoes>;
  refresh: (canApply: () => boolean) => Promise<void>;
};

const SAVED_VISIBLE_MS = 2000;

/**
 * Enregistrement automatique (port de useAutoSave.ts de l'app) : file à une
 * entrée par semaine, boucle qui reprend les données arrivées pendant
 * l'enregistrement, rechargement des événements distants manqués.
 *
 * Écarts voulus avec l'app, pour ne rien perdre sur le web :
 * - après un échec, les modifications restent « non enregistrées » (le temps
 *   réel ne les écrase pas) et `retry()` les renvoie ; l'état d'erreur reste
 *   affiché jusqu'à ce réessai ;
 * - `beforeunload` est géré par le composant qui affiche la page.
 */
export const useAutoSave = (
  session: Session | null,
  referenceDate: Date,
  sync: PlannerSync,
) => {
  const { syncedRef, missedRemoteRef, expectedEchoesRef, refresh } = sync;
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");

  const isSavingRef = useRef(false);
  // Enregistrements en attente (un par semaine) : celui qui arrive pendant un
  // enregistrement en cours attend ici, étiqueté de sa propre semaine.
  const pendingSavesRef = useRef<SaveEntry[]>([]);
  // Lu par usePlannerRealtime pour ne pas appliquer un événement distant sur des modifications locales.
  const hasLocalChangesRef = useRef(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(
    () => () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    },
    [],
  );

  const userId = session?.user.id ?? null;

  const doSave = useCallback(
    async (initialEntry: SaveEntry) => {
      if (!userId) return;
      let entry = initialEntry;

      // Après chaque enregistrement, reprend les données arrivées pendant l'envoi.
      while (true) {
        isSavingRef.current = true;
        hasLocalChangesRef.current = true;
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        setSaveStatus("saving");

        try {
          // Chaque entrée est enregistrée pour sa propre semaine, pas pour celle affichée.
          // L'écho temps réel peut arriver avant la réponse : on l'attend dès l'envoi.
          expectEcho(expectedEchoesRef.current, entry.weekKey, entry.days);
          await saveWeekDays(userId, entry.referenceDate, entry.days);
          syncedRef.current.set(entry.weekKey, entry.days);
          setSaveStatus("saved");
          idleTimerRef.current = setTimeout(() => setSaveStatus("idle"), SAVED_VISIBLE_MS);
        } catch (err) {
          console.error("Save error:", err);
          setSaveStatus("error");
          isSavingRef.current = false;
          // Les données qui n'ont pas pu partir restent en attente (celles de
          // la même semaine arrivées depuis sont plus récentes : elles gagnent).
          const newer = pendingSavesRef.current.some((item) => item.weekKey === entry.weekKey);
          pendingSavesRef.current = newer
            ? pendingSavesRef.current
            : enqueueSave(pendingSavesRef.current, entry);
          // hasLocalChangesRef reste vrai : un événement distant ne les écrase pas.
          return;
        }

        isSavingRef.current = false;

        const { next, rest } = takeNextSave(pendingSavesRef.current, syncedRef.current);
        pendingSavesRef.current = rest;
        if (next) {
          entry = next;
        } else {
          hasLocalChangesRef.current = false;
          break;
        }
      }

      // Un événement distant a été ignoré pendant l'enregistrement : on rattrape.
      if (missedRemoteRef.current) {
        missedRemoteRef.current = false;
        refreshRef.current(() => !hasLocalChangesRef.current);
      }
    },
    [userId, syncedRef, missedRemoteRef, expectedEchoesRef],
  );

  /** Enregistre `nextDays` pour la semaine affichée (à appeler avec la semaine déjà calculée). */
  const save = useCallback(
    (nextDays: DayPlan[]) => {
      if (!userId) return;
      if (!Array.isArray(nextDays) || nextDays.length === 0) return;

      const weekKey = getWeekKey(getYear(referenceDate), getISOWeek(referenceDate));
      const entry: SaveEntry = { weekKey, referenceDate, days: nextDays };

      if (isSavingRef.current) {
        // La boucle en cours reprendra cette entrée à la fin de l'envoi.
        hasLocalChangesRef.current = true;
        pendingSavesRef.current = enqueueSave(pendingSavesRef.current, entry);
        return;
      }

      // Une nouvelle modification remplace une entrée en échec de la même semaine.
      pendingSavesRef.current = pendingSavesRef.current.filter((item) => item.weekKey !== weekKey);

      if (isAlreadySynced(syncedRef.current, weekKey, nextDays)) {
        // Revenu à l'état du serveur : plus rien à envoyer pour cette semaine.
        if (pendingSavesRef.current.length === 0) {
          hasLocalChangesRef.current = false;
          setSaveStatus((current) => (current === "error" ? "idle" : current));
        }
        return;
      }

      hasLocalChangesRef.current = true;
      void doSave(entry);
    },
    [userId, referenceDate, doSave, syncedRef],
  );

  /** Renvoie ce qui n'a pas pu partir (bouton « Réessayer »). */
  const retry = useCallback(() => {
    if (isSavingRef.current) return;
    const { next, rest } = takeNextSave(pendingSavesRef.current, syncedRef.current);
    pendingSavesRef.current = rest;
    if (next) void doSave(next);
    else {
      hasLocalChangesRef.current = false;
      setSaveStatus("idle");
    }
  }, [doSave, syncedRef]);

  return {
    save,
    retry,
    saveStatus,
    isSaving: saveStatus === "saving",
    hasError: saveStatus === "error",
    hasLocalChangesRef,
  };
};
