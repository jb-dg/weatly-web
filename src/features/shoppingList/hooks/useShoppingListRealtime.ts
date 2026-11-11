import { useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { Session } from "@supabase/supabase-js";

import type { HouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";

import { clearEchoes, consumeToggleEcho, wasDeleted, type ShoppingEchoes } from "../echo";
import { mapShoppingListItem, type ShoppingListItem, type ShoppingListItemRow } from "../types";

// Regroupe les rafales (SUBSCRIBED + retour sur l'onglet + réseau) en un rechargement.
export const RESYNC_DEBOUNCE_MS = 400;

/**
 * Temps réel de la liste partagée (port de useShoppingListRealtime.ts de l'app).
 * Les insertions, mises à jour et suppressions sont fusionnées par id : aucun
 * risque d'écraser une modification locale, et l'app n'ignore aucun événement.
 * Le web ajoute la gestion de ses propres échos (voir `echo.ts`) : une bascule
 * rapide n'est pas remise à l'état précédent par l'événement de la première, et
 * une ligne qu'on vient de supprimer ne réapparaît pas. Un même compte ouvert
 * ailleurs (autre navigateur, app) est donc reçu en direct.
 *
 * La liste est aussi rechargée à la (re)souscription du canal, au retour de
 * l'onglet au premier plan et au retour du réseau : les événements sont perdus
 * tant que la connexion est coupée ou l'onglet en veille.
 */
export const useShoppingListRealtime = (
  session: Session | null,
  scope: HouseholdScope | null,
  setItems: Dispatch<SetStateAction<ShoppingListItem[]>>,
  refetch: () => Promise<void>,
  echoesRef: MutableRefObject<ShoppingEchoes>,
) => {
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  }, [refetch]);

  const resyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSession = !!session;
  const filterColumn = scope?.filterColumn;
  const filterValue = scope?.filterValue;
  const householdId = scope?.householdId ?? null;

  useEffect(() => {
    if (!hasSession || !filterColumn || !filterValue) return;

    const resync = () => {
      if (resyncTimerRef.current) clearTimeout(resyncTimerRef.current);
      resyncTimerRef.current = setTimeout(() => {
        resyncTimerRef.current = null;
        // Les attentes d'écho n'ont plus de sens après un rechargement complet.
        clearEchoes(echoesRef.current);
        void refetchRef.current();
      }, RESYNC_DEBOUNCE_MS);
    };

    const channel = supabase
      .channel(`shopping_list_${filterColumn}_${filterValue}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shopping_list_items" }, (payload) => {
        // Sans REPLICA IDENTITY FULL un DELETE ne porte que l'id : retirer par id
        // est sans effet si la ligne n'est pas dans la liste locale.
        if (payload.eventType === "DELETE") {
          const deletedId = (payload.old as { id?: string } | null)?.id;
          if (deletedId) setItems((prev) => prev.filter((item) => item.id !== deletedId));
          return;
        }

        const record = payload.new as Record<string, unknown> | null;
        if (!record) return;

        if (householdId) {
          if (record.household_id !== householdId) return;
        } else if (record.user_id !== filterValue) {
          return;
        }

        const mapped = mapShoppingListItem(record as ShoppingListItemRow);
        // Ligne que nous venons de supprimer : événement tardif d'une écriture précédente.
        if (wasDeleted(echoesRef.current, mapped.id)) return;

        const echo = payload.eventType === "UPDATE" && consumeToggleEcho(echoesRef.current, mapped.id, mapped.isChecked);
        setItems((prev) => {
          if (!prev.some((item) => item.id === mapped.id)) return [...prev, mapped];
          return prev.map((item) =>
            item.id === mapped.id ? (echo ? { ...mapped, isChecked: item.isChecked } : mapped) : item,
          );
        });
      })
      .subscribe((status) => {
        // SUBSCRIBED survient aussi après la reconnexion d'un canal en erreur.
        if (status === "SUBSCRIBED") resync();
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("useShoppingListRealtime: channel", status);
        }
      });

    const onWake = () => {
      if (document.visibilityState !== "hidden") resync();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);

    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
      if (resyncTimerRef.current) {
        clearTimeout(resyncTimerRef.current);
        resyncTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [hasSession, filterColumn, filterValue, householdId, setItems, echoesRef]);
};
