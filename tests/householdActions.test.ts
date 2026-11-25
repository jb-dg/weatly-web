import { beforeEach, describe, expect, it, vi } from "vitest";

// Appels de l'app : mêmes tables, mêmes colonnes, mêmes RPC et mêmes charges
// utiles. Supabase est simulé : rien ne part vers un vrai serveur.

type Call = {
  kind: "from" | "rpc";
  name: string;
  op?: string;
  payload?: unknown;
  filters: Array<[string, unknown]>;
  select?: string;
};
const calls: Call[] = [];
let responses: Array<{ data?: unknown; error?: { code?: string } | null }> = [];

const result = () => ({ data: null, error: null, ...(responses.shift() ?? {}) });

const builder = (table: string, op: string, payload?: unknown, select?: string) => {
  const call: Call = { kind: "from", name: table, op, payload, filters: [], select };
  calls.push(call);
  const chain: Record<string, unknown> = {};
  chain.eq = (column: string, value: unknown) => {
    call.filters.push([column, value]);
    return chain;
  };
  chain.order = () => chain;
  chain.select = (columns: string) => {
    call.select = columns;
    return chain;
  };
  chain.single = () => Promise.resolve(result());
  chain.maybeSingle = () => Promise.resolve(result());
  chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result()).then(resolve, reject);
  return chain;
};

const invoke = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    from: (table: string) => ({
      select: (columns: string) => builder(table, "select", undefined, columns),
      insert: (payload: unknown) => builder(table, "insert", payload),
      update: (payload: unknown) => builder(table, "update", payload),
      delete: () => builder(table, "delete"),
    }),
    rpc: (name: string, payload?: unknown) => {
      calls.push({ kind: "rpc", name, payload, filters: [] });
      return Promise.resolve(result());
    },
    storage: {
      from: () => ({
        list: () => Promise.resolve({ data: [] }),
        remove: () => Promise.resolve({}),
      }),
    },
  },
}));

import { eraseUserData } from "@/lib/eraseUserData";
import {
  cancelHouseholdInvite,
  createHousehold,
  declineHouseholdInvite,
  deleteMyHousehold,
  fetchMyHousehold,
  fetchMyPendingInvites,
  fetchSentInvites,
  removeHouseholdMember,
  renameHousehold,
  sendHouseholdInvite,
  transferHouseholdOwnership,
} from "@/lib/householdActions";
import { fetchSoloContentCounts, migrateSoloContentToHousehold } from "@/lib/householdData";
import { acceptHouseholdInvite, joinHouseholdByCode, TOO_MANY_ATTEMPTS } from "@/lib/households";

beforeEach(() => {
  calls.length = 0;
  responses = [];
  invoke.mockReset();
  invoke.mockImplementation(async (name: string) => {
    calls.push({ kind: "rpc", name: `fn:${name}`, filters: [] });
    return { data: null, error: null };
  });
});

describe("foyer de l'utilisateur", () => {
  it("lit l'appartenance puis le foyer (id, nom, admin, code)", async () => {
    responses = [
      { data: { household_id: "h-1" } },
      { data: { id: "h-1", name: "Maison", owner_id: "u-1", invite_code: "ABC123" } },
    ];
    expect(await fetchMyHousehold("u-1")).toEqual({
      id: "h-1",
      name: "Maison",
      owner_id: "u-1",
      invite_code: "ABC123",
    });
    expect(calls[0]).toMatchObject({ name: "household_members", filters: [["user_id", "u-1"]], select: "household_id" });
    expect(calls[1]).toMatchObject({
      name: "households",
      filters: [["id", "h-1"]],
      select: "id,name,owner_id,invite_code",
    });
  });

  it("renvoie null sans appartenance, sans lire de foyer", async () => {
    responses = [{ data: null }];
    expect(await fetchMyHousehold("u-1")).toBeNull();
    expect(calls).toHaveLength(1);
  });
});

describe("créer, renommer, retirer, quitter", () => {
  it("crée le foyer dont on est l'admin puis s'y inscrit", async () => {
    responses = [{ data: { id: "h-9", name: "Chez nous", owner_id: "u-1", invite_code: "ZZZ999" } }, {}];
    const created = await createHousehold("Chez nous", "u-1");
    expect(created.id).toBe("h-9");
    expect(calls[0]).toMatchObject({ name: "households", op: "insert", payload: { name: "Chez nous", owner_id: "u-1" } });
    expect(calls[1]).toMatchObject({
      name: "household_members",
      op: "insert",
      payload: { household_id: "h-9", user_id: "u-1" },
    });
  });

  it("renomme par id de foyer", async () => {
    await renameHousehold("h-1", "Nouveau nom");
    expect(calls[0]).toMatchObject({
      name: "households",
      op: "update",
      payload: { name: "Nouveau nom" },
      filters: [["id", "h-1"]],
    });
  });

  it("retirer un membre et quitter suppriment la ligne household_members visée", async () => {
    await removeHouseholdMember("h-1", "u-2");
    expect(calls[0]).toMatchObject({
      name: "household_members",
      op: "delete",
      filters: [
        ["household_id", "h-1"],
        ["user_id", "u-2"],
      ],
    });
  });

  it("remonte l'erreur de la base", async () => {
    responses = [{ error: { code: "42501" } }];
    await expect(removeHouseholdMember("h-1", "u-2")).rejects.toMatchObject({ code: "42501" });
  });
});

describe("rôle d'admin et suppression du foyer", () => {
  it("transfère avec transfer_household_ownership", async () => {
    await transferHouseholdOwnership("h-1", "u-2");
    expect(calls[0]).toEqual({
      kind: "rpc",
      name: "transfer_household_ownership",
      payload: { p_household_id: "h-1", p_new_owner_id: "u-2" },
      filters: [],
    });
  });

  it("signale la migration manquante (PGRST202) telle quelle", async () => {
    responses = [{ error: { code: "PGRST202" } }];
    await expect(transferHouseholdOwnership("h-1", "u-2")).rejects.toMatchObject({ code: "PGRST202" });
  });

  it("supprime le foyer par delete_my_household, sans argument ni delete direct", async () => {
    await deleteMyHousehold();
    expect(calls).toEqual([{ kind: "rpc", name: "delete_my_household", payload: undefined, filters: [] }]);
  });
});

describe("invitations par e-mail", () => {
  it("enregistre une ligne household_invites (aucune écriture dans household_members)", async () => {
    expect(await sendHouseholdInvite({ householdId: "h-1", invitedBy: "u-1", email: "proche@example.test" })).toBe(
      "sent",
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      name: "household_invites",
      op: "insert",
      payload: { household_id: "h-1", invited_by: "u-1", email: "proche@example.test" },
    });
  });

  it("distingue une invitation déjà en attente (23505) d'un vrai échec", async () => {
    responses = [{ error: { code: "23505" } }];
    expect(await sendHouseholdInvite({ householdId: "h-1", invitedBy: "u-1", email: "a@b.cd" })).toBe("duplicate");
    responses = [{ error: { code: "XX000" } }];
    await expect(
      sendHouseholdInvite({ householdId: "h-1", invitedBy: "u-1", email: "a@b.cd" }),
    ).rejects.toMatchObject({ code: "XX000" });
  });

  it("liste les invitations envoyées encore en attente", async () => {
    responses = [{ data: [{ id: "i-1", email: "a@b.cd", created_at: "2026-10-01" }] }];
    expect(await fetchSentInvites("h-1")).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      name: "household_invites",
      select: "id,email,created_at",
      filters: [
        ["household_id", "h-1"],
        ["status", "pending"],
      ],
    });
  });

  it("annule (admin) et refuse (destinataire) en marquant le statut et la date de réponse", async () => {
    await cancelHouseholdInvite("i-1");
    await declineHouseholdInvite("i-2");
    expect(calls[0]).toMatchObject({ name: "household_invites", op: "update", filters: [["id", "i-1"]] });
    expect((calls[0].payload as { status: string }).status).toBe("cancelled");
    expect(typeof (calls[0].payload as { responded_at: string }).responded_at).toBe("string");
    expect(calls[1]).toMatchObject({ filters: [["id", "i-2"]] });
    expect((calls[1].payload as { status: string }).status).toBe("declined");
  });

  it("lit mes invitations reçues par fetch_my_pending_invites", async () => {
    responses = [
      { data: [{ id: "i-3", household_id: "h-2", household_name: "Maison", invited_by_pseudo: null, created_at: "x" }] },
    ];
    expect(await fetchMyPendingInvites()).toHaveLength(1);
    expect(calls[0]).toMatchObject({ kind: "rpc", name: "fetch_my_pending_invites" });
  });

  it("accepte une invitation par accept_household_invite", async () => {
    await acceptHouseholdInvite({ id: "i-3", household_id: "h-2" }, "u-1");
    expect(calls).toEqual([
      { kind: "rpc", name: "accept_household_invite", payload: { p_invite_id: "i-3" }, filters: [] },
    ]);
  });
});

describe("rejoindre par code", () => {
  it("appelle join_household_by_code avec le code et renvoie le foyer rejoint", async () => {
    responses = [{ data: "h-7" }];
    expect(await joinHouseholdByCode("AB12CD", "u-1")).toBe("h-7");
    expect(calls).toEqual([
      { kind: "rpc", name: "join_household_by_code", payload: { p_code: "AB12CD" }, filters: [] },
    ]);
  });

  it("renvoie null pour un code inconnu", async () => {
    responses = [{ data: null }];
    expect(await joinHouseholdByCode("NOPE00", "u-1")).toBeNull();
  });

  it("transmet un code de 12 caractères tel quel (le serveur ignore espaces et tirets)", async () => {
    responses = [{ data: "h-7" }];
    expect(await joinHouseholdByCode("K7M2-QX9P-4WDH", "u-1")).toBe("h-7");
    expect(calls[0]).toMatchObject({ name: "join_household_by_code", payload: { p_code: "K7M2-QX9P-4WDH" } });
  });

  it("PT429 (trop d'essais) : l'erreur remonte, sans repli ni insertion directe", async () => {
    const tooMany = { code: "PT429", message: "too many attempts" };
    responses = [{ error: tooMany }];
    await expect(joinHouseholdByCode("K7M2QX9P4WDH", "u-1")).rejects.toBe(tooMany);
    expect(calls).toHaveLength(1);
    expect(TOO_MANY_ATTEMPTS).toBe("PT429");
  });

  it("PGRST202 : repli sur resolve_household_by_invite_code tant que la fonction existe", async () => {
    responses = [
      { error: { code: "PGRST202" } },
      { data: [{ id: "h-9" }] },
      { data: null },
    ];
    expect(await joinHouseholdByCode("K7M2QX9P4WDH", "u-1")).toBe("h-9");
    expect(calls.map((c) => c.name)).toEqual([
      "join_household_by_code",
      "resolve_household_by_invite_code",
      "household_members",
    ]);
  });
});

describe("partage du contenu personnel", () => {
  it("compte avec my_solo_content_counts", async () => {
    responses = [{ data: { recipes: 2, books: 1, shopping: 0, menus: 3 } }];
    expect(await fetchSoloContentCounts()).toEqual({ recipes: 2, books: 1, shopping: 0, menus: 3 });
    expect(calls[0]).toMatchObject({ kind: "rpc", name: "my_solo_content_counts" });
  });

  it("transfère avec migrate_my_data_to_household et lit les plannings gardés par le foyer", async () => {
    responses = [{ data: { recipes: 2, books: 1, shopping: 0, menus: 1, menus_skipped: 2 } }];
    expect(await migrateSoloContentToHousehold("h-7")).toEqual({
      recipes: 2,
      books: 1,
      shopping: 0,
      menus: 1,
      menus_skipped: 2,
    });
    expect(calls[0]).toEqual({
      kind: "rpc",
      name: "migrate_my_data_to_household",
      payload: { p_household_id: "h-7" },
      filters: [],
    });
  });
});

describe("effacer mes données", () => {
  it("détache du foyer (detach_me_from_household) AVANT de supprimer le contenu perso, sans jamais supprimer un foyer", async () => {
    const result = await eraseUserData("u-1");
    expect(result).toEqual({ success: true });
    const order = calls.map((call) => `${call.kind}:${call.name}:${call.op ?? ""}`);
    expect(order[0]).toBe("rpc:detach_me_from_household:");
    expect(order).toContain("from:shopping_list_items:delete");
    expect(order).toContain("from:weekly_menus:delete");
    expect(order).toContain("from:recipes:delete");
    expect(calls.some((call) => call.name === "households")).toBe(false);
    expect(calls.some((call) => call.name === "household_members")).toBe(false);
  });

  it("appelle recipe-media purgeMine après la suppression des recettes", async () => {
    const result = await eraseUserData("u-1");
    expect(result).toEqual({ success: true });
    expect(invoke).toHaveBeenCalledWith("recipe-media", { body: { action: "purgeMine" } });
    const order = calls.map((call) => `${call.name}:${call.op ?? ""}`);
    expect(order.indexOf("fn:recipe-media:")).toBeGreaterThan(order.indexOf("recipes:delete"));
  });

  it("ne bloque pas l'effacement si purgeMine échoue (erreur, 404 ou exception)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    invoke.mockResolvedValueOnce({ data: null, error: { context: { status: 500 } } });
    expect(await eraseUserData("u-1")).toEqual({ success: true });
    expect(warn).toHaveBeenCalled();
    invoke.mockResolvedValueOnce({ data: null, error: { context: { status: 404 } } });
    expect(await eraseUserData("u-1")).toEqual({ success: true });
    invoke.mockRejectedValueOnce(new Error("réseau"));
    expect(await eraseUserData("u-1")).toEqual({ success: true });
    warn.mockRestore();
  });

  it("s'arrête au détachement en échec : rien du contenu n'est supprimé", async () => {
    responses = [{ error: { code: "XX000" } }];
    const result = await eraseUserData("u-1");
    expect(result.success).toBe(false);
    expect(calls.filter((call) => call.op === "delete")).toHaveLength(0);
    expect(invoke).not.toHaveBeenCalled();
  });
});
