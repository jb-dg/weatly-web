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
const termsSentence = TERMS_PUBLISHED ? " Elle va avec nos [conditions d'utilisation](/terms)." : "";

const privacyFr: LegalDoc = {
  title: "Politique de confidentialité",
  note: `Cette politique existe en français et en anglais. En cas de différence, la version [À COMPLÉTER : française ?] fait foi.`,
  updated: "[À COMPLÉTER : date]",
  numbered: true,
  sections: [
    {
      id: "controller",
      title: `Qui est responsable de tes données`,
      blocks: [
        { p: `${APP_NAME} est une application et un site (${APP_DOMAIN} ; ${APP_ALIAS_DOMAIN} redirige vers ${APP_DOMAIN}) édités par [À COMPLÉTER : nom de l'éditeur, statut et adresse — l'ancienne version indiquait « JB-DG, à titre individuel »], ci-après « nous ». Nous sommes responsables du traitement des données personnelles décrites dans ce document, au sens du Règlement général sur la protection des données (RGPD).` },
        { p: `Pour toute question ou demande concernant tes données, écris-nous à ${SUPPORT_EMAIL}.` },
      ],
    },
    {
      id: "scope",
      title: `Ce que couvre cette politique`,
      blocks: [
        { p: `Cette politique s'applique à l'application mobile ${APP_NAME} (iOS et Android, identifiant \`com.jbdg.weatly\`) et au site web ${APP_DOMAIN}, qui donnent accès aux mêmes comptes et aux mêmes données.${termsSentence}` },
      ],
    },
    {
      id: "data",
      title: `Les données que nous collectons`,
      blocks: [
        { p: `Nous collectons uniquement ce qui est nécessaire au fonctionnement de ${APP_NAME} :` },
        {
          ul: [
            `**Compte** : ton adresse email, ton mot de passe (conservé sous une forme que nous ne pouvons pas lire) et un identifiant unique créé avec le compte.`,
            `**Profil** : un pseudo, que tu choisis ; tant que tu n'en as pas choisi, ${APP_NAME} en crée un à partir de la partie de ton email avant le « @ ». Une photo de profil, facultative. Une copie de ton adresse email est aussi gardée dans ton profil. Les membres de ton foyer voient ton pseudo et ta photo.`,
            `**Connexion avec Google ou Apple** : si tu choisis cette méthode, nous recevons ton adresse email et, selon ce que le service transmet, ton nom [À COMPLÉTER : vérifier dans Supabase Auth ce qui est conservé, pour Google et pour Apple]. Nous ne recevons ni ne stockons ton mot de passe Google ou Apple.`,
            `**Ce que tu crées** : tes recettes (titre, ingrédients, étapes, durée, difficulté, nombre de personnes, note, lien source, photos), tes livres de recettes, tes favoris, ton planning (déjeuners, dîners, notes libres) et ta liste de courses.`,
            `**Foyer** : le nom du foyer, son code d'invitation, la liste de ses membres et de leurs rôles, et les adresses email des personnes que tu invites. Une invitation est conservée tant qu'elle n'est pas acceptée, refusée ou annulée [À COMPLÉTER : durée de conservation des invitations déjà traitées].`,
            `**Import d'une recette par lien** : l'adresse que tu colles est envoyée à une fonction hébergée chez Supabase, qui télécharge la page et la renvoie à ton téléphone. C'est ton téléphone qui lit la page et en tire le texte de la recette. Nous ne gardons que la recette que tu enregistres, avec son lien source [À COMPLÉTER : vérifier que les journaux de la fonction ne conservent pas les adresses importées]. Le site que tu indiques reçoit une requête de la part de nos serveurs (ou de ton téléphone, si la fonction n'est pas disponible).`,
            `**Import d'une recette par texte collé** : le texte est lu sur ton téléphone. Il n'est envoyé à nos serveurs que si tu enregistres la recette.`,
            `**Photos** : celles que tu choisis dans ta photothèque (l'app n'utilise ni la caméra ni le micro) : ta photo de profil et les photos de tes recettes. Elles sont stockées chez Supabase (service de stockage de fichiers, séparé de la base de données) et chacune a une adresse web non listée : toute personne qui connaît cette adresse exacte peut l'ouvrir. **Les photos de recettes ne sont pas supprimées automatiquement avec ton compte** (voir les sections 7 et 8).`,
            `**Sur ton appareil** : ta langue, le brouillon d'une recette en cours et ta session de connexion.`,
            `**Mises à jour de l'app** : au démarrage, l'app interroge Expo pour savoir si une mise à jour est disponible, ce qui lui transmet des informations techniques [À COMPLÉTER : préciser lesquelles d'après la documentation d'Expo].`,
          ],
        },
        { p: `Nous ne collectons ni ta localisation, ni tes contacts, ni de données de paiement, de santé ou de navigation. L'accès à la caméra et au micro est désactivé dans l'app. Aucun identifiant publicitaire n'est collecté, et aucun outil d'analyse d'audience ou de publicité tiers n'est intégré à ${APP_NAME} [À COMPLÉTER : à confirmer sur la liste complète des dépendances avant publication].` },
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
        { p: `Ces traitements reposent sur l'exécution du contrat qui nous lie à toi quand tu utilises ${APP_NAME} (l'accès au service), et sur notre intérêt légitime à assurer la sécurité de l'application. Nous ne faisons aucun profilage ni décision automatisée te concernant, et nous ne vendons ni ne louons tes données.` },
      ],
    },
    {
      id: "processors",
      title: `Avec qui nous partageons tes données`,
      blocks: [
        { p: `${APP_NAME} s'appuie sur des prestataires techniques qui traitent tes données pour notre compte, uniquement pour faire fonctionner le service :` },
        {
          ul: [
            `**Supabase** : base de données, authentification, stockage des photos et fonctions (import d'une recette par lien, suppression de compte). Les échanges avec Supabase sont chiffrés (HTTPS/TLS).`,
            `**O2switch** (société par actions simplifiée, Chemin des Pardiaux, 63000 Clermont-Ferrand, France) : hébergement du site ${APP_DOMAIN}, et envoi des emails de confirmation et de réinitialisation du mot de passe depuis noreply@${APP_DOMAIN}. Pour l'envoi, O2switch voit l'adresse du destinataire et le contenu de l'email.`,
            `**Expo** : mises à jour de l'app.`,
            `**Google et Apple** : seulement si tu utilises « Continuer avec Google » ou « Continuer avec Apple ». Ils agissent alors comme fournisseurs d'identité, selon leurs propres règles de confidentialité.`,
          ],
        },
        { p: `Les membres de ton foyer voient ton pseudo, ta photo et ce que tu partages avec le foyer. Quand tu importes une recette par lien, le site que tu indiques reçoit une requête.` },
        { p: `Nous ne partageons tes données avec aucun autre tiers, et notamment aucune régie publicitaire. [À COMPLÉTER : confirmer les contrats de sous-traitance (DPA) avec chaque prestataire.]` },
      ],
    },
    {
      id: "hosting",
      title: `Où sont hébergées tes données`,
      blocks: [
        { p: `Ta base de données et tes photos sont hébergées chez Supabase, dans la région [À COMPLÉTER : confirmer dans le tableau de bord Supabase — la configuration du projet indique AWS eu-north-1 (Stockholm, Suède), dans l'Union européenne]. Le site ${APP_DOMAIN} est hébergé chez O2switch, société dont le siège est en France [À COMPLÉTER : lieu des serveurs, à confirmer auprès d'O2switch]. Les emails d'authentification passent aussi par les serveurs d'O2switch.` },
        { p: `Certains prestataires (Expo, Google, Apple et Supabase en tant que société) sont établis hors de l'Union européenne [À COMPLÉTER : liste exacte et garanties applicables, par exemple clauses contractuelles types ou cadre de protection des données UE-États-Unis — à faire valider par un juriste]. Si cela change, cette politique sera mise à jour.` },
      ],
    },
    {
      id: "retention",
      title: `Combien de temps nous conservons tes données`,
      blocks: [
        { p: `Tes données sont conservées tant que ton compte existe. Si tu effaces tes données ou supprimes ton compte (voir la section suivante), tes données personnelles sont supprimées tout de suite, **à une exception près : les photos de tes recettes**. Trois précautions :` },
        {
          ul: [
            `Ce que tu as ajouté dans un foyer avec d'autres membres reste disponible pour eux.`,
            `Des copies peuvent subsister un temps dans les sauvegardes techniques de nos prestataires [À COMPLÉTER : durée des sauvegardes Supabase, à vérifier selon l'offre souscrite].`,
            { text: `**Les photos de tes recettes ne sont pas supprimées automatiquement.** Voici ce qu'il en est, précisément :`, ul: [
                `*Où elles sont :* dans le stockage de fichiers de Supabase, chacune avec une adresse web non listée.`,
                `*Ce qui est supprimé avec ton compte (ou avec « Effacer toutes mes données ») :* ta photo de profil et ses fichiers, et le texte de tes recettes. Les recettes disparaissent donc de l'app et du site.`,
                `*Ce qui ne l'est pas :* les fichiers des photos de recettes que tu as envoyées. Ils restent dans le stockage, et toute personne qui connaît l'adresse exacte d'une photo peut encore l'ouvrir, jusqu'à ce que nous la supprimions. Si tu as ajouté une photo à une recette partagée avec ton foyer, la recette (et sa photo) reste de toute façon visible des autres membres.`,
                `*Comment les faire supprimer :* écris à ${SUPPORT_EMAIL} depuis l'adresse de ton compte, en demandant la suppression de tes photos de recettes, **de préférence avant de supprimer ton compte** : après, nous aurons plus de mal à retrouver tes fichiers. Nous les supprimons dans un délai de [À COMPLÉTER : délai, dans la limite d'un mois comme pour tes autres droits] et nous te confirmons par email.`,
            ] },
          ],
        },
      ],
    },
    {
      id: "deletion",
      title: `Suppression de tes données et de ton compte`,
      blocks: [
        { p: `Tu gardes la main sur tes données, dans l'app (**Profil → Paramètres → Zone sensible**) comme sur le site (page **Profil**, mêmes boutons [À COMPLÉTER : chemin exact sur le site, à aligner sur l'app au lot 9 du plan de migration web]) :` },
        {
          ul: [
            `**« Effacer toutes mes données »** supprime tes recettes, ton planning, ta liste de courses, tes brouillons et ta photo de profil, et te retire de ton foyer. Ton compte reste actif : ton adresse email et ton pseudo sont conservés.`,
            `**« Supprimer mon compte »** supprime ton compte, ton profil (pseudo, email, photo) et tes données personnelles. C'est irréversible.`,
          ],
        },
        { p: `Dans les deux cas, tu quittes ton foyer : ce que tu y as ajouté reste disponible pour les autres membres, et si tu en étais l'admin, le rôle passe à un autre membre. Le foyer n'est supprimé que si tu y es seul.` },
        { p: `**Ce qui n'est pas supprimé automatiquement :** les fichiers des photos de tes recettes (voir la section 7 pour savoir comment les faire supprimer).` },
        { p: `Tu peux aussi demander la suppression de ton compte par email à ${SUPPORT_EMAIL}, sans installer l'app.` },
      ],
    },
    {
      id: "rights",
      title: `Tes droits`,
      blocks: [
        { p: `Conformément au RGPD, tu disposes d'un droit d'accès, de rectification, d'effacement, de limitation, de portabilité et d'opposition sur tes données personnelles. Dans l'app, tu peux modifier ton pseudo et ta photo, effacer tes données et supprimer ton compte. Pour le reste (recevoir une copie de tes données, limitation, opposition, portabilité), écris-nous à ${SUPPORT_EMAIL}. Nous répondons dans un délai maximal d'un mois.` },
        { p: `Si tu estimes que tes droits ne sont pas respectés, tu peux introduire une réclamation auprès de la CNIL (www.cnil.fr).` },
      ],
    },
    {
      id: "minors",
      title: `Utilisation par des mineurs`,
      blocks: [
        { p: `${APP_NAME} n'est pas destinée aux enfants de moins de 15 ans. Nous ne collectons pas sciemment de données auprès de mineurs de cet âge sans le consentement d'un parent ou tuteur légal.` },
      ],
    },
    {
      id: "cookies",
      title: `Cookies et stockage local`,
      blocks: [
        { p: `Le site ${APP_DOMAIN} utilise uniquement le stockage local nécessaire au service, en particulier pour garder ta session de connexion. L'app garde sur ton appareil ta session, ta langue et le brouillon d'une recette en cours. Nous n'utilisons aucun cookie de mesure d'audience ni de publicité, et aucun traceur tiers.` },
      ],
    },
    {
      id: "changes",
      title: `Modifications de cette politique`,
      blocks: [
        { p: `Nous pouvons mettre à jour cette politique, par exemple si l'app évolue ou si la réglementation change. La date de dernière mise à jour est en haut de cette page. En cas de changement important, nous te le dirons avant son entrée en vigueur, [À COMPLÉTER : par email ou dans l'app — à choisir selon ce qui existe réellement].` },
      ],
    },
    {
      id: "contact",
      title: `Nous contacter`,
      blocks: [
        { p: `Pour toute question sur cette politique ou sur tes données personnelles : ${SUPPORT_EMAIL}.` },
      ],
    },
  ],
};

export default privacyFr;
