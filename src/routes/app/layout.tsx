import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useT } from "@/lib/i18n/useT";

import { useAuth } from "@/lib/auth/AuthProvider";
import { useOnboardingGate } from "@/lib/auth/useOnboardingGate";
import { onboardingPath } from "@/lib/onboarding";
import { Footer } from "@/web/components/Footer";
import { LoadingScreen } from "@/web/components/LoadingScreen";
import { AppHeader } from "@/web/components/AppHeader";
import { AVATAR_CHANGED_EVENT, PSEUDO_CHANGED_EVENT } from "@/lib/profileActions";
import { fetchHeaderProfile } from "@/web/utils/profile";
import { fetchMyHousehold } from "@/lib/householdActions";
import { fetchHouseholdMembers } from "@/lib/householdMembers";

// Garde des pages privées : pendant la lecture de la session, écran
// d'attente ; sans session, page de connexion avec retour à l'URL demandée ;
// session sans onboarding terminé, parcours d'accueil (profiles.onboarding_completed_at).
export default function PrivateLayout() {
  const { t } = useT();
  const auth = useAuth();
  const location = useLocation();
  const [avatarUrl, setAvatarUrl] = useState("");
  const [pseudo, setPseudo] = useState("");
  const userId = auth.session?.user.id ?? null;
  const [household, setHousehold] = useState<{ name: string; count: number } | null>(null);
  // Relu en entrant et en sortant du profil, où le foyer se renomme et se compose.
  const onProfile = location.pathname.startsWith("/profile");
  const gate = useOnboardingGate(userId);

  useEffect(() => {
    if (!userId) {
      setAvatarUrl("");
      setPseudo("");
      return;
    }
    let cancelled = false;
    fetchHeaderProfile(userId).then((profile) => {
      if (cancelled) return;
      setAvatarUrl(profile.avatarUrl);
      setPseudo(profile.pseudo);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setHousehold(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const mine = await fetchMyHousehold(userId);
        const members = mine ? await fetchHouseholdMembers(mine.id, userId) : [];
        if (!cancelled) setHousehold(mine ? { name: mine.name, count: members.length } : null);
      } catch (error) {
        console.error("load household for header", error);
        if (!cancelled) setHousehold(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, onProfile]);

  // Photo changée depuis le profil : la pastille de la barre suit sans recharger.
  useEffect(() => {
    const onChange = (event: Event) => setAvatarUrl(String((event as CustomEvent<string>).detail ?? ""));
    window.addEventListener(AVATAR_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(AVATAR_CHANGED_EVENT, onChange);
  }, []);

  useEffect(() => {
    const onChange = (event: Event) => setPseudo(String((event as CustomEvent<string>).detail ?? ""));
    window.addEventListener(PSEUDO_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(PSEUDO_CHANGED_EVENT, onChange);
  }, []);

  if (auth.status === "unknown") {
    return <LoadingScreen label={t("common:loading")} />;
  }

  if (auth.status === "signedOut") {
    const redirect = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }

  // Lien de réinitialisation ouvert : choisir le nouveau mot de passe avant tout.
  if (auth.passwordRecovery) {
    return <Navigate to="/auth/callback" replace />;
  }

  // Compte qui n'a pas encore fait le parcours de l'app : onboarding, puis retour
  // à la page demandée. Une vérification en échec laisse entrer (voir le hook).
  if (gate === "checking") {
    return <LoadingScreen label={t("common:loading")} />;
  }
  if (gate === "needed") {
    return <Navigate to={onboardingPath(`${location.pathname}${location.search}`)} replace />;
  }

  return (
    <div className="app-shell app-shell--tabs">
      <AppHeader pseudo={pseudo} avatarUrl={avatarUrl} household={household} />
      <main className="app-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
