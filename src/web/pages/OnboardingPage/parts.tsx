import type { ReactNode } from "react";
import { FiChevronLeft } from "react-icons/fi";

import { useT } from "@/lib/i18n/useT";

export type Step = 1 | 2 | 3 | 4;
export const TOTAL_STEPS = 4;

/** Retour possible aux étapes 2 et 3 seulement (comme l'app) : pas depuis « Inviter », le foyer existe déjà. */
export const canGoBack = (step: Step) => step === 2 || step === 3;

/**
 * Étape affichée. Admin d'un foyer (créé pendant le parcours, ou arrivé à
 * l'étape foyer avec un foyer déjà à soi) : « Inviter », sans retour possible.
 */
export const resolveStep = (
  requested: Step,
  { ownsHousehold, createdHousehold }: { ownsHousehold: boolean; createdHousehold: boolean },
): Step => (ownsHousehold && (createdHousehold || requested >= 3) ? 4 : requested);

export function StepHeader({ step, onBack }: { step: Step; onBack?: () => void }) {
  const { t } = useT();
  const label = t("onboarding:stepLabel", { step, total: TOTAL_STEPS });
  return (
    <header className="onb-header">
      <div className="onb-header-row">
        {onBack ? (
          <button
            className="onb-back"
            type="button"
            onClick={onBack}
            aria-label={t("onboarding:previousStep")}
          >
            <FiChevronLeft aria-hidden="true" />
          </button>
        ) : (
          <span className="onb-back-spacer" aria-hidden="true" />
        )}
        <p className="onb-step-label">{label}</p>
        <span className="onb-back-spacer" aria-hidden="true" />
      </div>
      <div
        className="onb-progress"
        role="progressbar"
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={TOTAL_STEPS}
        aria-valuenow={step}
      >
        {Array.from({ length: TOTAL_STEPS }, (_, index) => {
          const current = index + 1;
          return (
            <span
              key={current}
              className={`onb-progress-bar ${current < step ? "is-done" : ""} ${current === step ? "is-current" : ""}`}
            />
          );
        })}
      </div>
    </header>
  );
}

// Un écran = un formulaire (Entrée valide). Introduction à gauche, champs à droite
// sur grand écran ; barre d'actions en pied de carte.
export function StepForm({
  intro,
  children,
  actions,
  onSubmit,
}: {
  intro: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
  onSubmit: () => void;
}) {
  return (
    <form
      className="onb-step"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="onb-body">
        <div className="onb-intro">{intro}</div>
        <div className="onb-fields">{children}</div>
      </div>
      <div className="onb-actions">{actions}</div>
    </form>
  );
}

export function Intro({ kicker, title, text }: { kicker?: string; title: string; text: string }) {
  return (
    <>
      {kicker ? <p className="kicker">{kicker}</p> : null}
      <h1 id="onb-title" tabIndex={-1}>
        {title}
      </h1>
      <p className="onb-intro-text">{text}</p>
    </>
  );
}

export function OrDivider() {
  const { t } = useT();
  return (
    <div className="onb-or" aria-hidden="true">
      <span />
      <em>{t("common:or")}</em>
      <span />
    </div>
  );
}
