# Plan de migration de weatly-web

*Rédigé le 26 octobre 2026 par l'agent `web-architect`. Lecture seule. Ce plan suppose l'option **B** de `docs/evaluation-nextjs.md` (Vite + React Router 8 en mode framework, `ssr: false`, pré-rendu des pages publiques). Les lots 0 et 1 sont valables quelle que soit l'option retenue. Mise à jour du 26/10/2026 : option B validée, lots 0 et 1 (partie RN) faits, lot 2 bis (onboarding) ajouté.*

## 0. Principes

- **Lots livrables et réversibles** : chaque lot part en production seul, sur sa branche, en commits isolés ; un `git revert` du lot remet l'état précédent. Aucun lot ne mélange nettoyage et nouvelle fonction.
- **Données d'abord** : les correctifs d'intégrité (lot 0) passent avant toute refonte.
- **Aucun React Native** : ni `react-native`, ni `react-native-web`, ni `expo-*`, ni `@expo/*`, ni `@react-native-*` dans `package.json`, dans les alias ou dans les imports. Garde-fou automatique au lot 1.
- **L'app est la référence** : textes depuis `cook-planner/locales/`, tokens depuis `cook-planner/theme/design.ts`, règles métier depuis les modules purs de l'app. Le web ne rédige aucun texte d'interface : les manques passent par l'agent `marketing`.
- **Aucun changement de schéma côté web** : le web consomme les migrations de `cook-planner/supabase/`. Les besoins backend sont transmis à la conversation de l'app.
- **Les modifications non commitées actuelles** (`App.tsx`, `styles.css`, `Footer.tsx`, `constants.ts`, `types.ts`, `ProfilePage/index.tsx`, `LandingPage.tsx`, `PrivacyPage.tsx`, `SupportPage.tsx`, `lib/eraseUserData.ts`, `public/`) appartiennent à l'utilisateur : il les commite ou les met de côté lui-même avant le lot 0.

## 1. Stratégie de suppression de React Native

État vérifié : seuls 3 shims sont atteints à l'exécution ; `react-native-web` n'est pas installé ; ~95 fichiers sont du code mort (`audit-parite-fonctionnelle.md` §0).

| Élément | Action |
|---|---|
| `src/app/**`, `src/components/**`, `src/contexts/**`, `src/features/*/screens|components|hooks/**`, `src/features/planner/**`, `src/features/profile/**`, `src/features/navigation/**`, `src/features/auth/**`, `src/theme/**`, `src/types/react-native-web.d.ts` | Supprimer (code mort) |
| `src/shims/*` (13 fichiers) et `src/shims/router.tsx` | Supprimer |
| `shims/async-storage.ts` (utilisé par `lib/supabase.js`) | Retirer l'option `storage` : `supabase-js` utilise `localStorage` par défaut dans un navigateur. Garder la même clé de session (comportement par défaut) pour ne pas déconnecter les utilisateurs : **à tester** |
| `shims/expo-image-picker.ts` + `expo-image-manipulator.ts` (utilisés par `lib/mediaUpload.ts`) | Réécrire `mediaUpload` en web natif : `<input type="file" accept="image/*">`, `createImageBitmap` + `<canvas>` → `toBlob("image/jpeg", 0.86)`, réduction à une taille max (à aligner sur l'app), envoi au même chemin `recipes/<userId>/…` / `profiles/<userId>/…`. Corrige l'écart B8 |
| Alias de `vite.config.ts` et `paths` de `tsconfig.json` | Ne garder que `@/*` |
| `define: { "process.env": … }` | Passer à `import.meta.env.VITE_*` (garder la lecture des anciennes variables `EXPO_PUBLIC_*` pendant une version, puis retirer) |
| README | Retirer la mention de `react-native-web` |
| Garde-fou | Script `scripts/check-no-native.mjs` (fait) lancé avant `build` : échoue si `package.json` ou un fichier de `src/` mentionne `react-native`, `expo-`, `@expo/`, `@react-native` |

### Partage du code métier avec l'app (sans RN)

Les modules utiles de l'app sont du TypeScript pur, sans RN (vérifié) : `features/recipes/addFlow.ts`, `features/recipes/types.ts`, `features/recipes/books.ts`, `features/shoppingList/mergeIngredients.ts`, `features/shoppingList/categorizeItem.ts`, `features/planner/utils/{types,constants,helpers,sync}.ts`, `lib/validation/auth.ts`, `lib/i18n/dates.ts`, et `locales/{fr,en}/*.json`. Leurs seules dépendances internes sont `@/lib/i18n`, `@/lib/supabase` et `@/theme/design`, que le web peut fournir aux mêmes chemins.

Deux options (décision utilisateur) :

| Option | Principe | Pour | Contre |
|---|---|---|---|
| **S1. Copie synchronisée (recommandée à court terme)** | `scripts/sync-from-app.mjs` copie ces fichiers de `../cook-planner` (lecture seule) vers `src/shared/` avec un en-tête « généré, ne pas modifier » ; `npm run check:shared` échoue si la copie diffère de l'app ou si un fichier copié importe du RN | Aucun changement dans `cook-planner` ; mise en place en une demi-journée | Il faut relancer la synchro ; deux dépôts à garder côte à côte |
| S2. Paquet partagé (monorepo / workspace `@weatly/core`) | Les modules et locales vivent dans un paquet consommé par les deux projets | Une seule source, pas de copie | Restructure `cook-planner` (hors de mon périmètre), outillage Metro + Vite à régler |

Les tokens suivent la même logique : `scripts/sync-tokens.mjs` génère `src/styles/tokens.css` depuis `cook-planner/theme/design.ts` (couleurs, tints, typographie, rayons, espacements, ombres converties en `box-shadow`).

## 2. Structure cible (option B)

```
src/
  root.tsx                 # <html lang>, polices, grain, <Outlet/>, i18n provider
  routes.ts                # table des routes (React Router 8, mode framework)
  routes/
    public/                # pré-rendues : _index, privacy, terms, support (+ variantes /en)
    app/                   # SPA derrière connexion : home, planner, recipes, recipes.$id,
                           # recipes.books.$bookId, recipes.new, shopping, profile, onboarding,
                           # auth (connexion, inscription, mot de passe oublié, nouveau mot de passe)
  components/ui/           # kit web : Button, Field, Chip, Segmented, Modal, EmptyState,
                           # ErrorBanner, SaveStatus, Avatar, TabBar, TopBar
  shared/                  # copie synchronisée de l'app (S1) — ne pas modifier à la main
  lib/                     # supabase, i18n (instance web), mediaUpload, households
  styles/tokens.css        # généré depuis theme/design.ts
  styles/*.css             # styles par composant/écran, uniquement via les tokens
react-router.config.ts     # ssr: false, prerender: ["/", "/privacy", "/terms", "/support",
                           #   "/en", "/en/privacy", "/en/terms", "/en/support"]
```

URLs : les pages privées gardent leurs chemins actuels (`/planner`, `/recipes`, `/shopping-list`, `/profile`) pour ne pas casser de favoris ; ajout de `/recipes/:id` et `/recipes/books/:bookId`. Langue des pages privées : préférence `system | fr | en` stockée sous la même clé que l'app (`weatly.languagePreference`), sans préfixe d'URL (pages non indexées). Pages publiques : FR sans préfixe, EN sous `/en`.

Dépendances à ajouter (installation **à faire valider par l'utilisateur**, rien n'est installé par ce plan) : `react-router` 8.x, `@react-router/dev` 8.x, `vite` 8.x, `@vitejs/plugin-react`, `i18next` 26.x, `react-i18next` 17.x (mêmes majeures que l'app), `vitest`, `@playwright/test`. Montée de `@supabase/supabase-js` en 2.11x à faire dans un lot séparé.

## 3. Lots ordonnés

Effort pour un développeur seul. Chaque lot : branche dédiée, `npm run typecheck`, `npm run build`, tests du lot, vérification manuelle listée, puis mise en production.

### Lot 0 — Correctifs d'intégrité sur la base actuelle (2–3 jours)

Sans changer d'architecture, dans le code actuel :
1. **B1/B2 planning** : écrire `{ day, lunch, dinner, notes? }` avec `recipeId` et `status` conservés ; lire `day`, puis `label`/`name` par compatibilité. Idéalement, réutiliser `normalizeDays`/`sanitizeMeal` de l'app.
2. **B3 effacement** : remplacer la suppression des foyers possédés par `rpc("detach_me_from_household")`, comme l'app.
3. **B5** : remplacer « rejoindre par pseudo » par « rejoindre par code » (`resolve_household_by_invite_code`) ; **B4** : remplacer l'ajout direct par une ligne `household_invites` (en attendant l'écran complet du lot 9, ou masquer le formulaire).
4. Retirer la source « Photo » désactivée et les boutons morts du planning (« Changer de date », « Imprimer », « Générer les courses ») ou les cacher.
5. Retirer les affirmations fausses du panneau foyer (« En temps réel ») : texte à faire valider par `marketing`.

Tests : test unitaire « aller-retour » : une semaine au format de l'app (fixture avec `recipeId`, `status`, `notes`) relue puis réécrite par le web reste identique. Vérification manuelle : semaine modifiée sur le web, ouverte dans l'app.
**Fin de lot** : aucune écriture du web ne détruit une donnée de l'app ; la modale d'effacement correspond au comportement réel.

### Lot 1 — Suppression de RN et tokens (2 jours)

> **Statut (26/10/2026) : partie « suppression de RN » faite** par l'agent `web-dev` : ~95 fichiers morts et les 13 shims supprimés, alias retirés (`vite.config.ts`, `tsconfig.json`), `lib/supabase.ts` sans `AsyncStorage` (session `localStorage` par défaut, même clé), `lib/mediaUpload.ts` réécrit en web natif (JPEG via canvas, sans réduction de taille car l'app n'en fait pas), `process.env` remplacé par `import.meta.env` (anciennes variables `EXPO_PUBLIC_*` encore lues), README corrigé, garde-fou `scripts/check-no-native.mjs` (script `npm run check:native`, lancé par `npm run build` et `npm run check`, testé dans `tests/checkNoNative.test.mjs`). Le garde-fou s'appelle `check-no-native`, pas `check-no-rn`. **Mise à jour (lot 1 terminé côté code)** : anciennes variables `EXPO_PUBLIC_*` retirées (`envPrefix`, `src/lib/supabase.ts`, `vite-env.d.ts`, `.env.example`, README) : seules les `VITE_*` sont lues. `src/tokens.css` (recopié à la main depuis `theme/design.ts`, pas encore généré par script) porte couleurs, tints, typographie, rayons, espacements et ombres ; `src/styles.css` n'utilise plus aucune couleur, taille de texte, graisse ni rayon brut (test `tests/tokens.test.mjs`) et les espacements de l'échelle passent par `--space-*`. **Reste** : les tests manuels (photo PNG, session conservée), le script de synchro des tokens, et les espacements hors échelle (≤ 3 px et ≥ 56 px, laissés bruts).

**Décisions utilisateur (26/10/2026, lot 1)** :
- Photos web : aucune limite de taille ni redimensionnement pour le moment, comme l'app (rien à changer ; à revoir si le stockage grossit).
- « Supprimer mon compte » : même double confirmation que « Effacer toutes mes données » (`account.delete.finalTitle/finalMessage/finalConfirm`), comme l'app.
- Accueil : le « 0 % planifiés » reste affiché quand la semaine n'a pas pu être chargée (inchangé).
- Variables d'environnement : seules `VITE_*` (plus de lecture de `EXPO_PUBLIC_*`).

Section 1 ci-dessus : suppression du code mort, réécriture de `mediaUpload` et du client Supabase, nettoyage des alias, `check-no-rn`, `tokens.css` généré, remplacement progressif des couleurs brutes de `styles.css` par les tokens (sans changement visuel volontaire).
Tests : `check-no-rn` ; envoi d'une photo PNG → fichier JPEG réduit dans le stockage ; connexion conservée après mise à jour (pas de déconnexion forcée).
**Fin de lot** : `npm ls` ne montre aucun paquet RN/Expo ; build vert ; aucun écran ne change d'aspect (captures avant/après).

### Lot 2 — Socle : routeur, i18n, pré-rendu (4–5 jours)

> **Statut (26/10/2026) : fait côté code** par l'agent `web-dev`, non déployé. Dépendances installées et épinglées (autorisation utilisateur) : `react-router` / `@react-router/dev` 8.5.0, `vite` 8.3.5 (depuis 6.3.5), `react` / `react-dom` 19.3.1 (requis par React Router 8 : ≥ 19.2.7), `@types/react(-dom)` 19.3.0, `i18next` 26.5.11, `react-i18next` 17.1.9, `isbot` 5.2.2 (exigé par l'entrée serveur par défaut du pré-rendu), `vitest` 5.0.5, `@playwright/test` 1.64.1. `@vitejs/plugin-react` n'est pas nécessaire (le plugin React Router gère React). Structure : `src/root.tsx`, `src/routes.ts`, `src/routes/{public,app}/`, `react-router.config.ts` (`appDirectory: "src"`, `buildDirectory: "dist"`, `ssr: false`, pré-rendu des pages publiques FR et `/en`, `sitemap.xml`, `robots.txt`). Pages publiques décrites dans `src/seo/publicPages.ts` (routes, pré-rendu, sitemap, hreflang) ; contenus typés dans `src/content/` (structure du lot 3, textes actuels repris tels quels) ; `/terms` prêt mais non publié (contenu au lot 3). App connectée : garde dans `routes/app/layout.tsx` (renvoi vers `/login?redirect=…`), URLs conservées, accueil connecté sur `/home` (`/` reste la page publique et y renvoie un utilisateur connecté), `/recipes/:id`, `/recipes/books/:bookId`, `/recipes/new`, page 404. i18n : `scripts/sync-locales.mjs` (copie en lecture seule de `cook-planner/locales`, `--check` pour l'écart), namespace `web` séparé, langue des pages privées = préférence `system | fr | en` (clé `weatly.languagePreference`, sélecteur dans Profil > Paramètres), sinon langue du navigateur, sinon anglais ; dates via `date-fns` fr / en-US. Apache : `public/.htaccess` (pages pré-rendues, repli `__spa-fallback.html`, HTTPS et domaine principal, sans barre finale, cache), testé sur un Apache 2.4 local. Tests : Vitest (anciens tests `node --test` migrés + i18n, synchro, SEO) et Playwright (`e2e/`). **Reste** : l'essai sur l'hébergeur réel, la validation des textes provisoires (`docs/demandes-contenu.md` §6), et le découpage du bundle par route (fait par le mode framework, à mesurer).

1. Vite 8 + React Router 8 (mode framework, `ssr: false`, `prerender` des pages publiques, repli SPA).
2. Porter les écrans existants tels quels dans des routes (aucun changement fonctionnel) ; vrais liens `<a href>` / `<Link>` ; page 404.
3. i18next avec les locales synchronisées de l'app ; `document.documentElement.lang` ; dates via `lib/i18n/dates.ts` partagé.
4. Réécriture Apache : servir les fichiers pré-rendus, repli vers `__spa-fallback.html`.
5. Découpage du bundle par route.

Tests : Playwright — `curl /privacy` et `/en/privacy` renvoient du HTML contenant le titre sans JavaScript ; rafraîchissement direct sur `/planner` et `/recipes/<id>` ; retour arrière du navigateur ; `/privacy` et `/support` (URLs de l'app) répondent.
**Fin de lot** : mêmes écrans qu'avant, routés ; pages publiques pré-rendues ; essai réussi sur l'hébergeur réel.

**Décisions utilisateur (26/10/2026, points ouverts du lot 2)** :
1. Accueil connecté : on garde `/home` ; `/` y renvoie un utilisateur connecté (inchangé).
2. `hreflang="x-default"` pointe vers le **français** (balises et `sitemap.xml`, tests mis à jour).
3. `/en/privacy` et `/en/support` : contenu français en `noindex` jusqu'au lot 3 (inchangé).
4. Landing et écran de connexion : mentions « temps réel » / « synchronisé en direct » adoucies dans le namespace `web` (la copie synchronisée de l'app n'est pas touchée) ; textes à valider par marketing et **« temps réel » à rétablir au lot 6** (`docs/demandes-contenu.md` §7).
5. Pied de page (faux lien « Settings » retiré, pied de page sur la landing) : validé.
6. `.htaccess` (weatly.fr et www vers `https://weatly.net`) : validé.
7. `robots.txt` : on garde le `Disallow` des chemins privés (recommandé).
8. « {{name}}'s Kitchen » supprimé de l'interface française : `web:nav.kitchen` FR = « Cuisine de {{name}} » (à valider) ; EN inchangé. L'app FR n'a pas d'équivalent (écart noté).
9. Messages d'extraction de `src/features/recipes/addFlow.ts` : inchangés jusqu'au lot 7 (fait au lot 7 : passés par `i18n.t`, clés `recipes:create.messages.*` de l'app).

### Lot 2 bis — Onboarding « comme dans l'app » (4–5 jours) — décision utilisateur du 26/10/2026

*Prérequis : lot 2 (routeur, i18n). Non implémenté. Source : `cook-planner/features/onboarding/screens/OnboardingScreen.tsx`, `lib/onboarding.ts`, `features/navigation/hooks/useOnboardingGate.ts`, `locales/{fr,en}/onboarding.json`, migration `20261010120000_add_profiles_onboarding_completed_at.sql`.*

**Règle commune avec l'app (colonne `profiles.onboarding_completed_at`)**
- Un compte est considéré **onboardé seulement si la colonne est remplie**. Colonne vide, ou ligne `profiles` absente (compte tout neuf) : onboarding à faire. La migration a déjà rempli la colonne de tous les profils existants à sa date : seuls les comptes créés ensuite voient le parcours.
- **Lecture** (`fetchOnboardingCompleted`) : `select onboarding_completed_at from profiles where user_id = …`. Mémoriser en session les utilisateurs déjà passés (évite un flash au retour sur l'accueil). Erreur `42703` (colonne absente, migration non appliquée) : considérer comme fait.
- **Si la vérification échoue** (réseau, RLS, autre erreur) : **laisser passer** (comme `useOnboardingGate`) et journaliser en `console.warn`. Le parcours est un accueil, pas une condition d'accès.
- **Écriture** (`markOnboardingCompleted`) : `update profiles set onboarding_completed_at = now() where user_id = …` quand l'utilisateur termine ou passe le parcours ; une erreur d'écriture n'empêche pas d'entrer dans l'app (le parcours se reproposera à la prochaine connexion). Ignorer `42703`.
- **Décisions utilisateur (« comme l'app »)** : l'onboarding est **identique pour tous les fournisseurs** (e-mail, Google compris, sans cas particulier); il n'est **pas rejouable** une fois terminé ou passé; les comptes existants avant la migration `20261010120000` sont **déjà marqués terminés** par son backfill (rien à migrer côté web).
- Le web ne doit **jamais** écrire cette colonne ailleurs (ni `ensureProfileRecord`, ni l'upsert du pseudo du profil) : sinon un compte serait marqué fait sans avoir vu le parcours.

**Passerelle (gate)** : après connexion, dans la route privée racine, un hook `useOnboardingGate(userId)` renvoie `checking | needed | done`. `checking` : écran de chargement ; `needed` : redirection vers `/onboarding` ; `done` : l'app. Un utilisateur déconnecté qui ouvre `/onboarding` est renvoyé vers la connexion. Différence voulue avec l'app : retenir l'URL demandée (lien profond `/recipes/<id>`) et y revenir après le parcours.

**Écrans à porter (4 étapes, `TOTAL_STEPS = 4`, barre de progression, « Étape X sur 4 », retour possible aux étapes 2 et 3 seulement)**
1. **Pseudo** (`onboarding:pseudo.*`) : titre « Comment on t'appelle ? », champ pré-rempli avec le pseudo créé à l'inscription (`ensureProfileRecord`), 3 à 24 caractères (`PSEUDO_MIN`/`PSEUDO_MAX`), disponibilité en direct après 400 ms (`select user_id from profiles where pseudo = … and user_id <> moi`, états `idle/checking/available/taken`, « Disponible » / « Ce pseudo est déjà pris. »), bouton Continuer désactivé si trop court, pris ou en cours d'enregistrement ; l'enregistrement garde la contrainte d'unicité (23505) comme dernier mot (`handleSavePseudo`).
2. **Photo** (`onboarding:photo.*`, facultative) : avatar (initiale par défaut), « Choisir / Changer la photo », « Passer cette étape » (masqué si une photo existe), Continuer désactivé pendant l'envoi. Utilise `pickAndUploadImage` (lot 1) vers `profiles/<userId>/…` puis `profiles.avatar_url`.
3. **Foyer** (`onboarding:household.*`, facultative) : si des invitations en attente existent (`rpc fetch_my_pending_invites`), elles passent en premier (« Tu es attendu ! », carte avec invitant, Refuser / Rejoindre) puis « ou » ; sinon « Tu cuisines à plusieurs ? » et les trois rubriques Planning / Recettes / Courses. Deux cartes à choix unique : **Créer un foyer** (nom) et **J'ai un code** (code d'invitation ; `join_household_by_code`, déjà porté), bouton principal selon le choix, lien « Plus tard — je cuisine seul » (termine le parcours). Rejoindre un foyer existant termine le parcours directement, avec le choix « Garder pour moi / Ajouter au foyer » du contenu personnel (déjà porté, partie 2 c). Créer un foyer mène à l'étape 4.
4. **Inviter** (`onboarding:invite.*`, seulement après création d'un foyer, sans retour possible) : code d'invitation + « Copier » (message complet de l'app, partie 2 b), invitation par email (`household_invites`, liste « en attente », autres adresses), « Terminer » / « Inviter plus tard ».

**Mise en page web** : pas une copie mobile étirée. Carte centrée (≈ 560 px) sur fond Hearth avec grain, en-tête à barre de progression ; sur grand écran, texte d'introduction à gauche et formulaire à droite ; barre d'actions (principal + « plus tard ») en pied de carte ; focus automatique du premier champ, `Entrée` valide, retour navigateur = étape précédente quand l'app l'autorise, libellés ARIA (`previousStep`, `stepLabel`, `radio` pour les cartes de choix), états de chargement et d'erreur à chaque étape.

**Réutilisations** : `lib/householdMembers`, `lib/households` (`joinHouseholdByCode`, `acceptHouseholdInvite`), `lib/householdData` (partage du contenu), `lib/mediaUpload`, `lib/appConfig` (`APP_NAME` dans le kicker « Bienvenue sur {{appName}} »), `ConfirmModal`. Les textes viennent de `locales/{fr,en}/onboarding.json` synchronisées (lot 2) : aucun texte nouveau.

**Tests** : unitaires de la règle (colonne remplie / vide / ligne absente / erreur 42703 / autre erreur → laisse passer) avec un client Supabase simulé ; composants (validation du pseudo, étapes facultatives) ; Playwright contre Supabase local : compte neuf → 4 étapes → colonne remplie ; compte existant → pas de parcours ; vérification réseau coupée → accès à l'app. Manuel : compte créé sur le web, puis ouvert dans l'app (pas de second onboarding) et inversement.
**Fin de lot** : un compte neuf passe exactement le parcours de l'app, la colonne `onboarding_completed_at` est écrite une seule fois, et aucun compte existant ni aucune panne de vérification ne se retrouve bloqué.

> **État (28/10/2026) : implémenté côté web.** Règle et écritures dans `src/lib/onboarding.ts` (seul fichier qui écrit la colonne, garde-fou dans `tests/onboardingSteps.test.tsx`), passerelle `src/lib/auth/useOnboardingGate.ts` appelée par `src/routes/app/layout.tsx`, route `/onboarding` (`src/routes/app/onboarding.tsx`, hors layout privé), écrans dans `src/web/pages/OnboardingPage/` (étape dans l'URL `?step=`, page demandée dans `?redirect=`). Aucun texte nouveau (namespaces `onboarding`, `profile`, `common`). Tests : Vitest (`tests/onboarding*.test.ts*`) et Playwright avec Supabase simulé (`e2e/onboarding.spec.ts`). **Non fait** : Playwright contre un Supabase local réel, vérification croisée web/app sur un même compte.

**Points à confirmer avec la conversation de l'app** : (a) la règle est-elle identique pour un compte créé via Google sur le web ? (b) faut-il que le parcours puisse être rejoué (réglage) ? (non prévu dans l'app) ; (c) `onboarding_completed_at` des comptes créés entre la migration et le déploiement du web.

### Lot 3 — Pages publiques FR/EN (2–3 jours + attente des textes)

Landing, Confidentialité, Conditions, Aide, en FR et EN, à partir des contenus validés de `cook-planner/marketing/site-web/` (structure de données typée et garde-fou `[À COMPLÉTER]` du `site-web-plan.md` §3, **routage remplacé par celui du lot 2**). Balises `title`, `description`, `hreflang`, `canonical` par page. Pied de page : liens localisés, bascule de langue, suppression de `Settings`.
**Fin de lot** : politique de confidentialité conforme à `privacy-ecarts.md` §3 (après décisions et relecture juridique) ; build de production bloqué tant qu'un `[À COMPLÉTER]` subsiste.

> **Décision du 2026-10-28 : `/terms` et `/en/terms` ne sont plus servis du tout** (`published: false` pour `terms` dans `src/seo/publicPages.ts` : ni route, ni pré-rendu, absentes de `dist`) tant que les conditions ne sont pas relues juridiquement. Le contenu source (`src/content/terms.*.ts`) reste testé et le garde-fou `TERMS_PUBLISHED` / `[À COMPLÉTER]` reste actif. **Pour publier** : remplir les champs de `docs/demandes-contenu.md` §8, faire la relecture, puis `published: true` pour `terms` dans `src/seo/publicPages.ts` **et** `TERMS_PUBLISHED = true` dans `src/lib/appConfig.ts`, et relancer `npm run check`, `npm run build` et Playwright (adapter le test e2e « conditions non servies »).
>
> **État du lot 3 (web-dev)** : contenus intégrés (`src/content/{support,privacy,terms}.{fr,en}.ts`, rendu `LegalDocument`, champs `[À COMPLÉTER]` en surbrillance). `/en/privacy` et `/en/support` sont indexables (sitemap, hreflang, x-default = FR). `/terms` et `/en/terms` existent mais restent noindex, hors sitemap et sans lien tant que `TERMS_PUBLISHED` (`src/lib/appConfig.ts`) vaut `false` ; le garde-fou `tests/legalContent.test.ts` (aussi lancé par `npm run build`, script `check:legal`) échoue si le drapeau est `true` avec un champ restant. Reste ouvert : les champs listés dans `docs/demandes-contenu.md` §8 et la relecture juridique ; le build n'est donc **pas** encore bloqué par les champs de la politique et de l'aide (seulement par ceux des conditions si publiées).

### Lot 4 — Kit de composants web (3–4 jours)

Composants de `src/components/ui/` (liste §2), accessibles (Échap, focus initial et piège dans les modales, `:focus-visible`, `prefers-reduced-motion`), uniquement via les tokens. Barre d'onglets en bas sous 768 px, barre du haut au-delà (si décision validée dans `audit-design-ux.md`).
Tests : tests de composants (Vitest + Testing Library) et axe-core sur une page de démonstration.
**Fin de lot** : chaque composant existe avec ses états (normal, survol, focus, désactivé, chargement, erreur).

> **État du lot 4 (web-dev, 2026-10-28) : kit livré, non adopté par les pages.** `src/components/ui/` : `Button`/`IconButton`, `TextField`, `Chip`, `SegmentedControl`, `Modal` (dialogue et feuille), `EmptyState`, `ErrorBanner`, `SaveStatusIndicator`, `ProgressRing`, `Avatar`, `Spinner`/`Skeleton`, `TabBar`, styles `ui.css` (tokens seulement, vérifié par `tests/tokens.test.mjs`). Barre d'onglets : en bas sous 768 px, en ligne au-delà (recommandation de `audit-design-ux.md` §5, décision 3 non tranchée explicitement) ; **non branchée** dans `TopNav`/layout privé : à faire au lot 10 (passe responsive). `ConfirmModal` reconstruit sur `Modal` (seul doublon remplacé ; anciennes règles `.confirm-modal*` supprimées). Page de démonstration `/__ui` (`src/routes/dev/ui-kit.tsx`) enregistrée seulement si `NODE_ENV !== "production"` : absente de `dist`, du sitemap et sans lien ; noindex. Tests : `tests/ui/` (Vitest + Testing Library + user-event en jsdom, axe-core sur la démo, modale ouverte comprise). Textes d'accessibilité manquants : `docs/demandes-contenu.md` §9. **Limite connue** : le texte blanc sur le bouton principal (accent) fait 3,95:1 (échec AA du contrôle de contraste d'axe en navigateur réel) : c'est la décision 4 de l'audit (design system), non modifiée ici.

### Lot 5 — Authentification et onboarding (4–5 jours)

Inscription avec règles de mot de passe, écrans « email envoyé » avec renvoi, mot de passe oublié + nouveau mot de passe, erreurs via `auth.errors.*`, Apple masqué ou configuré (décision). L'onboarding a son propre lot (**lot 2 bis**, ci-dessus).
**Fin de lot** : un compte créé sur le web arrive dans l'app sans étape manquante, et inversement.

> **État du lot 5 (web-dev, 2026-10-29) : implémenté côté web.**
> - **Écrans** (`src/web/pages/AuthPage.tsx`, `src/web/pages/auth/`, kit `src/components/ui/`) : connexion, inscription (règles 8 caractères + lettres et chiffres cochées en direct, mentions légales avec lien vers `/privacy`), « Vérifie tes mails » (renvoi après 60 s avec décompte, « Changer d'email »), mot de passe oublié, « Lien envoyé » (même réponse pour toute adresse), « Nouveau mot de passe ». Erreurs de champ après une première tentative seulement; erreurs Supabase par `auth:errors.*` (`src/web/utils/auth.ts`, code d'erreur puis message, mêmes cas que l'app); focus sur le titre à chaque changement d'écran.
> - **Liens d'e-mail et OAuth** : tous reviennent sur `{WEB_URL}/auth/callback` (`src/lib/appConfig.ts` : `VITE_WEB_URL`, sinon `https://weatly.net`; aucun paramètre dans l'URL, pour correspondre à la liste « Redirect URLs »). La route `/auth/callback` choisit la suite : lien de réinitialisation, « Nouveau mot de passe » (état `passwordRecovery` de `AuthProvider`, équivalent de `needsPasswordReset`; les pages privées y renvoient tant qu'il n'est pas résolu); session ouverte, retour à la page demandée; lien expiré, connexion avec message.
> - **`?redirect=`** : conservé entre connexion, inscription et mot de passe oublié (même URL); pour le détour par l'e-mail ou Google, la page est gardée en `sessionStorage` (`weatly:auth-redirect`) puis relue sur `/auth/callback`. Chemins internes seulement; `/login` et `/auth` ne sont jamais une destination (boucle).
> - **Onboarding** : règle et garde du lot 2 bis inchangées. Après connexion, la route privée envoie un compte neuf sur `/onboarding?redirect=…`. `AuthProvider` crée désormais la ligne `profiles` (pseudo) à la première session, comme `AuthContext` de l'app, sans jamais écrire `onboarding_completed_at`.
> - **Apple** : décision d'Apple sur le web toujours ouverte; bouton **masqué par défaut**, affichable avec `VITE_AUTH_APPLE_ENABLED=true` (`APPLE_SIGN_IN_ENABLED`) une fois « Sign in with Apple » configuré dans Supabase (Services ID, clé, domaine). Google reste proposé.
> - **Tests** : Vitest (`tests/auth{Rules,Errors,Redirect,Actions}.test.ts`, `tests/authPage.test.tsx`) et Playwright avec Supabase simulé (`e2e/auth.spec.ts`). **Non fait** : Playwright contre un Supabase local réel, envoi réel d'e-mails, Google réel, vérification croisée web/app sur un même compte (compte web ouvert dans l'app et inversement).
> - **À faire côté Supabase/app (hors web)** : (1) ajouter `https://weatly.net/auth/callback` (et l'URL de développement) dans Authentication > URL Configuration > Redirect URLs; (2) les modèles d'e-mail (`marketing/emails-auth.md`) disent d'ouvrir le mail « sur le téléphone où l'app est installée » : un compte créé sur le web reçoit le même modèle (texte à adapter par marketing); (3) un lien demandé depuis l'app (`cookplanner://auth/callback`) ouvert sur ordinateur ne mène nulle part : inchangé; (4) si la confirmation d'e-mail est active, un compte déjà existant n'est pas signalé par Supabase (aucune erreur), ni dans l'app ni sur le web.

### Lot 6 — Planning (5–6 jours)

Navigation de semaines + sélecteur, vue jour / semaine, choix de recette (`recipeId`) ou note, lier / délier, repas à confirmer, enregistrement automatique avec indicateur, temps réel (`weekly_menus`), résolution de conflits comme `features/planner/utils/sync.ts`. Accueil : carte semaine en lecture + résumé des courses.
**Fin de lot** : deux navigateurs + l'app sur la même semaine restent synchronisés sans perte.

> **Statut (lot 6, fait côté code par `web-dev`, non déployé, non testé sur un vrai Supabase).**
> **Code.** `src/features/planner/` : `sync.ts` (port fidèle de `utils/sync.ts` : `daysEqual`, état serveur par semaine, file à une entrée par semaine, `takeNextSave`), `meals.ts` (règles des gestionnaires de `planner.tsx` : note, confirmer, délier, lier, choisir ; progression ; prochain créneau libre), `api.ts` (lecture et écriture de `weekly_menus` portées de `usePlannerData` / `useAutoSave` : même requête, même charge utile, repli sur la ligne d'avant la migration foyer, reprise sur doublon 23505), `hooks/{usePlannerData,useAutoSave,usePlannerRealtime,useWeekNavigation}.ts`. Page : `src/web/pages/PlannerPage/` (`index`, `PlannerHeader`, `DayViews` = bandeau des jours + vue jour + vue semaine, `MealCard`, `MealPicker`, `WeekPicker`, `useRecipes`, `planner.css`). Accueil : `src/web/pages/HomePage/` (`WeekPlanCard`, `ShoppingSummaryCard`, `useHomeData`, `home.css`), en lecture seule comme l'app. Supprimés : l'ancien `PlannerPage.tsx`, `HomePage.tsx`, `MealSlot`, `WeekLoadError`, `useWeekPlan` et `loadWeek`/`saveWeek` de `utils/planner.ts` ; une cinquantaine de règles de `styles.css` devenues mortes (planning et accueil d'avant). Aucun changement de format : `{day, lunch, dinner, notes?}` avec `recipeId`, `status`, et les champs inconnus conservés (lot 0). Repas : Déjeuner / Dîner seulement. `TabBar` non branchée (lot 10).
> **Écarts voulus avec l'app (à valider)** : (1) le web **ne laisse jamais modifier ni enregistrer une semaine non chargée** (lot 0) alors que l'app laisse la semaine par défaut éditable après un échec ; (2) après un **échec d'enregistrement**, l'erreur reste affichée avec « Réessayer » (l'app la masque après 3 s) et les modifications restent « non enregistrées » (l'app les abandonne) : le temps réel ne les écrase pas et « Réessayer » les renvoie ; (3) **le temps réel ignore seulement l'écho de ses propres enregistrements** (`consumeEcho` : les jours envoyés sont comparés aux événements du même `user_id`), alors que l'app ignore tout événement dont `user_id` est celui de l'utilisateur : le même compte ouvert dans un autre navigateur ou sur l'app est donc reçu en direct par le web, mais l'app, elle, **ne reçoit pas en direct** les enregistrements faits par ce même compte (elle les rattrape au retour au premier plan) ; (4) les créneaux ne sont pas grisés pendant un enregistrement (la file par semaine suffit) ; (5) « beforeunload » : le navigateur demande confirmation si des modifications ne sont pas encore parties ; (6) « Aujourd'hui » dans l'en-tête ramène à la semaine courante (clé `common:today`), et un lien `/planner?date=AAAA-MM-JJ` ouvre le jour voulu (lien « Planifier le prochain repas » de l'accueil).
> **Limite héritée de l'app, non corrigée** : la semaine est une ligne unique, réécrite en entier par le dernier qui enregistre. Deux membres qui modifient **exactement en même temps** deux créneaux différents avant d'avoir reçu l'événement de l'autre peuvent s'écraser (le temps réel + « jamais d'écrasement d'une modification locale » réduit la fenêtre à la durée d'un aller-retour, il ne la supprime pas). Une vraie fusion par créneau changerait le mode d'écriture (RPC ou comparaison de version côté base) : décision à prendre côté app.
> **Vérifié** : `npm run check` (typecheck, `check:native`, `check:locales`, Vitest : 205 tests dont 63 nouveaux : `plannerSync`, `plannerMeals`, `plannerWeeks`, `plannerApi` (fausse API Supabase : insertion, mise à jour, ligne d'avant la migration, doublon 23505, erreurs), `plannerAutoSave` (file, semaine propre à chaque entrée, échec / réessai, événement manqué), `plannerData`, `plannerRealtime` ; `tests/tokens.test.mjs` étendu aux deux nouvelles feuilles), `npm run build`, Playwright `--workers=2` : 84 tests verts, dont 20 nouveaux (`e2e/planner.spec.ts`, `e2e/home.spec.ts`) contre un Supabase simulé (`e2e/helpers/fakeSupabase.ts` : REST en mémoire + WebSocket Realtime au protocole Phoenix de supabase-js) : navigation et sélecteur de semaine, `?date=`, vue semaine, ajout (note, recette) / modification / lien / délien / confirmation / retrait, champs inconnus conservés, auto-save, échec et réessai, semaine non chargée sans écriture, réception d'un événement temps réel (autre semaine et autre foyer ignorés), rattrapage au retour sur l'onglet, deux onglets du même compte, événement reçu pendant un enregistrement (non appliqué puis rattrapé), deux navigateurs de deux membres du foyer, axe-core (WCAG 2.2 AA) sur les vues jour / semaine, feuilles et calendrier, accueil (semaine, courses, erreur).
> **Non testé** : de bout en bout contre un **vrai Supabase** (Realtime réel, RLS, publication `weekly_menus` de la migration `20261024100000`), et **avec l'app** (iPhone / simulateur) sur la même semaine : le test « deux navigateurs + l'app sans perte » reste à faire à la main (même foyer, deux comptes, puis le même compte) avant mise en production. Pas de test sur Safari / Firefox (Chromium seulement).

### Lot 7 — Recettes et livres (6–8 jours)

Livres en base (`recipe_books`, `book_id`, emoji, renommer, supprimer, déplacer, ajouter des recettes), favoris, recherche, URL par recette et par livre, ajout au planning, 9 unités, difficulté et unités traduites, ajout de recette (Lien web, Copier-coller, Manuel) avec `addFlow.ts` partagé ; retrait du repli `fetch(url)` direct (CORS). **Les livres `localStorage` du web ne sont pas repris** : abandon décidé au lot 0 (l'ancienne clé `recipe-books:<foyer>` n'est ni lue ni supprimée par le web ; ces livres n'existaient que dans ce navigateur).
**Fin de lot** : un livre créé sur le web apparaît dans l'app et chez les autres membres.

> **Statut (lot 7, fait côté code)** par l'agent `web-dev`, non commité, non déployé.
> - **Code** : `src/features/recipes/{types,addFlow}.ts` sont désormais les copies de ceux de l'app (9 unités, `isFavorite`, durées ; messages d'extraction via `i18n.t("recipes:create.messages.*")`, repli `fetch(url)` retiré, seule l'edge function `recipe-html` lit la page) ; `src/features/recipes/api.ts` (lecture, insertion avec `book_id` en une requête, modification, suppression, favori, avec les replis `42703` de l'app) ; `form.ts` (règles du formulaire de modification) ; `search.ts` (recherche par titre, filtres Tous / difficulté / Rapide / Favoris) ; `src/features/planner/quickAdd.ts` (« Ajouter au planning » : semaine en cours, relue puis écrite par `fetchWeekDays` / `saveWeekDays` de `planner/api.ts`, `{ recipe, recipeId }` comme `quickAddToWeek` de l'app) ; `src/lib/recipeBooks.ts` (déjà la copie de `books.ts`). Écran : `src/web/pages/RecipesPage/` réécrit sur le kit `src/components/ui/` et `recipes.css` (tokens seulement, vérifié par `tests/tokens.test.mjs`).
> - **URLs** : `/recipes` (livre du foyer), `/recipes/books/:bookId`, `/recipes/:recipeId` (`?mode=edit` pour modifier), `/recipes/new` (`?book=<id>`). Retour du navigateur, rechargement et liens directs fonctionnent ; livre ou recette inconnus : « Livre introuvable » / « Recette introuvable. ».
> - **Fonctions** (toutes présentes dans l'app, aucune en plus) : livres (créer avec emoji, privé / partagé avec le foyer, renommer + emoji, supprimer avec confirmation, changer le partage, déplacer une recette, retirer du livre, ajouter des recettes existantes, créer un livre depuis le sélecteur d'une recette ou de l'assistant) ; favoris (cœur, optimiste, annulé en cas d'échec) ; recherche et filtres ; ajout au planning (confirmation avant de remplacer) ; lecture, modification (onglets Infos / Ingrédients / Étapes, durée par pas de 5 min, 9 unités, photos avec couverture, confirmation avant d'abandonner) et suppression ; assistant d'ajout en 3 étapes avec brouillon (`recipe-add-flow:<foyer>`).
> - **Photo** : même envoi que l'app (`media/recipes/<userId>/recipe-<date>.jpg`, JPEG 0,86, aucune réduction de taille, mêmes messages). Écart : pas de recadrage 4:3 (sélecteur natif de l'app).
> - **Textes** : uniquement les clés synchronisées, plus trois noms accessibles provisoires (`web:recipes.bookEmojiLabel`, `visibilityAria`, `filtersAria`, `docs/demandes-contenu.md` §13). `web:recipes.bookDeleteFailed` supprimée (l'app a `recipes:bookScreen.deleteFailed`).
> - **Vérifié** : `npm run check` (typecheck, `check:native`, `check:locales`, Vitest : 288 tests dont 83 nouveaux : `recipeAddFlow`, `recipeTypes` (9 unités, durées, libellés FR / EN), `recipeSearch`, `recipeForm`, `recipeBooks`, `recipeApi`, `recipeQuickAdd`, `recipesData`), `npm run build`, Playwright `--workers=2` sur le build : 55 tests de `e2e/recipes.spec.ts` verts contre le Supabase simulé étendu (`e2e/helpers/fakeSupabase.ts` : `recipes` et `recipe_books` comme PostgREST, suppression d'un livre qui remet `book_id` à null, colonnes absentes, stockage, edge function `recipe-html`) : créer / renommer / supprimer / partager un livre, ajout d'une recette de chaque façon, favoris, recherche, filtres, ajout au planning, URLs directes, photo, FR / EN, mobile 375 px, axe-core (WCAG 2.2 AA).
> - **Non testé** : de bout en bout contre un **vrai Supabase** : RLS de `recipe_books` (qui voit un livre partagé, qui peut le modifier), cascade réelle `ON DELETE SET NULL`, stockage réel, edge function `recipe-html` réelle (sites de recettes réels) ; **« un livre créé sur le web apparaît dans l'app et chez les autres membres » n'est vérifié qu'avec le simulateur** (le web écrit la même ligne `recipe_books` que l'app, avec `owner_id` et `household_id`), à confirmer à la main : même foyer, deux comptes, web puis app. Pas de test sur Safari / Firefox ; pas d'essai avec une base sans les colonnes récentes autrement qu'en Vitest (`recipeApi`).
> - **Reste (lot 10)** : l'ancien CSS des recettes de `src/styles.css` n'est plus utilisé par cet écran mais n'est pas supprimé : classes devenues mortes (`.recipes-layout`, `.recipe-books-*`, `.book-*`, `.photo-*`, `.recipe-reader*`, `.recipe-grid`, `.editor-panel`, `.hero-surface`, `.count-chip`…) à retirer, classes encore utilisées ailleurs à garder (`.recipe-card` / `.recipe-cover` / `.recipe-slider` par l'accueil, `.recipe-picker-*` et `.modal-backdrop` par les courses, `.empty-recipes` par les courses) ; contraste du bouton principal (blanc sur `#BC6C25` = 3,74:1, point de design ouvert de `docs/audit-design-ux.md` §6) : `e2e/recipes.spec.ts` n'écarte que ce cas. Correction faite au passage : les liens d'icône de la barre du haut n'avaient plus de nom accessible sous 640 px (`link-name`), libellé maintenant masqué visuellement au lieu de `display: none`.

### Lot 8 — Courses (2–3 jours)

Rayons (`category`, `categorizeItem` partagé, mots-clés FR/EN), génération depuis la semaine par `recipeId` (sans filtre `month`), résumé.
**Fin de lot** : un article ajouté sur le web est rangé dans le même rayon que dans l'app.

> **Statut (lot 8, fait côté code par `web-dev`, non commité, non déployé, non testé sur un vrai Supabase).**
> - **Code.** `src/features/shoppingList/` : `categorizeItem.ts` et `types.ts` (**copies à l'identique** de l'app : 6 rayons stockés en français, mots-clés FR/EN, mots entiers, `groupByCategory` qui préfère le rayon enregistré et devine pour les lignes anciennes), `mergeIngredients.ts` (déjà copie), `api.ts` (lecture `shopping_list_items` avec `category`, ajout, bascule, suppression, vider les cochés, application du plan de fusion avec `category: categorizeItem(nom)`, semaine du jour sans filtre `month`), `fromWeek.ts` (recettes des repas par `recipeId`), `echo.ts` (échos de ses propres écritures), `hooks/useShoppingListRealtime.ts` (port de celui de l'app) et `hooks/useShoppingList.ts` (état et actions de l'écran). Écran : `src/web/pages/ShoppingListPage/` (`index`, `AddItemBar`, `ShoppingRow`, `RecipePicker`, `shopping.css`, tokens seulement, contrôlé par `tests/tokens.test.mjs`), route `/shopping-list` inchangée. Supprimés : `web/utils/shopping.ts`, `web/utils/recipes.ts`, `ShoppingItem`, `SHOPPING_*`, l'ancienne `RecipePickerModal` et le CSS mort des courses de `styles.css` (`.add-bar`, `.shopping-*`, `.recipe-picker-*`, `.check-button`, `.empty-recipes`, `.modal-backdrop`, `.clear-checked-button`). **Résumé de l'accueil** : déjà branché sur les vraies données au lot 6 (`useHomeData` compte les `is_checked = false` du foyer comme l'app) ; vérifié par un test (articles ajoutés sur le web, puis `/home`).
> - **Comportement.** Mise en page bureau inspirée de `ShoppingListSplitView` (panneau gauche : titre, résumé, anneau, actions, ajout, « vider » ; liste à droite), une colonne sous 900 px. Ajout manuel : nom, quantité, unité, puces de rayon (celui deviné par `categorizeItem` est présélectionné, un choix explicite n'est plus écrasé), écrit `category` comme l'app ; cocher / décocher optimiste avec retour arrière et message en cas d'échec ; supprimer ; « Vider les articles cochés » avec confirmation ; « Depuis une recette » (recherche par titre, fusion des quantités, `recipe_id`) ; « Depuis la semaine » : semaine ISO d'aujourd'hui, repas liés par `recipeId`, déjeuner puis dîner, fusion comme l'app (`planIngredientMerge`), `source: "planner"`. Messages : exactement ceux de `shopping:*`.
> - **Temps réel.** Canal `shopping_list_<colonne>_<valeur>` sur `shopping_list_items` ; événements fusionnés par id, rechargement (regroupé, 400 ms) à la souscription, au retour sur l'onglet / la fenêtre et au retour du réseau. **Écho de ses écritures** (`echo.ts`, comme `consumeEcho` du lot 6, mais sans jamais ignorer un événement : l'app non plus, la fusion par id est idempotente) : l'événement qui porte la valeur `is_checked` qu'on vient d'écrire ne remet pas la case à l'état précédent quand on coche puis décoche vite (les autres champs de la ligne sont appliqués), et une ligne qu'on vient de supprimer ne réapparaît pas sur un événement tardif. Le même compte dans un autre navigateur ou sur l'app est donc reçu en direct (testé web + web).
> - **Écarts voulus avec l'app (à valider).** (1) **« Depuis la semaine » rapproche par `recipeId`** (consigne du lot et logique du planning web, `findMealRecipe`) alors que l'app (`handleGenerateFromWeek`) rapproche encore **par titre** : une note libre qui porte le titre d'une recette ajoute des ingrédients dans l'app, pas sur le web ; un repas lié à une recette supprimée n'ajoute rien sur le web. **À aligner côté app** (la FAQ décrit déjà le comportement par lien). (2) Pas de filtre `month` (l'app non plus). Année = `getYear` et semaine ISO du jour, comme l'app et le planning web : la semaine ISO 1 qui commence fin décembre garde l'écart d'origine (année civile), identique des deux côtés, non corrigé. (3) Ajout d'ingrédients depuis une recette : message `ingredientsAdded` dans tous les cas, comme l'app (l'ancien web disait « déjà tout » quand rien ne changeait). (4) Échecs d'action : message en bas de l'écran (région `role="alert"`) comme le toast d'erreur de l'app ; échec de chargement : bandeau avec « Réessayer » (l'app n'a que le texte). (5) Une fois « Depuis la semaine » lancé deux fois, les quantités numériques s'additionnent deux fois : comportement de l'app, non corrigé. (6) L'anneau de progression est en tête du panneau sur toutes les tailles ; sur la liste aucun glisser-pour-rafraîchir (le rechargement se fait au retour sur l'onglet et par le temps réel).
> - **Vérifié.** `npm run check` (typecheck, `check:native`, `check:locales`, Vitest : 369 tests dont 81 nouveaux : `shoppingCategorize` (les 29 cas de `tests/categorize-item.test.ts` de l'app + libellés FR / EN + regroupement), `shoppingMerge`, `shoppingFromWeek`, `shoppingEcho`, `shoppingApi` (fausse API : requêtes, `category`, fusion, semaine sans `month`, semaine à cheval sur deux mois), `shoppingRealtime` (hook : canal, fusion par id, autre foyer, même compte, écho, suppression tardive, rattrapage groupé)), `npm run build`, Playwright `--workers=2` sur le build : 40 tests de `e2e/shopping.spec.ts` verts contre le Supabase simulé étendu (`e2e/helpers/fakeSupabase.ts` : `shopping_list_items` comme PostgREST + diffusion temps réel par table, `externalShopping*`, `failShopping*`) : liste vide, ajout (rayon deviné / choisi, Entrée, quantité et unité), articles de l'app rangés dans le même rayon (FR et EN), lignes sans rayon, cocher au clic et au clavier, supprimer, vider (annuler / confirmer / autre foyer), depuis une recette (fusion, sans ingrédient, échec), depuis la semaine (par `recipeId`, semaine à cheval sur deux mois, notes libres ignorées, déjà tout, échec), temps réel (app / autre membre, autre foyer, **même compte dans deux navigateurs**, **deux membres dans deux navigateurs**, double bascule rapide, rattrapage), résumé de l'accueil, erreurs, bureau / mobile 375 px, axe-core (WCAG 2.2 AA : liste, puces, sélecteur, confirmation, message, vide, EN mobile). Suite complète Playwright : 178 verts, 1 échec non lié au lot et non reproductible isolément (`recipes.spec.ts` « le retour ramène au livre… », passe seul deux fois de suite).
> - **Non testé.** De bout en bout contre un **vrai Supabase** (Realtime réel, RLS de `shopping_list_items`, publication, `REPLICA IDENTITY FULL` de la migration `20261024100000`), et **avec l'app** : « un article ajouté sur le web est rangé dans le même rayon que dans l'app » n'est vérifié que par le même code `categorizeItem` (copie identique) et par la colonne `category` lue dans le simulateur ; à confirmer à la main (ajouter « Œufs », « Tomates », « peanut butter » sur le web, ouvrir l'app) ainsi que web → app et app → web en direct sur le même compte. Pas de test Safari / Firefox.
> - **Reste (lot 10).** Contraste du libellé actif de la barre du haut (accent `#BC6C25` sur carte blanche = 3,95:1 quand la page défile sous la barre collante) : constat de la barre, hors courses ; `e2e/shopping.spec.ts` scanne en haut de page. Contraste du bouton principal (déjà noté au lot 7) toujours écarté dans les tests.

### Lot 9 — Profil et foyer (5–6 jours)

> Déjà fait avant ce lot (partie 2, 26/10/2026) : rejoindre par code via `join_household_by_code`, accepter une invitation via `accept_household_invite`, choix « Garder pour moi / Ajouter au foyer » à l'arrivée (`migrate_my_data_to_household`), copie du message d'invitation complet, double confirmation de « Effacer toutes mes données ». La reprise silencieuse des données solo au chargement du profil (`migrateOwnerDataToHousehold`) reste à retirer ici.

Photo de profil, pseudo avec disponibilité, code d'invitation (afficher, partager), rejoindre par code, invitations par email enregistrées (envoyer, annuler, accepter, refuser), renommer, retirer un membre, transférer l'admin, quitter (avec transfert), supprimer le foyer, partage du contenu personnel à l'arrivée (`migrate_my_data_to_household`), langue (système / FR / EN), zone sensible (effacer, supprimer le compte) avec messages alignés sur l'app.
**Fin de lot** : chaque action du foyer de l'app existe sur le web avec le même effet en base.

### Lot 10 — Finitions (3–4 jours)

Passe responsive (bureau / tablette / mobile) inspirée des `SplitView` de l'app, accessibilité WCAG 2.2 AA, performances (Lighthouse sur pages publiques), suppression des derniers styles hors tokens, mise à jour de la FAQ (« moins de fonctions que l'app » à retirer, via `marketing`).

**Total estimé** : 7 à 9 semaines, dont ~1 semaine (lots 0–1) qui apporte déjà la sécurité des données et la sortie complète de RN.

## 4. Tests transverses

| Niveau | Outil | Contenu |
|---|---|---|
| Unitaires | Vitest | Modules partagés (mêmes cas que les tests de l'app quand ils existent), aller-retour du format `weekly_menus`, conversion d'image, i18n (toutes les clés FR existent en EN, comme `tests/i18n-keys.test.ts` de l'app) |
| Composants | Vitest + Testing Library + axe-core | Kit UI, modales, formulaires |
| Bout en bout | Playwright | Parcours par lot contre un Supabase local (`supabase start` avec les migrations de `cook-planner`) : jamais contre la production |
| Statique | Scripts | `check-no-rn`, `check:shared`, `check-placeholders`, typecheck, build |
| Manuel | App + web | Même compte, même foyer : vérifier chaque fonction croisée (web → app et app → web) |

## 5. Retour arrière

- Lots 0–1 : `git revert` des commits du lot ; aucune donnée migrée.
- Lot 2 : garder l'ancien build déployable (dossier `dist` précédent) jusqu'à la validation sur l'hébergeur ; la règle de réécriture Apache se remet en une ligne.
- Lot 7 (livres) : `git revert` du lot ; aucune donnée migrée (les livres locaux sont abandonnés, l'ancienne clé `localStorage` n'est jamais lue ni supprimée). Les livres créés par le web depuis ce lot sont des lignes `recipe_books` ordinaires, qui restent en base après un retour arrière.

## 6. Décisions à prendre par l'utilisateur

1. **Valider l'option B** et l'ordre des lots (lot 0 en premier, avant tout le reste).
2. **Partage du code** : copie synchronisée S1 (recommandé maintenant) ou paquet partagé S2 (impose une restructuration de `cook-planner`).
3. **Autoriser l'installation** des dépendances listées au §2 au moment du lot 2.
4. **Langue des pages privées** : bilingue dès le lot 2 (recommandé, les locales existent) ou plus tard.
5. ~~**Livres locaux**~~ décidé (lot 0) : **abandon**, pas de reprise (voir lot 7).
6. ~~**Onboarding web**~~ décidé le 26/10/2026 : « comme dans l'app » (lot 2 bis). Reste **Apple sur le web** (voir l'audit de parité).
7. **Environnement de test** : Supabase local (recommandé) ou projet Supabase de préproduction.

## 7. Prochaines actions

1. L'utilisateur commite ou met de côté ses modifications en cours dans `weatly-web`, puis crée la branche du lot 0.
2. Exécuter le lot 0 (correctifs d'intégrité) et le faire vérifier avec l'app sur un même compte de test.
3. Transmettre à la conversation de l'app : nettoyage des photos `recipes/<id>`, RLS d'insertion de `household_members`, règle `onboarding_completed_at` pour les comptes web.
4. Après validation de B : lots 1 et 2, puis essai de déploiement sur l'hébergeur réel avant d'attaquer les écrans.
