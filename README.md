# Weatly Web

Version React JS/Vite de l'application Weatly, portée depuis le projet Expo React Native `../cook-planner`.

L'interface reprend les écrans web existants : authentification, accueil, planning, carnets de recettes, création/édition de recettes, liste de courses et profil.

## Prérequis

- Node.js 20.x compatible avec Vite 6
- npm
- Un projet Supabase configuré avec les migrations du dossier `../cook-planner/supabase/migrations`

## Configuration

Créer un fichier `.env` à partir de `.env.example` :

```bash
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre-cle-anon
VITE_WEB_URL=http://localhost:5173
```

Les anciennes variables Expo restent aussi supportées si elles existent déjà :

```bash
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
EXPO_PUBLIC_WEB_URL=...
```

## Commandes

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Notes de portage

- L'app utilise React + Vite, avec `react-native-web` pour réutiliser les composants React Native déjà présents.
- Les APIs Expo nécessaires au build web sont adaptées dans `src/shims/`.
- Le routing Expo Router est remplacé par un routeur web léger dans `src/shims/router.tsx` et `src/App.tsx`.
