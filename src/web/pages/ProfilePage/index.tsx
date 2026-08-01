import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  FiChevronRight,
  FiHome,
  FiLink,
  FiLogOut,
  FiSettings,
  FiUsers,
} from "react-icons/fi";

import { ensureProfileRecord } from "@/lib/profile";
import { supabase } from "@/lib/supabase";
import { validateEmail } from "@/lib/validation/auth";
import type {
  ProfileHousehold,
  ProfileHouseholdMember,
  ProfilePanel,
} from "@/web/types";
import { fetchProfileAvatar } from "@/web/utils/profile";
import { HouseholdPanel } from "./HouseholdPanel";

export function ProfilePage({ session }: { session: Session }) {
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
  const [joinPseudo, setJoinPseudo] = useState("");
  const [joiningHousehold, setJoiningHousehold] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitingMember, setInvitingMember] = useState(false);

  const displayName = pseudo || session.user.email?.split("@")[0] || "Chef";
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
        .select("id,name,owner_id")
        .eq("id", membership.household_id)
        .single();
      if (householdFetchError) throw householdFetchError;
      setHousehold(householdData);

      if (householdData.owner_id === session.user.id) {
        await migrateOwnerDataToHousehold(membership.household_id);
      }

      const { data: memberRows, error: memberError } = await supabase
        .from("household_members")
        .select("user_id")
        .eq("household_id", membership.household_id);
      if (memberError) throw memberError;

      const memberIds = memberRows?.map((row) => row.user_id) ?? [];
      if (!memberIds.length) {
        setHouseholdMembers([]);
        return;
      }

      type MemberProfileRow = {
        user_id: string;
        pseudo: string | null;
        email: string | null;
      };

      let profiles: MemberProfileRow[] = [];
      const { data: rpcProfiles, error: rpcError } = await supabase.rpc(
        "fetch_household_member_profiles",
        { p_household_id: membership.household_id },
      );

      if (!rpcError && Array.isArray(rpcProfiles)) {
        profiles = rpcProfiles as MemberProfileRow[];
      } else {
        const { data: fallbackProfiles, error: profilesError } = await supabase
          .from("profiles")
          .select("user_id,pseudo,email")
          .in("user_id", memberIds);
        if (profilesError) throw profilesError;
        profiles = fallbackProfiles ?? [];
      }

      const profileByUserId = new Map(
        (profiles ?? []).map((profile) => [profile.user_id, profile]),
      );

      setHouseholdMembers(
        memberIds.map((userId) => {
          const profile = profileByUserId.get(userId);
          return {
            user_id: userId,
            pseudo: profile?.pseudo || profile?.email?.split("@")[0] || null,
            isCurrentUser: userId === session.user.id,
          };
        }),
      );
    } catch (error) {
      console.error("load profile household", error);
      setHouseholdError("Impossible de charger le foyer.");
      setHousehold(null);
      setHouseholdMembers([]);
    } finally {
      setLoadingHousehold(false);
    }
  }, [migrateOwnerDataToHousehold, session.user.id]);

  useEffect(() => {
    loadProfile();
    loadHousehold();
  }, [loadHousehold, loadProfile]);

  const savePseudo = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = pseudo.trim();
    if (trimmed.length < 3) {
      setProfileError("Au moins 3 caractères.");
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
      setProfileMessage("Pseudo mis à jour.");
    } catch (error) {
      console.error("save pseudo", error);
      setProfileError("Impossible d'enregistrer le pseudo.");
    } finally {
      setSavingPseudo(false);
    }
  };

  const createHousehold = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = householdName.trim();
    if (!trimmed) {
      setHouseholdError("Renseigne un nom de foyer.");
      return;
    }
    if (household) {
      setHouseholdError("Tu fais déjà partie d'un foyer.");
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
      setHouseholdMessage("Foyer créé.");
      await loadHousehold();
      setActivePanel("manage-household");
    } catch (error) {
      console.error("create household", error);
      setHouseholdError("Impossible de créer le foyer.");
    } finally {
      setCreatingHousehold(false);
    }
  };

  const joinHousehold = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = joinPseudo.trim();
    if (trimmed.length < 3) {
      setHouseholdError("Renseigne le pseudo de l'administrateur.");
      return;
    }
    if (household) {
      setHouseholdError("Tu appartiens déjà à un foyer.");
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setJoiningHousehold(true);
    try {
      const { data: ownerProfile, error: ownerError } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("pseudo", trimmed)
        .maybeSingle();
      if (ownerError) throw ownerError;
      if (!ownerProfile) {
        setHouseholdError("Aucun foyer associé à ce pseudo.");
        return;
      }

      const { data: ownerHousehold, error: ownerHouseholdError } = await supabase
        .from("households")
        .select("id")
        .eq("owner_id", ownerProfile.user_id)
        .maybeSingle();
      if (ownerHouseholdError) throw ownerHouseholdError;
      if (!ownerHousehold) {
        setHouseholdError("Cet utilisateur n'a pas de foyer actif.");
        return;
      }

      const { data: alreadyMember, error: alreadyMemberError } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (alreadyMemberError) throw alreadyMemberError;
      if (alreadyMember) {
        setHouseholdError("Tu appartiens déjà à un foyer.");
        return;
      }

      const { error: joinError } = await supabase
        .from("household_members")
        .insert({ household_id: ownerHousehold.id, user_id: session.user.id });
      if (joinError) throw joinError;

      setJoinPseudo("");
      setHouseholdMessage("Foyer rejoint.");
      await loadHousehold();
      setActivePanel("manage-household");
    } catch (error) {
      console.error("join household", error);
      setHouseholdError("Impossible de rejoindre le foyer.");
    } finally {
      setJoiningHousehold(false);
    }
  };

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
      setHouseholdError("Tu es déjà dans ce foyer.");
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setInvitingMember(true);
    try {
      let targetUserId: string | null = null;
      const { data: resolvedUserId, error: resolveError } = await supabase.rpc(
        "resolve_household_member_by_email",
        {
          p_household_id: household.id,
          p_email: normalizedEmail,
        },
      );

      if (!resolveError && typeof resolvedUserId === "string") {
        targetUserId = resolvedUserId;
      } else {
        const { data: targetProfile, error: targetError } = await supabase
          .from("profiles")
          .select("user_id")
          .ilike("email", normalizedEmail)
          .maybeSingle();
        if (targetError) throw targetError;
        targetUserId = targetProfile?.user_id ?? null;
      }

      if (!targetUserId) {
        setHouseholdError("Email introuvable. Vérifie l'adresse.");
        return;
      }

      const { data: existingMembership, error: membershipLookupError } =
        await supabase
          .from("household_members")
          .select("household_id")
          .eq("user_id", targetUserId)
          .maybeSingle();
      if (membershipLookupError) throw membershipLookupError;
      if (existingMembership) {
        setHouseholdError("Cet utilisateur appartient déjà à un foyer.");
        return;
      }

      const { error: inviteError } = await supabase
        .from("household_members")
        .insert({ household_id: household.id, user_id: targetUserId });
      if (inviteError) {
        if (inviteError.code === "23505") {
          setHouseholdError("Ce membre est déjà ajouté.");
          return;
        }
        throw inviteError;
      }

      await supabase.from("profiles").upsert(
        {
          user_id: targetUserId,
          email: normalizedEmail,
        },
        { onConflict: "user_id", ignoreDuplicates: true },
      );

      setInviteEmail("");
      setHouseholdMessage("Membre ajouté au foyer.");
      await loadHousehold();
    } catch (error) {
      console.error("invite member", error);
      setHouseholdError("Impossible d'ajouter ce membre.");
    } finally {
      setInvitingMember(false);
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
      label: "Mes Informations",
      helper: "Photo, pseudo et préférences",
    },
    {
      id: "create-household",
      icon: <FiHome />,
      label: "Créer un foyer",
      helper: "Pour démarrer un espace partagé",
    },
    {
      id: "join-household",
      icon: <FiLink />,
      label: "Rejoindre un foyer",
      helper: "Avec le pseudo de l'administrateur",
    },
    {
      id: "manage-household",
      icon: <FiUsers />,
      label: "Gérer mes membres",
      helper: "Inviter, consulter ou retirer quelqu'un",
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
            <p className="kicker">Profil</p>
            <h1>{displayName}</h1>
            <p>{session.user.email}</p>
          </div>
        </div>
        <nav className="profile-action-list" aria-label="Actions profil">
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
              <span className="profile-action-icon">{action.icon}</span>
              <span>
                <strong>{action.label}</strong>
                <em>{action.helper}</em>
              </span>
              <FiChevronRight />
            </button>
          ))}
        </nav>
        <button className="danger-button profile-signout-button" type="button" onClick={() => supabase.auth.signOut()}>
          <FiLogOut /> Se déconnecter
        </button>
      </aside>

      <section className="profile-content">
        {activePanel === "profile" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Mes Informations</p>
              <h1>Profil</h1>
            </div>
            <form className="form-stack" onSubmit={savePseudo}>
              <label>
                Email
                <input value={session.user.email ?? ""} disabled />
              </label>
              <label>
                Pseudo unique
                <input value={pseudo} onChange={(event) => setPseudo(event.target.value)} placeholder="ex: chef_lucie" />
              </label>
              {profileError ? <p className="form-message">{profileError}</p> : null}
              {profileMessage ? <p className="status-line">{profileMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={savingPseudo}>
                {savingPseudo ? "Enregistrement..." : "Sauvegarder"}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "create-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Foyer</p>
              <h1>Créer un foyer</h1>
            </div>
            <form className="form-stack" onSubmit={createHousehold}>
              <label>
                Nom du foyer
                <input value={householdName} onChange={(event) => setHouseholdName(event.target.value)} placeholder="Famille Durand" />
              </label>
              {householdError ? <p className="form-message">{householdError}</p> : null}
              {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={creatingHousehold}>
                {creatingHousehold ? "Création..." : "Créer"}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "join-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Foyer</p>
              <h1>Rejoindre un foyer</h1>
            </div>
            <form className="form-stack" onSubmit={joinHousehold}>
              <label>
                Pseudo de l'administrateur
                <input value={joinPseudo} onChange={(event) => setJoinPseudo(event.target.value)} placeholder="chef_lucie" />
              </label>
              {householdError ? <p className="form-message">{householdError}</p> : null}
              {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={joiningHousehold}>
                {joiningHousehold ? "Connexion..." : "Rejoindre"}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "manage-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Foyer</p>
              <h1>Gérer mes membres</h1>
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
              onOpenCreate={() => setActivePanel("create-household")}
              onOpenJoin={() => setActivePanel("join-household")}
            />
            {householdError ? <p className="form-message">{householdError}</p> : null}
            {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
          </article>
        ) : null}
      </section>
    </section>
  );
}
