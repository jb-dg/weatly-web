import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { useT } from "@/lib/i18n/useT";
import { APP_NAME } from "@/lib/appConfig";
import {
  countSoloContent,
  fetchSoloContentCounts,
  migrateSoloContentToHousehold,
  type SoloContentCounts,
} from "@/lib/householdData";
import {
  acceptHouseholdInvite,
  joinHouseholdByCode,
  TOO_MANY_ATTEMPTS,
} from "@/lib/households";
import { pickAndUploadImage } from "@/lib/mediaUpload";
import { ensureProfileRecord } from "@/lib/profile";
import { PSEUDO_MAX, PSEUDO_MIN } from "@/lib/pseudo";
import { supabase } from "@/lib/supabase";
import { validateEmail } from "@/lib/validation/auth";
import type { PendingInvite, ProfileHousehold, SentInvite } from "@/web/types";
import { fetchProfileAvatar } from "@/web/utils/profile";

const errorCode = (error: unknown) => (error as { code?: string } | null)?.code;

export type ShareOffer = { counts: SoloContentCounts; resolve: (share: boolean) => void };

// État et actions du parcours. Mêmes écritures Supabase et mêmes règles que
// l'écran Profil de l'app (useProfileScreenState) et que le profil du web ;
// ce hook n'écrit JAMAIS profiles.onboarding_completed_at (voir lib/onboarding).
export function useOnboardingFlow(session: Session) {
  const { t } = useT();
  const userId = session.user.id;
  const email = session.user.email?.trim().toLowerCase();

  const [loading, setLoading] = useState(true);
  const [pseudo, setPseudoState] = useState("");
  const [pseudoError, setPseudoError] = useState<string | null>(null);
  const [savingPseudo, setSavingPseudo] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [household, setHousehold] = useState<ProfileHousehold | null>(null);
  const [myInvites, setMyInvites] = useState<PendingInvite[]>([]);
  const [sentInvites, setSentInvites] = useState<SentInvite[]>([]);
  const [householdName, setHouseholdName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [householdError, setHouseholdError] = useState<string | null>(null);
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [joining, setJoining] = useState(false);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [shareOffer, setShareOffer] = useState<ShareOffer | null>(null);
  // Vrai dès que l'utilisateur a créé son foyer pendant ce parcours : pas de retour possible.
  const [createdHousehold, setCreatedHousehold] = useState(false);

  const setPseudo = (value: string) => {
    setPseudoError(null);
    setPseudoState(value.slice(0, PSEUDO_MAX));
  };

  const loadMyInvites = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc("fetch_my_pending_invites");
      if (error) throw error;
      setMyInvites((data as PendingInvite[]) ?? []);
    } catch (error) {
      console.error("onboarding: load my invites", error);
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
      console.error("onboarding: load sent invites", error);
    }
  }, []);

  const loadHousehold = useCallback(async (): Promise<ProfileHousehold | null> => {
    try {
      const { data: membership, error: membershipError } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (membershipError) throw membershipError;
      if (!membership?.household_id) {
        setHousehold(null);
        return null;
      }
      const { data, error } = await supabase
        .from("households")
        .select("id,name,owner_id,invite_code")
        .eq("id", membership.household_id)
        .single();
      if (error) throw error;
      setHousehold(data);
      if (data.owner_id === userId) await loadSentInvites(data.id);
      return data;
    } catch (error) {
      console.error("onboarding: load household", error);
      setHouseholdError(t("profile:household.errors.loadFailed"));
      setHousehold(null);
      return null;
    }
  }, [loadSentInvites, t, userId]);

  // Chargement initial. ensureProfileRecord crée la ligne profiles d'un compte
  // neuf avec un pseudo issu de l'e-mail (sans toucher à onboarding_completed_at).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.all([
        ensureProfileRecord(session.user)
          .then((value) => !cancelled && setPseudoState(value))
          .catch((error) => console.error("onboarding: load profile", error)),
        fetchProfileAvatar(userId).then((url) => !cancelled && setAvatarUrl(url)),
        loadHousehold(),
        loadMyInvites(),
      ]);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // Une seule fois par utilisateur : session.user change à chaque rafraîchissement de jeton.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const isOwner = !!household && household.owner_id === userId;
  const displayName = pseudo.trim() || session.user.email?.split("@")[0] || "";
  const badgeLetter = (displayName[0] ?? "W").toUpperCase();

  // Étape 1 : renvoie true si le pseudo est enregistré. L'unicité côté serveur (23505) a le dernier mot.
  const savePseudo = async (): Promise<boolean> => {
    const trimmed = pseudo.trim();
    if (trimmed.length < PSEUDO_MIN) {
      setPseudoError(t("profile:pseudo.tooShort"));
      return false;
    }
    setPseudoError(null);
    setSavingPseudo(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .upsert({ user_id: userId, pseudo: trimmed, email })
        .select("user_id")
        .single();
      if (error) {
        if (errorCode(error) === "23505") {
          setPseudoError(t("profile:pseudo.taken"));
          return false;
        }
        throw error;
      }
      setPseudoState(trimmed);
      return true;
    } catch (error) {
      console.error("onboarding: save pseudo", error);
      setPseudoError(t("profile:pseudo.saveFailed"));
      return false;
    } finally {
      setSavingPseudo(false);
    }
  };

  // Étape 2.
  const pickAvatar = async () => {
    if (uploadingAvatar) return;
    setUploadingAvatar(true);
    setAvatarError(null);
    try {
      const url = await pickAndUploadImage({
        pathPrefix: `profiles/${userId}`,
        fileNamePrefix: "avatar",
        aspect: [1, 1],
      });
      if (!url) return;
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("user_id", userId);
      if (error) throw error;
      setAvatarUrl(url);
    } catch (error) {
      console.error("onboarding: upload avatar", error);
      setAvatarError(
        error instanceof Error && error.message === "media-bucket-not-found"
          ? t("recipes:editor.photoUnavailable")
          : t("recipes:editor.photoFailed"),
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Étape 3. Avant d'entrer pour de bon dans un foyer, propose de partager le
  // contenu créé seul (comme l'app et le profil du web). N'empêche jamais d'entrer.
  const offerToShareSoloContent = async (householdId: string) => {
    try {
      const counts = await fetchSoloContentCounts();
      if (countSoloContent(counts) === 0) return;
      const share = await new Promise<boolean>((resolve) => setShareOffer({ counts, resolve }));
      setShareOffer(null);
      if (share) await migrateSoloContentToHousehold(householdId);
    } catch (error) {
      console.warn("onboarding: share solo content failed", error);
      setShareOffer(null);
    }
  };

  const createHousehold = async () => {
    const trimmed = householdName.trim();
    if (!trimmed) {
      setHouseholdError(t("profile:household.errors.nameRequired"));
      return;
    }
    if (household) {
      setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
      return;
    }
    setHouseholdError(null);
    setCreatingHousehold(true);
    try {
      const { data: created, error: createError } = await supabase
        .from("households")
        .insert({ name: trimmed, owner_id: userId })
        .select("id,name,owner_id,invite_code")
        .single();
      if (createError) throw createError;
      const { error: memberError } = await supabase
        .from("household_members")
        .insert({ household_id: created.id, user_id: userId });
      if (memberError) throw memberError;
      setHouseholdName("");
      setCreatedHousehold(true);
      await loadHousehold();
    } catch (error) {
      console.error("onboarding: create household", error);
      setHouseholdError(t("profile:household.errors.createFailed"));
    } finally {
      setCreatingHousehold(false);
    }
  };

  const joinByCode = async () => {
    const code = joinCode.trim().toUpperCase();
    if (household) {
      setHouseholdError(t("profile:household.errors.alreadyInOne"));
      return;
    }
    if (code.length < 4) {
      setHouseholdError(t("profile:household.join.codeRequired"));
      return;
    }
    setHouseholdError(null);
    setJoining(true);
    try {
      let joinedId: string | null;
      try {
        joinedId = await joinHouseholdByCode(code, userId);
      } catch (error) {
        if (errorCode(error) !== "23505") throw error;
        setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
        return;
      }
      if (!joinedId) {
        setHouseholdError(t("profile:household.join.codeUnknown"));
        return;
      }
      await offerToShareSoloContent(joinedId);
      setJoinCode("");
      await loadHousehold();
    } catch (error) {
      console.error("onboarding: join household", error);
      setHouseholdError(
        errorCode(error) === TOO_MANY_ATTEMPTS
          ? t("profile:household.join.tooManyAttempts")
          : t("profile:household.join.failed"),
      );
    } finally {
      setJoining(false);
    }
  };

  const acceptInvite = async (invite: PendingInvite) => {
    setRespondingInviteId(invite.id);
    setHouseholdError(null);
    try {
      try {
        await acceptHouseholdInvite(invite, userId);
      } catch (error) {
        if (errorCode(error) !== "23505") throw error;
        setHouseholdError(t("profile:household.errors.alreadyInHousehold"));
        await Promise.all([loadHousehold(), loadMyInvites()]);
        return;
      }
      await offerToShareSoloContent(invite.household_id);
      await Promise.all([loadHousehold(), loadMyInvites()]);
    } catch (error) {
      console.error("onboarding: accept invite", error);
      setHouseholdError(t("profile:household.errors.joinInviteFailed"));
    } finally {
      setRespondingInviteId(null);
    }
  };

  const declineInvite = async (invite: PendingInvite) => {
    setRespondingInviteId(invite.id);
    setHouseholdError(null);
    try {
      const { error } = await supabase
        .from("household_invites")
        .update({ status: "declined", responded_at: new Date().toISOString() })
        .eq("id", invite.id);
      if (error) throw error;
      await loadMyInvites();
    } catch (error) {
      console.error("onboarding: decline invite", error);
      setHouseholdError(t("profile:household.invite.declineFailed"));
    } finally {
      setRespondingInviteId(null);
    }
  };

  // Étape 4.
  const copyInviteMessage = async () => {
    if (!household) return;
    try {
      await navigator.clipboard.writeText(
        t("profile:household.shareMessage", {
          name: household.name,
          appName: APP_NAME,
          code: household.invite_code,
        }),
      );
      setCodeCopied(true);
    } catch (error) {
      console.warn("onboarding: copy invite message", error);
    }
  };

  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!codeCopied) return;
    copiedTimer.current = window.setTimeout(() => setCodeCopied(false), 1800);
    return () => window.clearTimeout(copiedTimer.current);
  }, [codeCopied]);

  const inviteMember = async () => {
    if (!household || !isOwner) return;
    const normalized = inviteEmail.trim().toLowerCase();
    const emailError = validateEmail(normalized);
    if (emailError) {
      setInviteError(emailError);
      return;
    }
    if (normalized === email) {
      setInviteError(t("profile:household.invite.selfInvite"));
      return;
    }
    setInviteError(null);
    setInviting(true);
    try {
      const { error } = await supabase.from("household_invites").insert({
        household_id: household.id,
        invited_by: userId,
        email: normalized,
      });
      if (error) {
        if (errorCode(error) === "23505") {
          setInviteError(t("profile:household.invite.alreadyPending"));
          return;
        }
        throw error;
      }
      setInviteEmail("");
      await loadSentInvites(household.id);
    } catch (error) {
      console.error("onboarding: invite member", error);
      setInviteError(t("profile:household.invite.sendFailed"));
    } finally {
      setInviting(false);
    }
  };

  return {
    loading,
    pseudo,
    setPseudo,
    pseudoError,
    savingPseudo,
    savePseudo,
    avatarUrl,
    avatarError,
    uploadingAvatar,
    pickAvatar,
    displayName,
    badgeLetter,
    household,
    isOwner,
    createdHousehold,
    myInvites,
    sentInvites,
    householdName,
    setHouseholdName: (value: string) => {
      setHouseholdError(null);
      setHouseholdName(value);
    },
    joinCode,
    setJoinCode: (value: string) => {
      setHouseholdError(null);
      setJoinCode(value);
    },
    householdError,
    creatingHousehold,
    joining,
    respondingInviteId,
    createHousehold,
    joinByCode,
    acceptInvite,
    declineInvite,
    inviteEmail,
    setInviteEmail: (value: string) => {
      setInviteError(null);
      setInviteEmail(value);
    },
    inviteError,
    inviting,
    inviteMember,
    codeCopied,
    copyInviteMessage,
    shareOffer,
  };
}

export type OnboardingFlow = ReturnType<typeof useOnboardingFlow>;
