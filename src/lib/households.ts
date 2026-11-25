import { supabase } from "./supabase";

export type HouseholdScope = {
  householdId: string | null;
  filterColumn: "household_id" | "user_id";
  filterValue: string;
};

export const fetchHouseholdScope = async (
  userId: string
): Promise<HouseholdScope> => {
  const { data, error } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  const householdId = data?.household_id ?? null;

  return {
    householdId,
    filterColumn: householdId ? "household_id" : "user_id",
    filterValue: householdId ?? userId,
  };
};

// PGRST202 : la fonction n'est pas encore déployée (migration
// 20261026100000_household_join_by_code_or_invite_only.sql de l'app). Tant
// qu'elle ne l'est pas, la politique d'appartenance laisse le client insérer sa
// propre ligne : l'ancien chemin continue de marcher (comme dans l'app).
const isMissingFunction = (error: { code?: string }) => error.code === "PGRST202";

// PT429 : erreur PostgREST (HTTP 429) levée par `join_household_by_code` après
// 10 codes refusés en une heure (migration 20261125100000 de l'app). Elle n'est
// pas rattrapée ici : l'appelant affiche `profile:household.join.tooManyAttempts`.
export const TOO_MANY_ATTEMPTS = "PT429";

// « J'ai un code » : le serveur vérifie le code et ajoute l'appelant. Renvoie
// l'id du foyer rejoint, ou null si le code ne correspond à aucun foyer. Lève
// l'erreur 23505 si l'appelant est déjà dans un foyer, et PT429 après trop
// d'essais. Le serveur ignore les espaces et tirets du code (12 caractères).
//
// Repli PGRST202 ci-dessous : il cessera de marcher quand
// `resolve_household_by_invite_code` sera retirée (migration 20261125100000).
// On pourra le supprimer, avec `resolve_…`, une fois l'app, le web et les
// migrations tous déployés ; on le garde pour que le web fonctionne avant.
export const joinHouseholdByCode = async (
  code: string,
  userId: string,
): Promise<string | null> => {
  const { data, error } = await supabase.rpc("join_household_by_code", { p_code: code });
  if (!error) return (data as string | null) ?? null;
  if (!isMissingFunction(error)) throw error;

  const { data: resolved, error: resolveError } = await supabase.rpc(
    "resolve_household_by_invite_code",
    { p_code: code },
  );
  if (resolveError) throw resolveError;
  const householdId = (resolved as { id: string }[] | null)?.[0]?.id;
  if (!householdId) return null;

  const { error: insertError } = await supabase
    .from("household_members")
    .insert({ household_id: householdId, user_id: userId });
  if (insertError) throw insertError;
  return householdId;
};

// Accepter une invitation reçue : le serveur vérifie qu'elle est en attente et
// adressée à l'e-mail de l'appelant, l'ajoute et la marque acceptée. Lève 23505
// si l'appelant est déjà dans un foyer.
export const acceptHouseholdInvite = async (
  invite: { id: string; household_id: string },
  userId: string,
): Promise<void> => {
  const { error } = await supabase.rpc("accept_household_invite", {
    p_invite_id: invite.id,
  });
  if (!error) return;
  if (!isMissingFunction(error)) throw error;

  const { error: insertError } = await supabase
    .from("household_members")
    .insert({ household_id: invite.household_id, user_id: userId });
  if (insertError) throw insertError;

  await supabase
    .from("household_invites")
    .update({
      status: "accepted",
      accepted_user_id: userId,
      responded_at: new Date().toISOString(),
    })
    .eq("id", invite.id);
};
