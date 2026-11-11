import { supabase } from "./supabase";
import type {
  PendingInvite,
  ProfileHousehold,
  SentInvite,
} from "@/web/types";

// Actions du foyer, mêmes appels et mêmes charges utiles que l'app
// (cook-planner/features/profile/hooks/useProfileScreenState.ts). Chacune lève
// l'erreur Supabase telle quelle ; l'écran la traduit. Les RPC
// join_household_by_code, accept_household_invite, migrate_my_data_to_household
// et my_solo_content_counts sont dans households.ts et householdData.ts.
// Écritures de `household_members` : seul l'admin y retire quelqu'un, chacun
// peut retirer sa propre ligne (quitter) ; aucune insertion pour un tiers.

export const PGRST_MISSING_FUNCTION = "PGRST202";
export const PG_UNIQUE_VIOLATION = "23505";

export const errorCode = (error: unknown): string | undefined =>
  (error as { code?: string } | null)?.code;

const HOUSEHOLD_COLUMNS = "id,name,owner_id,invite_code";

/** Foyer de l'utilisateur (un seul par personne), ou null. */
export async function fetchMyHousehold(userId: string): Promise<ProfileHousehold | null> {
  const { data: membership, error: membershipError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (membershipError) throw membershipError;
  if (!membership?.household_id) return null;

  const { data, error } = await supabase
    .from("households")
    .select(HOUSEHOLD_COLUMNS)
    .eq("id", membership.household_id)
    .single();
  if (error) throw error;
  return data as ProfileHousehold;
}

/** Crée le foyer dont l'utilisateur est l'admin, puis s'y inscrit comme membre. */
export async function createHousehold(name: string, userId: string): Promise<ProfileHousehold> {
  const { data, error } = await supabase
    .from("households")
    .insert({ name, owner_id: userId })
    .select(HOUSEHOLD_COLUMNS)
    .single();
  if (error) throw error;

  const { error: memberError } = await supabase
    .from("household_members")
    .insert({ household_id: data.id, user_id: userId });
  if (memberError) throw memberError;
  return data as ProfileHousehold;
}

export async function renameHousehold(householdId: string, name: string): Promise<void> {
  const { error } = await supabase.from("households").update({ name }).eq("id", householdId);
  if (error) throw error;
}

/** Retire un membre (admin) ou quitte le foyer (sa propre ligne). */
export async function removeHouseholdMember(householdId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from("household_members")
    .delete()
    .eq("household_id", householdId)
    .eq("user_id", userId);
  if (error) throw error;
}

/** Passe le rôle d'admin à un autre membre. PGRST202 : migration pas encore déployée. */
export async function transferHouseholdOwnership(
  householdId: string,
  newOwnerId: string,
): Promise<void> {
  const { error } = await supabase.rpc("transfer_household_ownership", {
    p_household_id: householdId,
    p_new_owner_id: newOwnerId,
  });
  if (error) throw error;
}

/**
 * Supprime le foyer de l'admin seul : le contenu redevient personnel puis le
 * foyer disparaît (un simple delete échoue sur les clés étrangères).
 */
export async function deleteMyHousehold(): Promise<void> {
  const { error } = await supabase.rpc("delete_my_household");
  if (error) throw error;
}

export async function fetchSentInvites(householdId: string): Promise<SentInvite[]> {
  const { data, error } = await supabase
    .from("household_invites")
    .select("id,email,created_at")
    .eq("household_id", householdId)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as SentInvite[]) ?? [];
}

/** Enregistre une invitation (aucun e-mail ne part). `duplicate` : déjà en attente (23505). */
export async function sendHouseholdInvite(input: {
  householdId: string;
  invitedBy: string;
  email: string;
}): Promise<"sent" | "duplicate"> {
  const { error } = await supabase.from("household_invites").insert({
    household_id: input.householdId,
    invited_by: input.invitedBy,
    email: input.email,
  });
  if (!error) return "sent";
  if (errorCode(error) === PG_UNIQUE_VIOLATION) return "duplicate";
  throw error;
}

const answerInvite = async (inviteId: string, status: "cancelled" | "declined") => {
  const { error } = await supabase
    .from("household_invites")
    .update({ status, responded_at: new Date().toISOString() })
    .eq("id", inviteId);
  if (error) throw error;
};

/** L'admin annule une invitation qu'il a envoyée. */
export const cancelHouseholdInvite = (inviteId: string) => answerInvite(inviteId, "cancelled");

/** Le destinataire refuse une invitation reçue. */
export const declineHouseholdInvite = (inviteId: string) => answerInvite(inviteId, "declined");

export async function fetchMyPendingInvites(): Promise<PendingInvite[]> {
  const { data, error } = await supabase.rpc("fetch_my_pending_invites");
  if (error) throw error;
  return (data as PendingInvite[]) ?? [];
}
