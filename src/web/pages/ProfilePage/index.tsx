import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import type { AppT } from "@/lib/i18n/useT";
import { Trans } from "react-i18next";
import { useT } from "@/lib/i18n/useT";
import {
  FiChevronRight,
  FiGlobe,
  FiHome,
  FiLink,
  FiLogOut,
  FiSettings,
  FiUsers,
} from "react-icons/fi";

import { APP_NAME } from "@/lib/appConfig";
import { ensureProfileRecord } from "@/lib/profile";
import { eraseUserData } from "@/lib/eraseUserData";
import { fetchHouseholdMembers } from "@/lib/householdMembers";
import { acceptHouseholdInvite, joinHouseholdByCode } from "@/lib/households";
import {
  countSoloContent,
  fetchSoloContentCounts,
  migrateSoloContentToHousehold,
  type SoloContentCounts,
} from "@/lib/householdData";
import { supabase } from "@/lib/supabase";
import { validateEmail } from "@/lib/validation/auth";
import type {
  ProfileHousehold,
  ProfileHouseholdMember,
  ProfilePanel,
  PendingInvite,
  SentInvite,
} from "@/web/types";
import { fetchProfileAvatar } from "@/web/utils/profile";
import { ConfirmModal } from "@/web/components/ConfirmModal";
import { HouseholdPanel } from "./HouseholdPanel";
import { LanguageSettings } from "./LanguageSettings";

const describeSoloContent = (t: AppT, counts: SoloContentCounts) =>
  [
    counts.recipes > 0 && t("profile:household.shareContent.recipes", { count: counts.recipes }),
    counts.books > 0 && t("profile:household.shareContent.books", { count: counts.books }),
    counts.shopping > 0 && t("profile:household.shareContent.shopping", { count: counts.shopping }),
    counts.menus > 0 && t("profile:household.shareContent.menus", { count: counts.menus }),
  ]
    .filter(Boolean)
    .join(", ");

export function ProfilePage({ session }: { session: Session }) {
  const { t } = useT();
  const [activePanel, setActivePanel] = useState<ProfilePanel>("profile");
  const [pseudo, setPseudo] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [savingPseudo, setSavingPseudo] = useState(false);
  const [household, setHousehold] = useState<ProfileHousehold | null>(null);
  const [householdMembers, setHouseholdMembers] = useState<ProfileHouseholdMember[]>([]);
  const [loadingHousehold, setLoadingHousehold] = useState(true);
  const [householdName, setHouseholdName] = useState("");
  const [householdMessage, setHouseholdMessage] = useState("");
  const [householdError, setHouseholdError] = useState("");
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [myInvites, setMyInvites] = useState<PendingInvite[]>([]);
  const [sentInvites, setSentInvites] = useState<SentInvite[]>([]);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [cancelingInviteId, setCancelingInviteId] = useState<string | null>(null);
  const [joiningHousehold, setJoiningHousehold] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitingMember, setInvitingMember] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [showDeleteFinalModal, setShowDeleteFinalModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState("");
  const [showEraseDataModal, setShowEraseDataModal] = useState(false);
  const [showEraseFinalModal, setShowEraseFinalModal] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [shareOffer, setShareOffer] = useState<{
    counts: SoloContentCounts;
    resolve: (share: boolean) => void;
  } | null>(null);
  const [erasingData, setErasingData] = useState(false);
  const [eraseDataError, setEraseDataError] = useState("");

  const displayName = pseudo || session.user.email?.split("@")[0] || t("home:header.defaultName");
  const badgeLetter = (displayName[0] ?? "W").toUpperCase();
  const isOwner = household?.owner_id === session.user.id;

  const loadProfile = useCallback(async () => {
    try {
      const syncedPseudo = await ensureProfileRecord(session.user);
      setPseudo(syncedPseudo);
      setAvatarUrl(await fetchProfileAvatar(session.user.id));
    } catch (error) {
      console.error("load web profile", error);
    }
  }, [session.user]);

  const migrateOwnerDataToHousehold = useCallback(
    async (householdId: string) => {
      const updates = [
        supabase
          .from("recipes")
          .update({ household_id: householdId })
          .eq("user_id", session.user.id)
          .is("household_id", null),
        supabase
          .from("weekly_menus")
          .update({ household_id: householdId })
          .eq("user_id", session.user.id)
          .is("household_id", null),
      ];

      try {
        const [recipesResult, menusResult] = await Promise.all(updates);
        if (recipesResult.error) throw recipesResult.error;
        if (menusResult.error) throw menusResult.error;
      } catch (error) {
        console.warn("migrate owner data to household failed", error);
      }
    },
    [session.user.id],
  );

  const loadMyInvites = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc("fetch_my_pending_invites");
      if (error) throw error;
      setMyInvites((data as PendingInvite[]) ?? []);
    } catch (error) {
      console.error("load my invites", error);
    }
  }, []);

  const loadSentInvites = useCallback(async (householdId: string) => {
    try {
      const { data, error } = await supabase
        .from("household_invites")
        .select("id,email,created_at")
        .eq("household_id", householdId)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setSentInvites((data as SentInvite[]) ?? []);
    } catch (error) {
      console.error("load sent invites", error);
    }
  }, []);

  const loadHousehold = useCallback(async () => {
    setLoadingHousehold(true);
    setHouseholdError("");
    try {
      const { data: membership, error: membershipError } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (membershipError) throw membershipError;

      if (!membership?.household_id) {
        setHousehold(null);
        setHouseholdMembers([]);
        return;
      }

      const { data: householdData, error: householdFetchError } = await supabase
        .from("households")
        .select("id,name,owner_id,invite_code")
        .eq("id", membership.household_id)
        .single();
      if (householdFetchError) throw householdFetchError;
      setHousehold(householdData);

      if (householdData.owner_id === session.user.id) {
        await migrateOwnerDataToHousehold(membership.household_id);
        await loadSentInvites(membership.household_id);
      }

      setHouseholdMembers(await fetchHouseholdMembers(membership.household_id, session.user.id));
    } catch (error) {
      console.error("load profile household", error);
      setHouseholdError(t("profile:household.errors.loadFailed"));
      setHousehold(null);
      setHouseholdMembers([]);
    } finally {
      setLoadingHousehold(false);
    }
  }, [loadSentInvites, migrateOwnerDataToHousehold, session.user.id, t]);

  useEffect(() => {
    loadProfile();
    loadHousehold();
    loadMyInvites();
  }, [loadHousehold, loadMyInvites, loadProfile]);

  const savePseudo = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = pseudo.trim();
    if (trimmed.length < 3) {
      setProfileError(t("profile:pseudo.tooShort"));
      setProfileMessage("");
      return;
    }
    setSavingPseudo(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const { error } = await supabase.from("profiles").upsert({
        user_id: session.user.id,
        pseudo: trimmed,
        email: session.user.email?.trim().toLowerCase(),
      });
      if (error) throw error;
      setPseudo(trimmed);
      setProfileMessage(t("profile:pseudo.updated"));
    } catch (error) {
      console.error("save pseudo", error);
      setProfileError(t("profile:pseudo.saveFailed"));
    } finally {
      setSavingPseudo(false);
    }
  };

  const createHousehold = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = householdName.trim();
    if (!trimmed) {
      setHouseholdError(t("profile:household.errors.nameRequired"));
      return;
    }
    if (household) {
      setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setCreatingHousehold(true);
    try {
      const { data: created, error: createError } = await supabase
        .from("households")
        .insert({ name: trimmed, owner_id: session.user.id })
        .select("id,name,owner_id")
        .single();
      if (createError) throw createError;

      const { error: memberError } = await supabase
        .from("household_members")
        .insert({ household_id: created.id, user_id: session.user.id });
      if (memberError) throw memberError;

      setHouseholdName("");
            await loadHousehold();
      setActivePanel("manage-household");
    } catch (error) {
      console.error("create household", error);
      setHouseholdError(t("profile:household.errors.createFailed"));
    } finally {
      setCreatingHousehold(false);
    }
  };

  // Juste après être entré dans un foyer : si l'utilisateur a déjà des contenus
  // créés seul, on lui laisse choisir de les ajouter au foyer, comme l'app. Ne
  // bloque jamais l'entrée dans le foyer : en cas d'échec, les contenus restent
  // privés. Renvoie un message à afficher (plannings conservés), s'il y en a un.
  const offerToShareSoloContent = async (householdId: string): Promise<string | null> => {
    try {
      const counts = await fetchSoloContentCounts();
      if (countSoloContent(counts) === 0) return null;
      const share = await new Promise<boolean>((resolve) => {
        setShareOffer({ counts, resolve });
      });
      setShareOffer(null);
      if (!share) return null;

      const result = await migrateSoloContentToHousehold(householdId);
      return result.menus_skipped > 0 ? t("profile:household.migration.menusKept") : null;
    } catch (error) {
      console.warn("share solo content with household failed", error);
      return null;
    }
  };

  // Entrée dans un foyer par code, comme l'app : join_household_by_code.
  const joinHousehold = async (event: FormEvent) => {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (household) {
      setHouseholdError(t("profile:household.errors.alreadyInOne"));
      return;
    }
    if (code.length < 4) {
      setHouseholdError(t("profile:household.join.codeRequired"));
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setJoiningHousehold(true);
    try {
      const { data: alreadyMember } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (alreadyMember) {
        setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
        return;
      }

      // Le serveur vérifie le code et ajoute l'appelant en une seule étape.
      let joinedHouseholdId: string | null;
      try {
        joinedHouseholdId = await joinHouseholdByCode(code, session.user.id);
      } catch (joinError) {
        if ((joinError as { code?: string }).code !== "23505") throw joinError;
        setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
        return;
      }
      if (!joinedHouseholdId) {
        setHouseholdError(t("profile:household.join.codeUnknown"));
        return;
      }

      const keptNotice = await offerToShareSoloContent(joinedHouseholdId);

      setJoinCode("");
      setHouseholdMessage(
        [t("profile:household.join.success"), keptNotice].filter(Boolean).join(" "),
      );
      await loadHousehold();
      setActivePanel("manage-household");
    } catch (error) {
      console.error("join household", error);
      setHouseholdError(t("profile:household.join.failed"));
    } finally {
      setJoiningHousehold(false);
    }
  };

  // Invitation par e-mail, comme l'app : une ligne household_invites que la
  // personne accepte ou refuse. Aucun ajout direct, aucune recherche de compte.
  const inviteMember = async (event: FormEvent) => {
    event.preventDefault();
    if (!household || !isOwner) return;
    const normalizedEmail = inviteEmail.trim().toLowerCase();
    const emailError = validateEmail(normalizedEmail);
    if (emailError) {
      setHouseholdError(emailError);
      setHouseholdMessage("");
      return;
    }
    if (normalizedEmail === session.user.email?.trim().toLowerCase()) {
      setHouseholdError(t("profile:household.invite.selfInvite"));
      setHouseholdMessage("");
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setInvitingMember(true);
    try {
      const { error: inviteError } = await supabase.from("household_invites").insert({
        household_id: household.id,
        invited_by: session.user.id,
        email: normalizedEmail,
      });
      if (inviteError) {
        if (inviteError.code === "23505") {
          setHouseholdError(t("profile:household.invite.alreadyPending"));
          return;
        }
        throw inviteError;
      }

      setInviteEmail("");
      setHouseholdMessage(t("profile:household.invite.sent"));
      await loadSentInvites(household.id);
    } catch (error) {
      console.error("invite member", error);
      setHouseholdError(t("profile:household.invite.sendFailed"));
    } finally {
      setInvitingMember(false);
    }
  };

  const cancelInvite = async (inviteId: string) => {
    if (!household) return;
    setCancelingInviteId(inviteId);
    setHouseholdError("");
    try {
      const { error } = await supabase
        .from("household_invites")
        .update({ status: "cancelled", responded_at: new Date().toISOString() })
        .eq("id", inviteId);
      if (error) throw error;
      await loadSentInvites(household.id);
    } catch (error) {
      console.error("cancel invite", error);
      setHouseholdError(t("profile:household.invite.cancelFailed"));
    } finally {
      setCancelingInviteId(null);
    }
  };

  const acceptInvite = async (invite: PendingInvite) => {
    if (household) {
      setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
      return;
    }
    setRespondingInviteId(invite.id);
    setHouseholdError("");
    setHouseholdMessage("");
    try {
      try {
        await acceptHouseholdInvite(invite, session.user.id);
      } catch (memberError) {
        if ((memberError as { code?: string }).code !== "23505") throw memberError;
        setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
        await Promise.all([loadHousehold(), loadMyInvites()]);
        return;
      }

      const keptNotice = await offerToShareSoloContent(invite.household_id);
      if (keptNotice) setHouseholdMessage(keptNotice);
      setActivePanel("manage-household");
      await Promise.all([loadHousehold(), loadMyInvites()]);
    } catch (error) {
      console.error("accept invite", error);
      setHouseholdError(t("profile:household.errors.joinInviteFailed"));
    } finally {
      setRespondingInviteId(null);
    }
  };

  const declineInvite = async (invite: PendingInvite) => {
    setRespondingInviteId(invite.id);
    setHouseholdError("");
    try {
      const { error } = await supabase
        .from("household_invites")
        .update({ status: "declined", responded_at: new Date().toISOString() })
        .eq("id", invite.id);
      if (error) throw error;
      await loadMyInvites();
    } catch (error) {
      console.error("decline invite", error);
      setHouseholdError(t("profile:household.invite.declineFailed"));
    } finally {
      setRespondingInviteId(null);
    }
  };

  // Copie le message d'invitation complet de l'app (profile:household.shareMessage),
  // pas seulement le code.
  const copyInviteCode = async (code: string) => {
    if (!household) return;
    try {
      await navigator.clipboard.writeText(
        t("profile:household.shareMessage", { name: household.name, appName: APP_NAME, code }),
      );
      setCodeCopied(true);
      window.setTimeout(() => setCodeCopied(false), 1800);
    } catch (error) {
      console.warn("copy invite message", error);
    }
  };

  const eraseData = async () => {
    setErasingData(true);
    setEraseDataError("");
    try {
      const result = await eraseUserData(session.user.id);
      if (!result.success) {
        setEraseDataError(result.message ?? t("profile:account.eraseFailed"));
        return;
      }
      setShowEraseFinalModal(false);
      await Promise.all([loadProfile(), loadHousehold(), loadMyInvites()]);
      setHouseholdMessage(t("profile:account.erased"));
    } finally {
      setErasingData(false);
    }
  };

  const deleteAccount = async () => {
    setDeletingAccount(true);
    setDeleteAccountError("");
    try {
      const { error } = await supabase.functions.invoke("delete-account", {
        method: "POST",
      });
      if (error) throw error;
      setShowDeleteFinalModal(false);
      // The account no longer exists server-side; drop the local session.
      await supabase.auth.signOut();
    } catch (error) {
      console.error("delete account", error);
      setDeleteAccountError(t("auth:errors.deleteFailed"));
    } finally {
      setDeletingAccount(false);
    }
  };

  const actions: Array<{
    id: ProfilePanel;
    icon: ReactNode;
    label: string;
    helper: string;
  }> = [
    {
      id: "profile",
      icon: <FiSettings />,
      label: t("profile:screen.myInfo"),
      helper: t("profile:screen.myInfoHelper"),
    },
    {
      id: "settings",
      icon: <FiGlobe />,
      label: t("profile:screen.settings"),
      helper: t("profile:settings.language.label"),
    },
    {
      id: "create-household",
      icon: <FiHome />,
      label: t("profile:householdScreen.create"),
      helper: t("profile:householdScreen.createHelper"),
    },
    {
      id: "join-household",
      icon: <FiLink />,
      label: t("web:profile.joinHousehold"),
      helper: t("web:profile.joinHelper"),
    },
    {
      id: "manage-household",
      icon: <FiUsers />,
      label: t("profile:screen.household"),
      helper: t("web:profile.manageHelper"),
    },
  ];

  return (
    <section className="profile-layout">
      <aside className="profile-menu">
        <div className="profile-menu-hero">
          <div className="profile-avatar">
            {avatarUrl ? <img src={avatarUrl} alt="" /> : badgeLetter}
          </div>
          <div>
            <p className="kicker">{t("common:tabs.profile")}</p>
            <h1>{displayName}</h1>
            <p>{session.user.email}</p>
          </div>
        </div>
        <nav className="profile-action-list" aria-label={t("common:tabs.profile")}>
          {actions.map((action) => (
            <button
              key={action.id}
              className={`profile-action-row ${activePanel === action.id ? "is-active" : ""}`}
              type="button"
              onClick={() => {
                setActivePanel(action.id);
                setHouseholdError("");
                setHouseholdMessage("");
              }}
            >
              <span className="profile-action-icon" aria-hidden="true">
                {action.icon}
              </span>
              <span>
                <strong>{action.label}</strong>
                <em>{action.helper}</em>
              </span>
              <FiChevronRight aria-hidden="true" />
            </button>
          ))}
        </nav>
        <button className="danger-button profile-signout-button" type="button" onClick={() => supabase.auth.signOut()}>
          <FiLogOut aria-hidden="true" /> {t("profile:settings.signOut")}
        </button>
        <button
          className="profile-erase-data-button"
          type="button"
          onClick={() => {
            setEraseDataError("");
            setShowEraseDataModal(true);
          }}
        >
          {t("profile:settings.dangerZone.erase")}
        </button>
        <button
          className="profile-delete-account-button"
          type="button"
          onClick={() => {
            setDeleteAccountError("");
            setShowDeleteAccountModal(true);
          }}
        >
          {t("profile:settings.dangerZone.deleteAccount")}
        </button>
      </aside>

      <section className="profile-content">
        {activePanel === "profile" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">{t("profile:screen.myInfo")}</p>
              <h1>{t("common:tabs.profile")}</h1>
            </div>
            <form className="form-stack" onSubmit={savePseudo}>
              <label>
                {t("profile:info.email")}
                <input value={session.user.email ?? ""} disabled />
              </label>
              <label>
                {t("profile:info.pseudo")}
                <input
                  value={pseudo}
                  onChange={(event) => setPseudo(event.target.value)}
                  placeholder={t("profile:info.pseudoPlaceholder")}
                />
              </label>
              {profileError ? <p className="form-message">{profileError}</p> : null}
              {profileMessage ? <p className="status-line">{profileMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={savingPseudo}>
                {savingPseudo ? t("common:saving") : t("common:actions.save")}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "settings" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">{t("profile:screen.settings")}</p>
              <h1>{t("profile:settings.language.label")}</h1>
            </div>
            <LanguageSettings />
          </article>
        ) : null}

        {activePanel === "create-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">{t("web:profile.householdKicker")}</p>
              <h1>{t("profile:householdScreen.create")}</h1>
            </div>
            <form className="form-stack" onSubmit={createHousehold}>
              <label>
                {t("profile:householdScreen.renameSheet.placeholder")}
                <input
                  value={householdName}
                  onChange={(event) => setHouseholdName(event.target.value)}
                  placeholder={t("profile:householdScreen.namePlaceholder")}
                />
              </label>
              {householdError ? <p className="form-message">{householdError}</p> : null}
              {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={creatingHousehold}>
                {creatingHousehold ? t("profile:householdScreen.creating") : t("profile:householdScreen.createSubmit")}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "join-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">{t("web:profile.householdKicker")}</p>
              <h1>{t("web:profile.joinHousehold")}</h1>
            </div>
            {myInvites.length ? (
              <ul className="invite-list">
                {myInvites.map((invite) => (
                  <li key={invite.id} className="invite-row">
                    <p>
                      <Trans
                        t={t}
                        i18nKey="profile:householdScreen.invitedYou"
                        values={{
                          inviter: invite.invited_by_pseudo ?? t("profile:householdScreen.someone"),
                          household: invite.household_name,
                        }}
                        components={{ bold: <strong /> }}
                      />
                    </p>
                    <div className="invite-actions">
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={respondingInviteId === invite.id}
                        onClick={() => void declineInvite(invite)}
                      >
                        {t("profile:householdScreen.decline")}
                      </button>
                      <button
                        className="primary-button compact"
                        type="button"
                        disabled={respondingInviteId === invite.id}
                        onClick={() => void acceptInvite(invite)}
                      >
                        {t("profile:householdScreen.accept")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            <form className="form-stack" onSubmit={joinHousehold}>
              <label>
                {t("profile:householdScreen.haveCode")}
                <input
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value)}
                  placeholder={t("profile:householdScreen.codePlaceholder")}
                  autoCapitalize="characters"
                  autoComplete="off"
                />
              </label>
              <p className="muted-line">{t("profile:householdScreen.haveCodeHelper")}</p>
              {householdError ? <p className="form-message">{householdError}</p> : null}
              {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={joiningHousehold}>
                {joiningHousehold ? t("profile:householdScreen.joining") : t("profile:householdScreen.join")}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "manage-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">{t("web:profile.householdKicker")}</p>
              <h1>{t("profile:screen.household")}</h1>
            </div>
            <HouseholdPanel
              loading={loadingHousehold}
              household={household}
              members={householdMembers}
              isOwner={isOwner}
              inviteEmail={inviteEmail}
              setInviteEmail={setInviteEmail}
              onInvite={inviteMember}
              inviting={invitingMember}
              sentInvites={sentInvites}
              cancelingInviteId={cancelingInviteId}
              onCancelInvite={(id) => void cancelInvite(id)}
              onCopyCode={(code) => void copyInviteCode(code)}
              codeCopied={codeCopied}
              onOpenCreate={() => setActivePanel("create-household")}
              onOpenJoin={() => setActivePanel("join-household")}
            />
            {householdError ? <p className="form-message">{householdError}</p> : null}
            {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
          </article>
        ) : null}
      </section>

      {showEraseDataModal ? (
        <ConfirmModal
          title={t("profile:account.erase.title")}
          message={t("profile:account.erase.message")}
          confirmLabel={t("profile:account.erase.confirm")}
          cancelLabel={t("common:actions.cancel")}
          danger
          onConfirm={() => {
            // Première confirmation : on passe à la confirmation finale (comme l'app).
            setShowEraseDataModal(false);
            setEraseDataError("");
            setShowEraseFinalModal(true);
          }}
          onCancel={() => setShowEraseDataModal(false)}
        />
      ) : null}

      {showEraseFinalModal ? (
        <ConfirmModal
          title={t("profile:account.erase.finalTitle")}
          message={eraseDataError || t("profile:account.erase.finalMessage")}
          confirmLabel={
            erasingData
              ? t("profile:settings.dangerZone.erasing")
              : t("profile:account.erase.finalConfirm")
          }
          cancelLabel={t("common:actions.cancel")}
          danger
          onConfirm={() => {
            if (!erasingData) void eraseData();
          }}
          onCancel={() => {
            if (erasingData) return;
            setShowEraseFinalModal(false);
            setEraseDataError("");
          }}
        />
      ) : null}

      {shareOffer ? (
        <ConfirmModal
          title={t("profile:household.shareContent.title")}
          message={t("profile:household.shareContent.message", {
            content: describeSoloContent(t, shareOffer.counts),
          })}
          confirmLabel={t("profile:household.shareContent.share")}
          cancelLabel={t("profile:household.shareContent.keep")}
          onConfirm={() => shareOffer.resolve(true)}
          onCancel={() => shareOffer.resolve(false)}
        />
      ) : null}

      {showDeleteAccountModal ? (
        <ConfirmModal
          title={t("profile:account.delete.title")}
          message={t("profile:account.delete.message")}
          confirmLabel={t("common:actions.delete")}
          cancelLabel={t("common:actions.cancel")}
          danger
          onConfirm={() => {
            // Première confirmation : on passe à la confirmation finale (comme l'app).
            setShowDeleteAccountModal(false);
            setDeleteAccountError("");
            setShowDeleteFinalModal(true);
          }}
          onCancel={() => setShowDeleteAccountModal(false)}
        />
      ) : null}

      {showDeleteFinalModal ? (
        <ConfirmModal
          title={t("profile:account.delete.finalTitle")}
          message={deleteAccountError || t("profile:account.delete.finalMessage")}
          confirmLabel={
            deletingAccount
              ? t("profile:settings.dangerZone.deleting")
              : t("profile:account.delete.finalConfirm")
          }
          cancelLabel={t("common:actions.cancel")}
          danger
          onConfirm={() => {
            if (!deletingAccount) void deleteAccount();
          }}
          onCancel={() => {
            if (deletingAccount) return;
            setShowDeleteFinalModal(false);
            setDeleteAccountError("");
          }}
        />
      ) : null}
    </section>
  );
}
