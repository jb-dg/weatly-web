import { FiCamera, FiImage } from "react-icons/fi";

import { useT } from "@/lib/i18n/useT";
import { Intro, StepForm } from "./parts";
import type { OnboardingFlow } from "./useOnboardingFlow";

// Étape 2, facultative : photo de profil (initiale par défaut).
export function PhotoStep({ flow, onDone }: { flow: OnboardingFlow; onDone: () => void }) {
  const { t } = useT();
  return (
    <StepForm
      onSubmit={() => {
        if (!flow.uploadingAvatar) onDone();
      }}
      intro={<Intro title={t("onboarding:photo.title")} text={t("onboarding:photo.text")} />}
      actions={
        <>
          <button className="primary-button" type="submit" disabled={flow.uploadingAvatar}>
            {t("common:actions.continue")}
          </button>
          {flow.avatarUrl ? null : (
            <button className="text-button onb-later" type="button" onClick={onDone}>
              {t("onboarding:photo.skip")}
            </button>
          )}
        </>
      }
    >
      <div className="onb-photo">
        <button
          className="onb-avatar"
          type="button"
          onClick={() => void flow.pickAvatar()}
          disabled={flow.uploadingAvatar}
          aria-label={t("onboarding:photo.choose")}
        >
          {flow.avatarUrl ? <img src={flow.avatarUrl} alt="" /> : <span>{flow.badgeLetter}</span>}
          {flow.uploadingAvatar ? <span className="spinner small onb-avatar-spinner" role="presentation" /> : null}
          <span className="onb-camera-badge" aria-hidden="true">
            <FiCamera />
          </span>
        </button>
        <p className="onb-photo-name">{flow.displayName}</p>
        <button
          className="secondary-button onb-photo-button"
          type="button"
          onClick={() => void flow.pickAvatar()}
          disabled={flow.uploadingAvatar}
        >
          <FiImage aria-hidden="true" />
          {flow.uploadingAvatar
            ? t("common:sending")
            : flow.avatarUrl
              ? t("onboarding:photo.change")
              : t("onboarding:photo.choose")}
        </button>
        {flow.avatarError ? (
          <p className="form-message" role="alert">
            {flow.avatarError}
          </p>
        ) : null}
      </div>
    </StepForm>
  );
}
