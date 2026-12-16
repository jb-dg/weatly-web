import type { User } from "@supabase/supabase-js";

import { pickAndUploadImage } from "./mediaUpload";
import { PSEUDO_MIN } from "./pseudo";
import { supabase } from "./supabase";

// Pseudo et photo de profil, comme useProfileScreenState de l'app.

export type SavePseudoResult =
  | { ok: true; pseudo: string }
  | { ok: false; reason: "tooShort" | "taken" | "failed" };

/** Enregistre le pseudo ; l'unicité côté base (23505) a le dernier mot. */
export async function savePseudo(user: User, raw: string): Promise<SavePseudoResult> {
  const pseudo = raw.trim();
  if (pseudo.length < PSEUDO_MIN) return { ok: false, reason: "tooShort" };
  try {
    const { error } = await supabase
      .from("profiles")
      .upsert({
        user_id: user.id,
        pseudo,
        email: user.email?.trim().toLowerCase(),
      })
      .select("user_id")
      .single();
    if (error) {
      if (error.code === "23505") return { ok: false, reason: "taken" };
      throw error;
    }
    return { ok: true, pseudo };
  } catch (error) {
    console.error("update pseudo", error);
    return { ok: false, reason: "failed" };
  }
}

export type SaveAvatarResult =
  | { ok: true; url: string }
  | { ok: false; reason: "cancelled" | "bucket" | "failed" };

/** Choisit une image, l'envoie dans `media/profiles/<id>/` et l'enregistre sur le profil. */
export async function pickAndSaveAvatar(userId: string): Promise<SaveAvatarResult> {
  try {
    const url = await pickAndUploadImage({
      pathPrefix: `profiles/${userId}`,
      fileNamePrefix: "avatar",
      aspect: [1, 1],
    });
    if (!url) return { ok: false, reason: "cancelled" };
    const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("user_id", userId);
    if (error) throw error;
    return { ok: true, url };
  } catch (error) {
    console.error("upload avatar", error);
    return {
      ok: false,
      reason: error instanceof Error && error.message === "media-bucket-not-found" ? "bucket" : "failed",
    };
  }
}

/** Le layout (pastille de la barre du haut) écoute ce signal pour changer de photo sans recharger. */
export const AVATAR_CHANGED_EVENT = "weatly:avatar-changed";

/** Même principe pour le pseudo, affiché dans la puce de la barre du haut. */
export const PSEUDO_CHANGED_EVENT = "weatly:pseudo-changed";

export const announcePseudoChange = (pseudo: string) => {
  window.dispatchEvent(new CustomEvent(PSEUDO_CHANGED_EVENT, { detail: pseudo }));
};

export const announceAvatarChange = (url: string) => {
  window.dispatchEvent(new CustomEvent(AVATAR_CHANGED_EVENT, { detail: url }));
};
