import { useEffect } from "react";
import { Link, useLocation, useNavigate, type MetaFunction } from "react-router";
import { useT } from "@/lib/i18n/useT";
import { FiBookOpen, FiRefreshCw, FiShoppingCart, FiUsers } from "react-icons/fi";

import brandMark from "@/assets/images/brand-mark.png";
import { APP_NAME } from "@/lib/appConfig";
import { useAuth } from "@/lib/auth/AuthProvider";
import { publicPageMeta } from "@/seo/meta";
import { languageFromPath } from "@/seo/publicPages";
import { Footer } from "@/web/components/Footer";

export const meta: MetaFunction = ({ location }) =>
  publicPageMeta("landing", languageFromPath(location.pathname));

const FEATURES = [
  { key: "household", icon: FiUsers },
  { key: "recipes", icon: FiBookOpen },
  { key: "shopping", icon: FiShoppingCart },
  { key: "sync", icon: FiRefreshCw },
] as const;

export default function LandingRoute() {
  const { t } = useT();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { status } = useAuth();

  // Sur « / », un utilisateur connecté va à son accueil (/home), comme avant
  // (la racine affichait l'accueil connecté). /en reste la page publique.
  useEffect(() => {
    if (pathname !== "/") return;
    if (status === "signedIn") {
      navigate("/home", { replace: true });
    } else if (status === "signedOut") {
      // Session périmée : on réaffiche la page masquée par le script du <head>.
      document.getElementById("weatly-signed-in")?.remove();
    }
  }, [navigate, pathname, status]);

  return (
    <div className="auth-shell landing-root">
      <div className="grain-overlay" />
      <header className="auth-topbar">
        <div className="brand large">
          <span className="brand-mark">
            <img src={brandMark} alt="" width="30" height="30" />
          </span>
          <span>{APP_NAME}</span>
        </div>
        <Link className="auth-back-link" to="/login">
          {t("auth:signIn.submit")}
        </Link>
      </header>

      <main className="auth-page">
        <div className="auth-glow auth-glow-left" />
        <div className="auth-glow auth-glow-right" />

        <section className="auth-hero">
          <div className="auth-copy">
            <p className="handwritten auth-note">{t("web:landing.note")}</p>
            <h1>{t("web:landing.title")}</h1>
            <p>{t("web:landing.intro")}</p>
          </div>
          <div className="household-strip" aria-label={t("web:landing.householdStripLabel")}>
            <div className="avatar-stack avatar-stack--decor" aria-hidden="true">
              <span className="member-avatar">S</span>
              <span className="member-avatar">J</span>
              <span className="member-avatar">M</span>
            </div>
            <p>{t("web:landing.householdStrip")}</p>
          </div>
        </section>

        <section className="auth-card">
          <div className="paper-tag handwritten">{t("web:landing.tag")}</div>
          <div className="auth-card-heading">
            <div>
              <h2>{t("web:landing.whyTitle", { appName: APP_NAME })}</h2>
              <p>{t("web:landing.whyText")}</p>
            </div>
          </div>

          <ul className="landing-features">
            {FEATURES.map(({ key, icon: Icon }) => (
              <li className="landing-feature" key={key}>
                <span className="landing-feature-icon">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>{t(`web:landing.features.${key}.title`)}</strong>
                  <p>{t(`web:landing.features.${key}.description`)}</p>
                </div>
              </li>
            ))}
          </ul>

          <Link className="primary-button" to="/login?mode=signup">
            {t("web:landing.ctaSignUp")}
          </Link>
          <p className="auth-switch">
            {t("auth:signUp.footerText")}
            <Link to="/login">{t("auth:signUp.footerLink")}</Link>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
