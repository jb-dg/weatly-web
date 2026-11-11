import type { SupabaseClient } from "@supabase/supabase-js";

import i18n from "./i18n";
import { supabase } from "./supabase";

// Suppression du compte, comme AuthContext.deleteAccount de l'app : l'edge
// function `delete-account` lit l'utilisateur dans le jeton d'accès, qui peut
// être périmé (onglet resté ouvert) et serait alors refusé en 401 : on
// rafraîchit donc la session d'abord, et on le dit clairement si c'est
// impossible. Le client est injecté pour les tests ; ne jamais l'appeler contre
// un vrai Supabase en test.

export type DeleteAccountResult = { ok: true } | { ok: false; message: string };

type AccountClient = {
  auth: Pick<SupabaseClient["auth"], "refreshSession" | "signOut">;
  functions: Pick<SupabaseClient["functions"], "invoke">;
};

export async function deleteMyAccount(
  client: AccountClient = supabase,
): Promise<DeleteAccountResult> {
  try {
    const { error: refreshError } = await client.auth.refreshSession();
    if (refreshError) {
      console.warn("delete account: session refresh failed", refreshError);
      return {
        ok: false,
        message:
          refreshError.name === "AuthRetryableFetchError"
            ? i18n.t("auth:errors.deleteOffline")
            : i18n.t("auth:errors.deleteSessionExpired"),
      };
    }

    const { error } = await client.functions.invoke("delete-account", { method: "POST" });
    if (error) {
      console.error("delete account", error);
      return { ok: false, message: i18n.t("auth:errors.deleteFailed") };
    }

    // Le compte n'existe plus côté serveur : on abandonne la session locale.
    await client.auth.signOut();
    return { ok: true };
  } catch (error) {
    console.error("delete account", error);
    return { ok: false, message: i18n.t("auth:errors.deleteFailed") };
  }
}
