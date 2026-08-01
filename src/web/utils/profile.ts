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
