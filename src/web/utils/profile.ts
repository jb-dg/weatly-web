import { supabase } from "@/lib/supabase";

export async function fetchProfileAvatar(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("load profile avatar", error);
    return "";
  }
  return data?.avatar_url ?? "";
}

/** Pseudo et photo affichés dans la puce de l'en-tête. */
export async function fetchHeaderProfile(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("pseudo, avatar_url")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("load header profile", error);
    return { pseudo: "", avatarUrl: "" };
  }
  return { pseudo: data?.pseudo ?? "", avatarUrl: data?.avatar_url ?? "" };
}
