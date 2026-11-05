import { Link, useLocation } from "react-router";
import { useT } from "@/lib/i18n/useT";

import { APP_NAME } from "@/lib/appConfig";
import { isAppLanguage, type AppLanguage } from "@/lib/i18n/language";
import { getPublicPage, publicPageFromPath, publicPath } from "@/seo/publicPages";

// Pied de page : liens publics dans la langue affichée. Sur une page publique,
// lien vers la même page dans l'autre langue (jamais de redirection
// automatique selon le navigateur).
export function Footer() {
  const { t, i18n } = useT();
  const { pathname } = useLocation();
  const language: AppLanguage = isAppLanguage(i18n.language) ? i18n.language : "fr";
  const currentPublicPage = publicPageFromPath(pathname);
  const otherLanguage: AppLanguage = language === "fr" ? "en" : "fr";

  return (
    <footer className="footer">
      <strong>{APP_NAME}</strong>
      <nav aria-label={t("web:public.footerLabel")}>
        <Link to={publicPath("privacy", language)}>{t("web:public.footerPrivacy")}</Link>
        {getPublicPage("terms").listed ? (
          <Link to={publicPath("terms", language)}>{t("web:public.footerTerms")}</Link>
        ) : null}
        <Link to={publicPath("support", language)}>{t("web:public.footerHelp")}</Link>
        {currentPublicPage ? (
          <Link
            to={publicPath(currentPublicPage.key, otherLanguage)}
            hrefLang={otherLanguage}
            lang={otherLanguage}
          >
            {t("web:public.switchTo")}
          </Link>
        ) : null}
      </nav>
      <span>© 2026 {APP_NAME}.</span>
    </footer>
  );
}
