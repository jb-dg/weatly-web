import { useEffect, useState } from "react";
import { Navigate } from "react-router";

import { useAuth } from "@/lib/auth/AuthProvider";
import { forgetRememberedRedirect, loginPath, peekRememberedRedirect } from "@/lib/auth/redirect";
import { useT } from "@/lib/i18n/useT";
import { LoadingScreen } from "@/web/components/LoadingScreen";
import { AuthPage } from "@/web/pages/AuthPage";

// Arrivée des liens de l'e-mail (confirmation d'inscription, réinitialisation
// du mot de passe) et retour de Google/Apple. AuthProvider lit le lien (code,
// jetons) avant d'annoncer la session; ici on choisit la suite :
// - lien de réinitialisation : écran « Nouveau mot de passe » (la session existe,
//   mais l'utilisateur doit d'abord en choisir un); une fois enregistré, l'app;
// - session ouverte : la page demandée avant le détour (mémorisée à l'envoi),
//   sinon l'accueil connecté; la garde d'onboarding des pages privées prend le relais;
// - lien expiré ou déjà utilisé : la connexion, avec un message.
export default function AuthCallbackRoute() {
  const { t } = useT();
  const auth = useAuth();
  // Lue une seule fois, à l'arrivée : la page change de rendu pendant la navigation
  // (chargement de la route suivante) et l'oubli ci-dessous ne doit pas changer la cible.
  const [remembered] = useState(peekRememberedRedirect);
  const done = auth.status !== "unknown" && !auth.passwordRecovery;
  // La page mémorisée ne sert qu'une fois, après la lecture du rendu ci-dessous.
  useEffect(() => {
    if (done) forgetRememberedRedirect();
  }, [done]);

  if (auth.status === "unknown") return <LoadingScreen label={t("common:loading")} />;
  if (auth.passwordRecovery) return <AuthPage initialView="newPassword" />;
  if (auth.status === "signedIn") {
    return <Navigate to={remembered ?? "/home"} replace />;
  }
  if (auth.linkFailed) return <AuthPage initialView="signin" linkFailure={auth.linkFailed} />;
  return <Navigate to={loginPath(remembered)} replace />;
}
