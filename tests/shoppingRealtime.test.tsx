// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (payload: Record<string, unknown>) => void;
const channels: Array<{ name: string; handler: Handler | null; status: ((s: string) => void) | null; removed: boolean }> = [];

vi.mock("@/lib/supabase", () => ({
  supabase: {
    channel: (name: string) => {
      const record = { name, handler: null as Handler | null, status: null as ((s: string) => void) | null, removed: false };
      channels.push(record);
      const chain = {
        on: (_type: string, _filter: unknown, handler: Handler) => {
          record.handler = handler;
          return chain;
        },
        subscribe: (cb: (s: string) => void) => {
          record.status = cb;
          return chain;
        },
      };
      return chain;
    },
    removeChannel: () => {
      channels[channels.length - 1].removed = true;
      return Promise.resolve("ok");
    },
  },
}));

import { RESYNC_DEBOUNCE_MS, useShoppingListRealtime } from "@/features/shoppingList/hooks/useShoppingListRealtime";
import { createEchoes, expectToggle, markDeleted } from "@/features/shoppingList/echo";
import type { ShoppingListItem } from "@/features/shoppingList/types";

const session = { user: { id: "me" } } as Session;
const household = { householdId: "h-1", filterColumn: "household_id" as const, filterValue: "h-1" };

const base = (over: Partial<ShoppingListItem> = {}): ShoppingListItem => ({
  id: "a",
  name: "Lait",
  quantity: null,
  unit: null,
  isChecked: false,
  source: "manual",
  recipeId: null,
  createdAt: "2026-10-01T10:00:00Z",
  category: "Frais",
  ...over,
});

const row = (over: Record<string, unknown> = {}) => ({
  id: "a",
  household_id: "h-1",
  user_id: "other",
  name: "Lait",
  quantity: null,
  unit: null,
  is_checked: false,
  source: "manual",
  recipe_id: null,
  created_at: "2026-10-01T10:00:00Z",
  category: "Frais",
  ...over,
});

const event = (eventType: string, record: Record<string, unknown>) =>
  eventType === "DELETE" ? { eventType, new: {}, old: record } : { eventType, new: record, old: {} };

const setup = (initial: ShoppingListItem[] = [], scope: typeof household | { householdId: null; filterColumn: "user_id"; filterValue: string } = household) => {
  const refetch = vi.fn(async () => {});
  const echoesRef = { current: createEchoes() };
  const hook = renderHook(() => {
    const [items, setItems] = useState<ShoppingListItem[]>(initial);
    useShoppingListRealtime(session, scope, setItems, refetch, echoesRef);
    return items;
  });
  return { ...hook, refetch, echoesRef };
};

const current = () => channels[channels.length - 1];
const send = (type: string, record: Record<string, unknown>) => act(() => current().handler?.(event(type, record)));

beforeEach(() => {
  vi.useFakeTimers();
  channels.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useShoppingListRealtime", () => {
  it("s'abonne à un canal propre au foyer", () => {
    setup();
    expect(current().name).toBe("shopping_list_household_id_h-1");
  });

  it("ajoute une ligne reçue, la met à jour par id et la retire", () => {
    const { result } = setup();
    send("INSERT", row());
    expect(result.current.map((i) => i.name)).toEqual(["Lait"]);
    send("UPDATE", row({ is_checked: true, quantity: "2" }));
    expect(result.current).toHaveLength(1);
    expect(result.current[0]).toMatchObject({ isChecked: true, quantity: "2" });
    send("DELETE", { id: "a" });
    expect(result.current).toEqual([]);
  });

  it("ignore les lignes d'un autre foyer, et sans foyer celles d'un autre utilisateur", () => {
    const foyer = setup();
    send("INSERT", row({ household_id: "h-2" }));
    expect(foyer.result.current).toEqual([]);
    const solo = setup([], { householdId: null, filterColumn: "user_id", filterValue: "me" });
    send("INSERT", row({ household_id: null, user_id: "someone" }));
    expect(solo.result.current).toEqual([]);
    send("INSERT", row({ id: "b", household_id: null, user_id: "me" }));
    expect(solo.result.current.map((i) => i.id)).toEqual(["b"]);
  });

  it("reçoit aussi les écritures du même compte faites ailleurs (autre navigateur, app)", () => {
    const { result } = setup();
    send("INSERT", row({ user_id: "me" }));
    expect(result.current).toHaveLength(1);
    send("UPDATE", row({ user_id: "me", is_checked: true }));
    expect(result.current[0].isChecked).toBe(true);
  });

  it("l'écho d'une de nos bascules ne remet pas la case à l'état précédent", () => {
    const { result, echoesRef } = setup([base({ isChecked: false })]);
    // Cochée puis décochée tout de suite : l'état local est « décoché », deux échos arrivent.
    expectToggle(echoesRef.current, "a", true);
    expectToggle(echoesRef.current, "a", false);
    send("UPDATE", row({ is_checked: true }));
    expect(result.current[0].isChecked).toBe(false);
    send("UPDATE", row({ is_checked: false }));
    expect(result.current[0].isChecked).toBe(false);
  });

  it("un écho garde les autres champs reçus (quantité modifiée par un autre membre)", () => {
    const { result, echoesRef } = setup([base({ isChecked: true })]);
    expectToggle(echoesRef.current, "a", true);
    send("UPDATE", row({ is_checked: true, quantity: "3" }));
    expect(result.current[0]).toMatchObject({ isChecked: true, quantity: "3" });
  });

  it("une bascule d'un autre membre est appliquée", () => {
    const { result } = setup([base({ isChecked: false })]);
    send("UPDATE", row({ is_checked: true }));
    expect(result.current[0].isChecked).toBe(true);
  });

  it("un événement tardif d'une ligne qu'on vient de supprimer ne la fait pas réapparaître", () => {
    const { result, echoesRef } = setup([]);
    markDeleted(echoesRef.current, ["a"]);
    send("UPDATE", row());
    send("INSERT", row());
    expect(result.current).toEqual([]);
  });

  it("recharge la liste à la souscription, au retour sur l'onglet et au retour du réseau (regroupés)", () => {
    const { refetch, echoesRef } = setup();
    expectToggle(echoesRef.current, "a", true);
    act(() => current().status?.("SUBSCRIBED"));
    act(() => void window.dispatchEvent(new Event("focus")));
    act(() => void window.dispatchEvent(new Event("online")));
    expect(refetch).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(RESYNC_DEBOUNCE_MS));
    expect(refetch).toHaveBeenCalledTimes(1);
    // Les attentes d'écho sont oubliées par le rechargement.
    expect(echoesRef.current.toggles.size).toBe(0);
  });

  it("se désabonne au démontage", () => {
    const { unmount } = setup();
    unmount();
    expect(current().removed).toBe(true);
  });
});
