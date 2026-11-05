import { useState, type ReactNode } from "react";
import { FiBook, FiCalendar, FiHome, FiKey, FiShoppingCart } from "react-icons/fi";

import { useT } from "@/lib/i18n/useT";
import { Intro, OrDivider, StepForm } from "./parts";
import type { OnboardingFlow } from "./useOnboardingFlow";

type Choice = "create" | "join";

function ChoiceCard({
  icon,
  title,
  text,
  value,
  selected,
  onSelect,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  value: Choice;
  selected: boolean;
  onSelect: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={`onb-card-choice ${selected ? "is-selected" : ""}`}>
      <label className="onb-choice-header">
        <input
          className="sr-only"
          type="radio"
          name="onb-household-choice"
          value={value}
          checked={selected}
          onChange={onSelect}
        />
        <span className="onb-choice-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="onb-choice-text">
          <strong>{title}</strong>
          <em>{text}</em>
        </span>
        <span className="onb-radio" aria-hidden="true" />
      </label>
      {/* Seule l'option choisie déplie son champ : un formulaire à la fois. */}
      {selected ? <div className="onb-choice-body">{children}</div> : null}
    </div>
  );
}

// Étape 3, facultative : invitations reçues d'abord, puis créer un foyer ou entrer un code.
export function HouseholdStep({ flow, onLater }: { flow: OnboardingFlow; onLater: () => void }) {
  const { t } = useT();
  const [choice, setChoice] = useState<Choice>("create");
  const invited = flow.myInvites.length > 0;
  const busy = flow.creatingHousehold || flow.joining;
  const canSubmit = !busy && (choice === "create" ? !!flow.householdName.trim() : !!flow.joinCode.trim());

  const submit = () => {
    if (!canSubmit) return;
    if (choice === "create") void flow.createHousehold();
    else void flow.joinByCode();
  };

  const primaryLabel =
    choice === "create"
      ? flow.creatingHousehold
        ? t("onboarding:household.creating")
        : t("onboarding:household.createSubmit")
      : flow.joining
        ? t("onboarding:household.joining")
        : t("onboarding:household.joinSubmit");

  return (
    <StepForm
      onSubmit={submit}
      intro={
        <>
          <Intro
            title={invited ? t("onboarding:household.invitedTitle") : t("onboarding:household.title")}
            text={invited ? t("onboarding:household.invitedText") : t("onboarding:household.text")}
          />
          {invited ? null : (
            <ul className="onb-chips">
              <li>
                <FiCalendar aria-hidden="true" /> {t("common:tabs.planner")}
              </li>
              <li>
                <FiBook aria-hidden="true" /> {t("common:tabs.recipes")}
              </li>
              <li>
                <FiShoppingCart aria-hidden="true" /> {t("common:tabs.shopping")}
              </li>
            </ul>
          )}
        </>
      }
      actions={
        <>
          <p className="onb-hint">{t("onboarding:household.hint")}</p>
          <button className="primary-button" type="submit" disabled={!canSubmit}>
            {primaryLabel}
          </button>
          <button className="text-button onb-later" type="button" onClick={onLater}>
            {t("onboarding:household.later")}
          </button>
        </>
      }
    >
      {/* Une invitation reçue avant l'inscription passe en premier : c'est presque toujours le bon choix. */}
      {flow.myInvites.map((invite) => {
        const inviter = invite.invited_by_pseudo ?? t("onboarding:household.someone");
        const responding = flow.respondingInviteId === invite.id;
        return (
          <div key={invite.id} className="onb-card-choice onb-invite">
            <div className="onb-invite-header">
              <span className="onb-inviter" aria-hidden="true">
                {inviter.charAt(0).toUpperCase()}
              </span>
              <span className="onb-choice-text">
                <strong>{invite.household_name}</strong>
                <em>{t("onboarding:household.invitationFrom", { name: inviter })}</em>
              </span>
            </div>
            <div className="onb-invite-actions">
              <button
                className="secondary-button"
                type="button"
                disabled={responding}
                onClick={() => void flow.declineInvite(invite)}
              >
                {t("onboarding:household.decline")}
              </button>
              <button
                className="primary-button compact"
                type="button"
                disabled={responding}
                onClick={() => void flow.acceptInvite(invite)}
              >
                {responding ? "…" : t("onboarding:household.join")}
              </button>
            </div>
          </div>
        );
      })}
      {invited ? <OrDivider /> : null}

      <div role="radiogroup" className="onb-choices" aria-label={t("onboarding:household.title")}>
        <ChoiceCard
          icon={<FiHome />}
          title={invited ? t("onboarding:household.createOwn") : t("onboarding:household.create")}
          text={t("onboarding:household.createText")}
          value="create"
          selected={choice === "create"}
          onSelect={() => setChoice("create")}
        >
          <input
            value={flow.householdName}
            onChange={(event) => flow.setHouseholdName(event.target.value)}
            placeholder={t("onboarding:household.namePlaceholder")}
            aria-label={t("onboarding:household.namePlaceholder")}
            autoComplete="off"
          />
        </ChoiceCard>
        <ChoiceCard
          icon={<FiKey />}
          title={invited ? t("onboarding:household.haveOtherCode") : t("onboarding:household.haveCode")}
          text={t("onboarding:household.codeText")}
          value="join"
          selected={choice === "join"}
          onSelect={() => setChoice("join")}
        >
          <input
            className="onb-code-input"
            value={flow.joinCode}
            onChange={(event) => flow.setJoinCode(event.target.value)}
            placeholder={t("onboarding:household.codePlaceholder")}
            aria-label={t("onboarding:household.codePlaceholder")}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
        </ChoiceCard>
      </div>
      {flow.householdError ? (
        <p className="form-message" role="alert">
          {flow.householdError}
        </p>
      ) : null}
    </StepForm>
  );
}
