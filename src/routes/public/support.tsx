import { useLocation, type MetaFunction } from "react-router";

import { pickDocument, SUPPORT } from "@/content";
import { publicPageMeta } from "@/seo/meta";
import { languageFromPath } from "@/seo/publicPages";
import { SupportDocument } from "@/web/components/LegalDocument";

import { PublicDocumentShell } from "./PublicDocumentShell";

export const meta: MetaFunction = ({ location }) =>
  publicPageMeta("support", languageFromPath(location.pathname));

export default function SupportRoute() {
  const language = languageFromPath(useLocation().pathname);
  const picked = pickDocument(SUPPORT, language);
  if (!picked) return null;
  return (
    <PublicDocumentShell>
      <SupportDocument doc={picked.doc} contentLanguage={picked.language} pageLanguage={language} />
    </PublicDocumentShell>
  );
}
