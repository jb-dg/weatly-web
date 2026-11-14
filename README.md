# Weatly Web

Version web de l'application Weatly (React 19, Vite 8, React Router 8 en mode framework). Elle partage la base Supabase du projet mobile `../cook-planner`.

- **Pages publiques** (accueil, confidentialité, aide ; conditions au lot 3), en français sans préfixe et en anglais sous `/en` : rendues en HTML au build (pré-rendu), avec titre, description, canonical, hreflang (`x-default` = français), Open Graph, `sitemap.xml` et `robots.txt`.
- **App connectée** (`/home`, `/planner`, `/recipes`, `/recipes/:id`, `/recipes/books/:bookId`, `/recipes/new`, `/shopping-list`, `/profile`, `/login`) : SPA derrière une garde d'authentification, servie par `__spa-fallback.html`.
- Aucun serveur Node en production : uniquement des fichiers statiques.

## Prérequis

- Node.js 22.22 ou plus récent (exigé par React Router 8 ; Vite 8 demande 20.19+ / 22.12+)
- npm
- Un projet Supabase configuré avec les migrations du dossier `../cook-planner/supabase/migrations`
- Le dossier `../cook-planner` à côté (lecture seule) pour synchroniser les textes

## Configuration

Créer un fichier `.env` à partir de `.env.example` :

```bash
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre-cle-anon
VITE_WEB_URL=http://localhost:5173
```

Seules les variables `VITE_*` sont lues. Elles sont **intégrées au build** : il faut le bon `.env` sur la machine qui lance `npm run build` (rien à configurer sur l'hébergeur). Jamais de clé secrète : seulement la clé publique `anon`.

## Commandes

```bash
npm install
npm run dev            # serveur de développement (React Router + Vite)
npm run build          # garde-fous (natif, locales), tsc, puis build + pré-rendu dans dist/client
npm run check          # garde-fou natif + écart des locales + typecheck + tests unitaires
npm test               # Vitest
npm run test:e2e       # Playwright sur dist/client (lancer npm run build avant ;
                       # première fois : npx playwright install chromium)
npm run preview        # sert dist/client comme Apache (scripts/serve-dist.mjs)
npm run sync:locales   # recopie cook-planner/locales dans src/locales/app
npm run check:locales  # échoue si la copie diffère de l'app ou si FR/EN n'ont pas les mêmes clés
```

## Textes et langues

- Les textes viennent de l'app : `cook-planner/locales/{fr,en}/*.json`, recopiés tels quels dans `src/locales/app/` par `npm run sync:locales` (ne pas les modifier à la main). `npm run check:locales` (lancé par `build` et `check`) signale tout écart.
- Les textes propres au site sont dans le namespace `web` (`src/locales/web/fr.ts` et `en.ts`), marqués `VALIDÉ` ou `TODO(contenu)`. Un texte manquant se demande à l'agent marketing (`docs/demandes-contenu.md`) ; on n'en rédige pas.
- Pages publiques : la langue vient de l'URL. Pages privées : préférence « Navigateur / Français / English » (Profil > Paramètres), mémorisée dans ce navigateur sous la clé de l'app `weatly.languagePreference` ; par défaut la langue du navigateur, sinon l'anglais. Aucune redirection automatique selon la langue.
- Contenus des pages légales et d'aide : `src/content/` (un fichier par document et par langue). Une langue sans contenu affiche le français, sans indexation.

## Déploiement (O2switch / Apache)

1. Sur sa machine, avec le `.env` de production : `npm ci && npm run build`.
2. Envoyer **le contenu de `dist/client/`** (y compris le fichier caché `.htaccess`) à la racine du site (`public_html` ou le dossier du domaine). Ne pas envoyer `dist/server/` (sert uniquement au pré-rendu).
3. Vérifier : `/`, `/en`, `/privacy`, `/en/privacy`, `/support` (HTML direct), `/planner` et `/recipes/<id>` en rafraîchissement direct, `/sitemap.xml`, `/robots.txt`, `/privacy/` → `/privacy` (301), `http://` → `https://weatly.net`.
4. Retour arrière : garder le `dist/client` précédent et le renvoyer tel quel.

`public/.htaccess` (copié dans `dist/client/`) : HTTPS et domaine principal (`www.weatly.net`, `weatly.fr` → `https://weatly.net`), pages pré-rendues servies sans barre finale, fichiers réels tels quels, asset absent en 404, tout le reste vers `__spa-fallback.html`, cache long pour `/assets/`, HTML revalidé. Nécessite `mod_rewrite` (et `mod_headers` pour les en-têtes), `AllowOverride All`.

Essai avec un Apache local : un `httpd.conf` minimal (modules `rewrite`, `dir`, `mime`, `headers`, `authz_core`, `unixd`) avec `DocumentRoot` sur `dist/client` et `AllowOverride All`, puis `PLAYWRIGHT_BASE_URL=http://127.0.0.1:<port> npm run test:e2e`.

Côté Supabase (Authentication > URL configuration) : l'URL du site doit être `https://weatly.net` et les URL de redirection doivent inclure `https://weatly.net/auth/callback` (connexion Google et liens des e-mails y reviennent). La liste complète des étapes de mise en production est dans `docs/mise-en-production.md`.

## Notes

- Aucun code React Native ni Expo, aucun shim. `scripts/check-no-native.mjs` (lancé par `build` et `check`) échoue si une dépendance ou un import `react-native`, `react-native-web`, `expo*`, `@expo/*` ou `@react-native*` réapparaît dans `package.json`, `src/` ou la configuration (`vite.config.ts`, `vitest.config.ts`, `react-router.config.ts`, `tsconfig.json`).
- Le projet de l'app (`../cook-planner`) reste la référence fonctionnelle (lecture seule) : voir `docs/`.
- La session Supabase est gardée dans `localStorage` par `supabase-js` (clé par défaut).
