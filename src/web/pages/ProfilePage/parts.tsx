import type { ReactNode } from "react";

import { Avatar } from "@/components/ui";
import type { ProfileHouseholdMember } from "@/web/types";

/** Pile d'avatars des membres (photo, sinon initiale), comme MemberAvatarStack de l'app. */
export function AvatarStack({
  members,
  max = 4,
  label,
}: {
  members: ProfileHouseholdMember[];
  max?: number;
  label?: string;
}) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <span className="pf-stack" role={label ? "group" : undefined} aria-label={label}>
      {shown.map((member) => (
        <Avatar key={member.user_id} src={member.avatarUrl} name={member.pseudo ?? "?"} size="sm" />
      ))}
      {extra > 0 ? <span className="pf-stack__extra">+{extra}</span> : null}
    </span>
  );
}

export function Card({
  title,
  icon,
  danger = false,
  children,
}: {
  title?: string;
  icon?: ReactNode;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={danger ? "pf-card pf-card--danger" : "pf-card"}>
      {title ? (
        <h3 className={danger ? "pf-card__title pf-card__title--danger" : "pf-card__title"}>
          {icon ? <span aria-hidden="true">{icon}</span> : null}
          {title}
        </h3>
      ) : null}
      {children}
    </section>
  );
}
