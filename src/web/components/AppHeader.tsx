import { Link } from "react-router";
import { FiBookOpen, FiCalendar, FiHome, FiShoppingCart } from "react-icons/fi";

import brandMark from "@/assets/images/brand-mark.png";
import { TabBar, type TabBarItem } from "@/components/ui";
import { APP_NAME } from "@/lib/appConfig";
import { isAppLanguage, type AppLanguage } from "@/lib/i18n/language";
import { useT } from "@/lib/i18n/useT";
import { getPublicPage, publicPath } from "@/seo/publicPages";

// En-tête de l'app connectée : marque, navigation principale (TabBar du kit :
// barre fixée en bas sous 768 px, pilule dans l'en-tête de 768 à 1023 px, menu
// à gauche à partir de 1024 px : 208 px, ou rail de 76 px sous 1280 px) et accès
// au profil (photo ou initiale, et pseudo comme dans l'app). À partir de 1024 px,
// le bas du menu porte aussi l'aide et la confidentialité (le pied de page de
// vitrine n'apparaît plus dans l'app connectée). La déconnexion se trouve dans
// Profil > Paramètres, comme dans l'app.
export function AppHeader({
  pseudo,
  avatarUrl,
  household = null,
}: {
  pseudo: string;
  avatarUrl: string;
  /** Foyer (nom et nombre de membres) : sous le pseudo dans le menu de gauche ; rien sans foyer. */
  household?: { name: string; count: number } | null;
}) {
  const { t, i18n } = useT();
  const language: AppLanguage = isAppLanguage(i18n.language) ? i18n.language : "fr";
  const name = pseudo || t("home:header.defaultName");
  const initials = (Array.from(name)[0] ?? "W").toUpperCase();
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
      <div className="app-header__foot">
        <Link className="kitchen-chip" to="/profile" aria-label={t("home:header.openProfile")}>
          <span className="avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</span>
          <span className="kitchen-chip__text">
            <span className="kitchen-chip__name">{t("web:nav.kitchen", { name })}</span>
            {household ? (
              <span className="kitchen-chip__household">
                {household.name} · {t("profile:householdScreen.membersCount", { count: household.count })}
              </span>
            ) : null}
          </span>
        </Link>
        <nav className="app-header__legal" aria-label={t("web:public.footerLabel")}>
          <Link to={publicPath("support", language)}>{t("web:public.footerHelp")}</Link>
          <Link to={publicPath("privacy", language)}>{t("web:public.footerPrivacy")}</Link>
          {getPublicPage("terms").listed ? (
            <Link to={publicPath("terms", language)}>{t("web:public.footerTerms")}</Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
