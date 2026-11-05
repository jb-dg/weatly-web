import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { Link, NavLink } from "react-router";
import { useT } from "@/lib/i18n/useT";
import { FiBookOpen, FiCalendar, FiHome, FiShoppingCart } from "react-icons/fi";

import bookIcon from "@/assets/images/book-icon.png";
import { APP_NAME } from "@/lib/appConfig";

export function TopNav({ session, avatarUrl }: { session: Session; avatarUrl: string }) {
  const { t } = useT();
  const initials = (session.user.email?.[0] ?? "W").toUpperCase();
  const links: Array<{ to: string; label: string; icon: ReactNode }> = [
    { to: "/home", label: t("common:tabs.home"), icon: <FiHome /> },
    { to: "/planner", label: t("common:tabs.planner"), icon: <FiCalendar /> },
    { to: "/recipes", label: t("common:tabs.recipes"), icon: <FiBookOpen /> },
    { to: "/shopping-list", label: t("common:tabs.shopping"), icon: <FiShoppingCart /> },
  ];

  return (
    <header className="topbar">
      <Link className="brand" to="/home">
        <span className="brand-mark">
          <img src={bookIcon} alt="" />
        </span>
        <span>{APP_NAME}</span>
      </Link>
      <nav className="nav-pills" aria-label={t("web:nav.mainLabel")}>
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `nav-pill ${isActive ? "is-active" : ""}`}
          >
            <span className="nav-icon" aria-hidden="true">
              {link.icon}
            </span>
            <span>{link.label}</span>
          </NavLink>
        ))}
      </nav>
      <Link className="kitchen-chip" to="/profile" aria-label={t("home:header.openProfile")}>
        <span className="avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</span>
        <span>
          {t("web:nav.kitchen", {
            name: session.user.email?.split("@")[0] ?? t("home:header.defaultName"),
          })}
        </span>
      </Link>
    </header>
  );
}
