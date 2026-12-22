# Demandes de contenu pour l'agent marketing

*Ouvert par l'agent `web-dev` (lot 0, 26 octobre 2026), mis à jour au lot 1 et à la partie 2. Chaque entrée correspond à un texte provisoire marqué `TODO(contenu)` dans le code.*

## 1. Messages d'effacement et de suppression de compte : RÉSOLU (lot 1 bis)
- `cook-planner/locales/fr/profile.json` contient maintenant `account.erase.*` (titre, message, confirmation, confirmation finale), `account.erased` et `account.delete.*` : le web les reprend tels quels dans `src/web/copy.ts` (mêmes clés), avec la double confirmation de l'app pour « Effacer toutes mes données ».
- Reste pour le lot i18n : les versions EN (déjà dans `locales/en/profile.json`).
- Fait (décision du 26/10) : la suppression de compte a la double confirmation de l'app (`account.delete.finalTitle` / `finalMessage` / `finalConfirm`, première étape « Supprimer » = `common:actions.delete`). Restent en dur dans le web : « Effacement… » et « Suppression... » (état d'attente des boutons), à passer en clés au lot i18n.

## 2. Copie du code d'invitation : RÉSOLU sur le texte, libellé à valider
- Le bouton copie maintenant le message complet de l'app (`profile:household.shareMessage`, avec `APP_NAME` de `src/lib/appConfig.ts`). Le web utilise les libellés existants `common:actions.copy` (« Copier ») puis `common:actions.copied` (« Copié »).
- Demande : un libellé plus précis que « Copier » (le bouton copie le message, pas seulement le code), p. ex. « Copier l'invitation », et sa clé `locales`. Le texte « Code copié. » a été retiré.

## 3. Échec de suppression d'un livre de recettes : RÉSOLU (lot 7)
- L'app a maintenant `recipes:bookScreen.deleteFailed` (« Impossible de supprimer le livre. Réessaie plus tard. »), même texte que la réponse de marketing : le web l'utilise (`src/web/pages/RecipesPage/useRecipesData.ts`) et la clé provisoire `web:recipes.bookDeleteFailed` est supprimée.

## 4. Panneau foyer : affirmations « Synchronisé » / « En temps réel »
- Fichier : `src/web/pages/ProfilePage/HouseholdPanel.tsx`.
- Le planning web ne se met pas à jour en direct (le temps réel arrive au lot 6). Texte à valider ou à retirer (non modifié).
- **Mise à jour lot 6** : le planning web est maintenant en temps réel (voir §12). Les mentions « Synchronisé » / « En temps réel » du panneau foyer ont été retirées au lot 2 (remplacées par `profile:householdScreen.sharedWith`) ; marketing peut décider de les rétablir pour le planning.

## 4 bis. Planning web : texte sous la pile d'avatars
- Fichier : `src/web/pages/PlannerPage.tsx`. « Partagé avec ton foyer. » est un texte du web, absent de `locales/fr/planner.json` ; l'app n'affiche pas de pile d'avatars dans le planning. À valider ou remplacer. La pile n'apparaît plus que si l'utilisateur est dans un foyer.

## 4 ter. Échec de chargement de la semaine
- Planning : `planner:errors.weekLoadFailed` (« Impossible de récupérer cette semaine. ») ; accueil : `home:loadError` (« Impossible de charger le planning. ») ; bouton `common:actions.retry` (« Réessayer »). Textes de l'app, aucune demande, sauf si le web doit avoir un message dédié « enregistrement bloqué ».

## 5. Rappel : textes du web encore écrits en dur en français : TRAITÉ (lot 2)
- Les écrans du web passent par i18next (`useT()`), avec les locales de l'app copiées dans `src/locales/app/` (`npm run sync:locales`) et un namespace `web` (`src/locales/web/{fr,en}.ts`) pour les textes propres au site. `src/web/copy.ts` est supprimé.
- Réponses de `marketing/site-web/reponses-demandes-contenu.md` appliquées : demande 2 (« Copier l'invitation » / « Invitation copiée », clé provisoire `web:household.copyInvite` / `inviteCopied`), demande 3 (`web:recipes.bookDeleteFailed`), demandes 4 et 4 bis (« Synchronisé » / « En temps réel » retirés du panneau foyer ; `profile:householdScreen.sharedWith` dans le panneau et sous la pile d'avatars ; `web:planner.membersAria` pour la pile). Ces clés `web:` sont à supprimer quand les clés proposées existent dans `cook-planner/locales` (la synchro les apportera).
- Correction : la clé utilisée pour l'échec de chargement sur l'accueil est `home:week.loadError` (la clé `home:loadError` citée en 4 ter n'existe pas dans l'app).
- Restent en dur, hors périmètre du lot 2 : les messages d'extraction de `src/features/recipes/addFlow.ts` (TRAITÉ au lot 7 : le module est maintenant la copie de celui de l'app, qui passe par `i18n.t("recipes:create.messages.*")`), et le contenu des pages Confidentialité / Aide (`src/content/*.fr.ts`, lot 3).

## 6. Lot 2 : textes provisoires du namespace `web` (à valider)
Fichiers : `src/locales/web/fr.ts` et `en.ts` (mêmes clés, vérifiées par `tests/i18n.test.ts`). Chaque bloc y est marqué `VALIDÉ` (texte fourni par marketing) ou `TODO(contenu)`. Pour l'anglais, tout ce qui est `TODO(contenu)` est une traduction provisoire du web, à relire selon `glossaire-en.md`.

| Clés | Écran | Origine du texte provisoire | Demande |
|---|---|---|---|
| `web:seo.*` (`landingTitle`, `landingDescription`, `privacyDescription`, `supportDescription`, `termsDescription`, `pageTitle`) | Balises `<title>`, `description`, Open Graph des pages publiques | Rédigé pour le lot 2 (titre de l'accueil tiré de son `h1`) | Titres et descriptions FR/EN par page (≈ 155 caractères pour les descriptions) |
| `web:landing.*` | Page d'accueil publique `/` et `/en` | Ancien `LandingPage.tsx` (FR) ; EN traduit par le web | Valider FR et EN ; trancher les mentions « temps réel » / « synchronisé en direct » (le web n'a pas encore le temps réel, demande 4) |
| `web:auth.*` | Écran de connexion `/login` | Ancien `AuthPage.tsx` | Valider, ou remplacer par les textes `auth:*` de l'app au lot 5 |
| `web:settings.languageSystem`, `languageSystemCaption` | Profil > Paramètres > Langue | Équivalent web de `profile:settings.language.system` / `systemCaption` (« Téléphone » → « Navigateur ») | Libellés « Navigateur » / « Browser » et « Suit la langue de ton navigateur ({{language}}). » / « Follows your browser's language ({{language}}). » |
| `web:nav.*`, `web:notFound.*`, `web:common.confirm` | Barre du haut (libellé ARIA, « {{name}}'s Kitchen »), page 404, bouton de confirmation par défaut | Ancien `TopNav.tsx` / rédigé pour le lot 2 (404) | Valider ; « {{name}}'s Kitchen » est en anglais dans l'interface française depuis l'origine |
| `web:home.*` | Accueil connecté | Ancien `HomePage.tsx` | Valider (lot 6 : réduit à `notebookKicker`, voir §11) |
| `web:planner.seasonNote`, `weekRange` | Planning | Ancien `PlannerPage.tsx` | Retirées au lot 6 (voir §11) |
| `web:household.activeKicker`, `web:profile.*` | Profil (menu, panneaux foyer) | Ancien `ProfilePage` / `HouseholdPanel` | Valider |
| `web:recipes.*` (`bookEmojiLabel`, `visibilityAria`, `filtersAria`) | Livres et recettes | Lot 7 : seuls trois noms accessibles manquent à l'app (voir §13) ; les anciens textes du web (`thisBook`, `booksKicker`, `booksIntro`, `editBook`…) sont supprimés | Valider (§13) |
| `web:shopping.*` | Courses | Ancien `ShoppingListPage` | Valider (« À doser » / « To taste », « Marché ») |

## 7. Décisions du 26/10/2026 : « temps réel » adouci, « Cuisine de {{name}} » (à valider par marketing)
Le web n'a pas encore le temps réel (lot 6) : les promesses sont adoucies dans le namespace `web` (les locales synchronisées de l'app, qui disent « en temps réel » dans `onboarding` et `profile`, ne sont pas touchées). **Au lot 6, rétablir « temps réel » / « synchronisé en direct » si marketing le souhaite.**

| Clé `web:` | Avant (FR) | Après (FR) |
|---|---|---|
| `landing.intro` | « …partagés, synchronisés en temps réel entre coloc ou en famille. » | « …partagés avec ton foyer, entre coloc ou en famille. » |
| `landing.householdStrip` | « Synchronisé avec toute la cuisine. » | « Partagé avec tout ton foyer. » |
| `landing.features.household.description` | « …le même menu de la semaine, en temps réel. » | « …le même menu de la semaine. » |
| `landing.features.sync.title` | « Synchronisé en direct » | « Toujours à jour » |
| `landing.features.sync.description` | « Un ingrédient coché par un membre du foyer apparaît aussitôt chez les autres. » | « Ta liste de courses est partagée avec ton foyer : chacun retrouve la même, à jour. » |
| `auth.heroText` | « Synchronise ta cuisine sur tous tes appareils. » | « Retrouve ta cuisine sur tous tes appareils. » |

| Clé `web:` | Avant (EN) | Après (EN) |
|---|---|---|
| `landing.intro` | « …shared and synced in real time with your roommates or family. » | « …shared with your household, whether roommates or family. » |
| `landing.householdStrip` | « In sync with the whole kitchen. » | « Shared with your whole household. » |
| `landing.features.household.description` | « …same weekly menu, in real time. » | « …same weekly menu. » |
| `landing.features.sync.title` | « Synced live » | « Always up to date » |
| `landing.features.sync.description` | « An item checked off by one household member shows up instantly for the others. » | « Your shopping list is shared with your household: everyone gets the same one, up to date. » |
| `auth.heroText` | « Sync your kitchen across all your devices. » | « Find your kitchen on all your devices. » |

Note : les autres textes de la landing (`features.recipes.title/description`, « Vos recettes… », « Importez… ») sont au vouvoiement : hors périmètre de cette passe, à harmoniser par marketing.

**`web:nav.kitchen`** (puce de profil dans la barre du haut) : FR « {{name}}'s Kitchen » → « Cuisine de {{name}} » (formulation à valider) ; EN inchangé (« {{name}}'s Kitchen »). L'app (`cook-planner/locales/fr`) n'a aucun équivalent : son en-tête d'accueil n'affiche que le pseudo (`home:header.openProfile` / `defaultName`). **Écart app/web** : si marketing retient une autre formulation, ou préfère n'afficher que le pseudo comme l'app, l'app et le web doivent rester alignés.

**Décisions techniques associées** : `hreflang="x-default"` pointe vers le français (balises et `sitemap.xml`) ; `robots.txt` garde les `Disallow` des chemins privés (`/home`, `/planner`, `/recipes`, `/shopping-list`, `/profile`, `/login`), choix recommandé (ces pages sont déjà `noindex`, le `Disallow` évite d'inutiles requêtes des robots).

Pages publiques en anglais : `/en/privacy` et `/en/support` affichent le contenu français (marqué `lang="fr"`, non indexé) jusqu'à l'intégration des contenus EN validés au lot 3. **Fait au lot 3 (§8)** : les contenus EN sont en place, ces deux pages sont indexables.

## 8. Lot 3 : contenus légaux et FAQ intégrés ; champs à fournir par l'utilisateur
*Ajouté par `web-dev` (lot 3).* Les textes de `cook-planner/marketing/site-web/` (`support-faq-fr/en.md`, `privacy-ecarts.md` §3, `terms-fr/en.md`) sont repris à l'identique dans `src/content/{support,privacy,terms}.{fr,en}.ts` (marque, domaine et e-mail via `src/lib/appConfig.ts`). Chaque champ `[À COMPLÉTER : …]` / `[TO COMPLETE: …]` reste dans le texte et s'affiche en surbrillance sur la page : aucune valeur n'est inventée. **Les conditions (`/terms`, `/en/terms`) sont prêtes mais non publiées** (`TERMS_PUBLISHED = false` dans `src/lib/appConfig.ts`) : noindex, hors sitemap, sans lien dans le pied de page ni dans la politique. Passer le drapeau à `true` n'est possible qu'une fois tous les champs ci-dessous remplis (`tests/legalContent.test.ts` et `npm run build` échouent sinon), après relecture juridique.

**Champs à fournir (identiques en FR et EN, à remplir dans les deux fichiers de chaque document)**

| Document | Champ | Où |
|---|---|---|
| Conditions | Date de dernière mise à jour | en-tête |
| Conditions | Numéro SIRET (le statut « particulier (non professionnel) » est renseigné) : voir la note ci-dessous | §11 |
| Conditions | ~~Adresse de l'éditeur~~ : non publiée (décision du 2026-11-13), remplacée par les coordonnées de l'hébergeur ; à faire valider par un juriste (voir ci-dessous) | §11 |
| Conditions | Formulation de la limitation de responsabilité, à valider par un juriste | §8 |
| Conditions | Droit applicable et tribunaux (y compris utilisateurs hors de France), à confirmer par un juriste | §10 |
| Conditions | Mode d'information des changements importants (à aligner sur la politique : « par email à l'adresse de ton compte et par un avis sur le site ») | conditions §9 |
| Politique | ~~Mode d'information des changements importants~~ : renseigné le 2026-11-14 (email à l'adresse du compte et avis sur le site) | §12 |
| Politique | Date de dernière mise à jour | en-tête |
| Politique | ~~Langue qui fait foi~~ : renseigné le 2026-11-14 (le français) | note sous le titre |
| Politique | ~~Éditeur : adresse~~ : non publiée, coordonnées de l'hébergeur à la place (décision du 2026-11-13) | §1 |
| Politique | ~~Ce que Supabase Auth conserve pour Google et pour Apple~~ : renseigné le 2026-11-14 (Google : relevé dans Supabase Auth ; Apple : formulation prudente « selon ce qu'Apple transmet », non vérifiée) | §3 |
| Politique | ~~Durée de conservation des invitations déjà traitées~~ : renseigné le 2026-11-13 (conservées tant que le foyer existe et que l'expéditeur a un compte ; supprimées avec le foyer ou le compte ; aucune purge automatique) | §3 |
| Politique | ~~Journaux de la fonction d'import~~ : renseigné le 2026-11-13 (voir l'alerte ci-dessous) | §3 |
| Politique | ~~Informations techniques transmises à Expo~~ : renseigné le 2026-11-13 | §3 |
| Politique | ~~Absence d'outil d'analyse ou de publicité tiers~~ : renseigné le 2026-11-13 ; exception Google Fonts **retirée** après l'hébergement local des polices (voir ci-dessous) | §3 |
| Politique | ~~DPA Supabase à confirmer~~ **renseigné le 2026-11-14** : le DPA est intégré par référence aux conditions d'utilisation de Supabase (supabase.com/terms et supabase.com/legal/customer-resources/data-processing-addendum), donc applicable dès l'acceptation des conditions ; aucun DPA affirmé pour les autres prestataires | §5 |
| Politique | ~~Prestataires hors UE et garanties~~ : renseigné le 2026-11-14 (texte générique, voir la note ci-dessous ; formulation à faire valider par un juriste) | §6 |
| Politique | ~~Délai de suppression d'une photo sur demande~~ : renseigné le 2026-11-14 (30 jours) | §7 |
| Politique | ~~Chemin de la zone sensible sur le site~~ : renseigné le 2026-11-14 (Profil → Paramètres → Zone sensible, libellés vérifiés dans `SettingsPanel.tsx` et les locales) | §8 |
| Aide | Date de dernière mise à jour (« date de publication ») | en-tête |

**Renseigné le 2026-11-13 (réponses de l'utilisateur)** : éditeur et directeur de la publication Jean-Baptiste DE GENNARO, statut « particulier (non professionnel) » (conditions §7, §11 ; politique §1) ; médiateur : texte neutre « service gratuit pour l'instant, aucun médiateur applicable » (conditions §10) ; Supabase AWS eu-north-1 (Stockholm, UE) et serveurs O2switch en France (politique §6) ; sauvegardes : « aucune sauvegarde planifiée à ce jour » (politique §7), sans promesse de durée. 

**Renseigné le 2026-11-14 (réponses de l'utilisateur)** : langue qui fait foi (français), mode d'information des changements (politique §12), contenu conservé par Supabase Auth pour Google (sub, name, full_name, email, picture, avatar_url, provider_id, indicateurs email_verified et phone_verified relevés par l'utilisateur ; le texte ne cite que l'email, le nom, la photo, l'identifiant du compte et les indicateurs de vérification de l'adresse), Apple (formulation prudente), sous-traitance Supabase (article 28 du RGPD, région eu-north-1 Stockholm : **pas Francfort**, une source collée par l'utilisateur disait à tort « Francfort »), transferts hors UE (texte générique), chemin de la zone sensible, délai de 30 jours.

**Champs restants** : (1) dates de mise à jour (politique, Aide, conditions) : à renseigner le jour de la mise en ligne ; (2) ~~DPA Supabase à confirmer~~ réglé le 2026-11-14 : le DPA est intégré aux conditions d'utilisation de Supabase (voir le tableau) ; (3) SIRET (conditions §11) ; (4) limitation de responsabilité et droit applicable des conditions (§8, §10), à faire valider par un juriste ; (5) mode d'information des conditions §9 (à aligner sur la politique).

**Note : formulation à faire valider par un juriste** (transferts hors UE, politique §6). Sources : supabase.com/legal/privacy-resources/data-residency-and-transfers-faq, expo.dev/terms, expo.dev/changelog/2024-12-17-dpf-replaces-privacy-shield. Les garanties de Google et d'Apple ne sont pas détaillées (non vérifiées).

**Note : registre des traitements (article 30 du RGPD).** L'utilisateur devra tenir un registre des traitements en dehors du site (document interne, non publié) et y noter Supabase avec la date du DPA.

**Alertes et suites à donner**
- **Outils d'analyse : vérifié le 2026-11-13 d'après le code. (Google Fonts : traité, voir l'alerte « Polices » ci-dessous ; le texte qui suit est conservé pour mémoire.)** Aucun outil d'analyse, de publicité ou de suivi tiers dans weatly-web (`package.json`, `src`, `public`, `dist`) ni dans cook-planner (`package.json`, `app.json`, code : ni Sentry, Firebase, PostHog, Mixpanel, GA/GTM, etc.). **Exception : le site charge les polices depuis `fonts.googleapis.com` / `fonts.gstatic.com`** (`src/root.tsx`, feuille CSS + `preconnect`) : le navigateur du visiteur transmet son adresse IP (et des informations techniques) à Google, sans consentement préalable. L'app, elle, embarque ses polices (paquets `@expo-google-fonts`) et n'appelle pas Google. La politique §3 mentionne désormais cette exception (FR/EN). **À décider par l'utilisateur** : héberger Inter et Covered By Your Grace soi-même (fichiers dans le site, plus de requête vers Google), puis retirer l'exception du texte §3 ; sinon la conserver (et, avec l'avis d'un juriste, évaluer si un consentement est nécessaire). Texte à valider par marketing. Deux points liés, non modifiés : la section « Cookies et stockage local » dit « aucun traceur tiers » et reste exact au sens des traceurs, mais à relire avec l'exception ; la liste des prestataires hors UE (§6, placeholder) devra inclure Google si les polices restent chez Google Fonts.
- **ALERTE : NE PAS METTRE LES PAGES LÉGALES EN LIGNE AVANT le déploiement de `recipe-media` + migration `20261113100000` + build app.** (Ajouté le 2026-11-13.) La politique (`/privacy`, `/en/privacy`) est écrite pour la situation **après déploiement** : elle dit que les photos de recettes sont supprimées du stockage avec la recette, à la suppression du compte et lors de « Effacer toutes mes données » (sauf photos de recettes gardées pour d'autres membres du foyer, supprimées avec ces recettes), et que la fonction d'import par lien ne journalise rien. Ces garanties n'existent qu'une fois l'edge function `recipe-media`, la migration `20261113100000` et le nouveau build de l'app déployés (faits vérifiés d'après le code de cook-planner, **jamais exécutés en production**). Tant que ce n'est pas déployé, la page `/privacy` actuellement en ligne reste la version précédente : ne pas la remplacer. **Non couvert, et volontairement non promis dans le texte public** : (1) les photos déjà orphelines (recettes supprimées avant le déploiement) ; (2) les photos retirées d'une recette lors d'une **modification** de la recette (elles restent dans le stockage). Le texte public offre seulement une demande par e-mail pour une photo qui subsisterait (délai en placeholder). Côté web : la suppression d'une recette appelle `recipe-media` (`deleteRecipe`, repli sur la suppression directe de la ligne si 404) et « Effacer mes données » appelle `purgeMine` ensuite, sans bloquer si l'appel échoue (`src/lib/recipeMedia.ts`). Avant le déploiement de la fonction, ces appels reçoivent 404 et le web se comporte comme avant.
- **Polices : hébergées avec le site (2026-11-13).** Inter (police variable 400 à 800, `@fontsource-variable/inter` 5.3.0) et Covered By Your Grace (`@fontsource/covered-by-your-grace` 5.3.0) sont servies par le site (`src/fonts.css`, `font-display: swap`, préchargement d'Inter latin) : plus aucun appel à `fonts.googleapis.com` / `fonts.gstatic.com` (test `tests/noThirdPartyFonts.test.ts` sur `src`, `public` et `dist`). L'exception Google Fonts est retirée de la politique §3 et la section « Cookies et stockage local » précise que les polices sont servies par le site. Licence SIL OFL : `NOTICE.md` et `public/licenses/`. La liste des prestataires hors UE (§6, placeholder) n'a donc plus à inclure Google pour les polices (Google reste cité pour la connexion Google).
- **Valeurs retenues pour les champs de la politique (2026-11-13, faits fournis par la session de l'app, d'après le code)** : (a) journaux de l'import par lien : la fonction ne journalise rien dans le code et ne stocke ni l'URL ni la page ; les journaux de la plateforme Supabase gardent des métadonnées (heure, statut, en-têtes dont probablement l'IP) sans l'URL ni le HTML. Durée écrite : « selon l'offre Supabase, de l'ordre de quelques jours au plus ». **À vérifier avant publication** : cohérent avec la rétention annoncée par Supabase (1 jour offre Free, 7 jours Pro d'après la page de tarifs, relevés via une recherche web et non sur la page officielle) mais **faux avec l'offre Team (28 jours)** ; le projet est sur l'offre gratuite, à repasser en Pro avant le lancement : si une offre à rétention plus longue est choisie, corriger le texte. (b) Expo : seul `expo-updates` contacte `u.expo.dev` (identifiant aléatoire par installation, plateforme, version d'exécution, canal, identifiants de mise à jour, IP, message d'erreur tronqué après un plantage au démarrage) ; pas de notifications push, d'analytique ni de suivi des plantages (ajouté à la phrase d'absence d'outils, §3). (c) Repli de l'app : si la fonction d'import échoue, l'app télécharge la page depuis le téléphone (IP exposée au site) ; le web n'a plus ce repli. (d) Les photos importées d'un site restent des liens ; l'URL d'origine est conservée (`source_url`).
- **Fait fourni sans champ correspondant dans les sources** : « Apple pour « Se connecter avec Apple » (côté Supabase Auth) » : aucun champ à remplir, le texte existant (§3 « Connexion avec Google ou Apple », §5 « Google et Apple ») le couvre déjà ; le champ « ce que Supabase Auth conserve pour Google et pour Apple » reste en placeholder, comme demandé. Aucun contenu créé.
- **Points de rédaction à valider par marketing (textes modifiés de la politique FR/EN, §3, §5, §7, §8, cookies)** : j'ai conservé une demande par e-mail pour une photo qui subsisterait (ce qui garde le placeholder du délai) plutôt que de supprimer toute voie de recours pour les photos déjà orphelines ; j'ai ajouté « suppression des photos de recettes » à la liste des fonctions Supabase ; j'ai remplacé « annulée » par une formulation neutre pour les invitations (le statut « annulée » n'est pas dans les faits fournis).
- **Placeholders qui restent** : dates, DPA, garanties hors UE, langue qui fait foi, ce que Supabase Auth conserve pour Google/Apple, chemin de la zone sensible, mode d'information, délai de suppression d'une photo sur demande, limitation de responsabilité, droit applicable (voir le tableau). Les champs « invitations traitées », « journaux de la fonction d'import » et « informations transmises à Expo » sont renseignés (voir plus haut).
- **SIRET (placeholder conservé)** : à renseigner à l'obtention du SIRET (l'utilisateur deviendra freelance « bientôt »), et passer alors le statut de particulier à professionnel ; relire les pages (conditions, politique, mentions) à ce moment.
- **Médiateur de la consommation** : l'utilisateur prévoit des fonctions payantes un jour. À ce moment, un médiateur de la consommation devra être désigné et les pages mises à jour (conditions §10), à faire valider par un juriste.
- **Sauvegardes Supabase** : le projet est sur l'offre gratuite, qui n'inclut aucune sauvegarde de projet (l'offre Pro en offre jusqu'à 7 jours). Passer à l'offre Pro avant le lancement public pour avoir des sauvegardes, puis mettre à jour la politique §7 (copies conservées jusqu'à 7 jours).
- **Adresse postale : décision du 2026-11-13.** L'utilisateur ne publie **pas** son adresse personnelle (adresse fournie par l'utilisateur, non publiée) : elle ne figure nulle part dans le dépôt ni dans `dist` (vérifié par recherche). Comme l'éditeur est un particulier non professionnel, les pages (conditions §11, politique §1, FR et EN) indiquent les coordonnées de l'hébergeur : o2switch (SAS), Chemin des Pardiaux, 63000 Clermont-Ferrand, France, téléphone 04 44 44 60 40, et mentionnent que l'éditeur a communiqué son identité à l'hébergeur. **À valider par un juriste** : cette formulation repose sur une disposition de la loi pour la confiance dans l'économie numérique (LCEN, art. 6), à faire confirmer. Source : article officiel o2switch « Que renseigner dans la page Mentions légales » (https://blog.o2switch.fr/que-renseigner-dans-la-page-mentions-legales/) et sa page support.
- **ALERTE : à l'obtention du SIRET** (statut professionnel, freelance) : afficher l'adresse de la société, passer au statut professionnel, retirer la mention « particulier non professionnel » et **vérifier le SIRET d'o2switch dans un registre officiel** (les pages officielles d'o2switch en donnent deux différents : incohérence ; aucun SIRET d'o2switch n'est repris dans les pages).

**Textes ajoutés par le web (à valider par marketing)** : `privacy-ecarts.md` §3 ne donne pas les titres des sections 10 et 13. FR : reprise de l'ancienne page (« Utilisation par des mineurs », « Nous contacter »). EN : « Use by minors », « Contact us » (traduction du web, à relire selon `glossaire-en.md`).

**Décisions ou points signalés**
- **Décision du 2026-10-28 : les pages `/terms` et `/en/terms` ne sont pas servies du tout** (`published: false` pour `terms` dans `src/seo/publicPages.ts`) tant que la relecture juridique n'a pas eu lieu. Marche à suivre une fois les champs ci-dessus remplis et la relecture faite : `published: true` pour `terms` + `TERMS_PUBLISHED = true` dans `src/lib/appConfig.ts` (le garde-fou échoue tant qu'un `[À COMPLÉTER]` reste).
- Les pages `/privacy` et `/support` (déjà en ligne) affichent maintenant des champs en surbrillance tant que les faits manquent (la date, au minimum) : à fournir avant la mise en production, ou à décider de ne déployer le lot 3 qu'une fois la politique complétée.
- La FAQ (réponse « Sur quels appareils… ») dit encore que le site a « moins de fonctions que l'app » : à retirer au lot 10, via marketing.
- Réponses sur le temps réel (Q « planning ») : la FAQ dit que les membres « voient les changements » ; le temps réel web arrive au lot 6.
- Les contenus de suppression supposent le comportement de l'app (quitter le foyer, admin transféré, foyer supprimé seulement si seul) : couvert côté web par `eraseUserData` (`detach_me_from_household`); les parcours « suppression de compte » et la zone sensible sont alignés au lot 9.
- Les liens de la politique vers les conditions n'apparaissent qu'avec `TERMS_PUBLISHED = true`.

## 9. Lot 4 : textes d'accessibilité du kit (`src/components/ui/`)
*Ajouté par `web-dev`.* Le kit n'invente aucun texte : les libellés par défaut viennent des locales synchronisées (`common:actions.close` / `retry`, `common:loading`, `planner:saveStatus.*`, `web:nav.mainLabel`) ; le reste est passé en props par les pages. À fournir par marketing avant l'adoption dans les lots 5 à 9 :
- `TODO(contenu)` Texte alternatif des avatars (photo de profil, membre du foyer) : le kit met `alt=""` par défaut ; clé proposée si l'app n'en a pas.
- `TODO(contenu)` `aria-valuetext` de l'anneau de progression de la semaine (ex. « 3 repas planifiés sur 7 »), clé avec variables.
- `TODO(contenu)` Nom accessible des groupes `SegmentedControl` (vue jour / semaine, sources de recettes).
- `TODO(contenu)` Alt des illustrations d'états vides (handoff du 24/10, « Images : états vides »).

## 10. Lot 5 : authentification web (textes provisoires du namespace `web`)
*Ajouté par `web-dev`.* Les écrans d'authentification reprennent les clés `auth:*` de l'app (sans modification). Trois textes manquent, car ceux de l'app parlent de « l'app » ou n'existent pas pour le web. Fichiers : `src/locales/web/{fr,en}.ts`, bloc `auth`.
- `TODO(contenu)` `web:auth.signUpSentNote` (écran « Vérifie tes mails »). L'app dit « ton compte s'ouvrira directement dans l'app » (`auth:signUpSent.note`), faux sur le web. Provisoire FR : « Clique sur le lien dans l'email pour confirmer ton compte. » ; EN : « Click the link in the email to confirm your account. »
- `TODO(contenu)` `web:auth.forgotSentNote` (écran « Lien envoyé »). L'app dit « Le lien ouvre l'app sur le choix de ton nouveau mot de passe ». Provisoire FR : « Le lien t'amène sur le choix de ton nouveau mot de passe. » ; EN : « The link takes you to choosing your new password. »
- `TODO(contenu)` `web:auth.linkExpired` (lien d'email expiré ou déjà utilisé; l'app n'a pas de message dédié, `auth:errors.sessionMissing` dit « Recommence depuis le lien reçu par email »). Provisoire FR : « Ce lien a expiré ou a déjà été utilisé. Reconnecte-toi, ou demande un nouveau lien. » ; EN : « This link has expired or was already used. Log in, or ask for a new link. »
- `TODO(contenu)` Accessibilité : état de chaque règle du mot de passe (« Règle respectée » / « Règle manquante ») pour les lecteurs d'écran ; aujourd'hui la liste est liée au champ par `aria-describedby` et l'état est seulement visuel.
- Retirées de `web:auth` (remplacées par les clés de l'app) : `signingIn`, `creating`, `orContinueWith` (« Ou continuer avec » remplacé par `auth:social.orWithEmail`). Les autres clés `web:auth.*` (`backHome`, `heroTitle`, `heroText`, `tag`, `securityNote`) restent à valider comme au §6.
- Modèles d'e-mails (`marketing/emails-auth.md`) : ils disent « Ouvre ce mail sur le téléphone où l'app est installée » et le lien de l'app est `cookplanner://auth/callback`. Un compte créé sur le web reçoit le même modèle : à adapter côté marketing (lien web ou app selon l'origine), voir « Décisions » du plan.

## 11. Lot 6 : textes du planning et de l'accueil
*Ajouté par `web-dev` (lot 6).* Le planning et l'accueil n'utilisent que les clés synchronisées de l'app (`planner:*`, `home:*`, `common:*`, `profile:householdScreen.sharedWith`), sans modification. Un seul texte manque :
- `TODO(contenu)` `web:planner.viewAria` : nom accessible du choix « Jour / Semaine » (`SegmentedControl`, demande déjà ouverte au §9). Provisoire FR : « Affichage du planning » ; EN : « Planner view ». Le même besoin existe pour le sélecteur de recettes du lot 7.
- `TODO(contenu)` (rappel du §9, toujours ouvert) : `aria-valuetext` de l'anneau de progression. Le web lit aujourd'hui « 9/14 » (deux nombres, sans texte), faute de clé du type « 9 repas planifiés sur 14 ».
- Clés `web:` retirées : `home.percentPlanned`, `home.mealsReady`, `home.toPlan`, `home.todayMenu`, `home.todaySaved` (l'accueil du web reprend la carte de l'app : `home:week.*`, `home:shopping.*`) ; `planner.seasonNote` (« Menu de saison ») et `planner.weekRange`, absents de l'app. Si marketing tient à « Menu de saison », c'est une demande à reformuler pour l'app aussi.
- Écarts de libellés à signaler : l'app n'affiche jamais de message quand un autre membre modifie la semaine (aucun toast « mis à jour par … ») ; le web non plus. Le message d'échec d'enregistrement est `planner:errors.saveFailed` côté app, mais l'indicateur du kit affiche `planner:saveStatus.error` (« Erreur ») avec « Réessayer » ; demande : confirmer que « Erreur » suffit sur le web, ou fournir un libellé plus précis pour l'état d'erreur.
- Pas de texte pour : « semaine non chargée, saisie bloquée » (le web réutilise `planner:errors.weekLoadFailed` + « Réessayer »), ni pour le bouton « Aujourd'hui » de l'en-tête (réutilise `common:today`, sans équivalent dans l'app où le sélecteur de semaine suffit).

## 12. Lot 6 : mentions « temps réel » rétablies, à valider par marketing
Le planning web est maintenant en temps réel (abonnement à `weekly_menus`, rattrapage au retour sur l'onglet). Rétabli **uniquement là où c'est devenu vrai** :

| Clé `web:` | Langue | Texte rétabli |
|---|---|---|
| `landing.features.household.description` | FR | « Famille ou colocation : chacun voit et modifie le même menu de la semaine, en temps réel. » |
| `landing.features.household.description` | EN | « Family or roommates: everyone sees and edits the same weekly menu, in real time. » |

**Laissés adoucis** (faux sur le web tant que les lots 7 et 8 ne sont pas faits : recettes et courses ne se mettent pas à jour en direct, alors que l'app le fait pour les courses via `useShoppingListRealtime`) : `landing.intro` (promesse sur recettes + planning + courses), `landing.householdStrip` (« toute la cuisine »), `landing.features.sync.*` (article coché aussitôt chez les autres : courses), `auth.heroText`. À rétablir au lot 8 si la liste de courses web passe en temps réel. **Fait au lot 8 pour `features.sync.*` seulement ; les trois autres restent adoucis, avec la raison : voir §15.**

**FAQ** (`src/content/support.{fr,en}.ts`) : aucune affirmation à retirer. La réponse « Planning » dit « les membres de ton foyer voient les changements » : vraie pour le web depuis ce lot. Restent à traiter hors lot 6 : « Dès qu'un membre du foyer coche un article, les autres le voient » (courses : vrai dans l'app, pas encore sur le web, lot 8) et « avec moins de fonctions que l'app » (lot 10). Contenu non modifié.

## 13. Lot 7 : recettes et livres
*Ajouté par `web-dev` (lot 7).* Les écrans reprennent les clés synchronisées de l'app (`recipes:*`, `common:*`) sans modification, y compris les messages d'extraction de `addFlow.ts` (`recipes:create.messages.*`) et les libellés de difficulté et d'unités (`recipes:difficulty.*`, `recipes:units.*`, les 9 unités). Trois noms accessibles manquent dans l'app ; provisoires dans `src/locales/web/{fr,en}.ts` (bloc `recipes`, marqué `TODO(contenu)`) :
- `TODO(contenu)` `web:recipes.bookEmojiLabel` : nom accessible du champ emoji d'un livre (l'app n'a qu'un exemple « 🍰 » en placeholder, sans libellé). Provisoire FR : « Emoji du livre » ; EN : « Cookbook emoji ».
- `TODO(contenu)` `web:recipes.visibilityAria` : nom accessible du choix Privé / Partagé avec le foyer (livre : création et en-tête). Provisoire FR : « Visibilité du livre » ; EN : « Cookbook visibility ».
- `TODO(contenu)` `web:recipes.filtersAria` : nom accessible du groupe de filtres (Tous, Facile, Moyen, Expert, Rapide, Favoris). Provisoire FR : « Filtres des recettes » ; EN : « Recipe filters ».
- Noms accessibles obtenus sans nouveau texte : l'icône « options » et le cœur d'une carte ajoutent le titre de la recette après le libellé de l'app (« Ajouter aux favoris, Gratin dauphinois »), les boutons « Retirer » des ingrédients et étapes ajoutent leur numéro (`recipes:editor.ingredientNumber` / `stepNumber`), les groupes d'onglets réutilisent `recipes:view.kicker`, `recipes:detail.editTitle`, `recipes:create.steps.review` et `recipes:editor.difficulty`.
- Écart assumé : `recipes:list.emptyFirst` dit « Ajoute ta première recette avec le bouton + en haut de l'écran. » ; sur le web le bouton est « Nouvelle recette » en haut de la page. À reformuler pour le web si marketing le souhaite (clé web dédiée).
- Écart assumé : `recipes:create.sourceHint` et `reviewHint` (« Pour continuer, ajoute… ») sont affichés sous les boutons désactivés, comme l'app. Les alertes de l'app « Source incomplète » et « Champs manquants » n'ont pas d'équivalent (le bouton « Continuer » est désactivé tant qu'il manque quelque chose) ; `create.missingFieldsMessage` n'est utilisé que si l'enregistrement est tenté avec un brouillon incomplet.
- Le recadrage 4:3 de la photo (sélecteur de l'app) n'existe pas dans le navigateur : aucun texte concerné.


## 14. Lot 8 : courses
*Ajouté par `web-dev` (lot 8).* L'écran reprend les clés synchronisées de l'app (`shopping:*`, `common:tabs.shopping`, `common:actions.*`, `recipes:units.*`, `recipes:editor.quantity`) sans modification, y compris les 6 libellés de rayons FR / EN (`shopping:categories.*`). Un seul texte manque :
- `TODO(contenu)` `web:shopping.categoryAria` : nom accessible du groupe de puces « rayon » qui apparaît sous la barre d'ajout dès qu'un nom est saisi (l'app affiche les puces sans libellé de groupe). Provisoire FR : « Rayon » ; EN : « Aisle ».
- Clés `web:shopping.*` retirées (devenues inutiles) : `kicker` (« Marché »), `toMeasure` (« À doser », texte de remplacement quand une ligne n'a ni quantité ni unité : l'app n'affiche rien, le web non plus désormais), `noMatchingRecipes` (remplacée par `shopping:toasts.noLinkedMeals`).
- Écarts de libellés à signaler : (1) le bouton d'ajout de la barre affiche « Ajouter l'article » (`shopping:addBar.add`, qui est dans l'app le seul nom accessible d'un bouton-icône) comme texte visible, faute d'icône seule sur le web ; (2) la case à cocher a pour nom « Cocher {{name}} » (`shopping:row.check`) qu'elle soit cochée ou non, comme l'app : l'état est porté par `aria-checked`, pas par le libellé ; (3) l'anneau de progression de l'en-tête (app : `n/m`) a pour nom « Courses » et pour valeur lue « 3/7 » (même manque que le §9 : une clé du type « 3 articles cochés sur 7 » le rendrait compréhensible).
- Le message « {{count}} ingrédients ajoutés depuis cette semaine » compte les lignes touchées (nouvelles + quantités mises à jour), comme l'app. Relancer « Depuis la semaine » une seconde fois **additionne de nouveau** les quantités numériques (même comportement que l'app) ; le message « La liste contient déjà tous ces ingrédients » n'apparaît que si rien ne change (ingrédients sans quantité, par exemple).

## 15. Lot 8 : mentions « temps réel » / « synchronisé » (à valider par marketing)
La liste de courses web est maintenant en temps réel (abonnement à `shopping_list_items`, rattrapage au retour sur l'onglet), y compris entre deux navigateurs du même compte. Rétabli **uniquement là où c'est devenu vrai** :

| Clé `web:` | Langue | Texte rétabli |
|---|---|---|
| `landing.features.sync.title` | FR | « Synchronisé en direct » (était « Toujours à jour ») |
| `landing.features.sync.description` | FR | « Un ingrédient coché par un membre du foyer apparaît aussitôt chez les autres. » |
| `landing.features.sync.title` | EN | « Synced live » (était « Always up to date ») |
| `landing.features.sync.description` | EN | « An item checked off by one household member shows up instantly for the others. » |

**Laissés adoucis, volontairement** : `landing.intro` (« Recettes perso, planning hebdomadaire et liste de courses partagés… » : l'ancienne version disait « synchronisés en temps réel » pour les trois ; les **recettes** ne se mettent pas à jour en direct, ni sur le web ni dans l'app, qui n'a de temps réel que pour le planning et les courses), `landing.householdStrip` (« toute la cuisine » inclut les recettes) et `auth.heroText` (« Synchronise ta cuisine sur tous tes appareils » : idem). Si marketing veut les rétablir, il peut le faire en pleine connaissance : ce n'est vrai que du planning et des courses. Autre piste : les nommer précisément (« Planning et courses synchronisés en direct »).

**FAQ** (`src/content/support.{fr,en}.ts`), vérifiée, **non modifiée** : (a) « Dès qu'un membre du foyer coche un article, les autres le voient » est vraie sur le web et dans l'app ; (b) « les articles sont rangés par rayon (…) » est vraie sur le web depuis ce lot ; (c) « Depuis la semaine (les ingrédients des repas de ton planning liés à une recette ; les repas notés sans recette n'ont pas d'ingrédients) » décrit exactement ce que fait le web (rapprochement par lien `recipeId`). **L'app, elle, rapproche encore par titre** (`handleGenerateFromWeek`) : une note libre qui porte le titre d'une recette y ajoute des ingrédients, pas sur le web. À corriger côté app pour que la FAQ soit vraie partout (voir le plan, lot 8, écarts) ; (d) « avec moins de fonctions que l'app » : lot 10. Les pages légales disent déjà « partagés en temps réel » (conditions) : vrai pour le planning et les courses.

## 16. Lot 9 : profil et foyer
*Ajouté par `web-dev` (lot 9).* L'écran reprend les clés synchronisées de l'app (`profile:*`, `common:*`, `auth:errors.delete*`, `onboarding:pseudo.available`, `recipes:editor.photo*`) sans modification, y compris le message d'invitation complet (`profile:household.shareMessage`) et « Copier l'invitation » / « Invitation copiée » (`profile:householdScreen.inviteSheet.copy` / `.copied`), qui remplacent les anciennes clés `web:household.*` (supprimées, ainsi que `web:profile.*`). Aucun texte nouveau n'a été inventé. Points à traiter par marketing :
- `TODO(contenu)` Nom accessible du bouton « Annuler » d'une invitation envoyée. L'app n'a que « Annuler » ; sur le web, chaque ligne ajoute l'adresse en texte masqué (« Annuler proche@example.test ») pour distinguer les boutons. Une clé du type « Annuler l'invitation à {{email}} » serait plus propre (FR et EN).
- `TODO(contenu)` (rappel de `web:settings.languageSystem` / `languageSystemCaption`, §9, toujours provisoires) : « Navigateur » à la place de « Téléphone », légende « Suit la langue de ton navigateur ({{language}}). ».
- Écart à signaler : `profile:householdScreen.intro` dit « en temps réel » pour le planning, les recettes et les courses ; sur le web (comme dans l'app) seuls le planning et les courses sont en temps réel. À reformuler pour les deux si marketing le souhaite.
- Écart à signaler : si le renouvellement de la session échoue parce qu'elle est expirée, supabase-js met fin à la session et le web renvoie aussitôt à la connexion : `auth:errors.deleteSessionExpired` (« Ta session a expiré. Reconnecte-toi… ») n'a pas le temps d'être lu. Le message hors ligne (`auth:errors.deleteOffline`) s'affiche bien dans la seconde confirmation.
- Pas de texte pour le bouton « Retour » de la vue détail sur mobile : réutilise `common:actions.back`.

## 17. Lot 10 : FAQ mise à jour (à valider par marketing)
*Ajouté par `web-dev` (lot 10).* Le web a atteint la parité fonctionnelle avec l'app (lots 5 à 9). Modification faite dans `src/content/support.fr.ts` et `support.en.ts` (réponse « Sur quels appareils… »), **suppression d'une proposition, aucun mot ajouté** :

| Langue | Avant | Après |
|---|---|---|
| FR | « …depuis un navigateur, mais avec moins de fonctions que l'app. » | « …depuis un navigateur. » |
| EN | « …from a browser, but with fewer features than the app. » | « …from a browser. » |

**Autres phrases de la FAQ vérifiées contre le web** (aucune modifiée, à trancher par marketing) :
- Vrai sur le web comme dans l'app : foyer (créer, rejoindre par code, invitations reçues, choix « garder pour moi / ajouter au foyer »), invitation (code ou e-mail enregistré, **aucun e-mail envoyé**, admin seulement), sources d'import (Lien web, Copier-coller, Manuel, photos non importées, « Lien source »), courses (3 façons de remplir, additions de quantités, 6 rayons, temps réel, « Vider les articles cochés »), suppression des données et du compte (zone sensible, double confirmation, photos de recettes non supprimées), gratuité, livres (privé / partagé, déplacer, supprimer un livre garde ses recettes), planning (déjeuner / dîner, note ou recette, vues Jour / Semaine, enregistrement automatique, foyer en direct, « Ajouter au planning »), quitter le foyer, connexion Google (Apple masqué sur le web par défaut).
- **Libellés qui diffèrent sur le web** (la FAQ décrit l'app mobile) : (1) « touche le bouton **+** (« Ajouter une recette »)» : sur le web le bouton s'appelle « Nouvelle recette » ; (2) « crée-en un avec **Nouveau livre** » : sur le web la liste des livres propose « Créer un livre » (clé `recipes:splitView.createBook`, vue tablette de l'app) ; (3) « Dans l'app, ouvre l'onglet **Profil** » : sur le web il n'y a pas d'onglet Profil, on y va par la pastille (photo) en haut à droite ; (4) langue : « **Téléphone** » (l'app) devient « Navigateur » sur le web (texte provisoire de `web:settings.languageSystem`, §9) ; (5) « Si ton téléphone n'est ni en français ni en anglais, l'app s'affiche en anglais » : vrai aussi pour le navigateur.
- **Phrase fausse pour un compte créé sur le web** : « Ouvre le lien **sur le téléphone où l'app est installée** : il rouvre l'app » (réponse sur l'e-mail de confirmation). Sur le web, le lien ramène sur le site (`/auth/callback`). Déjà signalé aux §10 (modèles d'e-mails). À reformuler : par exemple « ouvre le lien sur l'appareil où tu as créé ton compte ».
- La date de publication de l'Aide reste `[À COMPLÉTER]` (§8).

## 18. Lot 10 : aucun texte nouveau
La barre d'onglets réutilise `common:tabs.*`, `web:nav.mainLabel` et `home:header.openProfile` ; aucune clé ajoutée aux locales. Le libellé du logo (« Weatly », texte masqué visuellement sur tablette) vient de `APP_NAME`.

## 19. Codes d'invitation durcis : politique de confidentialité et message d'essais (à valider par marketing)
*Ajouté par `web-dev` (25/11/2026).* D'après les commits `2759cd4` et `f783dcf` de l'app. Textes à valider :
- Clé `profile:household.join.tooManyAttempts` (synchronisée depuis l'app, non modifiée) : FR « Trop d'essais. Réessaie plus tard. » ; EN « Too many attempts. Try again later. ». Affichée à la place de « Impossible de rejoindre le foyer… » quand le serveur renvoie `PT429`.
- **Une phrase ajoutée** à la rubrique « Foyer » de la politique de confidentialité (`src/content/privacy.fr.ts`, `privacy.en.ts`, section des données collectées), d'après le fait fourni par l'app, sans autre détail :
  - FR : « Un compteur d'essais de saisie du code d'invitation (identifiant de ton compte, nombre d'essais et heure) est conservé pour limiter les tentatives abusives, jusqu'à la suppression de ton compte. »
  - EN : « A counter of invite code entry attempts (your account ID, the number of attempts and the time) is kept to limit abusive attempts, until your account is deleted. »
  - À vérifier : la durée (« jusqu'à la suppression du compte ») et si la section « Suppression » doit la citer ; la date de mise à jour de la politique n'a pas été modifiée par cette phrase.

## 20. Réponses de marketing (16/12/2026) : §7 à §19, e-mails, testeurs

Typographie : apostrophe droite, « … », espace insécable avant « : ? ! » en FR. Rien n'est modifié dans le code ni dans les locales. Conditions, SIRET et relecture juridique : non traités.

### 20.1 Modèles d'e-mail Supabase (remplacent `cook-planner/marketing/emails-auth.md`)

**FR / EN** : Supabase n'a qu'**un modèle par type**, sans langue par destinataire. Chaque e-mail est donc **bilingue** : objet « FR · EN », français puis anglais, un seul bouton « FR · EN ». Une version par langue demanderait d'enregistrer la langue à l'inscription (métadonnée du compte, lue par le modèle) : c'est une modification de code, non recommandée pour l'instant.

À coller dans Authentication → Emails → Templates. L'ancien fichier parle du « téléphone où l'app est installée » et pointe vers `/terms`, qui n'est pas publiée : ne plus l'utiliser.

**À vérifier avant de coller** : Authentication → Providers → Email → « Email OTP Expiration » doit valoir `3600` (1 heure), sinon le texte est faux.

Usage réel d'après le code : seuls l'inscription et la réinitialisation sont déclenchées. L'app et le site n'ont ni changement d'adresse ni lien magique ; ces deux modèles sont prêts pour le dashboard ou une future fonction.

#### Confirm signup
Objet : `Confirme ton email · Confirm your email`

```html
<div style="background-color:#FDF8F1;color:#2D2D2A;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;padding:32px 20px;">
  <p style="color:#BC6C25;font-size:22px;font-weight:bold;">Weatly</p>
  <div lang="fr">
    <h2 style="font-size:22px;">Bienvenue&nbsp;!</h2>
    <p>Confirme l'adresse {{ .Email }} pour activer ton compte.</p>
    <p>Le lien expire au bout d'1 heure. Ouvre-le sur l'appareil où tu as créé ton compte.</p>
    <p style="color:#6B705C;">Ce n'est pas toi&nbsp;? Ignore cet email&nbsp;: sans clic, le compte n'est pas activé.</p>
  </div>
  <p style="margin:28px 0;"><a href="{{ .ConfirmationURL }}" style="background-color:#BC6C25;color:#FFFFFF;border-radius:10px;display:inline-block;padding:14px 24px;font-size:18px;font-weight:bold;text-decoration:none;">Confirmer · Confirm</a></p>
  <div lang="en">
    <h2 style="font-size:22px;">Welcome!</h2>
    <p>Confirm {{ .Email }} to activate your account.</p>
    <p>The link expires after 1 hour. Open it on the device where you created your account.</p>
    <p style="color:#6B705C;">Not you? Ignore this email: without a click, the account isn't activated.</p>
  </div>
  <p style="color:#6B705C;font-size:13px;line-height:20px;">Le bouton ne marche pas&nbsp;? Copie ce lien · Button not working? Copy this link:<br><a href="{{ .ConfirmationURL }}" style="color:#6B705C;word-break:break-all;">{{ .ConfirmationURL }}</a></p>
  <p style="color:#6B705C;font-size:13px;"><a href="https://weatly.net/privacy" style="color:#6B705C;">Confidentialité · Privacy</a> | <a href="mailto:contact@weatly.net" style="color:#6B705C;">contact@weatly.net</a></p>
</div>
```

#### Reset password
Objet : `Nouveau mot de passe · Reset your password`

```html
<div style="background-color:#FDF8F1;color:#2D2D2A;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;padding:32px 20px;">
  <p style="color:#BC6C25;font-size:22px;font-weight:bold;">Weatly</p>
  <div lang="fr">
    <h2 style="font-size:22px;">Un nouveau mot de passe</h2>
    <p>Tu as demandé à changer le mot de passe du compte {{ .Email }}.</p>
    <p>Le lien expire au bout d'1 heure. Ouvre-le sur l'appareil où tu as fait la demande.</p>
    <p style="color:#6B705C;">Ce n'est pas toi&nbsp;? Ignore cet email&nbsp;: ton mot de passe ne change pas.</p>
  </div>
  <p style="margin:28px 0;"><a href="{{ .ConfirmationURL }}" style="background-color:#BC6C25;color:#FFFFFF;border-radius:10px;display:inline-block;padding:14px 24px;font-size:18px;font-weight:bold;text-decoration:none;">Choisir · Choose</a></p>
  <div lang="en">
    <h2 style="font-size:22px;">A new password</h2>
    <p>You asked to change the password for {{ .Email }}.</p>
    <p>The link expires after 1 hour. Open it on the device where you made the request.</p>
    <p style="color:#6B705C;">Not you? Ignore this email: your password stays the same.</p>
  </div>
  <p style="color:#6B705C;font-size:13px;line-height:20px;">Le bouton ne marche pas&nbsp;? Copie ce lien · Button not working? Copy this link:<br><a href="{{ .ConfirmationURL }}" style="color:#6B705C;word-break:break-all;">{{ .ConfirmationURL }}</a></p>
  <p style="color:#6B705C;font-size:13px;"><a href="https://weatly.net/privacy" style="color:#6B705C;">Confidentialité · Privacy</a> | <a href="mailto:contact@weatly.net" style="color:#6B705C;">contact@weatly.net</a></p>
</div>
```

#### Change email address
Objet : `Confirme ta nouvelle adresse · Confirm your new email`

```html
<div style="background-color:#FDF8F1;color:#2D2D2A;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;padding:32px 20px;">
  <p style="color:#BC6C25;font-size:22px;font-weight:bold;">Weatly</p>
  <div lang="fr">
    <h2 style="font-size:22px;">Changement d'adresse</h2>
    <p>Une demande a été faite pour remplacer {{ .Email }} par {{ .NewEmail }}.</p>
    <p>Confirme si c'est bien toi. Le lien expire au bout d'1 heure.</p>
    <p style="color:#6B705C;">Ce n'est pas toi&nbsp;? Ne clique pas et écris-nous à contact@weatly.net.</p>
  </div>
  <p style="margin:28px 0;"><a href="{{ .ConfirmationURL }}" style="background-color:#BC6C25;color:#FFFFFF;border-radius:10px;display:inline-block;padding:14px 24px;font-size:18px;font-weight:bold;text-decoration:none;">Confirmer · Confirm</a></p>
  <div lang="en">
    <h2 style="font-size:22px;">Email change</h2>
    <p>Someone asked to replace {{ .Email }} with {{ .NewEmail }}.</p>
    <p>Confirm if it was you. The link expires after 1 hour.</p>
    <p style="color:#6B705C;">Not you? Don't click, and write to us at contact@weatly.net.</p>
  </div>
  <p style="color:#6B705C;font-size:13px;line-height:20px;">Le bouton ne marche pas&nbsp;? Copie ce lien · Button not working? Copy this link:<br><a href="{{ .ConfirmationURL }}" style="color:#6B705C;word-break:break-all;">{{ .ConfirmationURL }}</a></p>
  <p style="color:#6B705C;font-size:13px;"><a href="https://weatly.net/privacy" style="color:#6B705C;">Confidentialité · Privacy</a> | <a href="mailto:contact@weatly.net" style="color:#6B705C;">contact@weatly.net</a></p>
</div>
```

#### Magic link
Objet : `Ton lien de connexion · Your login link`

```html
<div style="background-color:#FDF8F1;color:#2D2D2A;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;padding:32px 20px;">
  <p style="color:#BC6C25;font-size:22px;font-weight:bold;">Weatly</p>
  <div lang="fr">
    <h2 style="font-size:22px;">Ton lien de connexion</h2>
    <p>Connecte-toi au compte {{ .Email }} sans mot de passe.</p>
    <p>Le lien expire au bout d'1 heure. Ouvre-le sur l'appareil où tu as fait la demande.</p>
    <p style="color:#6B705C;">Ce n'est pas toi&nbsp;? Ignore cet email et ne transfère ce lien à personne.</p>
  </div>
  <p style="margin:28px 0;"><a href="{{ .ConfirmationURL }}" style="background-color:#BC6C25;color:#FFFFFF;border-radius:10px;display:inline-block;padding:14px 24px;font-size:18px;font-weight:bold;text-decoration:none;">Se connecter · Log in</a></p>
  <div lang="en">
    <h2 style="font-size:22px;">Your login link</h2>
    <p>Log in to {{ .Email }} without a password.</p>
    <p>The link expires after 1 hour. Open it on the device where you made the request.</p>
    <p style="color:#6B705C;">Not you? Ignore this email and don't forward this link to anyone.</p>
  </div>
  <p style="color:#6B705C;font-size:13px;line-height:20px;">Le bouton ne marche pas&nbsp;? Copie ce lien · Button not working? Copy this link:<br><a href="{{ .ConfirmationURL }}" style="color:#6B705C;word-break:break-all;">{{ .ConfirmationURL }}</a></p>
  <p style="color:#6B705C;font-size:13px;"><a href="https://weatly.net/privacy" style="color:#6B705C;">Confidentialité · Privacy</a> | <a href="mailto:contact@weatly.net" style="color:#6B705C;">contact@weatly.net</a></p>
</div>
```

### 20.2 Validés sans changement (FR et EN)

- §7 : `landing.householdStrip`, `landing.features.household.description` ; EN de `landing.intro`.
- §6 et §7 : `landing.note`, `title`, `whyTitle`, `whyText`, `tag`, `householdStripLabel`, `ctaSignUp`, `features.household.title`, `features.shopping.*` ; `auth.backHome`, `tag`, `securityNote` ; `nav.mainLabel`, `notFound.*`, `common.confirm` ; `seo.*`.
- §8 : titres « Utilisation par des mineurs » / « Use by minors », « Nous contacter » / « Contact us ».
- §9, §11 : `planner.viewAria` ; avatars et illustrations d'états vides en `alt=""` (décoratifs, le nom ou le titre est à côté).
- §13, §14 : `bookEmojiLabel`, `visibilityAria`, `filtersAria`, `shopping.categoryAria` ; noms accessibles combinés (« Ajouter aux favoris, {titre} »).
- §15 : `landing.features.sync.title` ; `intro`, `householdStrip` et `heroText` restent sans « temps réel ».
- §16 : `settings.languageSystem`, `languageSystemCaption`. §17 : suppression de « moins de fonctions que l'app ». §18 : rien.
- §19 : `profile:household.join.tooManyAttempts` (« Trop d'essais. Réessaie plus tard. » / « Too many attempts. Try again later. »).
- `recipes:create.messages.sessionExpired` et `auth:errors.deleteSessionExpired` (FR et EN).
- Code de foyer : aucun texte de l'app ni du site n'annonce de longueur, de format ou d'exemple. Rien à changer, et ne pas en ajouter.
- Mot de passe : `auth:validation.passwordTooShort`, `ruleMinLength`, `ruleLettersDigits`.

### 20.3 Corrections

| Clé | Langue | Ancien | Nouveau |
|---|---|---|---|
| `web:landing.intro` | FR | « …partagés avec ton foyer, entre coloc ou en famille. » | « Recettes perso, planning hebdomadaire et liste de courses partagés avec ton foyer, en famille ou en coloc. » |
| `web:landing.features.recipes.title` | FR | « Vos recettes, pas un catalogue imposé » | « Tes recettes, pas un catalogue imposé » |
| `web:landing.features.recipes.description` | FR | « Importez vos recettes depuis un lien ou un texte collé, avec photos et étapes. » | « Importe une recette depuis un lien ou un texte collé, puis complète-la avec tes photos. » |
| `web:landing.features.recipes.description` | EN | « Import your recipes from a link or pasted text, with photos and steps. » | « Import a recipe from a link or pasted text, then add your own photos. » |
| `web:landing.features.sync.description` | FR | « Un ingrédient coché par un membre du foyer apparaît aussitôt chez les autres. » | « Un article coché par un membre du foyer l'est aussitôt pour les autres. » |
| `web:auth.heroTitle` | FR | « Le prochain grand repas de ta famille commence ici. » | « Le prochain bon repas de ton foyer commence ici. » |
| `web:auth.heroTitle` | EN | « Your family's next big meal starts here. » | « Your household's next great meal starts here. » |
| `web:auth.heroText` | EN | « Find your kitchen on all your devices. » | « Your kitchen, on all your devices. » |
| `web:auth.signUpSentNote` | FR | « Clique sur le lien dans l'email pour confirmer ton compte. » | « Clique sur le lien dans l'email pour confirmer ton compte. Il expire au bout d'1 heure. » |
| `web:auth.signUpSentNote` | EN | « Click the link in the email to confirm your account. » | « Click the link in the email to confirm your account. It expires after 1 hour. » |
| `web:auth.forgotSentNote` | FR | « Le lien t'amène sur le choix de ton nouveau mot de passe. » | « Le lien te permet de choisir un nouveau mot de passe. Il expire au bout d'1 heure. » |
| `web:auth.forgotSentNote` | EN | « The link takes you to choosing your new password. » | « The link lets you choose a new password. It expires after 1 hour. » |
| `web:auth.linkExpired` | FR | « …Reconnecte-toi, ou demande un nouveau lien. » | « Ce lien a expiré ou a déjà été utilisé. Connecte-toi, ou demande un nouveau lien. » |
| `web:nav.kitchen` | FR / EN | « Cuisine de {{name}} » / « {{name}}'s Kitchen » | « {{name}} » (voir 20.6) |
| `auth:validation.passwordLettersDigits` (app) | FR | « Inclure lettres et chiffres. » | « Ajoute des lettres et au moins un chiffre. » |
| `auth:validation.passwordLettersDigits` (app) | EN | « Include letters and numbers. » | « Add letters and at least one number. » |
| `planner:saveStatus.error` (app, confort) | FR / EN | « Erreur » / « Error » | « Non enregistré » / « Not saved » |
| `recipes:list.emptyFirst` (clé web dédiée) | FR | « …avec le bouton + en haut de l'écran. » | « Ajoute ta première recette avec « Nouvelle recette », en haut de la page. » |
| `recipes:list.emptyFirst` (clé web dédiée) | EN | « …with the + button at the top of the screen. » | « Add your first recipe with "New recipe", at the top of the page. » |

### 20.4 « Temps réel » : `profile:householdScreen.intro` et `onboarding:household.text`
La même affirmation fausse figure aux deux endroits. Seuls Planning et Courses se synchronisent en direct.

| Clé (app) | FR | EN |
|---|---|---|
| `profile:householdScreen.intro` | « Un foyer partage le planning, les recettes et la liste de courses. Le planning et les courses se mettent à jour en direct. » | « A household shares the planner, recipes, and shopping list. The planner and shopping list update live. » |
| `onboarding:household.text` | même texte | même texte |

### 20.5 Nouvelles clés d'accessibilité (à créer et à brancher)

| Clé proposée | FR | EN |
|---|---|---|
| anneau semaine `…_one` | « {{count}} repas planifié sur {{total}} » | « {{count}} of {{total}} meals planned » |
| anneau semaine `…_other` | « {{count}} repas planifiés sur {{total}} » | « {{count}} of {{total}} meals planned » |
| anneau courses `…_one` | « {{count}} article coché sur {{total}} » | « {{count}} of {{total}} items checked » |
| anneau courses `…_other` | « {{count}} articles cochés sur {{total}} » | « {{count}} of {{total}} items checked » |
| règle de mot de passe remplie | « Règle respectée » | « Requirement met » |
| règle de mot de passe manquante | « Règle manquante » | « Requirement missing » |
| annuler une invitation | « Annuler l'invitation à {{email}} » | « Cancel the invite for {{email}} » |

### 20.6 Modifications de code nécessaires
1. `AppHeader.tsx` : la puce affiche le **début de l'adresse email**, pas le pseudo. Utiliser le pseudo, comme l'app (et la valeur `{{name}}` évite « Cuisine de Alice »).
2. Brancher les clés du §20.5.
3. `ProfilePage/modals.tsx` : retirer `aria-label` sur le paragraphe du code (inutile sur un `<p>`, et il répète le texte).
4. Reporter les corrections de 20.3 et 20.4 : clés `web:` dans `src/locales/web/`, clés de l'app dans `cook-planner/locales` puis `npm run sync:locales`.
5. Confort : le message de session expirée à la suppression du compte n'a pas le temps d'être lu (§16).

### 20.7 Politique, §19 : phrase sur le compteur (à remplacer)
La table enregistre les codes **refusés**, et une ligne est créée dès qu'un code est saisi.

- FR : « Quand tu saisis un code d'invitation, nous enregistrons l'identifiant de ton compte, le nombre de codes refusés et l'heure à laquelle ce décompte a commencé, pour limiter les essais abusifs. Ces informations sont conservées jusqu'à la suppression de ton compte. »
- EN : « When you enter an invite code, we record your account ID, the number of rejected codes and the time this count started, to limit abusive attempts. This information is kept until your account is deleted. »

La durée correspond à la migration (suppression en cascade avec le compte). « Effacer toutes mes données » ne l'efface pas, ce qui est cohérent. Mettre à jour la date de la politique à la publication.

### 20.8 Aide (`src/content/support.{fr,en}.ts`)

| Réponse | FR (nouveau) | EN (nouveau) |
|---|---|---|
| email non reçu | « Ouvre le lien sur l'appareil où tu as fait ta demande. Il expire au bout d'1 heure. » (remplace la dernière phrase) | « Open the link on the device where you made the request. It expires after 1 hour. » |
| import | « …touche **+** dans l'app, ou **Nouvelle recette** sur le site, puis choisis une source : » | « …tap **+** in the app, or **New recipe** on the website, then choose a source: » |
| livres | « …crée-en un avec **Nouveau livre** (sur le site : **Créer un livre**)… » | « …create one with **New cookbook** (on the website: **Create a cookbook**)… » |
| foyer | après « puis **Mon foyer** » : « (sur le site, touche ta photo en haut à droite) » | « (on the website, click your photo at the top right) » |
| langue | après « **Téléphone** (…) » : « ou **Navigateur** sur le site » | « or **Browser** on the website » |

**Contradiction à corriger** : l'Aide dit que les photos de recettes ne sont pas supprimées automatiquement, la politique dit le contraire. Si `recipe-media`, `delete-account` et la migration `20261113100000` sont déployés, remplacer ce paragraphe par :
- FR : « Les photos de tes recettes sont aussi supprimées. Exception : les photos des recettes gardées pour les autres membres de ton foyer restent tant que ces recettes existent. Plus de détails dans la [politique de confidentialité](/privacy). »
- EN : « Your recipe photos are deleted too. Exception: photos of recipes kept for other household members stay as long as those recipes exist. More details in our [Privacy Policy](/en/privacy). »

### 20.9 Message aux testeurs
À envoyer seulement après la requête de régénération (`docs/mise-en-production.md` §6) : la migration seule **garde** les anciens codes valides.

- FR : « Pour mieux protéger les foyers, les anciens codes d'invitation ne fonctionnent plus. Le nouveau code est dans l'onglet Profil, rubrique Mon foyer, en touchant « Inviter un membre ». Si tu es déjà dans un foyer, tu n'as rien à faire. Pour inviter quelqu'un, vérifie d'abord que vous avez tous les deux la dernière version de l'app. »
- EN : « To better protect households, old invite codes no longer work. You'll find the new code in the Profile tab, under My household, by tapping "Invite a member". If you're already in a household, you don't need to do anything. To invite or join someone, make sure you both have the latest version of the app. »

### Prochaines actions
1. Vérifier l'expiration à 3600 s, coller les quatre modèles et tester inscription et réinitialisation, depuis le site puis depuis l'app.
2. Vérifier la régénération des codes (`select count(*) from public.households where length(invite_code) < 12;` doit renvoyer 0), puis envoyer le message.
3. Faire appliquer 20.3, 20.4, 20.7 et 20.8, puis les changements de code de 20.6.


### Statut côté web (16/12/2026)
- Fait : clés `web:` de §20.3 ; `web:recipes.emptyFirst` ; puce de l'en-tête (pseudo) et `aria-label` du code (§20.6, points 1 et 3) ; phrase de §20.7 ; Aide §20.8.
- Fait ensuite : locales de l'app synchronisées (commit `93da72a`) et clés du §20.5 branchées (§20.6, point 2), sans doublon `web:`.
- Reste aussi : date de la politique à la publication ; §20.6, point 5 (confort).

## Page relais `public/open-app.html` (16/12/2026) — textes provisoires à relire

Page ouverte par les e-mails demandés depuis l'app (FR et EN sur la même page). Textes écrits par le développement, à valider : « Termine dans l'application », « Ouvrir Weatly », « Pas l'application sur cet appareil ? », « Continuer sur le web », « Ce lien est incomplet », « Redemande un e-mail depuis Weatly. »

## Aide : réglage « Apparence » de l'app (18/12/2026)

L'app a un nouveau réglage **Profil → Paramètres → Apparence** (Clair / Sombre / Système). La page Aide ne le mentionne pas encore : une question « Comment passer en thème sombre ? » (FR/EN) est à rédiger. La question sur la langue dit maintenant « Système » à la place de « Téléphone » (modification faite le 18/12/2026, page datée du même jour).

## Planning web sur ordinateur (21/12/2026) — textes validés par le marketing

Demande n°3 « Version web sur ordinateur ». Textes validés et appliqués (`src/locales/web/{fr,en}.ts`, plus de `TODO(contenu)` pour ces clés) :
- `web:planner.panelHint` — FR « Choisis un créneau, ou glisse une recette sur le planning. » ; EN « Pick a slot, or drag a recipe onto the planner. »
- `web:planner.addToShopping` — FR « Ajouter les ingrédients aux courses » ; EN « Add ingredients to the shopping list ». Les messages qui suivent réutilisent `shopping:toasts.*` et `shopping:errors.generateFailed`.
- Action « Déplacer » du menu ⋯ d'un repas (alternative au glisser-déposer, WCAG 2.5.7) : `web:planner.move` (« Déplacer » / « Move »), `web:planner.moveHelper` (« Vers un autre jour ou un autre repas » / « To another day or meal »), `web:planner.moveTitle` (« Déplacer « {{title}} » » / « Move “{{title}}” »), `web:planner.moveHint` (« Si le créneau est pris, les deux repas sont échangés. » / « If the slot is taken, the two meals swap places. »). Même comportement que le glisser : échange.
- Carte profil du menu de gauche : « {nom du foyer} · » + `profile:householdScreen.membersCount` ; rien sans foyer.

Décision : ni « 9 / 14 repas » ni « 5 repas à prévoir » (l'anneau de progression de l'app est gardé). Les placeholders des maquettes (« Rechercher une recette… », « Une note (restes, resto…) ») ne sont pas repris : les clés de l'app sont utilisées.

## Thème sombre (22/12/2026) — aucun texte manquant

Réglage « Apparence » du profil (Paramètres) : libellés et phrase de l'app, clés `profile:settings.appearance.{label,light,dark,system,systemCaption}` (déjà synchronisées depuis l'app, FR et EN). Rien à rédiger.

## Demande n°4 : espace, boutons, fiche recette (22/12/2026)

Aucun texte nouveau. Manque : la ligne « Ajouter une photo de ce plat » que la maquette `recette-a.html` montre quand la recette n'a pas de photo n'est pas reprise (aucune clé existante ; l'app n'a que « + Ajouter » dans l'éditeur). Sans photo, le bandeau disparaît et les étapes remontent ; à valider : texte et action (ouvrir « Modifier »).
