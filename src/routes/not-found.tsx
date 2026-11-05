import { Link, type MetaFunction } from "react-router";
import { useT } from "@/lib/i18n/useT";

import { APP_NAME } from "@/lib/appConfig";
import { privatePageMeta } from "@/seo/meta";

export const meta: MetaFunction = () => privatePageMeta(APP_NAME);

// Chemin inconnu (servi par le repli SPA) : page 404 dans la langue de
// l'utilisateur.
export default function NotFoundRoute() {
  const { t } = useT();
  return (
    <main className="loading-screen">
      <h1>{t("web:notFound.title")}</h1>
      <p>{t("web:notFound.text")}</p>
      <Link className="text-button not-found-link" to="/">
        {t("web:notFound.backHome")}
      </Link>
    </main>
  );
}
