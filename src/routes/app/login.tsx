import { Navigate, useSearchParams } from "react-router";
import { useT } from "@/lib/i18n/useT";

import { AUTH_CALLBACK_PATH, safeRedirectPath } from "@/lib/auth/redirect";
import { useAuth } from "@/lib/auth/AuthProvider";
import { LoadingScreen } from "@/web/components/LoadingScreen";
import { AuthPage } from "@/web/pages/AuthPage";

// Connexion / inscription / mot de passe oublié (?mode=signup | forgot).
// Connecté : retour à la page demandée (?redirect=, lien profond) ou à
// l'accueil connecté; la garde d'onboarding des pages privées prend le relais.
export default function LoginRoute() {
  const { t } = useT();
  const auth = useAuth();
  const [params] = useSearchParams();
  const redirect = safeRedirectPath(params.get("redirect"));

  if (auth.status === "unknown") return <LoadingScreen label={t("common:loading")} />;
  if (auth.passwordRecovery) return <Navigate to={AUTH_CALLBACK_PATH} replace />;
  if (auth.status === "signedIn") return <Navigate to={redirect ?? "/home"} replace />;
  const mode = params.get("mode");
  return (
    <AuthPage
      initialView={mode === "signup" ? "signup" : mode === "forgot" ? "forgot" : "signin"}
      redirectTo={redirect}
    />
  );
}
