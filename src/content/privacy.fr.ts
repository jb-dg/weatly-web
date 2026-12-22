// Politique de confidentialité corrigée, français — source : cook-planner/marketing/site-web/privacy-ecarts.md §3
// (agent marketing). Texte repris à l'identique ; la marque, le domaine et l'e-mail viennent de lib/appConfig.ts.
// Les champs [À COMPLÉTER …] sont des faits que seul l'éditeur peut fournir (docs/demandes-contenu.md) :
// ils s'affichent en surbrillance dans la page, jamais remplacés par une valeur inventée. À faire relire par un juriste.
import {
  APP_ALIAS_DOMAIN,
  APP_DOMAIN,
  APP_NAME,
  SUPPORT_EMAIL,
  TERMS_PUBLISHED,
} from "@/lib/appConfig";

import type { LegalDoc } from "./types";

// Les conditions d'utilisation ne sont citées (et liées) que lorsqu'elles sont publiées.
const termsSentence = TERMS_PUBLISHED
  ? " Elle va avec nos [conditions d'utilisation](/terms)."
  : "";

const privacyFr: LegalDoc = {
  title: "Politique de confidentialité",
  note: `Cette politique existe en français et en anglais. En cas de différence, la version française fait foi.`,
  updated: "22/12/2026",
  numbered: true,
  sections: [
    {
      id: "controller",
      title: `Qui est responsable de tes données`,
      blocks: [
        {
          p: `${APP_NAME} est une application et un site (${APP_DOMAIN} ; ${APP_ALIAS_DOMAIN} redirige vers ${APP_DOMAIN}) édités par Jean-Baptiste DE GENNARO, particulier (non professionnel) et directeur de la publication, ci-après « nous ». Son adresse personnelle n'est pas publiée : il a communiqué son identité à l'hébergeur du site, o2switch (SAS), Chemin des Pardiaux, 63000 Clermont-Ferrand, France, téléphone 04 44 44 60 40 ; le contact se fait par email à ${SUPPORT_EMAIL}. Nous sommes responsables du traitement des données personnelles décrites dans ce document, au sens du Règlement général sur la protection des données (RGPD).`,
        },
        {
          p: `Pour toute question ou demande concernant tes données, écris-nous à ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    {
      id: "scope",
      title: `Ce que couvre cette politique`,
      blocks: [
        {
          p: `Cette politique s'applique à l'application mobile ${APP_NAME} (iOS et Android, identifiant \`com.jbdg.weatly\`) et au site web ${APP_DOMAIN}, qui donnent accès aux mêmes comptes et aux mêmes données.${termsSentence}`,
        },
      ],
    },
    {
      id: "data",
      title: `Les données que nous collectons`,
      blocks: [
        {
          p: `Nous collectons uniquement ce qui est nécessaire au fonctionnement de ${APP_NAME} :`,
        },
        {
          ul: [
            `**Compte** : ton adresse email, ton mot de passe (conservé sous une forme que nous ne pouvons pas lire) et un identifiant unique créé avec le compte.`,
            `**Profil** : un pseudo, que tu choisis ; tant que tu n'en as pas choisi, ${APP_NAME} en crée un à partir de la partie de ton email avant le « @ ». Une photo de profil, facultative. Une copie de ton adresse email est aussi gardée dans ton profil. Les membres de ton foyer voient ton pseudo et ta photo.`,
            `**Connexion avec Google ou Apple** : si tu choisis cette méthode, le service d'authentification (Supabase Auth) conserve ce que le fournisseur transmet. Pour Google : ton adresse email, ton nom, ta photo de profil (un lien fourni par Google), l'identifiant de ton compte chez Google et des indicateurs de vérification de l'adresse email. Pour Apple : selon ce qu'Apple transmet (par exemple une adresse email, qu'Apple peut masquer par un relais privé, et un nom). Nous ne recevons ni ne stockons ton mot de passe Google ou Apple.`,
            `**Ce que tu crées** : tes recettes (titre, ingrédients, étapes, durée, difficulté, nombre de personnes, note, lien source, photos), tes livres de recettes, tes favoris, ton planning (déjeuners, dîners, notes libres) et ta liste de courses.`,
            `**Foyer** : le nom du foyer, son code d'invitation, la liste de ses membres et de leurs rôles, et les adresses email des personnes que tu invites. Une invitation est conservée avec son statut, la date de ta réponse et l'adresse email de la personne invitée, y compris une fois traitée, tant que le foyer existe et que la personne qui l'a envoyée a un compte ; elle est supprimée avec le foyer ou avec le compte de cette personne. Nous ne les purgeons pas automatiquement. Quand tu saisis un code d'invitation, nous enregistrons l'identifiant de ton compte, le nombre de codes refusés et l'heure à laquelle ce décompte a commencé, pour limiter les essais abusifs. Ces informations sont conservées jusqu'à la suppression de ton compte.`,
            `**Import d'une recette par lien** : l'adresse que tu colles est envoyée à une fonction hébergée chez Supabase, qui télécharge la page et la renvoie à ton téléphone. C'est ton téléphone qui lit la page et en tire le texte de la recette. Nous ne gardons que la recette que tu enregistres, avec son adresse d'origine (le lien source). La fonction ne journalise rien et ne stocke ni l'adresse ni la page. Les journaux de la plateforme Supabase gardent en revanche des métadonnées techniques de la requête (heure, statut, en-têtes dont probablement ton adresse IP), sans l'adresse importée ni le contenu de la page, pendant une durée qui dépend de l'offre Supabase, de l'ordre de quelques jours au plus. Le site que tu indiques voit les serveurs de Supabase, pas ton adresse IP. Si la fonction échoue, l'app (le site web n'a pas ce repli) télécharge la page directement depuis ton téléphone : le site voit alors ton adresse IP. Les photos de la page ne sont pas importées.`,
            `**Import d'une recette par texte collé** : le texte est lu sur ton téléphone. Il n'est envoyé à nos serveurs que si tu enregistres la recette.`,
            `**Photos** : celles que tu choisis dans ta photothèque (l'app n'utilise ni la caméra ni le micro) : ta photo de profil et les photos de tes recettes. Elles sont stockées chez Supabase (service de stockage de fichiers, séparé de la base de données) et chacune a une adresse web non listée : toute personne qui connaît cette adresse exacte peut l'ouvrir. Les photos de recettes sont supprimées du stockage avec leur recette (voir les sections 7 et 8).`,
            `**Sur ton appareil** : ta langue, le brouillon d'une recette en cours et ta session de connexion.`,
            `**Mises à jour de l'app** : au démarrage, l'app mobile interroge Expo (u.expo.dev) pour savoir si une mise à jour est disponible. Expo reçoit alors un identifiant aléatoire propre à ton installation de l'app, la plateforme (iOS ou Android), la version d'exécution de l'app, le canal de mise à jour, les identifiants de mise à jour, et ton adresse IP. Après un plantage au démarrage, le message d'erreur (tronqué) peut aussi lui être transmis.`,
          ],
        },
        {
          p: `Nous ne collectons ni ta localisation, ni tes contacts, ni de données de paiement, de santé ou de navigation. L'accès à la caméra et au micro est désactivé dans l'app. Aucun identifiant publicitaire n'est collecté, et aucun outil d'analyse d'audience, de publicité ou de suivi des plantages n'est intégré à ${APP_NAME}, ni dans l'app ni sur le site. L'app n'envoie pas de notifications push. Le site héberge lui-même ses polices : ton navigateur ne contacte aucun service de polices tiers.`,
        },
      ],
    },
    {
      id: "purposes",
      title: `Pourquoi nous utilisons ces données`,
      blocks: [
        {
          ul: [
            `Créer et sécuriser ton compte, et te permettre de te connecter.`,
            `Faire fonctionner le planning, les livres de recettes et la liste de courses, y compris leur partage entre les membres d'un même foyer.`,
            `Lire la page d'une recette quand tu l'importes par lien.`,
            `Personnaliser ton profil (pseudo, photo).`,
            `T'envoyer les emails strictement nécessaires : confirmation de compte et réinitialisation du mot de passe. ${APP_NAME} n'envoie pas d'email pour les invitations à un foyer.`,
            `Garder l'app à jour et assurer la sécurité du service.`,
          ],
        },
        {
          p: `Ces traitements reposent sur l'exécution du contrat qui nous lie à toi quand tu utilises ${APP_NAME} (l'accès au service), et sur notre intérêt légitime à assurer la sécurité de l'application. Nous ne faisons aucun profilage ni décision automatisée te concernant, et nous ne vendons ni ne louons tes données.`,
        },
      ],
    },
    {
      id: "processors",
      title: `Avec qui nous partageons tes données`,
      blocks: [
        {
          p: `${APP_NAME} s'appuie sur des prestataires techniques qui traitent tes données pour notre compte, uniquement pour faire fonctionner le service :`,
        },
        {
          ul: [
            `**Supabase** : base de données, authentification, stockage des photos et fonctions (import d'une recette par lien, suppression de compte, suppression des photos de recettes). Les échanges avec Supabase sont chiffrés (HTTPS/TLS).`,
            `**O2switch** (société par actions simplifiée, Chemin des Pardiaux, 63000 Clermont-Ferrand, France) : hébergement du site ${APP_DOMAIN}, et envoi des emails de confirmation et de réinitialisation du mot de passe depuis noreply@${APP_DOMAIN}. Pour l'envoi, O2switch voit l'adresse du destinataire et le contenu de l'email.`,
            `**Expo** : mises à jour de l'app mobile (voir la section 3).`,
            `**Google et Apple** : seulement si tu utilises « Continuer avec Google » ou « Continuer avec Apple ». Ils agissent alors comme fournisseurs d'identité, selon leurs propres règles de confidentialité.`,
          ],
        },
        {
          p: `Les membres de ton foyer voient ton pseudo, ta photo et ce que tu partages avec le foyer. Quand tu importes une recette par lien, le site que tu indiques reçoit une requête de nos serveurs (voir la section 3).`,
        },
        {
          p: `Nous ne partageons tes données avec aucun autre tiers, et notamment aucune régie publicitaire. Supabase agit comme sous-traitant au sens de l'article 28 du RGPD pour l'hébergement de la base de données, en région UE (Stockholm, Suède : AWS eu-north-1), et son accord de traitement de données (DPA), intégré à ses conditions d'utilisation, encadre ce traitement.`,
        },
      ],
    },
    {
      id: "hosting",
      title: `Où sont hébergées tes données`,
      blocks: [
        {
          p: `Ta base de données et tes photos sont hébergées chez Supabase, dans la région AWS eu-north-1 (Stockholm, Suède), dans l'Union européenne. Le site ${APP_DOMAIN} est hébergé chez O2switch, société dont le siège et les serveurs sont en France. Les emails d'authentification passent aussi par les serveurs d'O2switch.`,
        },
        {
          p: `Certains prestataires (Expo, Google, Apple et Supabase en tant que société) peuvent traiter ou transférer des données hors de l'Union européenne : Supabase transfère certaines données vers Singapour et les États-Unis ; Expo et Google sont établis aux États-Unis. Ces transferts reposent sur des garanties telles que des clauses contractuelles types ou le cadre de protection des données UE-États-Unis. Si cela change, cette politique sera mise à jour.`,
        },
      ],
    },
    {
      id: "retention",
      title: `Combien de temps nous conservons tes données`,
      blocks: [
        {
          p: `Tes données sont conservées tant que ton compte existe. Si tu effaces tes données ou supprimes ton compte (voir la section suivante), tes données personnelles sont supprimées tout de suite, y compris les photos de tes recettes. Trois précisions :`,
        },
        {
          ul: [
            `Ce que tu as ajouté dans un foyer avec d'autres membres reste disponible pour eux.`,
            `À ce jour, nous ne faisons aucune sauvegarde planifiée de la base de données. Si cela change, cette politique sera mise à jour.`,
            {
              text: `**Les photos de tes recettes** sont stockées dans le stockage de fichiers de Supabase, chacune avec une adresse web non listée. Elles sont supprimées du stockage :`,
              ul: [
                `quand tu supprimes la recette ;`,
                `quand tu supprimes ton compte ;`,
                `quand tu utilises « Effacer toutes mes données ».`,
                `*Une exception :* une photo encore utilisée par une autre recette n'est pas supprimée tant que cette recette existe. C'est le cas des photos de recettes gardées pour les autres membres de ton foyer : elles sont supprimées avec ces recettes. Si une photo de recette te semble subsister malgré tout, écris à ${SUPPORT_EMAIL} depuis l'adresse de ton compte : nous la supprimons dans un délai de 30 jours et nous te confirmons par email.`,
              ],
            },
          ],
        },
      ],
    },
    {
      id: "deletion",
      title: `Suppression de tes données et de ton compte`,
      blocks: [
        {
          p: `Tu gardes la main sur tes données, dans l'app (**Profil → Paramètres → Zone sensible**) comme sur le site (**Profil → Paramètres → Zone sensible**, mêmes boutons) :`,
        },
        {
          ul: [
            `**« Effacer toutes mes données »** supprime tes recettes et leurs photos, ton planning, ta liste de courses, tes brouillons et ta photo de profil, et te retire de ton foyer. Ton compte reste actif : ton adresse email et ton pseudo sont conservés.`,
            `**« Supprimer mon compte »** supprime ton compte, ton profil (pseudo, email, photo), tes recettes avec leurs photos et tes autres données personnelles. C'est irréversible.`,
          ],
        },
        {
          p: `Dans les deux cas, tu quittes ton foyer : ce que tu y as ajouté reste disponible pour les autres membres, et si tu en étais l'admin, le rôle passe à un autre membre. Le foyer n'est supprimé que si tu y es seul.`,
        },
        {
          p: `**Photos de recettes :** elles sont supprimées avec leurs recettes. Seules restent celles de recettes gardées pour les autres membres de ton foyer, jusqu'à la suppression de ces recettes (voir la section 7).`,
        },
        {
          p: `Tu peux aussi demander la suppression de ton compte par email à ${SUPPORT_EMAIL}, sans installer l'app.`,
        },
        {
          p: `Si ton compte est lié à Apple, l'app iPhone et iPad te demande de t'identifier auprès d'Apple au moment de la suppression : nous transmettons à Apple le code à usage unique qu'il nous remet, pour retirer l'accès de Weatly à ton compte Apple. Nous ne conservons ni ce code ni les jetons d'Apple. Depuis le site ou l'app Android, tu peux retirer cet accès dans les réglages de ton compte Apple.`,
        },
      ],
    },
    {
      id: "rights",
      title: `Tes droits`,
      blocks: [
        {
          p: `Conformément au RGPD, tu disposes d'un droit d'accès, de rectification, d'effacement, de limitation, de portabilité et d'opposition sur tes données personnelles. Dans l'app, tu peux modifier ton pseudo et ta photo, effacer tes données et supprimer ton compte. Pour le reste (recevoir une copie de tes données, limitation, opposition, portabilité), écris-nous à ${SUPPORT_EMAIL}. Nous répondons dans un délai maximal d'un mois.`,
        },
        {
          p: `Si tu estimes que tes droits ne sont pas respectés, tu peux introduire une réclamation auprès de la CNIL (www.cnil.fr).`,
        },
      ],
    },
    {
      id: "minors",
      title: `Utilisation par des mineurs`,
      blocks: [
        {
          p: `${APP_NAME} n'est pas destinée aux enfants de moins de 15 ans. Nous ne collectons pas sciemment de données auprès de mineurs de cet âge sans le consentement d'un parent ou tuteur légal.`,
        },
      ],
    },
    {
      id: "cookies",
      title: `Cookies et stockage local`,
      blocks: [
        {
          p: `Le site ${APP_DOMAIN} utilise uniquement le stockage local nécessaire au service, en particulier pour garder ta session de connexion. L'app garde sur ton appareil ta session, ta langue et le brouillon d'une recette en cours. Nous n'utilisons aucun cookie de mesure d'audience ni de publicité, et aucun traceur tiers. Les polices du site sont servies par le site lui-même : aucun appel à un service de polices tiers, donc aucune donnée transmise à un tiers pour cela.`,
        },
      ],
    },
    {
      id: "changes",
      title: `Modifications de cette politique`,
      blocks: [
        {
          p: `Nous pouvons mettre à jour cette politique, par exemple si l'app évolue ou si la réglementation change. La date de dernière mise à jour est en haut de cette page. En cas de changement important, nous te le dirons avant son entrée en vigueur, par email à l'adresse de ton compte et par un avis sur le site.`,
        },
      ],
    },
    {
      id: "contact",
      title: `Nous contacter`,
      blocks: [
        {
          p: `Pour toute question sur cette politique ou sur tes données personnelles : ${SUPPORT_EMAIL}.`,
        },
      ],
    },
  ],
};

export default privacyFr;
