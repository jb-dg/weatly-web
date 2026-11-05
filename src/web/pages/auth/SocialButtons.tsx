import { FaApple } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";

import { Button } from "@/components/ui";
import { APPLE_SIGN_IN_ENABLED } from "@/lib/appConfig";
import type { OAuthProvider } from "@/lib/auth/actions";
import { useT } from "@/lib/i18n/useT";

// Google, puis Apple seulement s'il est configuré (APPLE_SIGN_IN_ENABLED :
// masqué par défaut). « S'inscrire avec… » à l'inscription, « Continuer
// avec… » à la connexion. Le séparateur « ou avec ton email » suit.
export function SocialButtons({
  mode,
  busyProvider,
  disabled,
  onPress,
  appleEnabled = APPLE_SIGN_IN_ENABLED,
}: {
  mode: "signIn" | "signUp";
  busyProvider: OAuthProvider | null;
  disabled: boolean;
  onPress: (provider: OAuthProvider) => void;
  appleEnabled?: boolean;
}) {
  const { t } = useT();
  const label = (provider: string) =>
    mode === "signUp"
      ? t("auth:social.signUpWith", { provider })
      : t("auth:social.continueWith", { provider });
  return (
    <div className="auth-social">
      <div className="auth-social__buttons">
        <Button
          variant="secondary"
          disabled={disabled && busyProvider !== "google"}
          loading={busyProvider === "google"}
          onClick={() => onPress("google")}
        >
          <FcGoogle aria-hidden="true" />
          {label("Google")}
        </Button>
        {appleEnabled ? (
          <Button
            variant="secondary"
            disabled={disabled && busyProvider !== "apple"}
            loading={busyProvider === "apple"}
            onClick={() => onPress("apple")}
          >
            <FaApple aria-hidden="true" />
            {label("Apple")}
          </Button>
        ) : null}
      </div>
      <div className="auth-divider">
        <span>{t("auth:social.orWithEmail")}</span>
      </div>
    </div>
  );
}
