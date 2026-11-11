import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteError,
  type LinksFunction,
  type MetaFunction,
} from "react-router";
import { I18nextProvider } from "react-i18next";
import { useT } from "@/lib/i18n/useT";

import faviconUrl from "@/assets/images/brand-mark.png";
import { AuthProvider } from "@/lib/auth/AuthProvider";
import i18n from "@/lib/i18n";
import { usePrivateLanguage, useApplyLanguagePreference } from "@/lib/i18n/usePrivateLanguage";
import { languageFromPath, publicPageFromPath } from "@/seo/publicPages";
import { privatePageMeta } from "@/seo/meta";
import { APP_NAME } from "@/lib/appConfig";
import { LoadingScreen } from "@/web/components/LoadingScreen";

import "./styles.css";
import "./components/ui/ui.css";

export const links: LinksFunction = () => [
  { rel: "icon", type: "image/png", href: faviconUrl },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
];

// Polices Hearth (Inter pour l'interface, Covered By Your Grace pour l'accent
// manuscrit) : feuille Google Fonts chargée SANS bloquer le premier rendu
// (media="print" puis "all" au chargement ; <noscript> pour les navigateurs sans
// JavaScript), avec font-display: swap. Seules les graisses utilisées (400 à 800).
const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Covered+By+Your+Grace&family=Inter:wght@400;500;600;700;800&display=swap";
const SHOW_FONTS = `(function(){var l=document.getElementById("weatly-fonts");if(!l)return;function f(){l.media="all"}if(l.sheet){f()}else{l.addEventListener("load",f)}})();`;

// Par défaut (pages privées, repli SPA, 404) : pas d'indexation. Les pages
// publiques remplacent ces balises par les leurs.
export const meta: MetaFunction = () => privatePageMeta(APP_NAME);

// Sur « / », un visiteur déjà connecté est renvoyé vers /home après
// l'hydratation : on masque la page publique d'ici là si une session Supabase
// est en mémoire (évite d'afficher la landing une fraction de seconde).
const HIDE_LANDING_WHEN_SIGNED_IN = `try{if(location.pathname==="/"){for(var i=0;i<localStorage.length;i++){if(/^sb-.+-auth-token$/.test(localStorage.key(i)||"")){var s=document.createElement("style");s.id="weatly-signed-in";s.textContent=".landing-root{visibility:hidden}";document.head.appendChild(s);break}}}}catch(e){}`;

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const privateLanguage = usePrivateLanguage();
  // Pages publiques : langue de l'URL (identique au pré-rendu). Ailleurs :
  // préférence de l'utilisateur, appliquée après l'hydratation.
  const lang = publicPageFromPath(pathname) ? languageFromPath(pathname) : privateLanguage;

  return (
    <html lang={lang}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#FDF8F1" />
        <script dangerouslySetInnerHTML={{ __html: HIDE_LANDING_WHEN_SIGNED_IN }} />
        <Meta />
        <Links />
        <link id="weatly-fonts" rel="stylesheet" href={FONTS_HREF} media="print" suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: SHOW_FONTS }} />
        <noscript>
          <link rel="stylesheet" href={FONTS_HREF} />
        </noscript>
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  useApplyLanguagePreference();
  return (
    <I18nextProvider i18n={i18n}>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </I18nextProvider>
  );
}

// HTML de repli des pages privées (__spa-fallback.html) : sans texte, car la
// langue des pages privées n'est connue que dans le navigateur.
export function HydrateFallback() {
  return <LoadingScreen />;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const { t } = useT();
  if (!isRouteErrorResponse(error)) console.error(error);
  return (
    <main className="loading-screen" role="alert">
      <p>{t("errors:generic")}</p>
      <a className="text-button" href="/">
        {APP_NAME}
      </a>
    </main>
  );
}
