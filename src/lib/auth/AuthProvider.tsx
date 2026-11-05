import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";

export type AuthState = (
  | { status: "unknown"; session: null }
  | { status: "signedIn"; session: Session }
  | { status: "signedOut"; session: null }
) & {
  /**
   * Lien de réinitialisation ouvert : la session existe mais l'utilisateur doit
   * d'abord choisir un nouveau mot de passe (needsPasswordReset de l'app).
   */
  passwordRecovery: boolean;
  /** Le lien d'un e-mail (confirmation, réinitialisation) était expiré ou déjà utilisé. */
  linkFailed: boolean;
};

const INITIAL: AuthState = {
  status: "unknown",
  session: null,
  passwordRecovery: false,
  linkFailed: false,
};

const AuthContext = createContext<AuthState>(INITIAL);

// Session Supabase, côté navigateur seulement. Pendant le pré-rendu et
// l'hydratation, l'état est « unknown » (même HTML des deux côtés). Le client
// Supabase est chargé à la demande : les pages publiques n'attendent pas
// supabase-js pour s'afficher.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(INITIAL);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    let ready = false;
    let recovery = false;
    let linkFailed = false;

    const apply = (session: Session | null) => {
      if (cancelled) return;
      setState(
        session
          ? { status: "signedIn", session, passwordRecovery: recovery, linkFailed }
          : { status: "signedOut", session: null, passwordRecovery: false, linkFailed },
      );
    };

    (async () => {
      const [{ supabase }, { consumeAuthRedirect }] = await Promise.all([
        import("@/lib/supabase"),
        import("@/lib/auth/consumeAuthRedirect"),
      ]);
      if (cancelled) return;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") recovery = true;
        if (event === "USER_UPDATED" || event === "SIGNED_OUT") recovery = false;
        // Avant la fin de la lecture du lien, on n'annonce pas la session : la
        // route ne doit pas voir « connecté » avant de savoir si c'est un
        // lien de réinitialisation.
        if (ready) apply(session);
      });
      unsubscribe = () => data.subscription.unsubscribe();
      // Liens de confirmation / réinitialisation / OAuth (code, token_hash,
      // jetons) avant de lire la session.
      const outcome = await consumeAuthRedirect();
      if (outcome.recovery) recovery = true;
      linkFailed = outcome.failed;
      const { data: sessionData } = await supabase.auth.getSession();
      ready = true;
      apply(sessionData.session);
    })().catch((error) => {
      console.error("auth init", error);
      ready = true;
      apply(null);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Comme AuthContext de l'app : la ligne `profiles` (pseudo) est créée à la
  // première session, quel que soit le mode de connexion (e-mail, Google).
  // Elle n'écrit jamais onboarding_completed_at (lib/onboarding.ts).
  const userId = state.session?.user.id ?? null;
  useEffect(() => {
    const user = state.session?.user;
    if (!user) return;
    let cancelled = false;
    import("@/lib/profile")
      .then(({ ensureProfileRecord }) => (cancelled ? undefined : ensureProfileRecord(user)))
      .catch((error) => console.warn("profile sync failed", error));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une fois par utilisateur
  }, [userId]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Session des pages privées : toujours définie sous la garde (routes/app/layout.tsx). */
export const useSession = (): Session => {
  const state = useAuth();
  if (state.status !== "signedIn") {
    throw new Error("useSession utilisé hors d'une page privée connectée");
  }
  return state.session;
};
