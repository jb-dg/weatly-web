// Conditions d'utilisation, français — source : cook-planner/marketing/site-web/terms-fr.md
// (partie « CONTENU À PUBLIER »). BROUILLON À FAIRE RELIRE PAR UN JURISTE : la page n'est
// publiée (sitemap, indexation, lien du pied de page) que si TERMS_PUBLISHED est vrai
// (lib/appConfig.ts), ce que tests/legalContent.test.ts interdit tant qu'un champ
// [À COMPLÉTER …] subsiste. Aucune identité, adresse ni numéro n'est inventé.
import { APP_ALIAS_DOMAIN, APP_DOMAIN, APP_NAME, SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/appConfig";

import type { LegalDoc } from "./types";

const contact = `[${SUPPORT_EMAIL}](${SUPPORT_MAILTO})`;

const termsFr: LegalDoc = {
  title: "Conditions d'utilisation",
  updated: `[À COMPLÉTER : date]`,
  numbered: true,
  intro: [
    { p: `Ces conditions expliquent comment utiliser l'app. En créant un compte, tu les acceptes. Si tu n'es pas d'accord, n'utilise pas l'app.` },
  ],
  sections: [
    {
      id: "purpose",
      title: `À quoi sert l'app`,
      blocks: [
        { p: `${APP_NAME} (« l'app ») est une app mobile, avec un site web sur ${APP_DOMAIN}, pour planifier ses repas à plusieurs : un planning de la semaine (déjeuner et dîner), tes livres de recettes et une liste de courses, partagés en temps réel avec les membres de ton foyer. Elle est gratuite à ce jour. L'app ne propose pas de catalogue de recettes : les recettes sont celles que tu ajoutes toi-même.` },
      ],
    },
    {
      id: "account",
      title: `Ton compte et ton foyer`,
      blocks: [
        {
          ul: [
            `Tu peux te connecter avec Apple (sur iPhone et iPad), Google ou ton email. Les informations que tu donnes doivent être exactes, et tu gardes tes identifiants pour toi.`,
            `L'app n'est pas destinée aux enfants de moins de 15 ans (voir la [politique de confidentialité](/privacy)).`,
            `Tu es responsable de ce qui se passe avec ton compte. Si tu penses qu'il a été utilisé sans ton accord, change ton mot de passe et écris-nous (voir « Éditeur et contact »).`,
            `Un **foyer** regroupe les personnes qui partagent un planning, des recettes et une liste de courses. Tu peux le créer ou le rejoindre avec un code d'invitation, ou avec une invitation enregistrée pour ton adresse email. Un compte appartient à un seul foyer à la fois.`,
            `Il y a deux rôles. L'**Admin** (la personne qui a créé le foyer, ou qui en a reçu le rôle) invite des membres, peut en retirer, renomme le foyer et peut passer le rôle à un autre membre ; il peut supprimer le foyer quand il y est seul. Les **Membres** utilisent le planning, les livres et la liste de courses du foyer et peuvent le quitter à tout moment.`,
            `Ton pseudo et ta photo sont visibles par les membres de ton foyer. Choisis-les de façon à ne pas porter atteinte aux autres.`,
            `Quand tu ajoutes un livre, une recette ou un repas au foyer, les autres membres peuvent le voir et, selon les écrans, le modifier. Pense-y avant de partager.`,
          ],
        },
      ],
    },
    {
      id: "content",
      title: `Tes contenus`,
      blocks: [
        {
          ul: [
            `**Ce qui t'appartient.** Tes recettes, photos, notes et listes restent à toi. Tu nous autorises seulement à les stocker et à les afficher pour faire fonctionner l'app (par exemple les montrer aux membres de ton foyer quand tu les partages).`,
            `**Ce que tu peux ajouter.** Tes propres recettes, celles de ta famille ou de tes amis avec leur accord, et du contenu dont tu as le droit de te servir.`,
            `**Ce que tu ne dois pas ajouter.** Du contenu qui appartient à quelqu'un d'autre (texte, photo, livre de cuisine, site web) si tu n'as pas le droit de l'utiliser ; du contenu illégal, haineux, trompeur ou qui porte atteinte à la vie privée d'une personne ; des photos de personnes sans leur accord.`,
            `**Si on nous le signale.** Nous pouvons retirer un contenu qui ne respecte pas ces conditions, ou suspendre un compte en cas d'abus répété.`,
          ],
        },
      ],
    },
    {
      id: "import",
      title: `Importer une recette depuis un lien`,
      blocks: [
        { p: `Tu peux ajouter une recette en collant un lien, un texte, ou en la saisissant à la main. Avec un lien, l'app télécharge la page que **toi** tu as indiquée, la lit sur ton téléphone et en tire le texte de la recette pour pré-remplir ta recette. Les photos de la page ne sont pas importées. Le lien d'origine est conservé dans la recette (« Lien source »).` },
        {
          ul: [
            `Tu choisis les pages que tu importes ; **tu es responsable de ce que tu importes et de l'usage que tu en fais**. Vérifie que tu as le droit de conserver ce contenu pour ton usage personnel.`,
            `L'app ne vérifie pas les droits d'un site sur son contenu et ne donne aucune autorisation de réutiliser le contenu d'un tiers.`,
            `N'importe pas un contenu pour le republier, le vendre ou le diffuser hors de ton foyer. Si un site te demande de retirer son contenu, retire-le de tes recettes.`,
            `Si tu es titulaire de droits et que tu constates qu'un contenu t'appartenant a été importé, écris-nous (voir « Éditeur et contact ») : nous étudierons ta demande.`,
          ],
        },
      ],
    },
    {
      id: "availability",
      title: `Disponibilité du service`,
      blocks: [
        { p: `Nous faisons de notre mieux pour que l'app fonctionne, mais nous ne pouvons pas promettre qu'elle soit toujours disponible, sans erreur ni interruption (maintenance, panne, mise à jour des stores ou de tes appareils, absence de réseau). L'app peut évoluer, et certaines fonctions peuvent changer ou disparaître. Garde une copie de tes recettes importantes si elles comptent beaucoup pour toi.` },
      ],
    },
    {
      id: "deletion",
      title: `Supprimer ton compte`,
      blocks: [
        {
          ul: [
            `Dans **Profil → Paramètres → Zone sensible**, tu peux effacer tes données (recettes, planning, liste de courses, et ta place dans le foyer) en gardant ton compte, ou supprimer ton compte en entier. Dans les deux cas, la suppression est **définitive**.`,
            `Dans les deux cas, tu quittes ton foyer. S'il compte d'autres membres, ce que tu y as ajouté reste disponible pour eux, et si tu en es l'Admin, le rôle passe à un autre membre. Le foyer n'est supprimé que si tu y es seul.`,
            `**Les photos de tes recettes ne sont pas supprimées automatiquement** avec ton compte : tes recettes disparaissent, mais les fichiers des photos restent stockés jusqu'à ce que tu nous demandes de les supprimer, à ${SUPPORT_EMAIL} (idéalement avant de supprimer ton compte). Détails dans la [politique de confidentialité](/privacy).`,
            `Les informations conservées après suppression, et leur durée, sont décrites dans la [politique de confidentialité](/privacy).`,
            `Nous pouvons suspendre ou fermer un compte qui ne respecte pas ces conditions, après t'avoir prévenu quand c'est possible.`,
          ],
        },
      ],
    },
    {
      id: "ip",
      title: `Propriété intellectuelle de l'app`,
      blocks: [
        { p: `Le nom de l'app, son logo, ses illustrations, ses textes, son design et son code appartiennent à Jean-Baptiste DE GENNARO ou à ses concédants. Tu as le droit de l'utiliser pour ton usage personnel et celui de ton foyer. Tu ne peux pas la copier, la revendre, la modifier ni utiliser son nom ou son logo sans accord écrit. Les polices et composants tiers restent soumis à leurs propres licences.` },
      ],
    },
    {
      id: "liability",
      title: `Limitation de responsabilité`,
      blocks: [
        { p: `L'app est fournie « en l'état ». Elle t'aide à organiser tes repas, mais elle ne remplace pas ton jugement : les recettes sont celles des utilisateurs, nous ne vérifions ni leur exactitude, ni les quantités, ni la cuisson, ni les allergènes ou besoins alimentaires. Vérifie toujours ces points toi-même.` },
        { p: `Dans les limites permises par la loi, nous ne sommes pas responsables des dommages indirects, de la perte de données ou de contenus ajoutés par les utilisateurs, ni d'un usage de l'app contraire à ces conditions. Rien dans ces conditions ne limite les droits que la loi te reconnaît, notamment en tant que consommateur, ni notre responsabilité quand la loi ne permet pas de la limiter. [À COMPLÉTER : formulation à valider par le juriste.]` },
      ],
    },
    {
      id: "changes",
      title: `Modifier ces conditions`,
      blocks: [
        { p: `Nous pouvons faire évoluer ces conditions, par exemple si l'app change. En cas de changement important, nous te le dirons avant son entrée en vigueur, [À COMPLÉTER : par email ou dans l'app — à choisir selon ce qui existe réellement] ; la date de mise à jour en haut de cette page changera. Si tu continues à utiliser l'app après cette date, tu acceptes la nouvelle version ; sinon, tu peux supprimer ton compte.` },
      ],
    },
    {
      id: "law",
      title: `Droit applicable`,
      blocks: [
        { p: `Ces conditions sont régies par le **droit français**. En cas de litige, nous essaierons d'abord de trouver une solution amiable. Le service étant gratuit pour l'instant, aucun médiateur de la consommation n'est applicable pour le moment. À défaut d'accord, les tribunaux compétents sont ceux déterminés par la loi. [À COMPLÉTER : à confirmer par le juriste, y compris pour les utilisateurs hors de France.]` },
      ],
    },
    {
      id: "publisher",
      title: `Éditeur et contact`,
      blocks: [
        {
          ul: [
            `Éditeur : Jean-Baptiste DE GENNARO`,
            `Statut et numéro (SIRET ou équivalent) : particulier (non professionnel) ; SIRET : [À COMPLÉTER : SIRET]`,
            `Directeur de la publication : Jean-Baptiste DE GENNARO`,
            `L'éditeur étant un particulier non professionnel, son adresse personnelle n'est pas publiée ; il a communiqué son identité à l'hébergeur du site, qui peut la transmettre aux autorités compétentes.`,
            `Hébergeur du site : o2switch (SAS), Chemin des Pardiaux, 63000 Clermont-Ferrand, France ; téléphone : 04 44 44 60 40. L'app utilise aussi Supabase pour ses données (voir la [politique de confidentialité](/privacy)).`,
            `Contact : ${contact} ou la page [Aide et contact](/support)`,
          ],
        },
      ],
    },
  ],
};

export default termsFr;
