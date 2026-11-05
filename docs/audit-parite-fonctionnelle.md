# Audit de parité fonctionnelle : weatly-web vs app Weatly

*Rédigé le 26 octobre 2026 par l'agent `web-architect`. Lecture seule : aucun fichier de `src/`, de `package.json` ni de `cook-planner` n'a été modifié.*

## 0. Méthode et niveau de preuve

- **Web** : `weatly-web` sur `develop`, avec les modifications non commitées de l'utilisateur (`App.tsx`, `styles.css`, `Footer.tsx`, `constants.ts`, `types.ts`, `ProfilePage/index.tsx`, et les nouveaux `LandingPage.tsx`, `PrivacyPage.tsx`, `SupportPage.tsx`, `lib/eraseUserData.ts`). `npm run typecheck` et `npm run build` passent (bundle unique de 513 kB, 145 kB gzip).
- **App** : `cook-planner` (Expo, i18n FR/EN, migrations Supabase jusqu'au 24/10/2026).
- Légende de la colonne **Preuve** : **V** = vérifié en lisant le code ; **S** = supposé (déduit, non exécuté). Aucun test n'a été lancé contre une vraie base Supabase.
- Effort : **S** ≤ 1 jour, **M** 2 à 5 jours, **L** > 1 semaine (pour un développeur seul).

### Constat préalable : le web n'utilise déjà presque plus React Native

Le graphe d'imports depuis `src/main.tsx` (analysé statiquement) montre que l'application réellement servie passe par `App.tsx` → `src/web/**`, écrit en HTML/CSS. Seuls **3 shims** sont encore atteints :

| Shim atteint | Importé par | Ce qu'il fait |
|---|---|---|
| `shims/async-storage.ts` | `lib/supabase.js` | Enrobe `localStorage` |
| `shims/expo-image-picker.ts` | `lib/mediaUpload.ts` | Ouvre un `<input type="file">` |
| `shims/expo-image-manipulator.ts` | `lib/mediaUpload.ts` | **Ne fait rien** (pas de conversion JPEG, pas de compression) |

`react-native-web` **n'est pas installé** (absent de `package.json` et de `node_modules`) ; le README est obsolète sur ce point. Environ **95 fichiers** (`src/app/**`, `src/components/**`, `src/contexts/**`, `src/features/*/screens|components|hooks/**`, `src/theme/**`, 10 shims sur 13, `src/types/react-native-web.d.ts`) sont du **code mort** : jamais importés à l'exécution, mais toujours compilés par `tsc` et repris par les alias de `vite.config.ts` / `tsconfig.json`.

Conséquence : sortir de React Native coûte peu (suppression + 3 petits remplacements). **Le vrai chantier est la parité fonctionnelle**, détaillée ci-dessous.

## 1. Écarts bloquants (intégrité des données et sécurité)

Ces points ne sont pas des « fonctions en moins » : ils cassent ou exposent des données partagées avec l'app. À traiter avant toute migration de framework.

| # | Écart | Détail | Preuve | Effort |
|---|---|---|---|---|
| B1 | **Le planning enregistré par le web est illisible par l'app** | Le web écrit `days[i] = { label, lunch: {recipe}, dinner: {recipe} }` (`web/utils/planner.ts`). L'app retrouve chaque jour par la clé **`day`** (`normalizeDays` dans `features/planner/utils/helpers.ts` : `value.find(item => item.day === template.day)`). Sans `day`, l'app affiche une semaine vide, puis peut l'écraser à son prochain enregistrement. | V (lecture des deux normaliseurs), effet à l'exécution S | S |
| B2 | **Le web efface les liens de recettes, statuts et notes du planning** | `normalizeMeal` ne garde que `recipe` : `recipeId`, `status: "tentative"` et `notes` posés par l'app sont supprimés dès que le web enregistre la semaine (accueil ou planning). | V | S |
| B3 | **« Effacer toutes mes données » sur le web supprime le foyer de tous les membres** | `src/lib/eraseUserData.ts` (non commité) supprime les foyers dont l'utilisateur est propriétaire (`households.delete()`, cascade sur membres et contenus). L'app appelle `rpc("detach_me_from_household")` : contenu réattribué, rôle d'admin transmis, foyer supprimé seulement si on est seul (migrations `20261024120000` et `20261024130000`). Le texte de la modale web dit aussi « ton foyer [sera] supprimé », ce qui est faux côté app. | V | S |
| B4 | **Invitation par email = ajout direct au foyer, sans acceptation** | `ProfilePage` résout l'email (`resolve_household_member_by_email`, puis repli `profiles.ilike("email")`) et insère directement dans `household_members`. Révèle aussi si une adresse a un compte (« Email introuvable »). L'app enregistre une ligne `household_invites` que la personne accepte ou refuse. | V | M |
| B5 | **Rejoindre un foyer par le pseudo de l'admin** | Le web cherche `profiles.pseudo` puis s'insère dans le foyer de ce propriétaire, sans code. L'app utilise `resolve_household_by_invite_code`. Toute personne connaissant un pseudo peut rejoindre le foyer. | V | S |
| B6 | **Photos de recettes jamais nettoyées** | Web et app envoient les photos dans `media/recipes/<userId>/…` (URL publique). Ni `eraseUserData` (web et app) ni la fonction `delete-account` ne nettoient ce dossier (seulement `profiles/<userId>`). Écart déjà relevé par `marketing/site-web/privacy-ecarts.md` §4.1 ; la correction est **côté backend/app** et le web doit suivre. | V | S (web) |
| B7 | **Livres de recettes stockés dans le navigateur** | Le web garde les livres dans `localStorage` (`recipe-books:<foyer>`), donc invisibles dans l'app, pour les autres membres et sur un autre navigateur. L'app utilise la table `recipe_books` (+ `recipes.book_id`, `emoji`, migrations `20260911120000` et `20260912090000`). | V | M |
| B8 | **Photos envoyées avec un faux type** | Le shim `manipulateAsync` ne convertit rien : un PNG ou un HEIC part avec `contentType: image/jpeg` et l'extension `.jpg`, sans réduction de taille. | V | S |

Point **backend** observé au passage (hors périmètre web, à signaler) : la politique RLS d'insertion de `household_members` (`20260415090000`) accepte `user_id = auth.uid()` pour n'importe quel `household_id`. Le code d'invitation n'est donc vérifié que côté client ; B5 en est la conséquence visible. La table `profiles` est lisible par tout utilisateur connecté, emails compris. Non modifié, à confirmer dans la base en production.

## 2. Tableau de parité écran par écran

Colonnes : **Web** = présent sur le site ? **Identique ?** = même comportement que l'app.

### 2.1 Authentification

| Fonction (app) | Web | Identique ? | Écart | Preuve | Effort |
|---|---|---|---|---|---|
| Connexion email + mot de passe | Oui | Partiel | Messages d'erreur en dur en FR (`formatAuthError`), pas les clés `auth.errors.*` | V | S |
| Inscription + règles de mot de passe (8 caractères, lettres et chiffres) | Partiel | Non | Pas de validation des règles ni de confirmation ; pas d'écran « email envoyé » avec renvoi et minuterie (`auth.signUpSent`, `auth.mailSent.*`) | V | M |
| Mot de passe oublié + nouveau mot de passe | **Non** | — | Aucun écran. `consumeAuthRedirect` accepte un jeton `recovery` mais rien ne propose de choisir un mot de passe (`updateUser`) | V | M |
| Google | Oui | Partiel | `redirectTo` = racine du site ; à vérifier dans les Redirect URLs Supabase | V / S | S |
| Apple | Affiché | Non | L'app réserve Apple à iOS (`auth.errors.appleIosOnly`). Sur le web, « Sign in with Apple » demande un Services ID configuré : non vérifié | S | S (masquer) à M (configurer) |
| Mentions légales à l'inscription (`auth.signUp.legal`) | Non | — | Absentes | V | S |

### 2.2 Onboarding (premier lancement)

| Fonction | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| Choix du pseudo (disponibilité), photo, foyer (créer / code / invitation reçue), inviter (`onboarding.*`, `profiles.onboarding_completed_at`, `useOnboardingGate`) | **Non** | Le web crée un pseudo automatiquement (`ensureProfileRecord`) et ne lit pas `onboarding_completed_at`. Un compte créé sur le web arrivera dans l'app sans onboarding fait, ou l'inverse : la règle est à définir | V | L |

### 2.3 Accueil

| Fonction | Web | Identique ? | Écart | Preuve | Effort |
|---|---|---|---|---|---|
| Salutation | Oui | Non | Web : partie de l'email avant « @ » ; app : pseudo (`home.header.greeting`) | V | S |
| Carte semaine (repas manquants, aujourd'hui, ouvrir la recette) | Partiel | Non | Web : pourcentage + saisie libre du menu du jour **avec enregistrement automatique** (déclenche B1/B2). App : carte de lecture, liens vers recettes | V | M |
| Dernières recettes | Oui | Partiel | Le clic mène à la liste, pas à la recette | V | S |
| Résumé des courses (`home.shopping.*`) | **Non** | — | Absent | V | S |

### 2.4 Planning

| Fonction | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| Semaine courante, déjeuner/dîner | Oui | Champs texte libres seulement | V | — |
| Navigation entre semaines, sélecteur de semaine (`weekPicker`) | **Non** | Bouton « Changer de date » sans action | V | M |
| Vue jour / vue semaine (`header.dayView/weekView`) | Non | — | V | M |
| Choisir une recette (« Qu'est-ce qu'on mange ? », recherche, `recipeId`) | **Non** | — | V | M |
| Note libre, lier / délier une note à une recette | Non | — | V | S |
| Repas à confirmer (`status: tentative`) | Non | Écrasé (B2) | V | S |
| Enregistrement automatique + indicateur (`saveStatus.*`) | Non | Bouton « valider » manuel ; accueil en auto. Pas de gestion des conflits | V | M |
| Temps réel entre membres (`usePlannerRealtime`, migration `20261024100000`) | **Non** | — | V | M |
| « Imprimer le menu », « Générer les courses » | Boutons morts | Sans action (l'impression n'existe pas dans l'app : à retirer ou à décider) | V | S |
| Avatars du foyer | Faux | Pile d'avatars codée en dur (`initiale`, « F », « + ») | V | S |

### 2.5 Recettes et livres

| Fonction | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| Liste, lecture, modification, suppression | Oui | L'enregistrement d'une modification ignore l'erreur Supabase (`submitEdit`) | V | S |
| Livres partagés (table `recipe_books`, emoji, renommer, supprimer, déplacer, ajouter des recettes à un livre) | **Faux** | localStorage (B7) | V | M |
| Favoris (`recipes.is_favorite`) | **Non** | — | V | S |
| Recherche dans les recettes | **Non** | — | V | S |
| Ajouter une recette au planning (`AddRecipeToPlannerModal`, remplacement) | **Non** | — | V | M |
| Unités : `pièce, unité, ml, gr, kg, l, càs, càc, pincée` | Partiel | Web : 4 unités seulement ; une recette de l'app en `kg` ou `càs` s'affiche mais ne se modifie pas proprement (S) | V / S | S |
| Durée (`DurationField`), difficulté traduite (`difficultyLabel`) | Partiel | Valeurs FR stockées, affichage non traduit | V | S |
| Photos multiples, couverture | Oui | B8 | V | S |

### 2.6 Ajout de recette (3 sources de l'app)

| Source | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| **Lien web** | Oui | Même analyseur (copie ancienne de `addFlow.ts`) et même fonction `recipe-html` (CORS ouvert). Le repli `fetch(url)` direct échouera presque toujours en navigateur (CORS) : à retirer côté web | V / S | S |
| **Copier-coller** | Oui | Copie ancienne de l'analyseur : diverge de l'app (l'app a évolué, ex. unités) | V | S |
| **Manuel** | Oui | — | V | — |
| « Photo » (« Analyse caméra bientôt disponible ») | **En trop** | L'app n'a plus que 3 sources (`RecipeSourceType = "url" \| "paste" \| "manual"`). Retirer l'option désactivée | V | S |
| Brouillon local, reprise | Oui | Clé `recipe-add-flow:` identique | V | — |
| Explorer / Marmiton | Absent | Conforme (supprimé de l'app) | V | — |

### 2.7 Courses

| Fonction | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| Ajouter, cocher, supprimer, vider les cochés | Oui | — | V | — |
| Depuis une recette | Oui | — | V | — |
| Depuis la semaine | Partiel | Rapproche les repas **par titre** (pas par `recipeId`) et filtre par `month` du jour : une semaine à cheval sur deux mois n'est pas trouvée | V | S |
| Rayons (`category`, `categorizeItem.ts`, mots-clés FR/EN) | **Non** | La colonne `category` n'est ni lue ni écrite : les articles ajoutés sur le web n'ont pas de rayon dans l'app | V | M |
| Temps réel | Oui | Canal Supabase présent | V | — |

### 2.8 Profil et foyer

| Fonction | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| Pseudo | Oui | Pas de contrôle « déjà pris » avant enregistrement | V | S |
| Photo de profil | **Non** | Affichée, pas modifiable | V | S |
| Créer un foyer | Oui | Ne propose pas de partager le contenu personnel (`migrate_my_data_to_household`) ; migre en silence au chargement (`migrateOwnerDataToHousehold`) | V | S |
| Rejoindre par **code** | **Non** | Par pseudo (B5) | V | M |
| Inviter par email (invitation enregistrée, annulable) | **Non conforme** | B4 | V | M |
| Invitations reçues : accepter / refuser | **Non** | — | V | M |
| Partager le code d'invitation | Non | — | V | S |
| Renommer le foyer, retirer un membre, promouvoir (transfert d'admin), quitter, quitter avec transfert, supprimer le foyer (`delete_my_household`) | **Non** | — | V | M |
| Se déconnecter | Oui | — | V | — |
| Effacer toutes mes données | Oui | **B3** | V | S |
| Supprimer mon compte (`delete-account`) | Oui (non commité) | Même fonction. Message de la modale trop large pour un foyer à plusieurs (même écart que l'app, handoff du 25/10) | V | S |
| Paramètres → langue, aide, confidentialité | Partiel | Pas de langue ; liens dans le pied de page seulement | V | S |

### 2.9 Langue FR / EN

| Fonction | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| Textes depuis `locales/fr|en/*.json` (9 domaines, 892 lignes FR) | **Non** | Tout le web est en français écrit en dur dans le JSX | V | L |
| Sélecteur de langue (système / FR / EN, `weatly.languagePreference`) | **Non** | — | V | S (une fois l'i18n en place) |
| Dates localisées (`lib/i18n/dates.ts`) | Non | `date-fns/locale/fr` en dur | V | S |
| Textes en anglais résiduels | — | `Settings` (pied de page, sans lien), `'s Kitchen` (barre du haut), placeholder `chef@weatly.app` (mauvais domaine) | V | S |

### 2.10 Pages publiques, légal, aide

| Page | Web | Écart | Preuve | Effort |
|---|---|---|---|---|
| Landing `/` | Oui (non commitée) | FR seulement ; pas de version `/en` | V | S |
| Confidentialité `/privacy` | Oui (non commitée) | **Texte obsolète** : 6 écarts « bloquants » listés dans `marketing/site-web/privacy-ecarts.md` §2 (import par texte collé décrit comme envoyé au serveur, invitations « par email », hébergement « en France », transferts hors UE, suppression du foyer, durées). Textes corrigés FR/EN prêts au §3 avec des `[À COMPLÉTER]` | V | S (après décisions) |
| Conditions `/terms` | **Non** | Brouillons `terms-fr.md` / `terms-en.md` ; liens déjà présents dans les emails d'authentification | V | S |
| Aide `/support` | Oui (non commitée) | FAQ en réécriture (`support-faq-fr.md` / `-en.md`) | V | S |
| Versions anglaises `/en/...` | Non | Plan proposé dans `marketing/site-web/site-web-plan.md` §2 | V | M |
| Routage exact | Non | `routeFromPath` utilise `includes()` : `/xyz-privacy` affiche la politique ; toute URL inconnue affiche l'accueil (pas de 404) | V | S |
| URLs utilisées par l'app (`lib/appConfig.ts`) | Oui | `/privacy` et `/support` **ne doivent pas changer** | V | — |

Le plan marketing (`site-web-plan.md`) suppose de garder le routeur maison. Si la migration de `docs/plan-migration.md` est retenue, ses **contenus** (fichiers de textes typés, garde-fou `[À COMPLÉTER]`, `/en/...`) restent valables, mais ses **étapes de routage** sont à refaire avec le nouveau routeur : ne pas implémenter les deux.

## 3. Synthèse

- Fonctions de l'app **absentes** du web : onboarding, mot de passe oublié, navigation de semaines, choix de recette dans le planning, temps réel du planning, favoris, recherche, ajout au planning depuis une recette, rayons des courses, photo de profil, tout le cycle de vie du foyer (code, invitations, rôles, quitter, supprimer), i18n et sélecteur de langue, page Conditions.
- Fonctions **présentes mais divergentes et dangereuses** : B1 à B8.
- Fonction **en trop** : source « Photo » désactivée ; boutons morts du planning.
- Estimation brute de la parité complète : **6 à 9 semaines** de travail pour un développeur seul (S), dont environ 1 semaine pour les points bloquants.

## 4. Décisions à prendre par l'utilisateur

1. **Geler les écritures risquées du web** en attendant les correctifs (B1, B2, B3) : passer le planning du web en lecture seule et masquer « Effacer toutes mes données », ou les corriger tout de suite (effort S chacun) ?
2. **Invitations et code (B4, B5)** : aligner le web sur l'app (recommandé) ; et faut-il durcir la RLS de `household_members` côté backend (conversation app) ?
3. **Photos de recettes (B6)** : corriger le nettoyage dans `delete-account` et `eraseUserData` (app + web) ou l'écrire dans la politique ?
4. **Livres en localStorage (B7)** : migrer vers `recipe_books` et proposer de reprendre les livres locaux existants à la première connexion, ou les abandonner ?
5. **Onboarding web** : même parcours que l'app, ou redirection « termine ton inscription dans l'app » ?
6. **Apple sur le web** : configurer « Sign in with Apple » pour le web ou masquer le bouton ?
7. **Partage du code métier** entre app et web (analyseur de recettes, fusion d'ingrédients, rayons, locales) : copie synchronisée par script, ou paquet partagé (voir `plan-migration.md`) ?

## 5. Prochaines actions

1. Corriger B1 à B3 sur le web (effort S chacun), quelle que soit la décision sur Next.js : ce sont des pertes de données actives.
2. Transmettre à la conversation de l'app : B6 (photos), la RLS de `household_members`, et la règle `onboarding_completed_at` pour les comptes créés sur le web.
3. Valider les décisions ci-dessus, puis suivre l'ordre des lots de `docs/plan-migration.md`.
