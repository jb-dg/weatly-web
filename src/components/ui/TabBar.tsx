import type { ReactNode } from "react";
import { NavLink } from "react-router";

import { cx } from "./cx";

export type TabBarItem = {
  to: string;
  label: string;
  icon: ReactNode;
  /** Actif seulement sur l'URL exacte. */
  end?: boolean;
};

/**
 * Navigation principale. Sous 768 px : barre d'onglets fixée en bas (comme
 * l'app, `docs/audit-design-ux.md` §5) ; au-delà : barre horizontale en ligne,
 * à placer dans l'en-tête. Liens réels (`<a href>`), page courante en
 * `aria-current="page"`.
 */
export function TabBar({
  items,
  ariaLabel,
  className,
}: {
  items: TabBarItem[];
  /** Nom accessible de la navigation (`web:nav.mainLabel`). */
  ariaLabel: string;
  className?: string;
}) {
  return (
    <nav className={cx("ui-tabbar", className)} aria-label={ariaLabel}>
      <ul className="ui-tabbar__list">
        {items.map((item) => (
          <li key={item.to} className="ui-tabbar__item">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) => cx("ui-tabbar__link", isActive && "is-active")}
            >
              <span className="ui-tabbar__icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="ui-tabbar__label">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
