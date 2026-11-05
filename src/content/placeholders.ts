// Garde-fou des champs « [À COMPLÉTER : …] » / « [TO COMPLETE: …] » : des faits
// (éditeur, SIRET, adresse, médiateur, durées…) que seul l'éditeur peut fournir.
// Ils restent visibles dans le contenu source ; ce module sert aux tests pour
// bloquer la publication d'un document qui en contient encore.

const PLACEHOLDER = /\[(?:À COMPLÉTER|TO COMPLETE)[^\]]*\]/g;

/** Toutes les chaînes d'un document (titre, note, date, sections, FAQ). */
const strings = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
};

/** Les champs à compléter encore présents dans un document, dans l'ordre. */
export const findPlaceholders = (doc: unknown): string[] =>
  strings(doc).flatMap((text) => text.match(PLACEHOLDER) ?? []);

/**
 * Erreurs qui empêchent de publier les conditions d'utilisation : un document
 * manquant dans une langue, ou un champ encore à compléter. Vide : publiable.
 */
export const termsPublicationErrors = (
  documents: Partial<Record<"fr" | "en", unknown>>,
): string[] => {
  const errors: string[] = [];
  for (const language of ["fr", "en"] as const) {
    const doc = documents[language];
    if (!doc) {
      errors.push(`conditions d'utilisation (${language}) : contenu manquant`);
      continue;
    }
    for (const placeholder of findPlaceholders(doc)) errors.push(`${language} : ${placeholder}`);
  }
  return errors;
};
