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

import interLatinUrl from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import faviconUrl from "@/assets/images/brand-mark.png";
import { AuthProvider } from "@/lib/auth/AuthProvider";
import i18n from "@/lib/i18n";
import { usePrivateLanguage, useApplyLanguagePreference } from "@/lib/i18n/usePrivateLanguage";
import { languageFromPath, publicPageFromPath } from "@/seo/publicPages";
import { privatePageMeta } from "@/seo/meta";
import { APP_NAME } from "@/lib/appConfig";
import { LoadingScreen } from "@/web/components/LoadingScreen";

import "./fonts.css";
import "./styles.css";
import "./components/ui/ui.css";

export const links: LinksFunction = () => [
  { rel: "icon", type: "image/png", href: faviconUrl },
  // Police principale (sous-ensemble latin, utilisé par toutes les pages) : préchargée
  // pour éviter un saut de mise en page ; l'attribut crossorigin est obligatoire pour les polices.
  { rel: "preload", href: interLatinUrl, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
];

// Polices Hearth (Inter, Covered By Your Grace) : hébergées avec le site, déclarées
// dans fonts.css (font-display: swap). Aucun appel à un service de polices tiers.

// Par défaut (pages privées, repli SPA, 404) : pas d'indexation. Les pages
// publiques remplacent ces balises par les leurs.
export const meta: MetaFunction = () => privatePageMeta(APP_NAME);

// Sur « / », un visiteur déjà connecté est renvoyé vers /home après
// l'hydratation : on masque la page publique d'ici là si une session Supabase
// est en mémoire (évite d'afficher la landing une fraction de seconde).
import { THEME_INIT_SCRIPT, useKeepSchemeApplied } from "@/lib/theme";

const HIDE_LANDING_WHEN_SIGNED_IN = `try{if(location.pathname==="/"){for(var i=0;i<localStorage.length;i++){if(/^sb-.+-auth-token$/.test(localStorage.key(i)||"")){var s=document.createElement("style");s.id="weatly-signed-in";s.textContent=".landing-root{visibility:hidden}";document.head.appendChild(s);break}}}}catch(e){}`;

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const privateLanguage = usePrivateLanguage();
  // Pages publiques : langue de l'URL (identique au pré-rendu). Ailleurs :
  // préférence de l'utilisateur, appliquée après l'hydratation.
  const lang = publicPageFromPath(pathname) ? languageFromPath(pathname) : privateLanguage;

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#FDF8F1" suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: HIDE_LANDING_WHEN_SIGNED_IN }} />
        <Meta />
        <Links />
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
  useKeepSchemeApplied();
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
