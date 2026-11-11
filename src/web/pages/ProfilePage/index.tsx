import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { FiChevronLeft, FiChevronRight, FiHome, FiMail, FiSettings, FiUser } from "react-icons/fi";

import { Avatar, Button, ErrorBanner, Skeleton } from "@/components/ui";
import { describeSoloContent, memberLabel } from "@/lib/householdRules";
import { useT } from "@/lib/i18n/useT";
import { ConfirmModal } from "@/web/components/ConfirmModal";
import type { ProfileHouseholdMember, ProfileSection } from "@/web/types";
import { HouseholdPanel } from "./HouseholdPanel";
import { InfoPanel } from "./InfoPanel";
import { InviteModal, LeaveModal, MemberModal, RenameModal } from "./modals";
import { AvatarStack } from "./parts";
import { SettingsPanel } from "./SettingsPanel";
import { useProfile } from "./useProfile";

import "./profile.css";

type Sheet =
  | { kind: "invite" }
  | { kind: "rename" }
  | { kind: "leave" }
  | { kind: "member"; member: ProfileHouseholdMember };

// Une confirmation explicite ; `next` : seconde confirmation (effacer, supprimer
// le compte), `run` : l'action, qui renvoie true quand elle a réussi.
type Confirm = {
  title: string;
  message: string;
  confirmLabel: string;
  busyLabel?: string;
  next?: Confirm;
  run?: () => Promise<boolean>;
  onDone?: () => void;
};

/**
 * Profil (ProfileScreen + ProfileSplitView de l'app) : à gauche la liste (photo,
 * Mon foyer, Mes informations, Paramètres), à droite le détail ; sur mobile, la
 * liste puis le détail avec « Retour ». Toutes les actions du foyer vivent dans
 * `useProfile`, avec les mêmes appels que l'app.
 */
export function ProfilePage({ session }: { session: Session }) {
  const { t } = useT();
  const state = useProfile(session);
  // null : rien choisi (grand écran : Mon foyer ; mobile : la liste).
  const [section, setSection] = useState<ProfileSection | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const active: ProfileSection = section ?? "household";

  const select = (next: ProfileSection | null) => {
    setSection(next);
    // Comme l'app : sans foyer, on relit les invitations reçues pendant que l'écran était ouvert.
    if (next === "household" && !state.household) void state.reloadInvites();
    state.dismissNotice();
    state.clearActionError();
  };

  const ask = (spec: Confirm) => {
    state.clearActionError();
    setConfirm(spec);
  };

  const closeConfirm = () => {
    if (confirmBusy) return;
    setConfirm(null);
    state.clearActionError();
  };

  const runConfirm = async () => {
    if (!confirm) return;
    if (confirm.next) {
      state.clearActionError();
      setConfirm(confirm.next);
      return;
    }
    if (!confirm.run) return;
    setConfirmBusy(true);
    try {
      if (await confirm.run()) {
        setConfirm(null);
        confirm.onDone?.();
      }
    } finally {
      setConfirmBusy(false);
    }
  };

  const closeSheet = () => {
    setSheet(null);
    state.clearActionError();
  };

  const household = state.household;
  const sheetError = confirm ? null : state.actionError;

  const askLeaveOrDelete = () => {
    if (!household) return;
    if (state.isOwner) {
      ask({
        title: t("profile:household.delete.title"),
        message: t("profile:household.delete.message", { name: household.name }),
        confirmLabel: t("common:actions.delete"),
        run: state.deleteHousehold,
      });
    } else {
      ask({
        title: t("profile:household.leave.title"),
        message: t("profile:household.leave.message", { name: household.name }),
        confirmLabel: t("profile:household.leave.confirm"),
        run: state.leave,
      });
    }
  };

  const askPromote = (member: ProfileHouseholdMember) =>
    ask({
      title: t("profile:household.transfer.title", { name: memberLabel(t, member.pseudo) }),
      message: t("profile:household.transfer.message"),
      confirmLabel: t("profile:household.transfer.confirm"),
      run: () => state.promote(member.user_id),
      onDone: closeSheet,
    });

  const askRemove = (member: ProfileHouseholdMember) =>
    ask({
      title: t("profile:household.remove.title", { name: memberLabel(t, member.pseudo) }),
      message: t("profile:household.remove.message"),
      confirmLabel: t("profile:household.remove.confirm"),
      run: () => state.removeMember(member.user_id),
      onDone: closeSheet,
    });

  const askErase = () =>
    ask({
      title: t("profile:account.erase.title"),
      message: t("profile:account.erase.message"),
      confirmLabel: t("profile:account.erase.confirm"),
      next: {
        title: t("profile:account.erase.finalTitle"),
        message: t("profile:account.erase.finalMessage"),
        confirmLabel: t("profile:account.erase.finalConfirm"),
        busyLabel: t("profile:settings.dangerZone.erasing"),
        run: state.eraseData,
      },
    });

  const askDeleteAccount = () =>
    ask({
      title: t("profile:account.delete.title"),
      message: t("profile:account.delete.message"),
      confirmLabel: t("common:actions.delete"),
      next: {
        title: t("profile:account.delete.finalTitle"),
        message: t("profile:account.delete.finalMessage"),
        confirmLabel: t("profile:account.delete.finalConfirm"),
        busyLabel: t("profile:settings.dangerZone.deleting"),
        run: state.deleteAccount,
      },
    });

  // ---- Liste ----

  const householdTitle = household?.name ?? t("profile:householdRow.noHousehold");
  const householdHelper = household
    ? t("profile:householdRow.helper", {
        members: t("profile:householdScreen.membersCount", { count: state.members.length }),
        role: state.isOwner ? t("profile:householdScreen.admin") : t("profile:householdScreen.member"),
      })
    : t("profile:householdRow.emptyHelper");
  const householdBadge = household
    ? state.sentInvites.length > 0
      ? t("profile:householdRow.pendingInvites", { count: state.sentInvites.length })
      : null
    : state.myInvites.length > 0
      ? t("profile:householdRow.receivedInvites", { count: state.myInvites.length })
      : null;

  const sectionTitle: Record<ProfileSection, string> = {
    household: t("profile:screen.household"),
    info: t("profile:screen.myInfo"),
    settings: t("profile:screen.settings"),
  };

  const rowClass = (id: ProfileSection) => (active === id ? "pf-row is-active" : "pf-row");

  return (
    <div className="pf-page">
      <div className={section ? "pf-split pf-split--detail" : "pf-split"}>
        <div className="pf-list">
          <h1 className="pf-title">{t("common:tabs.profile")}</h1>

          <div className="pf-card">
            <div className="pf-hero">
              <button
                type="button"
                className="pf-hero__photo"
                onClick={() => void state.pickAvatar()}
                disabled={state.uploadingAvatar}
                aria-label={t("profile:info.choosePhoto")}
              >
                <Avatar src={state.avatarUrl} name={state.displayName} size="lg" loading={state.loadingProfile} />
              </button>
              <div className="pf-hero__text">
                <p className="pf-hero__hello">{t("profile:screen.hello")}</p>
                <p className="pf-hero__name">{state.displayName}</p>
                <p className="pf-hero__email">{state.userEmail}</p>
              </div>
            </div>
          </div>

          {state.loadingHousehold ? (
            <div className="pf-row" aria-busy="true">
              <Skeleton height={36} width={36} />
              <Skeleton height={20} />
              <span />
            </div>
          ) : (
            <button
              type="button"
              className={rowClass("household")}
              aria-current={active === "household" && section ? "page" : undefined}
              aria-label={t("profile:householdRow.label", { name: householdTitle })}
              onClick={() => select("household")}
            >
              <span className="pf-row__icon" aria-hidden="true">
                <FiHome />
              </span>
              <span className="pf-row__text">
                <span className="pf-row__title">{householdTitle}</span>
                <span className="pf-row__helper">{householdHelper}</span>
              </span>
              <FiChevronRight aria-hidden="true" />
              {(household && state.members.length) || householdBadge ? (
                <span className="pf-row__bottom">
                  {household ? <AvatarStack members={state.members} /> : <span />}
                  {householdBadge ? (
                    <span className="pf-badge">
                      <FiMail aria-hidden="true" /> {householdBadge}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </button>
          )}

          <button type="button" className={rowClass("info")} onClick={() => select("info")}>
            <span className="pf-row__icon" aria-hidden="true">
              <FiUser />
            </span>
            <span className="pf-row__text">
              <span className="pf-row__title">{t("profile:screen.myInfo")}</span>
              <span className="pf-row__helper">{t("profile:screen.myInfoHelper")}</span>
            </span>
            <FiChevronRight aria-hidden="true" />
          </button>

          <button type="button" className={rowClass("settings")} onClick={() => select("settings")}>
            <span className="pf-row__icon" aria-hidden="true">
              <FiSettings />
            </span>
            <span className="pf-row__text">
              <span className="pf-row__title">{t("profile:screen.settings")}</span>
              <span className="pf-row__helper">{t("profile:screen.settingsHelper")}</span>
            </span>
            <FiChevronRight aria-hidden="true" />
          </button>
        </div>

        <section className="pf-detail" aria-labelledby="pf-detail-title">
          <div className="pf-detail__head">
            <Button variant="text" size="sm" className="pf-back" onClick={() => select(null)}>
              <FiChevronLeft aria-hidden="true" /> {t("common:actions.back")}
            </Button>
            <h2 className="pf-detail__title" id="pf-detail-title">
              {sectionTitle[active]}
            </h2>
          </div>

          {state.notice ? (
            <div className="pf-notice" role="status">
              {state.notice.title ? <strong>{state.notice.title}</strong> : null}
              <p>{state.notice.text}</p>
            </div>
          ) : null}
          {state.actionError && !sheet && !confirm ? <ErrorBanner message={state.actionError} onDismiss={state.clearActionError} /> : null}

          {active === "household" ? (
            <HouseholdPanel
              state={state}
              actions={{
                openInvite: () => setSheet({ kind: "invite" }),
                openRename: () => setSheet({ kind: "rename" }),
                openMember: (member) => setSheet({ kind: "member", member }),
                openLeave: () => setSheet({ kind: "leave" }),
                askLeaveOrDelete,
              }}
            />
          ) : active === "info" ? (
            <InfoPanel state={state} />
          ) : (
            <SettingsPanel state={state} onErase={askErase} onDeleteAccount={askDeleteAccount} />
          )}
        </section>
      </div>

      {sheet?.kind === "invite" && household ? (
        <InviteModal
          state={state}
          error={sheetError}
          onClose={() => {
            state.resetInviteForm();
            closeSheet();
          }}
        />
      ) : null}
      {sheet?.kind === "rename" && household ? (
        <RenameModal state={state} error={sheetError} onClose={closeSheet} />
      ) : null}
      {sheet?.kind === "member" ? (
        <MemberModal
          member={sheet.member}
          error={sheetError}
          onClose={closeSheet}
          onPromote={() => askPromote(sheet.member)}
          onRemove={() => askRemove(sheet.member)}
        />
      ) : null}
      {sheet?.kind === "leave" && household ? (
        <LeaveModal state={state} error={sheetError} onClose={closeSheet} />
      ) : null}

      {state.shareOffer ? (
        <ConfirmModal
          title={t("profile:household.shareContent.title")}
          message={t("profile:household.shareContent.message", {
            content: describeSoloContent(t, state.shareOffer.counts),
          })}
          confirmLabel={t("profile:household.shareContent.share")}
          cancelLabel={t("profile:household.shareContent.keep")}
          onConfirm={() => state.shareOffer?.resolve(true)}
          onCancel={() => state.shareOffer?.resolve(false)}
        />
      ) : null}

      {confirm ? (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirmBusy && confirm.busyLabel ? confirm.busyLabel : confirm.confirmLabel}
          danger
          busy={confirmBusy}
          error={state.actionError}
          onConfirm={() => void runConfirm()}
          onCancel={closeConfirm}
        />
      ) : null}
    </div>
  );
}
