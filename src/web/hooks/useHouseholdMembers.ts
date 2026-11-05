import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { fetchHouseholdScope } from "@/lib/households";
import { fetchHouseholdMembers, type HouseholdMemberInfo } from "@/lib/householdMembers";

// Membres du foyer de l'utilisateur (liste vide s'il n'est dans aucun foyer
// ou si le chargement échoue : l'affichage des avatars est facultatif).
export function useHouseholdMembers(session: Session) {
  const [members, setMembers] = useState<HouseholdMemberInfo[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const scope = await fetchHouseholdScope(session.user.id);
        const loaded = scope.householdId
          ? await fetchHouseholdMembers(scope.householdId, session.user.id)
          : [];
        if (!cancelled) setMembers(loaded);
      } catch (error) {
        console.error("load household members", error);
        if (!cancelled) setMembers([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session.user.id]);

  return { members };
}
