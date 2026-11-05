import type { FormEvent } from "react";
import { useT } from "@/lib/i18n/useT";

import type { ProfileHousehold, ProfileHouseholdMember, SentInvite } from "@/web/types";
import { LoadingCard } from "@/web/components/LoadingCard";
import { MemberAvatar } from "@/web/components/MemberAvatars";

export function HouseholdPanel({
  loading,
  household,
  members,
  isOwner,
  inviteEmail,
  setInviteEmail,
  onInvite,
  inviting,
  onOpenCreate,
  onOpenJoin,
  sentInvites,
  cancelingInviteId,
  onCancelInvite,
  onCopyCode,
  codeCopied,
}: {
  loading: boolean;
  household: ProfileHousehold | null;
  members: ProfileHouseholdMember[];
  isOwner: boolean;
  inviteEmail: string;
  setInviteEmail: (value: string) => void;
  onInvite: (event: FormEvent) => void;
  inviting: boolean;
  onOpenCreate: () => void;
  onOpenJoin: () => void;
  sentInvites: SentInvite[];
  cancelingInviteId: string | null;
  onCancelInvite: (inviteId: string) => void;
  onCopyCode: (code: string) => void;
  codeCopied: boolean;
}) {
  const { t } = useT();
  if (loading) return <LoadingCard />;
  if (!household) {
    return (
      <div className="household-empty">
        <h2>{t("profile:householdRow.noHousehold")}</h2>
        <p>{t("profile:householdRow.emptyHelper")}</p>
        <div className="household-empty-actions">
          <button className="secondary-button" type="button" onClick={onOpenCreate}>
            {t("profile:householdScreen.create")}
          </button>
          <button className="secondary-button" type="button" onClick={onOpenJoin}>
            {t("profile:householdScreen.join")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="household-panel">
      <div className="household-summary">
        <div>
          <span className="eyebrow">{t("web:household.activeKicker")}</span>
          <h2>{household.name}</h2>
        </div>
        <div className="chip-row">
          <span>
            {isOwner ? t("profile:householdScreen.admin") : t("profile:householdScreen.member")}
          </span>
          <span>{t("profile:householdScreen.membersCount", { count: members.length })}</span>
        </div>
      </div>
      {/* Pas de « Synchronisé » / « En temps réel » tant que le web n'a pas le
          temps réel (reponses-demandes-contenu.md, demande 4). */}
      <p className="muted-line">{t("profile:householdScreen.sharedWith")}</p>
      <div className="member-list">
        {members.map((member, index) => (
          <div className="member-pill" key={member.user_id}>
            <MemberAvatar member={member} index={index} />
            <strong>
              {member.pseudo ?? t("profile:householdScreen.guest")}
              {member.isCurrentUser ? t("profile:householdScreen.me") : null}
            </strong>
          </div>
        ))}
      </div>
      {isOwner ? (
        <>
          {household.invite_code ? (
            <div className="form-stack">
              <strong>{t("profile:householdScreen.inviteSheet.shareCode")}</strong>
              <p className="muted-line">{t("profile:householdScreen.inviteSheet.shareCodeHelper")}</p>
              <div className="invite-code-row">
                <code>{household.invite_code}</code>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => onCopyCode(household.invite_code ?? "")}
                  aria-live="polite"
                >
                  {codeCopied ? t("web:household.inviteCopied") : t("web:household.copyInvite")}
                </button>
              </div>
            </div>
          ) : null}
          <form className="form-stack" onSubmit={onInvite}>
            <label>
              {t("profile:householdScreen.inviteSheet.byEmail")}
              <input
                type="email"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder={t("profile:householdScreen.inviteSheet.emailPlaceholder")}
                autoComplete="off"
              />
            </label>
            <p className="muted-line">{t("profile:householdScreen.inviteSheet.byEmailHelper")}</p>
            <button className="secondary-button" type="submit" disabled={inviting}>
              {inviting ? t("common:saving") : t("profile:householdScreen.inviteSheet.send")}
            </button>
          </form>
          {sentInvites.length ? (
            <div className="form-stack">
              <strong>{t("profile:householdScreen.pendingInvites")}</strong>
              <ul className="invite-list">
                {sentInvites.map((invite) => (
                  <li key={invite.id} className="invite-row">
                    <p>
                      {invite.email}
                      <br />
                      <span className="muted-line">{t("profile:householdScreen.sentByEmail")}</span>
                    </p>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={cancelingInviteId === invite.id}
                      onClick={() => onCancelInvite(invite.id)}
                    >
                      {t("common:actions.cancel")}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : (
        <p className="muted-line">{t("profile:household.invite.adminOnly")}</p>
      )}
    </div>
  );
}
