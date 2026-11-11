import { SegmentedControl } from "@/components/ui";
import { useLanguagePreference } from "@/lib/i18n/usePrivateLanguage";
import type { LanguagePreference } from "@/lib/i18n/language";
import { useT } from "@/lib/i18n/useT";

// Sélecteur de langue des pages privées, comme le réglage « Langue » de l'app :
// Navigateur (au lieu de Téléphone) / Français / English. Mémorisé dans ce
// navigateur (localStorage, même clé que l'app : weatly.languagePreference).
export function LanguageSettings() {
  const { t } = useT();
  const { preference, setPreference, browserLanguage } = useLanguagePreference();

  // Les noms de langue s'écrivent dans leur propre langue, quelle que soit la langue courante.
  const options: Array<{ value: LanguagePreference; label: string }> = [
    { value: "system", label: t("web:settings.languageSystem") },
    { value: "fr", label: t("common:languageNames.fr") },
    { value: "en", label: t("common:languageNames.en") },
  ];

  return (
    <div className="pf-section">
      <p className="pf-label" id="pf-language-label">
        {t("profile:settings.language.label")}
      </p>
      <SegmentedControl
        ariaLabel={t("profile:settings.language.label")}
        options={options.map((option) => ({
          value: option.value,
          label: (
            <span lang={option.value === "system" ? undefined : option.value}>{option.label}</span>
          ),
        }))}
        value={preference}
        onChange={setPreference}
      />
      {preference === "system" ? (
        <p className="pf-helper">
          {t("web:settings.languageSystemCaption", {
            language: t(`common:languageNames.${browserLanguage}`),
          })}
        </p>
      ) : null}
    </div>
  );
}
