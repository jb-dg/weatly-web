import i18n from "./i18n";
import { purgeMyRecipeMedia } from "./recipeMedia";
import { supabase } from "./supabase";

// Local-only state that isn't stored in the database: in-progress "add a
// recipe" drafts, and old local recipe books ("recipe-books:", no longer
// used by the web but possibly left in the browser).
const LOCAL_KEY_PREFIXES = ["recipe-books:", "recipe-add-flow:"];

export type EraseResult = { success: boolean; message?: string };

// Deletes the user's personal content — recipes, weekly plans, shopping list,
// profile photo — and detaches them from their household, while leaving the
// auth account and the profiles row intact. Same behaviour as the app
// (lib/eraseUserData.ts). Used by "Effacer toutes mes données" in the profile.
//
// What the user created inside a household belongs to the household and is
// kept for the other members: detach_me_from_household hands it (and the
// admin role, if they were the owner) to another member, and only deletes the
// household when the user is alone in it. The remaining deletes then only hit
// personal rows, under the caller's own RLS permissions.
// Recipe photos (media/recipes/<userId>) are removed afterwards by the
// recipe-media edge function (purgeMine), best effort: a failure never blocks
// the erase. Photos of household recipes kept for the other members stay.
export async function eraseUserData(userId: string): Promise<EraseResult> {
  try {
    {
      const { error } = await supabase.rpc("detach_me_from_household");
      if (error) throw error;
    }

    // Personal content.
    for (const table of [
      "shopping_list_items",
      "weekly_menus",
      "recipes",
    ] as const) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq("user_id", userId);
      if (error) throw error;
    }

    await purgeMyRecipeMedia();

    // Drop the avatar reference and its stored files (storage has no
    // FK cascade). The profiles row itself is kept so the account stays
    // usable.
    const { error: avatarError } = await supabase
      .from("profiles")
      .update({ avatar_url: null })
      .eq("user_id", userId);
    if (avatarError) throw avatarError;

    try {
      const prefix = `profiles/${userId}`;
      const { data: files } = await supabase.storage.from("media").list(prefix);
      if (files?.length) {
        await supabase.storage
          .from("media")
          .remove(files.map((file) => `${prefix}/${file.name}`));
      }
    } catch (storageError) {
      console.warn("erase user data: storage cleanup failed", storageError);
    }

    try {
      const stale = Object.keys(localStorage).filter((key) =>
        LOCAL_KEY_PREFIXES.some((prefix) => key.startsWith(prefix)),
      );
      stale.forEach((key) => localStorage.removeItem(key));
    } catch (localError) {
      console.warn("erase user data: local cleanup failed", localError);
    }

    return { success: true };
  } catch (error) {
    console.error("erase user data", error);
    return {
      success: false,
      message: i18n.t("profile:account.eraseAllFailed"),
    };
  }
}
