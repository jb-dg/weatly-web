import { SegmentedControl } from "@/components/ui";
import { type ThemePreference, useThemePreference } from "@/lib/theme";
import { useT } from "@/lib/i18n/useT";

// Réglage « Apparence » de l'app : Clair / Sombre / Système (suit le navigateur),
// mémorisé dans ce navigateur.
export function AppearanceSettings() {
  const { t } = useT();
  const { preference, scheme, setPreference } = useThemePreference();
  const options: Array<{ value: ThemePreference; label: string }> = [
    { value: "light", label: t("profile:settings.appearance.light") },
    { value: "dark", label: t("profile:settings.appearance.dark") },
    { value: "system", label: t("profile:settings.appearance.system") },
  ];
  return (
    <div className="pf-section">
      <p className="pf-label">{t("profile:settings.appearance.label")}</p>
      <SegmentedControl
        ariaLabel={t("profile:settings.appearance.label")}
        options={options}
        value={preference}
        onChange={setPreference}
      />
      {preference === "system" ? (
        <p className="pf-helper">
          {t("profile:settings.appearance.systemCaption", {
            appearance: t(`profile:settings.appearance.${scheme}`),
          })}
        </p>
      ) : null}
    </div>
  );
}
