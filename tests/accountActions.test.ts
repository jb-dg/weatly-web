import { describe, expect, it, vi } from "vitest";

import { deleteMyAccount } from "@/lib/accountActions";
import i18n from "@/lib/i18n";

// Suppression du compte : le client est simulé, l'edge function `delete-account`
// n'est JAMAIS appelée pour de vrai.

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const makeClient = (opts: { refreshError?: { name: string } | null; invokeError?: unknown } = {}) => {
  const order: string[] = [];
  return {
    order,
    client: {
      auth: {
        refreshSession: vi.fn(async () => {
          order.push("refreshSession");
          return { error: opts.refreshError ?? null };
        }),
        signOut: vi.fn(async () => {
          order.push("signOut");
          return { error: null };
        }),
      },
      functions: {
        invoke: vi.fn(async (name: string, init: unknown) => {
          order.push(`invoke:${name}:${JSON.stringify(init)}`);
          return { error: opts.invokeError ?? null };
        }),
      },
    },
  };
};

describe("supprimer mon compte", () => {
  it("rafraîchit la session, appelle delete-account en POST, puis se déconnecte, dans cet ordre", async () => {
    const { client, order } = makeClient();
    expect(await deleteMyAccount(client as never)).toEqual({ ok: true });
    expect(order).toEqual(["refreshSession", 'invoke:delete-account:{"method":"POST"}', "signOut"]);
  });

  it("n'appelle pas la fonction si la session ne peut pas être renouvelée (session expirée)", async () => {
    await i18n.changeLanguage("fr");
    const { client, order } = makeClient({ refreshError: { name: "AuthApiError" } });
    expect(await deleteMyAccount(client as never)).toEqual({
      ok: false,
      message: i18n.t("auth:errors.deleteSessionExpired"),
    });
    expect(order).toEqual(["refreshSession"]);
  });

  it("dit que l'on semble hors ligne quand le rafraîchissement échoue faute de réseau", async () => {
    const { client } = makeClient({ refreshError: { name: "AuthRetryableFetchError" } });
    expect(await deleteMyAccount(client as never)).toEqual({
      ok: false,
      message: i18n.t("auth:errors.deleteOffline"),
    });
  });

  it("garde la session si la fonction échoue, avec le message générique", async () => {
    const { client, order } = makeClient({ invokeError: new Error("500") });
    expect(await deleteMyAccount(client as never)).toEqual({
      ok: false,
      message: i18n.t("auth:errors.deleteFailed"),
    });
    expect(order).not.toContain("signOut");
  });

  it("ne lève jamais : une exception devient le message générique", async () => {
    const { client } = makeClient();
    client.functions.invoke.mockRejectedValueOnce(new Error("réseau"));
    expect(await deleteMyAccount(client as never)).toMatchObject({ ok: false });
  });
});
