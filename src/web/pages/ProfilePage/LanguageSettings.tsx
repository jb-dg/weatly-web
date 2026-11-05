import { useT } from "@/lib/i18n/useT";

import { useLanguagePreference } from "@/lib/i18n/usePrivateLanguage";
import type { LanguagePreference } from "@/lib/i18n/language";

// Sélecteur de langue des pages privées, comme le réglage « Langue » de l'app :
// Navigateur (au lieu de Téléphone) / Français / English. Mémorisé dans ce
// navigateur (localStorage, même clé que l'app : weatly.languagePreference).
export function LanguageSettings() {
  const { t } = useT();
  const { preference, setPreference, browserLanguage } = useLanguagePreference();

  const options: Array<{ value: LanguagePreference; label: string }> = [
    { value: "system", label: t("web:settings.languageSystem") },
    { value: "fr", label: t("common:languageNames.fr") },
    { value: "en", label: t("common:languageNames.en") },
  ];

  return (
    <fieldset className="form-stack language-settings">
      <legend className="sr-only">{t("profile:settings.language.label")}</legend>
      <div className="choice-chip-row">
        {options.map((option) => (
          <label
            key={option.value}
            className={`choice-chip ${preference === option.value ? "is-active" : ""}`}
            lang={option.value === "system" ? undefined : option.value}
          >
            <input
              className="sr-only"
              type="radio"
              name="language-preference"
              value={option.value}
              checked={preference === option.value}
              onChange={() => setPreference(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {preference === "system" ? (
        <p className="muted-line">
          {t("web:settings.languageSystemCaption", {
            language: t(`common:languageNames.${browserLanguage}`),
          })}
        </p>
      ) : null}
    </fieldset>
  );
}
