// Aide et contact, français — source validée par l'agent marketing :
// cook-planner/marketing/site-web/support-faq-fr.md (partie « CONTENU À PUBLIER »).
// Texte repris à l'identique ; la marque, le domaine et l'e-mail viennent de lib/appConfig.ts.
// Les champs [À COMPLÉTER …] sont des demandes de contenu (docs/demandes-contenu.md), jamais inventés.
import { APP_ALIAS_DOMAIN, APP_DOMAIN, APP_NAME, SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/appConfig";

import type { SupportDoc } from "./types";

const contact = `[${SUPPORT_EMAIL}](${SUPPORT_MAILTO})`;

const supportFr: SupportDoc = {
  title: "Aide et contact",
  updated: `[À COMPLÉTER : date de publication]`,
  numbered: false,
  contact: {
    id: "contact",
    title: "Nous contacter",
    blocks: [
      { p: `Une question, un bug, une idée ? Écris-nous à ${contact}. Dis-nous si tu utilises l'app (iPhone, iPad ou Android) ou le site ${APP_DOMAIN}, et donne-nous l'email de ton compte : ça nous aide à te répondre vite.` },
    ],
  },
  faqTitle: "Questions fréquentes",
  faq: [
    {
      id: "household",
      q: `Comment créer ou rejoindre un foyer ?`,
      a: [
        { p: `Dans l'app, ouvre l'onglet **Profil**, puis **Mon foyer**. Tu peux y **créer un foyer**, ou en rejoindre un avec **« J'ai un code »** : c'est le code d'invitation que l'admin du foyer t'a donné. Si quelqu'un t'a invité avec ton adresse email, son invitation apparaît au même endroit : touche **Accepter**.` },
        { p: `Un compte appartient à un seul foyer à la fois. En rejoignant un foyer, l'app te demande si tu veux y ajouter les recettes, livres, courses et plannings que tu avais déjà créés. Si tu dis non, ils restent privés.` },
      ],
    },
    {
      id: "invite",
      q: `Comment inviter les autres membres de mon foyer ?`,
      a: [
        { p: `Seul l'admin du foyer (la personne qui l'a créé, ou qui a reçu le rôle) peut inviter. Dans **Profil → Mon foyer**, touche **Inviter un membre**, puis choisis :` },
        {
          ul: [
            `**Partager le code** : envoie le code d'invitation par SMS, WhatsApp, etc. La personne l'entre dans Profil → Mon foyer → « J'ai un code ».`,
            `**Inviter par email** : l'invitation est enregistrée pour cette adresse. Aucun email n'est envoyé : elle apparaît dans l'app de la personne quand elle se connecte avec cette adresse, même si elle n'a pas encore de compte. Préviens-la de ton côté.`,
          ],
        },
        { p: `Les membres du foyer partagent le même planning, les mêmes recettes et la même liste de courses. Pour un livre, tu choisis s'il est « Privé » ou « Partagé avec le foyer ».` },
      ],
    },
    {
      id: "import-recipe",
      q: `Comment importer une recette ?`,
      a: [
        { p: `Dans l'onglet **Recettes**, touche le bouton **+** (« Ajouter une recette »), puis choisis une source :` },
        {
          ul: [
            `**Lien web** : colle l'adresse d'une page de recette.`,
            `**Copier-coller** : colle le texte de la recette.`,
            `**Manuel** : tu saisis la recette pas à pas.`,
          ],
        },
        { p: `Avec un lien ou un texte, ${APP_NAME} pré-remplit ce qu'il trouve : titre, ingrédients, étapes, durée, nombre de personnes. Le résultat dépend du site ou du texte, donc vérifie et complète avant d'enregistrer dans le livre de ton choix. Les photos de la page ne sont pas importées : tu peux ajouter les tiennes. Le lien d'origine est gardé dans « Lien source ».` },
      ],
    },
    {
      id: "shopping-list",
      q: `Comment fonctionne la liste de courses partagée ?`,
      a: [
        { p: `Dans l'onglet **Courses**, tu peux remplir la liste de trois façons : ajouter un article à la main, **Depuis une recette** (ses ingrédients), ou **Depuis la semaine** (les ingrédients des repas de ton planning liés à une recette ; les repas notés sans recette n'ont pas d'ingrédients).` },
        { p: `Quand un article existe déjà avec le même nom et la même unité, les quantités s'additionnent au lieu de créer un doublon. Des unités différentes (g et kg, par exemple) restent sur deux lignes : ${APP_NAME} ne convertit pas. Les articles sont rangés par rayon (Fruits & légumes, Frais, Épicerie, Boissons, Surgelés, Autres).` },
        { p: `Dès qu'un membre du foyer coche un article, les autres le voient. « Vider les articles cochés » nettoie la liste.` },
      ],
    },
    {
      id: "no-email",
      q: `Je ne reçois pas l'email de confirmation ou de réinitialisation du mot de passe`,
      a: [
        { p: `Regarde d'abord dans tes spams ou dans l'onglet Promotions. Sur l'écran « Vérifie tes mails », **Renvoyer** envoie un nouveau lien (attends quelques secondes entre deux envois). Ouvre le lien **sur le téléphone où l'app est installée** : il rouvre l'app.` },
        { p: `Si rien n'arrive après quelques minutes, vérifie l'adresse saisie, puis écris-nous à ${contact} avec l'adresse de ton compte.` },
      ],
    },
    {
      id: "delete-account",
      q: `Comment supprimer mes données ou mon compte ?`,
      a: [
        { p: `Dans l'app, ouvre **Profil → Paramètres**, rubrique **Zone sensible** :` },
        {
          ul: [
            `**Effacer toutes mes données** supprime tes recettes, ton planning, ta liste de courses et ta photo de profil, et te retire de ton foyer. Ton compte reste actif.`,
            `**Supprimer mon compte** supprime ton compte, ton profil et tes données personnelles.`,
          ],
        },
        { p: `Dans les deux cas, c'est définitif, après deux confirmations, et tu quittes ton foyer. S'il compte d'autres membres, ce que tu y as ajouté reste disponible pour eux, et si tu en étais l'admin, le rôle passe à un autre membre. Le foyer n'est supprimé que si tu y es seul.` },
        { p: `**Les photos de tes recettes ne sont pas supprimées automatiquement.** Tes recettes disparaissent, mais les fichiers des photos restent stockés. Pour les faire supprimer, écris-nous à ${contact} depuis l'adresse de ton compte, de préférence avant de supprimer ton compte.` },
        { p: `Tu peux aussi nous demander la suppression de ton compte par email. Plus de détails dans la [politique de confidentialité](/privacy).` },
      ],
    },
    {
      id: "free",
      q: `${APP_NAME} est-elle gratuite ?`,
      a: [
        { p: `Oui. ${APP_NAME} est gratuite, et il n'y a pas de catalogue de recettes imposé : ce sont les tiennes et celles de ton foyer.` },
      ],
    },
    {
      id: "devices",
      q: `Sur quels appareils ${APP_NAME} est-elle disponible ?`,
      a: [
        { p: `${APP_NAME} est une app pour iPhone, iPad et Android. Le site ${APP_DOMAIN} donne accès au même compte et aux mêmes données depuis un navigateur, mais avec moins de fonctions que l'app.` },
      ],
    },
    {
      id: "cookbooks",
      q: `Comment fonctionnent les livres de recettes ?`,
      a: [
        { p: `Un livre rassemble des recettes. Dans l'onglet **Recettes**, crée-en un avec **Nouveau livre** et choisis « Privé » ou « Partagé avec le foyer » (sans foyer, un livre reste privé). Tu peux déplacer une recette d'un livre à l'autre, ou ajouter des recettes existantes avec « Ajouter depuis mes recettes ». Supprimer un livre ne supprime pas ses recettes.` },
      ],
    },
    {
      id: "planner",
      q: `Comment planifier mes repas ?`,
      a: [
        { p: `Dans l'onglet **Planning**, chaque jour a un **Déjeuner** et un **Dîner**. Touche « Ajouter un repas », puis choisis une de tes recettes, ou tape simplement le nom du plat pour le garder comme note. Passe de la vue Jour à la vue Semaine, et change de semaine avec les flèches. Tout s'enregistre automatiquement, et les membres de ton foyer voient les changements. Depuis une recette, tu peux aussi la placer avec « Ajouter au planning ».` },
      ],
    },
    {
      id: "leave-household",
      q: `Comment quitter un foyer ?`,
      a: [
        { p: `Dans **Profil → Mon foyer**, touche **Quitter le foyer**. Tu ne partages plus le planning, les recettes ni les courses du foyer. Si tu es l'admin et qu'il y a d'autres membres, tu choisis qui reprend le rôle avant de partir. Si tu es seul, tu peux supprimer le foyer : tes recettes et ton planning restent disponibles pour toi.` },
      ],
    },
    {
      id: "language",
      q: `Comment changer la langue ?`,
      a: [
        { p: `Dans **Profil → Paramètres → Langue**, choisis **Téléphone** (l'app suit la langue de ton téléphone), **Français** ou **English**. Si ton téléphone n'est ni en français ni en anglais, l'app s'affiche en anglais. Ce choix reste sur l'appareil. Tes recettes, notes et noms ne sont jamais traduits.` },
      ],
    },
    {
      id: "social-login",
      q: `Puis-je me connecter avec Apple ou Google ?`,
      a: [
        { p: `Oui : « Continuer avec Apple » (sur iPhone et iPad uniquement) ou « Continuer avec Google », en plus de l'email et du mot de passe.` },
      ],
    },
  ],
};

export default supportFr;
