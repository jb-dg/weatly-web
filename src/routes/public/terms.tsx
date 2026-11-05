import { useLocation, type MetaFunction } from "react-router";

import { pickDocument, TERMS } from "@/content";
import { publicPageMeta } from "@/seo/meta";
import { languageFromPath } from "@/seo/publicPages";
import { LegalDocument } from "@/web/components/LegalDocument";

import { PublicDocumentShell } from "./PublicDocumentShell";

// Conditions d'utilisation : texte prêt (terms-fr.md / terms-en.md), mais page
// non « en ligne » tant que TERMS_PUBLISHED est faux (lib/appConfig.ts) :
// noindex, hors sitemap, sans lien dans le pied de page (seo/publicPages.ts).
export const meta: MetaFunction = ({ location }) =>
  publicPageMeta("terms", languageFromPath(location.pathname));

export default function TermsRoute() {
  const language = languageFromPath(useLocation().pathname);
  const picked = pickDocument(TERMS, language);
  if (!picked) return null;
  return (
    <PublicDocumentShell>
      <LegalDocument doc={picked.doc} contentLanguage={picked.language} pageLanguage={language} />
    </PublicDocumentShell>
  );
}
