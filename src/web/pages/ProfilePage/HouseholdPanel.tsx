import { FiEdit2, FiHome, FiKey, FiLogOut, FiMail, FiTrash2, FiUserPlus } from "react-icons/fi";
import { Trans } from "react-i18next";

import {
  Avatar,
  Button,
  Chip,
  ErrorBanner,
  IconButton,
  Skeleton,
  TextField,
} from "@/components/ui";
import { leaveAction } from "@/lib/householdRules";
import { useT } from "@/lib/i18n/useT";
import type { ProfileHouseholdMember } from "@/web/types";
import { AvatarStack, Card } from "./parts";
import type { ProfileState } from "./useProfile";

// « Mon foyer » : un seul écran pour tous les états (aucun foyer, membre, admin),
// comme HouseholdScreen de l'app.

export type HouseholdActions = {
  openInvite: () => void;
  openRename: () => void;
  openMember: (member: ProfileHouseholdMember) => void;
  /** Admin avec d'autres membres : choisir le successeur. */
  openLeave: () => void;
  /** Membre (quitter) ou admin seul (supprimer) : confirmation explicite. */
  askLeaveOrDelete: () => void;
};

const SHARED_TABS = ["planner", "recipes", "shopping"] as const;

function SharedFeatures() {
  const { t } = useT();
  return (
    <ul className="pf-chips" aria-label={t("profile:householdScreen.sharedWith")}>
      {SHARED_TABS.map((tab) => (
        <li key={tab} style={{ listStyle: "none" }}>
          <Chip tone="accent">{t(`common:tabs.${tab}`)}</Chip>
        </li>
      ))}
    </ul>
  );
}

export function HouseholdPanel({ state, actions }: { state: ProfileState; actions: HouseholdActions }) {
  const { t } = useT();

  if (state.loadingHousehold && !state.household) {
    return (
      <div className="pf-card" aria-busy="true">
        <Skeleton height={24} width="50%" />
        <Skeleton height={64} />
        <Skeleton height={64} />
      </div>
    );
  }

  if (state.householdLoadFailed) {
    return (
      <ErrorBanner
        message={state.householdError ?? t("profile:household.errors.loadFailed")}
        onRetry={() => void state.reloadHousehold()}
        retrying={state.loadingHousehold}
      />
    );
  }

  return state.household ? <Manage state={state} actions={actions} /> : <NoHousehold state={state} />;
}

// ---------------------------------------------------------------- aucun foyer

function NoHousehold({ state }: { state: ProfileState }) {
  const { t } = useT();
  return (
    <>
      <div className="pf-section">
        <p className="pf-helper">{t("profile:householdScreen.intro")}</p>
        <SharedFeatures />
      </div>

      {state.myInvites.map((invite) => {
        const inviter = invite.invited_by_pseudo ?? t("profile:householdScreen.someone");
        const responding = state.respondingInviteId === invite.id;
        return (
          <Card key={invite.id}>
            <div className="pf-member-head">
              <Avatar name={inviter} />
              <p className="pf-invite-text">
                <Trans
                  t={t}
                  i18nKey="profile:householdScreen.invitedYou"
                  values={{ inviter, household: invite.household_name }}
                  components={{ bold: <strong /> }}
                />
              </p>
            </div>
            <div className="pf-actions">
              <Button variant="secondary" disabled={responding} onClick={() => void state.declineInvite(invite)}>
                {t("profile:householdScreen.decline")}
              </Button>
              <Button loading={responding} onClick={() => void state.acceptInvite(invite)}>
                {t("profile:householdScreen.accept")}
              </Button>
            </div>
          </Card>
        );
      })}

      <Card title={t("profile:householdScreen.create")} icon={<FiHome />}>
        <p className="pf-helper">{t("profile:householdScreen.createHelper")}</p>
        <form
          className="pf-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void state.create();
          }}
        >
          <TextField
            label={t("profile:householdScreen.renameSheet.placeholder")}
            placeholder={t("profile:householdScreen.namePlaceholder")}
            value={state.householdName}
            onChange={(event) => state.setHouseholdName(event.target.value)}
            error={state.householdError ?? undefined}
            autoComplete="off"
          />
          <Button
            type="submit"
            loading={state.creatingHousehold}
            loadingLabel={t("profile:householdScreen.creating")}
          >
            {t("profile:householdScreen.createSubmit")}
          </Button>
        </form>
      </Card>

      <Card title={t("profile:householdScreen.haveCode")} icon={<FiKey />}>
        <p className="pf-helper">{t("profile:householdScreen.haveCodeHelper")}</p>
        <form
          className="pf-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void state.join();
          }}
        >
          <TextField
            label={t("profile:householdScreen.codePlaceholder")}
            value={state.joinCode}
            onChange={(event) => state.setJoinCode(event.target.value)}
            error={state.joinError ?? undefined}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            data-code=""
          />
          <Button
            type="submit"
            variant="secondary"
            loading={state.joining}
            loadingLabel={t("profile:householdScreen.joining")}
          >
            {t("profile:householdScreen.join")}
          </Button>
        </form>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------- foyer rejoint

function Manage({ state, actions }: { state: ProfileState; actions: HouseholdActions }) {
  const { t } = useT();
  const household = state.household!;
  const members = state.members;
  const others = members.filter((member) => !member.isCurrentUser);
  const mode = leaveAction(state.isOwner, members.length);
  const isOwnerOf = (member: ProfileHouseholdMember) => member.user_id === household.owner_id;

  return (
    <>
      <Card>
        <div className="pf-hh-head">
          <div>
            <Chip tone="accent">
              {state.isOwner ? t("profile:householdScreen.youAreAdmin") : t("profile:householdScreen.member")}
            </Chip>
            <p className="pf-hh-name">{household.name}</p>
          </div>
          {state.isOwner ? (
            <IconButton label={t("profile:householdScreen.rename")} icon={<FiEdit2 />} onClick={actions.openRename} />
          ) : null}
        </div>
        <div className="pf-members-line">
          <AvatarStack members={members} />
          <span>{t("profile:householdScreen.membersCount", { count: members.length })}</span>
        </div>
        <div className="pf-shared">
          <p className="pf-label">{t("profile:householdScreen.sharedWith")}</p>
          <SharedFeatures />
        </div>
        <Button onClick={actions.openInvite}>
          <FiUserPlus aria-hidden="true" /> {t("profile:householdScreen.inviteMember")}
        </Button>
      </Card>

      <section className="pf-section" aria-labelledby="pf-members-title">
        <h3 className="pf-label" id="pf-members-title">
          {t("profile:householdScreen.members")}
        </h3>
        <ul className="pf-people">
          {members.map((member) => {
            const tappable = state.isOwner && !member.isCurrentUser;
            const content = (
              <>
                <Avatar src={member.avatarUrl} name={member.pseudo ?? "?"} />
                <span className="pf-person__name">
                  {member.pseudo ?? t("profile:householdScreen.guest")}
                  {member.isCurrentUser ? <span className="pf-person__me">{t("profile:householdScreen.me")}</span> : null}
                </span>
                <Chip tone={isOwnerOf(member) ? "accent" : "neutral"}>
                  {isOwnerOf(member) ? t("profile:householdScreen.admin") : t("profile:householdScreen.member")}
                </Chip>
                <span aria-hidden="true">{tappable ? "›" : ""}</span>
              </>
            );
            return (
              <li key={member.user_id}>
                {tappable ? (
                  <button type="button" className="pf-person" onClick={() => actions.openMember(member)}>
                    {content}
                  </button>
                ) : (
                  <div className="pf-person">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {state.isOwner && state.sentInvites.length ? (
        <section className="pf-section" aria-labelledby="pf-pending-title">
          <h3 className="pf-label" id="pf-pending-title">
            {t("profile:householdScreen.pendingInvites")}
          </h3>
          <ul className="pf-people">
            {state.sentInvites.map((invite) => (
              <li key={invite.id}>
                <div className="pf-person pf-person--invite">
                  <span className="pf-mail" aria-hidden="true">
                    <FiMail />
                  </span>
                  <span className="pf-person__name">
                    {invite.email}
                    <span className="pf-person__sub">{t("profile:householdScreen.sentByEmail")}</span>
                  </span>
                  <Button
                    variant="text"
                    size="sm"
                    loading={state.cancelingInviteId === invite.id}
                    aria-label={t("profile:householdScreen.cancelInvite", { email: invite.email })}
                    onClick={() => void state.cancelInvite(invite.id)}
                  >
                    {t("common:actions.cancel")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Card danger>
        <p className="pf-label pf-label--danger">{t("profile:householdScreen.dangerZone")}</p>
        <p className="pf-helper">
          {state.isOwner
            ? others.length
              ? t("profile:householdScreen.leaveHintAdmin")
              : t("profile:householdScreen.leaveHintAlone")
            : t("profile:householdScreen.leaveHintMember")}
        </p>
        <Button variant="danger-outline" onClick={mode === "transfer" ? actions.openLeave : actions.askLeaveOrDelete}>
          {mode === "delete" ? <FiTrash2 aria-hidden="true" /> : <FiLogOut aria-hidden="true" />}{" "}
          {mode === "delete" ? t("profile:householdScreen.deleteHousehold") : t("profile:householdScreen.leaveHousehold")}
        </Button>
      </Card>
    </>
  );
}
