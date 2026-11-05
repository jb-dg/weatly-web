import { Outlet, useLocation } from "react-router";
import { I18nextProvider } from "react-i18next";

import { getPublicI18n } from "@/lib/i18n";
import { languageFromPath } from "@/seo/publicPages";

// Pages publiques : la langue vient de l'URL (FR sans préfixe, EN sous /en).
export default function PublicLayout() {
  const { pathname } = useLocation();
  return (
    <I18nextProvider i18n={getPublicI18n(languageFromPath(pathname))}>
      <Outlet />
    </I18nextProvider>
  );
}
