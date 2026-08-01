import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { FiBookOpen, FiCalendar, FiHome, FiShoppingCart } from "react-icons/fi";

import bookIcon from "@/assets/images/book-icon.png";
import type { Route } from "@/web/types";

export function TopNav({
  route,
  onNavigate,
  session,
  avatarUrl,
}: {
  route: Route;
  onNavigate: (route: Route) => void;
  session: Session;
  avatarUrl: string;
}) {
  const initials = (session.user.email?.[0] ?? "W").toUpperCase();
  const links: Array<{ route: Route; label: string; icon: ReactNode }> = [
    { route: "home", label: "Accueil", icon: <FiHome /> },
    { route: "planner", label: "Planning", icon: <FiCalendar /> },
    { route: "recipes", label: "Recettes", icon: <FiBookOpen /> },
    { route: "shopping-list", label: "Courses", icon: <FiShoppingCart /> },
  ];

  return (
    <header className="topbar">
      <button className="brand" type="button" onClick={() => onNavigate("home")}>
        <span className="brand-mark">
          <img src={bookIcon} alt="" />
        </span>
        <span>Weatly</span>
      </button>
      <nav className="nav-pills" aria-label="Navigation principale">
        {links.map((link) => (
          <button
            key={link.route}
            type="button"
            className={`nav-pill ${route === link.route ? "is-active" : ""}`}
            onClick={() => onNavigate(link.route)}
          >
            <span className="nav-icon">{link.icon}</span>
            <span>{link.label}</span>
          </button>
        ))}
      </nav>
      <button
        className="kitchen-chip"
        type="button"
        aria-label="Ouvrir le profil"
        onClick={() => onNavigate("profile")}
      >
        <span className="avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</span>
        <span>{session.user.email?.split("@")[0] ?? "Chef"}'s Kitchen</span>
      </button>
    </header>
  );
}
