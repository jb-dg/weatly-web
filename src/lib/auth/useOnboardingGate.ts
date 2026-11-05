import { useEffect, useState } from "react";

import { fetchOnboardingCompleted, isOnboardingKnownCompleted } from "@/lib/onboarding";

export type OnboardingGate = "checking" | "needed" | "done";

// Dit si l'utilisateur connecté doit encore passer le parcours de premier
// lancement avant d'entrer dans l'app. Une vérification en échec le laisse
// entrer (comme useOnboardingGate de l'app) : le parcours est un accueil, pas
// une condition d'accès.
export const useOnboardingGate = (userId: string | null): OnboardingGate => {
  const [state, setState] = useState<{ userId: string | null; gate: OnboardingGate }>(() =>
    userId && isOnboardingKnownCompleted(userId)
      ? { userId, gate: "done" }
      : { userId: null, gate: "checking" },
  );

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchOnboardingCompleted(userId)
      .then((done) => {
        if (!cancelled) setState({ userId, gate: done ? "done" : "needed" });
      })
      .catch((error) => {
        console.warn("onboarding status check failed", error);
        if (!cancelled) setState({ userId, gate: "done" });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Un résultat pour un autre utilisateur (déconnexion puis connexion) ne compte pas.
  return userId && state.userId === userId ? state.gate : "checking";
};
