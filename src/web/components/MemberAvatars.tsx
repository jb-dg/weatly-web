import type { HouseholdMemberInfo } from "@/lib/householdMembers";

// Comme l'app (components/profile/HouseholdAvatars.tsx) : la photo du membre,
// sinon son initiale sur un ton Hearth stable selon la position ; sauge pour
// « moi ».
const MEMBER_TONES = ["var(--hearth-clay)", "var(--hearth-soft)", "var(--hearth-accent)"];

const memberTone = (member: HouseholdMemberInfo, index: number) =>
  member.isCurrentUser ? "var(--hearth-sage)" : MEMBER_TONES[index % MEMBER_TONES.length];

const memberInitial = (member: HouseholdMemberInfo) =>
  (member.pseudo ?? "?").charAt(0).toUpperCase();

export function MemberAvatar({
  member,
  index,
}: {
  member: HouseholdMemberInfo;
  index: number;
}) {
  return (
    <span
      className="member-avatar"
      style={{ background: memberTone(member, index) }}
      title={member.pseudo ?? undefined}
    >
      {member.avatarUrl ? <img src={member.avatarUrl} alt="" /> : memberInitial(member)}
    </span>
  );
}

export function MemberAvatarStack({
  members,
  max = 4,
  label,
}: {
  members: HouseholdMemberInfo[];
  max?: number;
  label?: string;
}) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <div className="avatar-stack" role={label ? "group" : undefined} aria-label={label}>
      {shown.map((member, index) => (
        <MemberAvatar key={member.user_id} member={member} index={index} />
      ))}
      {extra > 0 ? (
        <span className="member-avatar member-avatar-extra">+{extra}</span>
      ) : null}
    </div>
  );
}
