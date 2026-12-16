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
      <div className="grain-overlay" />
      <AppHeader pseudo={pseudo} avatarUrl={avatarUrl} />
      <main className="app-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
