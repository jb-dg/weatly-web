import { FiHelpCircle, FiLogOut, FiShield, FiTrash2, FiUserX } from "react-icons/fi";
import { Link } from "react-router";

import { Button, buttonClassName } from "@/components/ui";
import { isAppLanguage, type AppLanguage } from "@/lib/i18n/language";
import { useT } from "@/lib/i18n/useT";
import { publicPath } from "@/seo/publicPages";
import { AppearanceSettings } from "./AppearanceSettings";
import { LanguageSettings } from "./LanguageSettings";
import { Card } from "./parts";
import type { ProfileState } from "./useProfile";

// « Paramètres » : langue, session, aide et confidentialité, puis la zone
// sensible (effacer mes données, supprimer mon compte), comme SettingsSection de l'app.
export function SettingsPanel({
  state,
  onErase,
  onDeleteAccount,
}: {
  state: ProfileState;
  onErase: () => void;
  onDeleteAccount: () => void;
}) {
  const { t, i18n } = useT();
  const language: AppLanguage = isAppLanguage(i18n.language) ? i18n.language : "fr";

  return (
    <>
      <Card>
        <AppearanceSettings />
        <LanguageSettings />
        <div className="pf-links">
          <Button variant="secondary" onClick={() => void state.signOut()}>
            <FiLogOut aria-hidden="true" /> {t("profile:settings.signOut")}
          </Button>
          <Link className={buttonClassName("secondary")} to={publicPath("support", language)}>
            <FiHelpCircle aria-hidden="true" /> {t("profile:settings.help")}
          </Link>
          <Link className={buttonClassName("secondary")} to={publicPath("privacy", language)}>
            <FiShield aria-hidden="true" /> {t("profile:settings.privacyPolicy")}
          </Link>
        </div>
      </Card>

      <Card danger>
        <p className="pf-label pf-label--danger">{t("profile:settings.dangerZone.label")}</p>
        <p className="pf-helper">{t("profile:settings.dangerZone.caption")}</p>
        <Button variant="danger-outline" onClick={onErase}>
          <FiTrash2 aria-hidden="true" /> {t("profile:settings.dangerZone.erase")}
        </Button>
        <Button variant="danger" onClick={onDeleteAccount}>
          <FiUserX aria-hidden="true" /> {t("profile:settings.dangerZone.deleteAccount")}
        </Button>
      </Card>
    </>
  );
}
