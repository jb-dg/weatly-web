// Contenus des pages publiques par langue (lot 3), repris des textes validés par
// l'agent marketing (cook-planner/marketing/site-web/). Une langue absente : la
// page affiche le français (lang="fr" sur le contenu) et n'est pas indexée (voir
// seo/publicPages.ts, contentLanguages).
import type { AppLanguage } from "@/lib/i18n/language";

import privacyEn from "./privacy.en";
import privacyFr from "./privacy.fr";
import supportEn from "./support.en";
import supportFr from "./support.fr";
import termsEn from "./terms.en";
import termsFr from "./terms.fr";
import type { LegalDoc, SupportDoc } from "./types";

type ByLanguage<T> = Partial<Record<AppLanguage, T>>;

export const PRIVACY: ByLanguage<LegalDoc> = { fr: privacyFr, en: privacyEn };
export const SUPPORT: ByLanguage<SupportDoc> = { fr: supportFr, en: supportEn };
// Conditions d'utilisation : prêtes, mais listées seulement si TERMS_PUBLISHED
// (lib/appConfig.ts), voir seo/publicPages.ts.
export const TERMS: ByLanguage<LegalDoc> = { fr: termsFr, en: termsEn };

/** Document dans la langue demandée, sinon en français, avec la langue réelle du contenu. */
export const pickDocument = <T,>(
  documents: ByLanguage<T>,
  language: AppLanguage,
): { doc: T; language: AppLanguage } | null => {
  const exact = documents[language];
  if (exact) return { doc: exact, language };
  if (documents.fr) return { doc: documents.fr, language: "fr" };
  return null;
};
