import { useEffect, useRef, useState } from "react";
import { FiAward, FiCheck, FiCopy, FiKey, FiMail, FiShare2, FiUserMinus } from "react-icons/fi";

import { Avatar, Button, Chip, ErrorBanner, Modal, TextField } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { memberLabel } from "@/lib/householdRules";
import type { ProfileHouseholdMember } from "@/web/types";
import { Card } from "./parts";
import type { ProfileState } from "./useProfile";

// Feuilles du foyer (InviteSheet, RenameSheet, MemberSheet, LeaveSheet de l'app).
// Les erreurs d'action s'affichent dans la feuille ouverte (`error`).

type SheetProps = { state: ProfileState; onClose: () => void; error: string | null };

const SheetError = ({ error }: { error: string | null }) =>
  error ? <ErrorBanner message={error} /> : null;

// ---------------------------------------------------------------- inviter

export function InviteModal({ state, onClose, error }: SheetProps) {
  const { t } = useT();
  const household = state.household!;
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  // Copie le message d'invitation complet (profile:household.shareMessage), pas seulement le code.
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(state.inviteMessage);
      setCopied(true);
    } catch (copyError) {
      console.warn("copy invite message", copyError);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ text: state.inviteMessage });
    } catch (shareError) {
      if ((shareError as { name?: string }).name !== "AbortError") console.error("share invite", shareError);
    }
  };

  return (
    <Modal open onClose={onClose} title={t("profile:householdScreen.inviteSheet.title")}>
      <div className="pf-section">
        <p className="pf-helper">{household.name}</p>
        <Card title={t("profile:householdScreen.inviteSheet.shareCode")} icon={<FiKey />}>
          <p className="pf-helper">{t("profile:householdScreen.inviteSheet.shareCodeHelper")}</p>
          <p className="pf-code" aria-label={household.invite_code ?? undefined}>
            {household.invite_code}
          </p>
          <div className="pf-actions">
            <Button variant="secondary" onClick={() => void copy()}>
              {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}{" "}
              {copied
                ? t("profile:householdScreen.inviteSheet.copied")
                : t("profile:householdScreen.inviteSheet.copy")}
            </Button>
            {canShare ? (
              <Button onClick={() => void share()}>
                <FiShare2 aria-hidden="true" /> {t("common:actions.share")}
              </Button>
            ) : null}
          </div>
          <p className="sr-only" role="status">
            {copied ? t("profile:householdScreen.inviteSheet.copied") : ""}
          </p>
        </Card>

        {/* L'invitation par e-mail est une écriture réservée à l'admin (RLS de household_invites). */}
        {state.isOwner ? (
          <>
            <p className="pf-or pf-label">{t("common:or")}</p>
            <Card title={t("profile:householdScreen.inviteSheet.byEmail")} icon={<FiMail />}>
              <form
                className="pf-form"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void state.invite();
                }}
              >
                <TextField
                  type="email"
                  label={t("profile:householdScreen.inviteSheet.emailPlaceholder")}
                  hint={t("profile:householdScreen.inviteSheet.byEmailHelper")}
                  placeholder={t("profile:householdScreen.inviteSheet.emailPlaceholder")}
                  value={state.inviteEmail}
                  onChange={(event) => state.setInviteEmail(event.target.value)}
                  error={state.inviteError ?? undefined}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                />
                <p className="pf-ok" role="status">
                  {state.inviteSuccess}
                </p>
                <Button
                  type="submit"
                  variant="secondary"
                  loading={state.inviting}
                  loadingLabel={t("common:saving")}
                >
                  {t("profile:householdScreen.inviteSheet.send")}
                </Button>
              </form>
            </Card>
          </>
        ) : null}
        <SheetError error={error} />
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- renommer

export function RenameModal({ state, onClose, error }: SheetProps) {
  const { t } = useT();
  const [draft, setDraft] = useState(state.household?.name ?? "");
  const submit = async () => {
    if (await state.rename(draft)) onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t("profile:householdScreen.renameSheet.title")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("common:actions.cancel")}
          </Button>
          <Button
            disabled={!draft.trim()}
            loading={state.renamingHousehold}
            loadingLabel={t("common:saving")}
            onClick={() => void submit()}
          >
            {t("common:actions.save")}
          </Button>
        </>
      }
    >
      <form
        className="pf-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim()) void submit();
        }}
      >
        <TextField
          label={t("profile:householdScreen.renameSheet.placeholder")}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          autoComplete="off"
        />
        <SheetError error={error} />
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------- un membre

export function MemberModal({
  member,
  onClose,
  onPromote,
  onRemove,
  error,
}: {
  member: ProfileHouseholdMember;
  onClose: () => void;
  onPromote: () => void;
  onRemove: () => void;
  error: string | null;
}) {
  const { t } = useT();
  return (
    <Modal open onClose={onClose} title={t("profile:householdScreen.memberSheet.title")}>
      <div className="pf-section">
        <div className="pf-member-head">
          <Avatar src={member.avatarUrl} name={member.pseudo ?? "?"} />
          <div>
            <p className="pf-person__name">{memberLabel(t, member.pseudo)}</p>
            <Chip>{t("profile:householdScreen.member")}</Chip>
          </div>
        </div>
        <div className="pf-action-rows">
          <button type="button" className="pf-action-row" onClick={onPromote}>
            <span className="pf-row__icon" aria-hidden="true">
              <FiAward />
            </span>
            <span className="pf-row__text">
              <span className="pf-row__title">{t("profile:householdScreen.memberSheet.promote")}</span>
              <span className="pf-row__helper">{t("profile:householdScreen.memberSheet.promoteHelper")}</span>
            </span>
          </button>
          <button type="button" className="pf-action-row pf-action-row--danger" onClick={onRemove}>
            <span className="pf-row__icon" aria-hidden="true">
              <FiUserMinus />
            </span>
            <span className="pf-row__text">
              <span className="pf-row__title">{t("profile:householdScreen.memberSheet.remove")}</span>
              <span className="pf-row__helper">{t("profile:householdScreen.memberSheet.removeHelper")}</span>
            </span>
          </button>
        </div>
        <SheetError error={error} />
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- quitter (admin)

// L'admin nomme son successeur et quitte le foyer d'un seul geste (plus d'impasse
// « retire tout le monde d'abord »).
export function LeaveModal({ state, onClose, error }: SheetProps) {
  const { t } = useT();
  const candidates = state.members.filter((member) => !member.isCurrentUser);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const picked = candidates.find((member) => member.user_id === pickedId) ?? candidates[0];
  const firstRadio = useRef<HTMLInputElement>(null);

  const confirm = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      if (await state.leaveWithTransfer(picked.user_id)) onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      dismissOnBackdrop={!busy}
      title={t("profile:householdScreen.leaveSheet.title")}
      initialFocusRef={firstRadio}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {t("common:actions.cancel")}
          </Button>
          <Button variant="danger" disabled={!picked} loading={busy} onClick={() => void confirm()}>
            {t("profile:householdScreen.leaveSheet.confirm")}
          </Button>
        </>
      }
    >
      <fieldset className="pf-radios">
        <legend className="pf-helper">{t("profile:householdScreen.leaveSheet.intro")}</legend>
        {candidates.map((member, index) => (
          <label key={member.user_id} className="pf-radio">
            <input
              ref={index === 0 ? firstRadio : undefined}
              type="radio"
              name="pf-successor"
              checked={member.user_id === picked?.user_id}
              onChange={() => setPickedId(member.user_id)}
            />
            <span className="pf-person__name">{member.pseudo ?? t("profile:householdScreen.guest")}</span>
            <Avatar src={member.avatarUrl} name={member.pseudo ?? "?"} size="sm" />
          </label>
        ))}
      </fieldset>
      <SheetError error={error} />
    </Modal>
  );
}
