import { FiCheck, FiCopy, FiKey, FiMail } from "react-icons/fi";

import { useT } from "@/lib/i18n/useT";
import { Intro, OrDivider, StepForm } from "./parts";
import type { OnboardingFlow } from "./useOnboardingFlow";

// Étape 4 (seulement après création d'un foyer, sans retour) : code et invitations par e-mail.
export function InviteStep({ flow, onDone }: { flow: OnboardingFlow; onDone: () => void }) {
  const { t } = useT();
  const household = flow.household;
  if (!household) return null;
  const hasInvited = flow.sentInvites.length > 0;

  return (
    <StepForm
      // Entrée dans le champ e-mail enregistre l'invitation ; « Terminer » est un bouton à part.
      onSubmit={() => {
        if (!flow.inviting && flow.inviteEmail.trim()) void flow.inviteMember();
      }}
      intro={
        <Intro
          kicker={t("onboarding:invite.kicker")}
          title={t("onboarding:invite.title")}
          text={t("onboarding:invite.text", { name: household.name })}
        />
      }
      actions={
        <>
          <p className="onb-hint">{t("onboarding:invite.hint")}</p>
          <button className="primary-button" type="button" onClick={onDone}>
            {t("onboarding:invite.finish")}
          </button>
          {hasInvited ? null : (
            <button className="text-button onb-later" type="button" onClick={onDone}>
              {t("onboarding:invite.later")}
            </button>
          )}
        </>
      }
    >
      <section className="onb-card-choice" aria-labelledby="onb-code-title">
        <h2 id="onb-code-title" className="onb-card-title">
          <FiKey aria-hidden="true" /> {t("onboarding:invite.shareCode")}
        </h2>
        <p className="onb-code" data-testid="invite-code">
          {household.invite_code}
        </p>
        <button className="secondary-button" type="button" onClick={() => void flow.copyInviteMessage()}>
          {flow.codeCopied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
          {flow.codeCopied ? t("common:actions.copied") : t("common:actions.copy")}
        </button>
      </section>

      <OrDivider />

      <section className="onb-card-choice" aria-labelledby="onb-mail-title">
        <h2 id="onb-mail-title" className="onb-card-title">
          <FiMail aria-hidden="true" /> {t("onboarding:invite.byEmail")}
        </h2>
        <p className="onb-helper">{t("onboarding:invite.byEmailHelper")}</p>
        {hasInvited ? (
          <ul className="onb-sent">
            {flow.sentInvites.map((invite) => (
              <li key={invite.id}>
                <FiCheck aria-hidden="true" />
                <span>{invite.email}</span>
                <em>{t("onboarding:invite.sent")}</em>
              </li>
            ))}
          </ul>
        ) : null}
        <input
          type="email"
          value={flow.inviteEmail}
          onChange={(event) => flow.setInviteEmail(event.target.value)}
          placeholder={
            hasInvited
              ? t("onboarding:invite.anotherEmailPlaceholder")
              : t("onboarding:invite.emailPlaceholder")
          }
          aria-label={t("onboarding:invite.byEmail")}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
        />
        {flow.inviteError ? (
          <p className="form-message" role="alert">
            {flow.inviteError}
          </p>
        ) : null}
        <button
          className="secondary-button"
          type="submit"
          disabled={flow.inviting || !flow.inviteEmail.trim()}
        >
          {flow.inviting ? t("common:saving") : t("onboarding:invite.send")}
        </button>
      </section>
    </StepForm>
  );
}
