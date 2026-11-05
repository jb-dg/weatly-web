import { supabase } from "./supabase";

export const PSEUDO_MIN = 3;
export const PSEUDO_MAX = 24;

export type PseudoAvailability = "idle" | "checking" | "available" | "taken";

/**
 * Pseudo déjà utilisé par quelqu'un d'autre ? Renvoie null si la vérification
 * échoue (la contrainte d'unicité reste le dernier mot à l'enregistrement).
 */
export const isPseudoTaken = async (pseudo: string, userId: string): Promise<boolean | null> => {
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id")
    .eq("pseudo", pseudo)
    .neq("user_id", userId)
    .limit(1);
  if (error) return null;
  return (data?.length ?? 0) > 0;
};
