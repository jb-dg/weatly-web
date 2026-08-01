import type { FormEvent } from "react";

import type { ProfileHousehold, ProfileHouseholdMember } from "@/web/types";
import { LoadingCard } from "@/web/components/LoadingCard";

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
}) {
  if (loading) return <LoadingCard />;
  if (!household) {
    return (
      <div className="household-empty">
        <h2>Aucun foyer relié</h2>
        <p>Crée ou rejoins un foyer pour partager planning, recettes et courses.</p>
        <div className="household-empty-actions">
          <button className="secondary-button" type="button" onClick={onOpenCreate}>
            Créer un foyer
          </button>
          <button className="secondary-button" type="button" onClick={onOpenJoin}>
            Rejoindre
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="household-panel">
      <div className="household-summary">
        <div>
          <span className="eyebrow">Foyer actif</span>
          <h2>{household.name}</h2>
        </div>
        <div className="chip-row">
          <span>{isOwner ? "Admin" : "Membre"}</span>
          <span>{members.length} membre{members.length > 1 ? "s" : ""}</span>
        </div>
      </div>
      <div className="household-meta-row">
        <div>
          <span className="eyebrow">Planning</span>
          <strong>Synchronisé</strong>
        </div>
        <div>
          <span className="eyebrow">Partage</span>
          <strong>En temps réel</strong>
        </div>
      </div>
      <div className="member-list">
        {members.map((member) => (
          <div className="member-pill" key={member.user_id}>
            <span>{(member.pseudo ?? "?")[0]?.toUpperCase()}</span>
            <strong>{member.isCurrentUser ? "Moi" : member.pseudo ?? "Invité"}</strong>
          </div>
        ))}
      </div>
      {isOwner ? (
        <form className="form-stack" onSubmit={onInvite}>
          <label>
            Ajouter un membre par email
            <input value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="chef@weatly.app" />
          </label>
          <button className="secondary-button" type="submit" disabled={inviting}>
            {inviting ? "Ajout..." : "Inviter"}
          </button>
        </form>
      ) : (
        <p className="muted-line">Demande à l'admin du foyer pour ajouter quelqu'un.</p>
      )}
    </div>
  );
}
