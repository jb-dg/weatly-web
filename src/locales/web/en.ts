// English for the « web » namespace: same keys as ./fr.ts (checked by tests).
// Same status per block as in fr.ts: VALIDÉ = text from marketing;
// TODO(contenu) = provisional translation awaiting marketing (docs/demandes-contenu.md §6).
// Glossary: marketing/glossaire-en.md (Household, Cookbook, Planner). No French
// typography here (no non-breaking space before : ! ?, no « »).
import type fr from "./fr";

const en: typeof fr = {
  // VALIDÉ (site-web-plan.md §1)
  public: {
    kicker: "{{appName}}",
    back: "← Back to {{appName}}",
    updated: "Last updated:",
    footerPrivacy: "Privacy",
    footerTerms: "Terms",
    footerHelp: "Help and contact",
    switchTo: "Français",
    footerLabel: "Secondary links",
  },

  // TODO(contenu)
  seo: {
    landingTitle: "{{appName}} · The meal planner you run together",
    landingDescription:
      "Your own recipes, a weekly planner and a shared shopping list, for families and roommates.",
    privacyDescription: "How {{appName}} collects, uses and protects your personal data.",
    supportDescription: "Frequently asked questions and how to contact the {{appName}} team.",
    termsDescription: "{{appName}} terms of use.",
    pageTitle: "{{page}} · {{appName}}",
  },

  // TODO(contenu)
  landing: {
    note: "What are we eating this week?",
    title: "The meal planner you run together.",
    intro:
      "Your own recipes, a weekly planner and a shopping list, shared with your household, whether roommates or family.",
    householdStripLabel: "Shared household",
    householdStrip: "Shared with your whole household.",
    tag: "Discover",
    whyTitle: "Why {{appName}}?",
    whyText: "Made for real household life, free and with no imposed catalog.",
    features: {
      household: {
        title: "One household, one planner",
        description:
          // RESTORED in lot 6 (marketing to validate): ", in real time".
          "Family or roommates: everyone sees and edits the same weekly menu, in real time.",
      },
      recipes: {
        title: "Your recipes, not an imposed catalog",
        description: "Import a recipe from a link or pasted text, then add your own photos.",
      },
      shopping: {
        title: "A shared shopping list",
        description: "Generated from the planner, with duplicate ingredients merged automatically.",
      },
      sync: {
        // RESTORED in lot 8 (marketing to validate): the web shopping list is real time.
        title: "Synced live",
        description: "An item checked off by one household member shows up instantly for the others.",
      },
    },
    ctaSignUp: "Create my free account",
  },

  // VALIDÉ (docs/demandes-contenu.md §20.2, §20.3)
  auth: {
    backHome: "Back to home",
    heroTitle: "Your household's next great meal starts here.",
    heroText: "Your kitchen, on all your devices.",
    tag: "Welcome!",
    securityNote: "Safe as a family recipe",
    signUpSentNote: "Click the link in the email to confirm your account. It expires after 1 hour.",
    forgotSentNote: "The link lets you choose a new password. It expires after 1 hour.",
    linkExpired: "This link has expired or was already used. Log in, or ask for a new link.",
    socialFailed: "Logging in with Google or Apple didn't work. Try again, or log in with your email.",
  },

  // TODO(contenu)
  nav: {
    mainLabel: "Main navigation",
    kitchen: "{{name}}",
  },
  notFound: {
    title: "Page not found",
    text: "This page doesn't exist or has moved.",
    backHome: "Back to home",
  },
  common: {
    confirm: "Confirm",
  },

  // TODO(contenu)
  home: {
    notebookKicker: "Notebook",
  },

  planner: {
    // TODO(contenu) : nom accessible du choix vue jour / vue semaine (docs/demandes-contenu.md §11).
    viewAria: "Planner view",
    // VALIDÉ
    membersAria: "Household members",
    // VALIDÉ (marketing, 21/12/2026).
    panelHint: "Pick a slot, or drag a recipe onto the planner.",
    addToShopping: "Add ingredients to the shopping list",
    move: "Move",
    moveHelper: "To another day or meal",
    moveTitle: "Move “{{title}}”",
    moveHint: "If the slot is taken, the two meals swap places.",
  },

  // TODO(contenu)
  settings: {
    languageSystem: "Browser",
    languageSystemCaption: "Follows your browser's language ({{language}}).",
  },

  recipes: {
    // TODO(contenu) : noms accessibles du lot 7 (docs/demandes-contenu.md §13).
    // L'app n'a pas ces clés (champ emoji sans libellé, boutons Privé / Partagé et
    // filtres sans nom de groupe).
    bookEmojiLabel: "Cookbook emoji",
    visibilityAria: "Cookbook visibility",
    filtersAria: "Recipe filters",
    // VALIDÉ (§20.3)
    emptyFirst: 'Add your first recipe with "New recipe", at the top of the page.',
  },

  // TODO(contenu)
  shopping: {
    // TODO(contenu): accessible name of the aisle chips group in the add bar
    // (the app has no label). Provisional, to validate (docs/demandes-contenu.md §14).
    categoryAria: "Aisle",
  },
};

export default en;
