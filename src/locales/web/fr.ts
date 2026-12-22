// Namespace « web » : textes propres au site, absents de cook-planner/locales.
// Ne jamais y recopier une clé de l'app (elles viennent de src/locales/app,
// synchronisées par scripts/sync-locales.mjs).
//
// Statut de chaque bloc :
// - VALIDÉ : texte fourni par l'agent marketing (cook-planner/marketing/site-web/).
// - TODO(contenu) : texte provisoire (repris de l'ancien site en dur ou écrit
//   pour ce lot), en attente de validation : voir docs/demandes-contenu.md §6.
// Mêmes clés en anglais (src/locales/web/en.ts, vérifié par les tests).
// Typographie de l'app : espace insécable ( ) avant : ; ! ? en français.

const fr = {
  // VALIDÉ (site-web-plan.md §1) : chaînes d'interface des pages publiques.
  public: {
    kicker: "{{appName}}",
    back: "← Retour à {{appName}}",
    updated: "Dernière mise à jour :",
    footerPrivacy: "Confidentialité",
    footerTerms: "Conditions",
    footerHelp: "Aide et contact",
    switchTo: "English",
    footerLabel: "Liens secondaires",
  },

  // TODO(contenu) : titres et descriptions des pages publiques (balises <title>,
  // description, Open Graph). Aucun texte validé n'existe.
  seo: {
    landingTitle: "{{appName}} · Le planning de repas qu'on organise à plusieurs",
    landingDescription:
      "Recettes perso, planning hebdomadaire et liste de courses partagés, en famille ou en colocation.",
    privacyDescription:
      "Comment {{appName}} collecte, utilise et protège tes données personnelles.",
    supportDescription:
      "Questions fréquentes et contact de l'équipe {{appName}}.",
    termsDescription: "Conditions d'utilisation de {{appName}}.",
    pageTitle: "{{page}} · {{appName}}",
  },

  // TODO(contenu) : page d'accueil publique, textes repris de l'ancien
  // LandingPage.tsx. Décision du 26/10/2026 : pas de promesse de « temps réel »
  // tant que le web ne l'a pas ; formulations adoucies, à valider par marketing
  // (docs/demandes-contenu.md §7). Lot 6 : le planning est en temps réel sur le
  // web, donc « en temps réel » est rétabli pour le menu de la semaine
  // (features.household.description). Lot 8 : la liste de courses l'est aussi,
  // donc features.sync est rétabli (« Synchronisé en direct »). intro,
  // householdStrip et auth.heroText restent adoucis : ils parlent aussi des
  // recettes, qui ne se mettent pas à jour en direct (ni sur le web ni dans
  // l'app) — voir §15 du même document.
  landing: {
    note: "On mange quoi cette semaine ?",
    title: "Le planning de repas qu'on organise à plusieurs.",
    intro:
      "Recettes perso, planning hebdomadaire et liste de courses partagés avec ton foyer, en famille ou en coloc.",
    householdStripLabel: "Foyer partagé",
    householdStrip: "Partagé avec tout ton foyer.",
    tag: "Découvrir",
    whyTitle: "Pourquoi {{appName}} ?",
    whyText: "Pensée pour la vraie vie de foyer, gratuite et sans catalogue imposé.",
    features: {
      household: {
        title: "Un foyer, un seul planning",
        description:
          "Famille ou colocation : chacun voit et modifie le même menu de la semaine.",
      },
      recipes: {
        title: "Tes recettes, pas un catalogue imposé",
        description: "Importe une recette depuis un lien ou un texte collé, puis complète-la avec tes photos.",
      },
      shopping: {
        title: "Une liste de courses partagée",
        description:
          "Générée depuis le planning, avec fusion automatique des ingrédients en double.",
      },
      sync: {
        // RÉTABLI au lot 8 (marketing à valider) : la liste de courses web est en temps réel.
        title: "Synchronisé en direct",
        description: "Un article coché par un membre du foyer l'est aussitôt pour les autres.",
      },
    },
    ctaSignUp: "Créer mon compte gratuitement",
  },

  // VALIDÉ (docs/demandes-contenu.md §20.2 et §20.3) : écran de connexion web.
  auth: {
    backHome: "Retour à l'accueil",
    heroTitle: "Le prochain bon repas de ton foyer commence ici.",
    heroText: "Retrouve ta cuisine sur tous tes appareils.",
    tag: "Bienvenue !",
    securityNote: "Sécurisé comme une recette de famille",
    signUpSentNote: "Clique sur le lien dans l'email pour confirmer ton compte. Il expire au bout d'1 heure.",
    forgotSentNote: "Le lien te permet de choisir un nouveau mot de passe. Il expire au bout d'1 heure.",
    linkExpired: "Ce lien a expiré ou a déjà été utilisé. Connecte-toi, ou demande un nouveau lien.",
    socialFailed: "La connexion avec Google ou Apple n'a pas abouti. Réessaie, ou connecte-toi avec ton email.",
  },

  // TODO(contenu) : textes du socle web (navigation, 404, confirmation).
  nav: {
    mainLabel: "Navigation principale",
    // VALIDÉ (§20.3) : la puce de l'en-tête affiche le pseudo seul.
    kitchen: "{{name}}",
  },
  notFound: {
    title: "Page introuvable",
    text: "Cette page n'existe pas ou a été déplacée.",
    backHome: "Retour à l'accueil",
  },
  common: {
    confirm: "Confirmer",
  },

  // TODO(contenu) : accueil connecté (repris de l'ancien HomePage.tsx).
  home: {
    notebookKicker: "Carnet",
  },

  planner: {
    // TODO(contenu) : nom accessible du choix vue jour / vue semaine (docs/demandes-contenu.md §11).
    viewAria: "Affichage du planning",
    // VALIDÉ (reponses-demandes-contenu.md, demande 4 bis, clé proposée
    // planner:web.membersAria).
    membersAria: "Membres du foyer",
    // VALIDÉ (marketing, 21/12/2026).
    panelHint: "Choisis un créneau, ou glisse une recette sur le planning.",
    addToShopping: "Ajouter les ingrédients aux courses",
    move: "Déplacer",
    moveHelper: "Vers un autre jour ou un autre repas",
    moveTitle: "Déplacer « {{title}} »",
    moveHint: "Si le créneau est pris, les deux repas sont échangés.",
  },

  // TODO(contenu) : sélecteur de langue du web. L'app dit « Téléphone » /
  // « Suit la langue de ton téléphone » (profile:settings.language.*) : sur le
  // web, c'est la langue du navigateur.
  settings: {
    languageSystem: "Navigateur",
    languageSystemCaption: "Suit la langue de ton navigateur ({{language}}).",
  },

  recipes: {
    // TODO(contenu) : noms accessibles du lot 7 (docs/demandes-contenu.md §13).
    // L'app n'a pas ces clés (champ emoji sans libellé, boutons Privé / Partagé et
    // filtres sans nom de groupe).
    bookEmojiLabel: "Emoji du livre",
    visibilityAria: "Visibilité du livre",
    filtersAria: "Filtres des recettes",
    // VALIDÉ (§20.3) : remplace recipes:list.emptyFirst, qui parle du bouton + de l'app.
    emptyFirst: "Ajoute ta première recette avec « Nouvelle recette », en haut de la page.",
  },

  // TODO(contenu) : courses (lot 8), voir docs/demandes-contenu.md §14.
  shopping: {
    // TODO(contenu) : nom accessible du groupe de puces « rayon » de la barre d'ajout
    // (l'app n'a pas de libellé). Provisoire, à valider (docs/demandes-contenu.md §14).
    categoryAria: "Rayon",
  },
};

export default fr;
