import { Navigate, useLocation, useSearchParams } from "react-router";

import { useAuth } from "@/lib/auth/AuthProvider";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { useOnboardingGate } from "@/lib/auth/useOnboardingGate";
import { useT } from "@/lib/i18n/useT";
import { LoadingScreen } from "@/web/components/LoadingScreen";
import { OnboardingPage } from "@/web/pages/OnboardingPage";

// Parcours de premier lancement. Déconnecté : connexion d'abord. Déjà terminé
// (compte existant, ou parcours fini dans l'app) : retour à la page demandée,
// sans rejouer le parcours.
export default function OnboardingRoute() {
  const { t } = useT();
  const auth = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const gate = useOnboardingGate(auth.session?.user.id ?? null);

  if (auth.status === "unknown") return <LoadingScreen label={t("common:loading")} />;
  if (auth.status === "signedOut") {
    const here = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(here)}`} replace />;
  }
  if (gate === "checking") return <LoadingScreen label={t("common:loading")} />;
  if (gate === "done") {
    const target = safeRedirectPath(params.get("redirect"));
    return <Navigate to={target && !target.startsWith("/onboarding") ? target : "/home"} replace />;
  }
  return <OnboardingPage session={auth.session} />;
}
