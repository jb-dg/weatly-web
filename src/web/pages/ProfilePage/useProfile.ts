import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { deleteMyAccount } from "@/lib/accountActions";
import { eraseUserData } from "@/lib/eraseUserData";
import {
  cancelHouseholdInvite,
  createHousehold,
  declineHouseholdInvite,
  deleteMyHousehold,
  errorCode,
  fetchMyHousehold,
  fetchMyPendingInvites,
  fetchSentInvites,
  PGRST_MISSING_FUNCTION,
  PG_UNIQUE_VIOLATION,
  removeHouseholdMember,
  renameHousehold,
  sendHouseholdInvite,
  transferHouseholdOwnership,
} from "@/lib/householdActions";
import {
  fetchSoloContentCounts,
  migrateSoloContentToHousehold,
  type SoloContentCounts,
} from "@/lib/householdData";
import { fetchHouseholdMembers } from "@/lib/householdMembers";
import {
  acceptHouseholdInvite,
  joinHouseholdByCode,
  TOO_MANY_ATTEMPTS,
} from "@/lib/households";
import {
  checkInviteEmail,
  hasSoloContent,
  isHouseholdOwner,
  isJoinCodeComplete,
  normalizeJoinCode,
} from "@/lib/householdRules";
import { useT } from "@/lib/i18n/useT";
import { announceAvatarChange, announcePseudoChange, pickAndSaveAvatar, savePseudo } from "@/lib/profileActions";
import { ensureProfileRecord } from "@/lib/profile";
import { supabase } from "@/lib/supabase";
import { APP_NAME } from "@/lib/appConfig";
import type {
  PendingInvite,
  ProfileHousehold,
  ProfileHouseholdMember,
  SentInvite,
} from "@/web/types";
import { fetchProfileAvatar } from "@/web/utils/profile";

export type Notice = { kind: "success" | "info"; title?: string; text: string };
export type ShareOffer = { counts: SoloContentCounts; resolve: (share: boolean) => void };

/**
 * État et actions de l'écran Profil : les mêmes que useProfileScreenState de
 * l'app (cook-planner/features/profile/hooks/useProfileScreenState.ts). Pas de
 * reprise silencieuse des contenus perso au chargement : c'est l'utilisateur
 * qui choisit, à l'arrivée dans un foyer (offre « Garder pour moi / Ajouter au foyer »).
 */
export function useProfile(session: Session) {
  const { t } = useT();
  const user = session.user;
  const userId = user.id;
  const userRef = useRef(user);
  userRef.current = user;
  const tRef = useRef(t);
  tRef.current = t;

  // Profil.
  const [pseudo, setPseudo] = useState("");
  const [savedPseudo, setSavedPseudo] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [pseudoError, setPseudoError] = useState<string | null>(null);
  const [pseudoSuccess, setPseudoSuccess] = useState<string | null>(null);
  const [savingPseudo, setSavingPseudo] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Foyer.
  const [household, setHousehold] = useState<ProfileHousehold | null>(null);
  const [members, setMembers] = useState<ProfileHouseholdMember[]>([]);
  const [loadingHousehold, setLoadingHousehold] = useState(true);
  const [householdError, setHouseholdError] = useState<string | null>(null);
  // Le chargement du foyer a échoué : on ne propose ni création ni code (on ne sait pas si l'on est déjà dans un foyer).
  const [householdLoadFailed, setHouseholdLoadFailed] = useState(false);
  const [householdName, setHouseholdName] = useState("");
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [sentInvites, setSentInvites] = useState<SentInvite[]>([]);
  const [cancelingInviteId, setCancelingInviteId] = useState<string | null>(null);
  const [myInvites, setMyInvites] = useState<PendingInvite[]>([]);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [renamingHousehold, setRenamingHousehold] = useState(false);
  const [shareOffer, setShareOffer] = useState<ShareOffer | null>(null);

  // Retour d'action (équivalent des Alert de l'app) : message de succès ou
  // d'information en haut du détail, erreur dans la modale ouverte ou en haut du détail.
  const [notice, setNotice] = useState<Notice | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isOwner = isHouseholdOwner(household, userId);

  // La liste des membres vient sans la photo de l'utilisateur courant : on la greffe.
  const membersWithAvatar = useMemo(
    () => members.map((member) => (member.isCurrentUser ? { ...member, avatarUrl: avatarUrl || null } : member)),
    [members, avatarUrl],
  );

  const displayName = pseudo || user.email?.split("@")[0] || t("home:header.defaultName");
  const badgeLetter = (displayName[0] ?? "W").toUpperCase();

  // ---- Chargements ----

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    try {
      const synced = await ensureProfileRecord(userRef.current);
      setPseudo(synced);
      setSavedPseudo(synced);
      setAvatarUrl(await fetchProfileAvatar(userId));
    } catch (error) {
      console.error("load profile", error);
    } finally {
      setLoadingProfile(false);
    }
  }, [userId]);

  const loadMyInvites = useCallback(async () => {
    try {
      setMyInvites(await fetchMyPendingInvites());
    } catch (error) {
      console.error("load my invites", error);
    }
  }, []);

  const loadSentInvites = useCallback(async (householdId: string) => {
    try {
      setSentInvites(await fetchSentInvites(householdId));
    } catch (error) {
      console.error("load sent invites", error);
    }
  }, []);

  const loadHousehold = useCallback(async () => {
    setLoadingHousehold(true);
    setHouseholdError(null);
    setHouseholdLoadFailed(false);
    try {
      const current = await fetchMyHousehold(userId);
      setHousehold(current);
      if (!current) {
        setMembers([]);
        setSentInvites([]);
        return null;
      }
      setMembers(await fetchHouseholdMembers(current.id, userId));
      if (current.owner_id === userId) await loadSentInvites(current.id);
      else setSentInvites([]);
      return current;
    } catch (error) {
      console.error("load household", error);
      setHousehold(null);
      setMembers([]);
      setHouseholdLoadFailed(true);
      setHouseholdError(tRef.current("profile:household.errors.loadFailed"));
      return null;
    } finally {
      setLoadingHousehold(false);
    }
  }, [loadSentInvites, userId]);

  useEffect(() => {
    void loadProfile();
    void loadHousehold();
    void loadMyInvites();
  }, [loadHousehold, loadMyInvites, loadProfile]);

  // ---- Profil ----

  const submitPseudo = async (): Promise<boolean> => {
    setPseudoError(null);
    setPseudoSuccess(null);
    setSavingPseudo(true);
    try {
      const result = await savePseudo(user, pseudo);
      if (!result.ok) {
        setPseudoError(
          result.reason === "tooShort"
            ? t("profile:pseudo.tooShort")
            : result.reason === "taken"
              ? t("profile:pseudo.taken")
              : t("profile:pseudo.saveFailed"),
        );
        return false;
      }
      setPseudo(result.pseudo);
      setSavedPseudo(result.pseudo);
      announcePseudoChange(result.pseudo);
      setPseudoSuccess(t("profile:pseudo.updated"));
      return true;
    } finally {
      setSavingPseudo(false);
    }
  };

  const pickAvatar = async () => {
    if (uploadingAvatar) return;
    setUploadingAvatar(true);
    setPseudoSuccess(null);
    setPseudoError(null);
    try {
      const result = await pickAndSaveAvatar(userId);
      if (result.ok) {
        setAvatarUrl(result.url);
        announceAvatarChange(result.url);
        setPseudoSuccess(t("profile:photo.updated"));
      } else if (result.reason === "bucket") {
        setPseudoError(t("recipes:editor.photoUnavailable"));
      } else if (result.reason === "failed") {
        setPseudoError(t("recipes:editor.photoFailed"));
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  // ---- Partage du contenu perso à l'arrivée dans un foyer ----

  // Ne bloque jamais l'entrée dans le foyer : en cas d'échec, les contenus
  // restent privés. Renvoie la note « plannings conservés » s'il y en a une.
  const offerToShareSoloContent = async (householdId: string): Promise<Notice | null> => {
    try {
      const counts = await fetchSoloContentCounts();
      if (!hasSoloContent(counts)) return null;
      const share = await new Promise<boolean>((resolve) => setShareOffer({ counts, resolve }));
      setShareOffer(null);
      if (!share) return null;
      const result = await migrateSoloContentToHousehold(householdId);
      return result.menus_skipped > 0
        ? {
            kind: "info",
            title: t("profile:household.migration.menusKeptTitle"),
            text: t("profile:household.migration.menusKept"),
          }
        : null;
    } catch (error) {
      console.warn("share solo content with household failed", error);
      setShareOffer(null);
      return null;
    }
  };

  // ---- Créer / rejoindre ----

  const create = async (): Promise<boolean> => {
    const name = householdName.trim();
    if (!name) {
      setHouseholdError(t("profile:household.errors.nameRequired"));
      return false;
    }
    if (household) {
      setHouseholdError(t("profile:household.errors.alreadyMemberCreate"));
      return false;
    }
    setCreatingHousehold(true);
    setHouseholdError(null);
    setNotice(null);
    try {
      const created = await createHousehold(name, userId);
      setHouseholdName("");
      const kept = await offerToShareSoloContent(created.id);
      if (kept) setNotice(kept);
      await loadHousehold();
      return true;
    } catch (error) {
      console.error("create household", error);
      setHouseholdError(t("profile:household.errors.createFailed"));
      return false;
    } finally {
      setCreatingHousehold(false);
    }
  };

  const join = async (): Promise<boolean> => {
    if (household) {
      setJoinError(t("profile:household.errors.alreadyInOne"));
      return false;
    }
    const code = normalizeJoinCode(joinCode);
    if (!isJoinCodeComplete(code)) {
      setJoinError(t("profile:household.join.codeRequired"));
      return false;
    }
    setJoinError(null);
    setNotice(null);
    setJoining(true);
    try {
      const { data: alreadyMember } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (alreadyMember) {
        setJoinError(t("profile:household.errors.alreadyInHousehold"));
        return false;
      }

      // Le serveur vérifie le code et ajoute l'appelant en une seule étape.
      let joinedId: string | null;
      try {
        joinedId = await joinHouseholdByCode(code, userId);
      } catch (error) {
        if (errorCode(error) !== PG_UNIQUE_VIOLATION) throw error;
        setJoinError(t("profile:household.errors.alreadyInHousehold"));
        return false;
      }
      if (!joinedId) {
        setJoinError(t("profile:household.join.codeUnknown"));
        return false;
      }

      const kept = await offerToShareSoloContent(joinedId);
      setJoinCode("");
      const success = t("profile:household.join.success");
      setNotice(kept ? { ...kept, text: `${success} ${kept.text}` } : { kind: "success", text: success });
      await Promise.all([loadHousehold(), loadMyInvites()]);
      return true;
    } catch (error) {
      console.error("join household", error);
      setJoinError(
        errorCode(error) === TOO_MANY_ATTEMPTS
          ? t("profile:household.join.tooManyAttempts")
          : t("profile:household.join.failed"),
      );
      return false;
    } finally {
      setJoining(false);
    }
  };

  // ---- Invitations ----

  const invite = async (): Promise<void> => {
    if (!household) return;
    if (!isOwner) {
      setInviteError(t("profile:household.invite.adminOnly"));
      return;
    }
    const check = checkInviteEmail(inviteEmail, user.email);
    if (!check.ok) {
      setInviteError(check.reason === "invalid" ? check.message : t("profile:household.invite.selfInvite"));
      setInviteSuccess(null);
      return;
    }
    setInviteError(null);
    setInviteSuccess(null);
    setInviting(true);
    try {
      const result = await sendHouseholdInvite({
        householdId: household.id,
        invitedBy: userId,
        email: check.email,
      });
      if (result === "duplicate") {
        setInviteError(t("profile:household.invite.alreadyPending"));
        return;
      }
      setInviteEmail("");
      setInviteSuccess(t("profile:household.invite.sent"));
      await loadSentInvites(household.id);
    } catch (error) {
      console.error("invite member", error);
      setInviteError(t("profile:household.invite.sendFailed"));
    } finally {
      setInviting(false);
    }
  };

  const resetInviteForm = () => {
    setInviteEmail("");
    setInviteError(null);
    setInviteSuccess(null);
  };

  const cancelInvite = async (inviteId: string) => {
    if (!household) return;
    setCancelingInviteId(inviteId);
    setActionError(null);
    try {
      await cancelHouseholdInvite(inviteId);
      await loadSentInvites(household.id);
    } catch (error) {
      console.error("cancel invite", error);
      setActionError(t("profile:household.invite.cancelFailed"));
    } finally {
      setCancelingInviteId(null);
    }
  };

  const acceptInvite = async (received: PendingInvite) => {
    if (household) {
      setActionError(t("profile:household.errors.alreadyInHousehold"));
      return;
    }
    setRespondingInviteId(received.id);
    setActionError(null);
    setNotice(null);
    try {
      let joined = true;
      try {
        await acceptHouseholdInvite(received, userId);
      } catch (error) {
        if (errorCode(error) !== PG_UNIQUE_VIOLATION) throw error;
        joined = false;
        setActionError(t("profile:household.errors.alreadyInHousehold"));
      }
      if (joined) {
        const kept = await offerToShareSoloContent(received.household_id);
        if (kept) setNotice(kept);
      }
      await Promise.all([loadHousehold(), loadMyInvites()]);
    } catch (error) {
      console.error("accept invite", error);
      setActionError(t("profile:household.errors.joinInviteFailed"));
    } finally {
      setRespondingInviteId(null);
    }
  };

  const declineInvite = async (received: PendingInvite) => {
    setRespondingInviteId(received.id);
    setActionError(null);
    try {
      await declineHouseholdInvite(received.id);
      await loadMyInvites();
    } catch (error) {
      console.error("decline invite", error);
      setActionError(t("profile:household.invite.declineFailed"));
    } finally {
      setRespondingInviteId(null);
    }
  };

  // ---- Gestion du foyer ----

  /** Message d'invitation complet, dans la langue de l'expéditeur (le code se lit pareil partout). */
  const inviteMessage = household
    ? t("profile:household.shareMessage", {
        name: household.name,
        appName: APP_NAME,
        code: household.invite_code ?? "",
      })
    : "";

  const rename = async (name: string): Promise<boolean> => {
    if (!household || !isOwner) return false;
    const trimmed = name.trim();
    if (!trimmed || trimmed === household.name) return true;
    setRenamingHousehold(true);
    setActionError(null);
    try {
      await renameHousehold(household.id, trimmed);
      setHousehold({ ...household, name: trimmed });
      return true;
    } catch (error) {
      console.error("rename household", error);
      setActionError(t("profile:household.errors.renameFailed"));
      return false;
    } finally {
      setRenamingHousehold(false);
    }
  };

  const removeMember = async (memberUserId: string): Promise<boolean> => {
    if (!household || !isOwner) return false;
    setActionError(null);
    try {
      await removeHouseholdMember(household.id, memberUserId);
      await loadHousehold();
      return true;
    } catch (error) {
      console.error("remove member", error);
      setActionError(t("profile:household.remove.failed"));
      return false;
    }
  };

  const transferOwnership = async (newOwnerId: string): Promise<boolean> => {
    if (!household || !isOwner) return false;
    setActionError(null);
    try {
      await transferHouseholdOwnership(household.id, newOwnerId);
      return true;
    } catch (error) {
      console.error("transfer household ownership", error);
      setActionError(
        errorCode(error) === PGRST_MISSING_FUNCTION
          ? t("profile:household.transfer.unavailable")
          : t("profile:household.transfer.failed"),
      );
      return false;
    }
  };

  const promote = async (newOwnerId: string): Promise<boolean> => {
    if (!(await transferOwnership(newOwnerId))) return false;
    await loadHousehold();
    return true;
  };

  const leave = async (): Promise<boolean> => {
    if (!household) return false;
    setActionError(null);
    try {
      await removeHouseholdMember(household.id, userId);
      await Promise.all([loadHousehold(), loadMyInvites()]);
      return true;
    } catch (error) {
      console.error("leave household", error);
      setActionError(t("profile:household.errors.leaveFailed"));
      return false;
    }
  };

  const leaveWithTransfer = async (newOwnerId: string): Promise<boolean> => {
    if (!(await transferOwnership(newOwnerId))) return false;
    return leave();
  };

  const deleteHousehold = async (): Promise<boolean> => {
    if (!household) return false;
    setActionError(null);
    try {
      await deleteMyHousehold();
      await Promise.all([loadHousehold(), loadMyInvites()]);
      return true;
    } catch (error) {
      console.error("delete household", error);
      setActionError(t("profile:household.errors.deleteFailed"));
      return false;
    }
  };

  // ---- Session et zone sensible ----

  const signOut = async () => {
    setActionError(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error("sign out", error);
      setActionError(t("profile:account.signOutFailed"));
    }
  };

  const eraseData = async (): Promise<boolean> => {
    setActionError(null);
    const result = await eraseUserData(userId);
    if (!result.success) {
      setActionError(result.message ?? t("profile:account.eraseFailed"));
      return false;
    }
    setNotice({
      kind: "success",
      title: t("profile:account.erasedTitle"),
      text: t("profile:account.erased"),
    });
    await Promise.all([loadProfile(), loadHousehold(), loadMyInvites()]);
    return true;
  };

  const deleteAccount = async (): Promise<boolean> => {
    setActionError(null);
    const result = await deleteMyAccount();
    if (!result.ok) {
      setActionError(result.message);
      return false;
    }
    return true;
  };

  return {
    userEmail: user.email ?? "",
    userId,
    pseudo,
    savedPseudo,
    setPseudo: (value: string) => {
      setPseudo(value);
      setPseudoError(null);
      setPseudoSuccess(null);
    },
    avatarUrl,
    loadingProfile,
    pseudoError,
    pseudoSuccess,
    savingPseudo,
    uploadingAvatar,
    displayName,
    badgeLetter,
    household,
    members: membersWithAvatar,
    loadingHousehold,
    householdLoadFailed,
    householdError,
    householdName,
    setHouseholdName: (value: string) => {
      setHouseholdName(value);
      setHouseholdError(null);
    },
    creatingHousehold,
    joinCode,
    setJoinCode: (value: string) => {
      setJoinCode(value);
      setJoinError(null);
    },
    joinError,
    joining,
    inviteEmail,
    setInviteEmail: (value: string) => {
      setInviteEmail(value);
      setInviteError(null);
      setInviteSuccess(null);
    },
    inviteError,
    inviteSuccess,
    inviting,
    sentInvites,
    cancelingInviteId,
    myInvites,
    respondingInviteId,
    renamingHousehold,
    shareOffer,
    notice,
    dismissNotice: () => setNotice(null),
    actionError,
    clearActionError: () => setActionError(null),
    isOwner,
    inviteMessage,
    reloadHousehold: loadHousehold,
    reloadInvites: loadMyInvites,
    submitPseudo,
    pickAvatar,
    create,
    join,
    invite,
    resetInviteForm,
    cancelInvite,
    acceptInvite,
    declineInvite,
    rename,
    removeMember,
    promote,
    leave,
    leaveWithTransfer,
    deleteHousehold,
    signOut,
    eraseData,
    deleteAccount,
  };
}

export type ProfileState = ReturnType<typeof useProfile>;
