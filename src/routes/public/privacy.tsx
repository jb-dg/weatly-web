import { useLocation, type MetaFunction } from "react-router";

import { PRIVACY, pickDocument } from "@/content";
import { publicPageMeta } from "@/seo/meta";
import { languageFromPath } from "@/seo/publicPages";
import { LegalDocument } from "@/web/components/LegalDocument";

import { PublicDocumentShell } from "./PublicDocumentShell";

export const meta: MetaFunction = ({ location }) =>
  publicPageMeta("privacy", languageFromPath(location.pathname));

export default function PrivacyRoute() {
  const language = languageFromPath(useLocation().pathname);
  const picked = pickDocument(PRIVACY, language);
  if (!picked) return null;
  return (
    <PublicDocumentShell>
      <LegalDocument doc={picked.doc} contentLanguage={picked.language} pageLanguage={language} />
    </PublicDocumentShell>
  );
}
