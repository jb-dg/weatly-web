// Structure des documents publics (site-web-plan.md §1, agent marketing) :
// les textes vivent dans des objets typés, un fichier par document et par
// langue, rendus par un seul composant (web/components/LegalDocument.tsx).
export type Lang = "fr" | "en";

// Mini-balisage dans les chaînes : **gras**, *italique*, `code`, [texte](url).
// Les champs « [À COMPLÉTER : …] » / « [TO COMPLETE: …] » sont rendus en
// surbrillance. Rendu par renderInline() (pas de dangerouslySetInnerHTML).
export type Inline = string;
// Un élément de liste peut porter une sous-liste (politique, section 7).
export type ListItem = Inline | { text: Inline; ul: Inline[] };
export type Block = { p: Inline } | { ul: ListItem[] };

export type Section = {
  id: string; // ancre : /support#delete-account
  title: string; // sans numéro
  blocks: Block[];
};

export type LegalDoc = {
  title: string;
  note?: Inline; // ex. « version qui fait foi » sous le titre
  updated: string; // texte affiché après « Dernière mise à jour : »
  intro?: Block[];
  numbered: boolean; // privacy et terms : true ; support : false
  sections: Section[];
};

export type FaqItem = { id: string; q: string; a: Block[] };
export type SupportDoc = Omit<LegalDoc, "sections"> & {
  contact: Section;
  faqTitle: string;
  faq: FaqItem[];
};
