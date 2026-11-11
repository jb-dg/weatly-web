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
        description: "Import your recipes from a link or pasted text, with photos and steps.",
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

  // TODO(contenu)
  auth: {
    backHome: "Back to home",
    heroTitle: "Your family's next big meal starts here.",
    heroText: "Find your kitchen on all your devices.",
    tag: "Welcome!",
    securityNote: "Safe as a family recipe",
    // TODO(contenu) : texte web provisoire (docs/demandes-contenu.md §10).
    signUpSentNote: "Click the link in the email to confirm your account.",
    // TODO(contenu) : texte web provisoire (docs/demandes-contenu.md §10).
    forgotSentNote: "The link takes you to choosing your new password.",
    // TODO(contenu) : texte web provisoire (docs/demandes-contenu.md §10).
    linkExpired: "This link has expired or was already used. Log in, or ask for a new link.",
  },

  // TODO(contenu)
  nav: {
    mainLabel: "Main navigation",
    kitchen: "{{name}}'s Kitchen",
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
  },

  household: {
    // TODO(contenu)
    activeKicker: "Active household",
    // VALIDÉ
    copyInvite: "Copy invite",
    inviteCopied: "Invite copied",
  },

  // TODO(contenu)
  profile: {
    householdKicker: "Household",
    joinHousehold: "Join a household",
    joinHelper: "With a code or an invite",
    manageHelper: "Invite, view or remove someone",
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
  },

  // TODO(contenu)
  shopping: {
    // TODO(contenu): accessible name of the aisle chips group in the add bar
    // (the app has no label). Provisional, to validate (docs/demandes-contenu.md §14).
    categoryAria: "Aisle",
  },
};

export default en;
