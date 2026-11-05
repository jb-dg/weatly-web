import { supabase } from "./supabase";

// Même logique que le chargement des membres de l'app (cook-planner,
// useProfileScreenState.loadHousehold) : pseudo et photo de chaque membre.

export type HouseholdMemberInfo = {
  user_id: string;
  pseudo: string | null;
  isCurrentUser: boolean;
  avatarUrl?: string | null;
};

type MemberProfileRow = {
  user_id: string;
  pseudo: string | null;
  email: string | null;
  // Absent tant que la version de la fonction qui renvoie la photo n'est pas déployée.
  avatar_url?: string | null;
};

export async function fetchHouseholdMembers(
  householdId: string,
  currentUserId: string,
): Promise<HouseholdMemberInfo[]> {
  const { data: memberRows, error: memberError } = await supabase
    .from("household_members")
    .select("user_id")
    .eq("household_id", householdId);
  if (memberError) throw memberError;

  const memberIds = memberRows?.map((row) => row.user_id) ?? [];
  if (!memberIds.length) return [];

  let profileRows: MemberProfileRow[] = [];
  const { data: memberProfiles, error: memberProfilesError } = await supabase.rpc(
    "fetch_household_member_profiles",
    { p_household_id: householdId },
  );

  if (!memberProfilesError && Array.isArray(memberProfiles)) {
    profileRows = memberProfiles as MemberProfileRow[];
  } else {
    const { data: fallbackProfiles, error: profileError } = await supabase
      .from("profiles")
      .select("user_id,pseudo,email,avatar_url")
      .in("user_id", memberIds);
    if (profileError) throw profileError;
    profileRows = fallbackProfiles ?? [];
  }

  const profileByUserId = new Map(profileRows.map((row) => [row.user_id, row]));

  return memberIds.map((userId) => {
    const profile = profileByUserId.get(userId);
    return {
      user_id: userId,
      pseudo: profile?.pseudo?.trim() || profile?.email?.split("@")[0] || null,
      isCurrentUser: userId === currentUserId,
      avatarUrl: profile?.avatar_url || null,
    };
  });
}
