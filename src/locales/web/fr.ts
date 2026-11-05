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
  // seulement (features.household.description). Les recettes et la liste de
  // courses ne le sont pas encore sur le web : intro, householdStrip et
  // features.sync restent adoucis (voir §12 du même document).
  landing: {
    note: "On mange quoi cette semaine ?",
    title: "Le planning de repas qu'on organise à plusieurs.",
    intro:
      "Recettes perso, planning hebdomadaire et liste de courses partagés avec ton foyer, entre coloc ou en famille.",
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
        title: "Vos recettes, pas un catalogue imposé",
        description: "Importez vos recettes depuis un lien ou un texte collé, avec photos et étapes.",
      },
      shopping: {
        title: "Une liste de courses partagée",
        description:
          "Générée depuis le planning, avec fusion automatique des ingrédients en double.",
      },
      sync: {
        title: "Toujours à jour",
        description: "Ta liste de courses est partagée avec ton foyer : chacun retrouve la même, à jour.",
      },
    },
    ctaSignUp: "Créer mon compte gratuitement",
  },

  // TODO(contenu) : écran de connexion web (repris de l'ancien AuthPage.tsx),
  // jusqu'au lot 5 (authentification alignée sur l'app).
  auth: {
    backHome: "Retour à l'accueil",
    heroTitle: "Le prochain grand repas de ta famille commence ici.",
    heroText: "Retrouve ta cuisine sur tous tes appareils.",
    tag: "Bienvenue !",
    securityNote: "Sécurisé comme une recette de famille",
    // TODO(contenu) : texte web provisoire (docs/demandes-contenu.md §10).
    signUpSentNote: "Clique sur le lien dans l'email pour confirmer ton compte.",
    // TODO(contenu) : texte web provisoire (docs/demandes-contenu.md §10).
    forgotSentNote: "Le lien t'amène sur le choix de ton nouveau mot de passe.",
    // TODO(contenu) : texte web provisoire (docs/demandes-contenu.md §10).
    linkExpired: "Ce lien a expiré ou a déjà été utilisé. Reconnecte-toi, ou demande un nouveau lien.",
  },

  // TODO(contenu) : textes du socle web (navigation, 404, confirmation).
  nav: {
    mainLabel: "Navigation principale",
    // TODO(contenu) : « Cuisine de {{name}} » remplace l'ancien « {{name}}'s
    // Kitchen » anglais (docs/demandes-contenu.md §7), à faire valider.
    kitchen: "Cuisine de {{name}}",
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
  },

  household: {
    // TODO(contenu) : repris de l'ancien HouseholdPanel.tsx.
    activeKicker: "Foyer actif",
    // VALIDÉ (reponses-demandes-contenu.md, demande 2) : à remplacer par
    // profile:householdScreen.inviteSheet.copy / .copied dès que ces clés
    // existent dans cook-planner/locales.
    copyInvite: "Copier l'invitation",
    inviteCopied: "Invitation copiée",
  },

  // TODO(contenu) : profil web (repris de l'ancien ProfilePage/index.tsx).
  profile: {
    householdKicker: "Foyer",
    joinHousehold: "Rejoindre un foyer",
    joinHelper: "Avec un code ou une invitation",
    manageHelper: "Inviter, consulter ou retirer quelqu'un",
  },

  // TODO(contenu) : sélecteur de langue du web. L'app dit « Téléphone » /
  // « Suit la langue de ton téléphone » (profile:settings.language.*) : sur le
  // web, c'est la langue du navigateur.
  settings: {
    languageSystem: "Navigateur",
    languageSystemCaption: "Suit la langue de ton navigateur ({{language}}).",
  },

  recipes: {
    // VALIDÉ (reponses-demandes-contenu.md, demande 3) : à remplacer par
    // recipes:bookScreen.deleteFailed dès que la clé existe dans l'app.
    bookDeleteFailed: "Impossible de supprimer le livre. Réessaie plus tard.",
    // TODO(contenu) : repris des anciens écrans recettes du web.
    thisBook: "ce livre",
    booksKicker: "Carnets",
    booksIntro:
      "Choisis un livre pour afficher ses recettes à droite. Le livre du foyer regroupe tout.",
    systemEyebrow: "Système",
    bookRecipesKicker: "Recettes du livre",
    editBook: "Modifier le livre",
    emptyBookText:
      "Crée une recette pendant que ce livre est sélectionné pour l'ajouter directement ici.",
    deleteBookHint:
      "Supprimer « {{name}} » retire seulement le livre. Les recettes restent dans le livre du foyer.",
    backTo: "Retour à {{book}}",
    preparationKicker: "Préparation",
    detailsTitle: "Détails de la recette",
    editingKicker: "Modification",
    durationPlaceholder: "ex : 40 min",
    servingsPlaceholder: "Pers.",
    reviewKicker: "Révision et validation",
    rerunAnalysis: "Relancer l'analyse",
    toComplete: "À compléter : {{field}}",
  },

  // TODO(contenu) : repris de l'ancien ShoppingListPage.
  shopping: {
    kicker: "Marché",
    toMeasure: "À doser",
    noMatchingRecipes: "Aucune recette du planning ne correspond à tes recettes.",
  },
};

export default fr;
