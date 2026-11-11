import type { Session } from "@supabase/supabase-js";
import { Link } from "react-router";
import { FiBookOpen, FiCalendar, FiHome, FiShoppingCart } from "react-icons/fi";

import brandMark from "@/assets/images/brand-mark.png";
import { TabBar, type TabBarItem } from "@/components/ui";
import { APP_NAME } from "@/lib/appConfig";
import { useT } from "@/lib/i18n/useT";

// En-tête de l'app connectée : marque, navigation principale (TabBar du kit :
// barre fixée en bas sous 768 px, pilule dans l'en-tête au-delà) et accès au
// profil (photo ou initiale). La déconnexion se trouve dans Profil > Paramètres,
// comme dans l'app.
export function AppHeader({ session, avatarUrl }: { session: Session; avatarUrl: string }) {
  const { t } = useT();
  const initials = (session.user.email?.[0] ?? "W").toUpperCase();
  const items: TabBarItem[] = [
    { to: "/home", label: t("common:tabs.home"), icon: <FiHome /> },
    { to: "/planner", label: t("common:tabs.planner"), icon: <FiCalendar /> },
    { to: "/recipes", label: t("common:tabs.recipes"), icon: <FiBookOpen /> },
    { to: "/shopping-list", label: t("common:tabs.shopping"), icon: <FiShoppingCart /> },
  ];

  return (
    <header className="app-header">
      <Link className="brand" to="/home">
        <span className="brand-mark">
          <img src={brandMark} alt="" width="30" height="30" />
        </span>
        <span className="brand-name">{APP_NAME}</span>
      </Link>
      <TabBar className="app-header__tabs" items={items} ariaLabel={t("web:nav.mainLabel")} />
      <Link className="kitchen-chip" to="/profile" aria-label={t("home:header.openProfile")}>
        <span className="avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</span>
        <span className="kitchen-chip__name">
          {t("web:nav.kitchen", {
            name: session.user.email?.split("@")[0] ?? t("home:header.defaultName"),
          })}
        </span>
      </Link>
    </header>
  );
}
