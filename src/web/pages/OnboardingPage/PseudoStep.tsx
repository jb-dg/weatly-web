import { useEffect, useState } from "react";
import { FiCheck } from "react-icons/fi";

import { useT } from "@/lib/i18n/useT";
import { isPseudoTaken, PSEUDO_MAX, PSEUDO_MIN, type PseudoAvailability } from "@/lib/pseudo";
import { APP_NAME } from "@/lib/appConfig";
import { Intro, StepForm } from "./parts";
import type { OnboardingFlow } from "./useOnboardingFlow";

// Étape 1 : pseudo, pré-rempli avec celui créé à l'inscription. Disponibilité en
// direct après 400 ms ; la contrainte d'unicité a le dernier mot à l'enregistrement.
export function PseudoStep({ flow, userId, onDone }: { flow: OnboardingFlow; userId: string; onDone: () => void }) {
  const { t } = useT();
  const trimmed = flow.pseudo.trim();
  const tooShort = trimmed.length < PSEUDO_MIN;
  const [check, setCheck] = useState<{ pseudo: string; result: PseudoAvailability } | null>(null);
  const availability: PseudoAvailability = tooShort
    ? "idle"
    : check?.pseudo === trimmed
      ? check.result
      : "checking";

  useEffect(() => {
    if (tooShort) return;
    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      const taken = await isPseudoTaken(trimmed, userId);
      if (cancelled) return;
      setCheck({ pseudo: trimmed, result: taken === null ? "idle" : taken ? "taken" : "available" });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [trimmed, tooShort, userId]);

  const blocked = tooShort || availability === "taken" || flow.savingPseudo;
  const error = flow.pseudoError ?? (availability === "taken" ? t("onboarding:pseudo.taken") : null);

  const submit = async () => {
    if (blocked) return;
    if (await flow.savePseudo()) onDone();
  };

  return (
    <StepForm
      onSubmit={submit}
      intro={
        <Intro
          kicker={t("onboarding:pseudo.kicker", { appName: APP_NAME })}
          title={t("onboarding:pseudo.title")}
          text={t("onboarding:pseudo.text")}
        />
      }
      actions={
        <button className="primary-button" type="submit" disabled={blocked}>
          {flow.savingPseudo ? t("common:saving") : t("common:actions.continue")}
        </button>
      }
    >
      <div className="onb-field">
        <label htmlFor="onb-pseudo">{t("onboarding:pseudo.label")}</label>
        <div className="onb-input-wrap">
          <input
            id="onb-pseudo"
            value={flow.pseudo}
            onChange={(event) => flow.setPseudo(event.target.value)}
            placeholder={t("onboarding:pseudo.placeholder")}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="nickname"
            spellCheck={false}
            autoFocus
            maxLength={PSEUDO_MAX}
            aria-invalid={error ? true : undefined}
            aria-describedby="onb-pseudo-hint"
          />
          {availability === "checking" ? <span className="spinner small" role="presentation" /> : null}
        </div>
        <p id="onb-pseudo-hint" className={error ? "form-message" : "onb-helper"} role={error ? "alert" : undefined}>
          {error ?? t("onboarding:pseudo.helper", { min: PSEUDO_MIN, max: PSEUDO_MAX })}
        </p>
        <p className="onb-available" role="status">
          {availability === "available" ? (
            <>
              <FiCheck aria-hidden="true" /> {t("onboarding:pseudo.available")}
            </>
          ) : null}
        </p>
      </div>
    </StepForm>
  );
}
