import type { ReactNode } from "react";

import { cx } from "./cx";

/** État vide : illustration facultative, titre, description et action. Textes en props. */
export function EmptyState({
  title,
  description,
  illustration,
  action,
  headingLevel = 2,
  className,
}: {
  title: string;
  description?: string;
  /** Illustration décorative (image avec alt="" ou SVG aria-hidden). */
  illustration?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  className?: string;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={cx("ui-empty", className)}>
      {illustration ? <div className="ui-empty__illustration">{illustration}</div> : null}
      <Heading className="ui-empty__title">{title}</Heading>
      {description ? <p className="ui-empty__text">{description}</p> : null}
      {action ? <div className="ui-empty__action">{action}</div> : null}
    </section>
  );
}
