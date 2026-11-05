# Évaluation : faut-il passer weatly-web à Next.js ?

*Rédigé le 26 octobre 2026 par l'agent `web-architect`. Lecture seule. Versions vérifiées le jour même sur le registre npm (`npm view`) et par recherche web, pas de mémoire.*

## 1. Point de départ réel (vérifié dans le code)

- **Stack** : React 19.1, Vite 6.3.5, TypeScript 5.9, `@supabase/supabase-js` 2.81, `date-fns`, `react-icons`. Pas de routeur : état `route` + `history.pushState` dans `App.tsx`.
- **React Native** : déjà presque absent de l'exécution. `react-native-web` n'est pas installé ; seuls 3 shims sont atteints (stockage, sélection d'image, manipulation d'image factice) ; ~95 fichiers RN sont du code mort (détail dans `audit-parite-fonctionnelle.md` §0). **Le coût « sortir de RN » est donc faible pour toutes les options** et ne doit pas peser dans le choix du framework.
- **Données** : 100 % côté client. Supabase avec RLS, temps réel (courses, et planning à ajouter), deux fonctions Edge (`recipe-html`, `delete-account`) qui couvrent déjà les besoins « serveur ».
- **Pages publiques** : landing `/`, `/privacy`, `/support`, bientôt `/terms`, et leurs versions `/en/...` (plan marketing). Environ 8 pages, au contenu statique, mises à jour quelques fois par an.
- **Pages privées** : accueil, planning, recettes, livres, courses, profil, onboarding. Derrière connexion : **aucun besoin de SEO**.
- **Hébergement actuel** : Apache avec réécriture vers `index.html` (`sample/i.htaccess`). L'ancienne politique de confidentialité cite O2switch : hébergeur **non confirmé** dans le dépôt.
- **Équipe** : un développeur seul.

## 2. Versions actuelles (vérifiées le 26/10/2026)

| Paquet | Version courante | Version du projet |
|---|---|---|
| `next` | 16.4.3 | — |
| `react-router` | 8.5.0 | — |
| `vite` | 8.3.5 | 6.3.5 |
| `react` | 19.3.1 | 19.1.0 |
| `@supabase/supabase-js` | 2.118.0 | 2.81.0 |
| `@supabase/ssr` | 0.12.7 | — |
| `i18next` / `react-i18next` | 26.5.11 / 17.1.9 | — (l'app utilise 26.5.x / 17.1.x) |
| `next-intl` | 4.14.9 | — |
| `vite-react-ssg` | 0.9.2 (dernière publication juillet 2026) | — |

Faits documentaires retenus :
- React Router 8 en mode framework : `ssr: false` + `prerender: [liste]` pré-rend les chemins listés en HTML et produit un fichier de repli SPA (`__spa-fallback.html` quand `/` est pré-rendu) pour tout le reste ; pas d'`action` ni de `headers` sans serveur ([doc pré-rendu](https://reactrouter.com/how-to/pre-rendering.md), [doc SPA](https://cdn.jsdelivr.net/npm/react-router@8.3.0/docs/how-to/spa.md)).
- Next.js 16 : `proxy.ts` remplace `middleware.ts` (déprécié) ; l'export statique (`output: 'export'`) produit un dossier `out/` ([doc static exports](https://nextjs.org/docs/pages/guides/static-exports)). Proxy, Server Actions, ISR et cookies serveur ne fonctionnent pas en export statique (source tierce, à confirmer sur la doc officielle).
- Supabase + Next.js App Router : `@supabase/ssr`, client serveur basé sur les cookies, et un proxy obligatoire pour rafraîchir les jetons, car les Server Components ne peuvent pas écrire de cookies ([guide Supabase](https://supabase.com/docs/guides/auth/server-side/nextjs?router=app), [création du client SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client.md)).
- O2switch : applications Node.js possibles via cPanel « Setup Node.js App », mais builds Next.js signalés en échec mémoire dans le terminal cPanel ; contournement par SSH ([korben.info](https://korben.info/nodejs-python-ruby-o2switch-developpement-web.html), [discussion Next.js #32001](https://github.com/vercel/next.js/discussions/32001)). Aucune doc officielle O2switch trouvée sur Next.js.

## 3. Options comparées

- **(A) Vite SPA sans shims** : on supprime le code RN, on ajoute un routeur client (React Router en mode bibliothèque ou TanStack Router), i18next côté client. Tout reste une SPA servie par un seul `index.html`.
- **(B) Vite + React Router 8 (mode framework), `ssr: false` + pré-rendu des pages publiques** : même SPA pour les pages privées, mais `/`, `/privacy`, `/terms`, `/support` et `/en/...` sont générées en HTML au build (titre, description, `lang`, `hreflang`, contenu lisible sans JS). Sortie 100 % statique.
- **(C) Next.js 16 App Router** : (C1) avec serveur Node (Vercel ou Node chez l'hébergeur) et `@supabase/ssr` ; (C2) en export statique, ce qui retire l'essentiel de ce qui distingue Next.js.

## 4. Grille pondérée

Notes de 1 (mauvais) à 5 (excellent). Score = Σ(poids × note) / 5, sur 100.

| Critère | Poids | A | B | C1 (Node) | C2 (export) | Justification |
|---|---|---|---|---|---|---|
| SEO des pages publiques | 15 | 2 | 5 | 5 | 5 | A : contenu rendu en JS, une seule balise `<title>`, pas de `hreflang` dans le HTML. B/C : HTML pré-rendu par page et par langue |
| Rendu adapté (statique public, SPA privé) | 10 | 2 | 5 | 4 | 4 | Le privé est temps réel et client : en C1, la plupart des écrans seraient `"use client"` ; le SSR n'apporte rien derrière la connexion |
| Auth Supabase | 15 | 5 | 5 | 3 | 4 | A/B/C2 : client navigateur comme aujourd'hui (et comme l'app). C1 : cookies, `@supabase/ssr`, `proxy.ts`, deux clients, gestion du cache CDN ; plus sûr pour du rendu serveur, mais du rendu serveur dont on n'a pas besoin |
| i18n FR/EN et routes `/en` | 10 | 3 | 5 | 4 | 3 | B : routes `/en/*` pré-rendues + i18next avec les **mêmes JSON que l'app**. C1 : `next-intl` ou segment `[lang]` ; « FR sans préfixe + `/en` » demande le proxy. C2 : pas de proxy, redirections plus pénibles |
| Performance | 10 | 3 | 4 | 4 | 4 | Le gros du poids est applicatif (513 kB en un bloc aujourd'hui) : le découpage par route compte plus que le framework. B et C le font par défaut |
| Coût de migration depuis l'existant | 15 | 5 | 4 | 3 | 3 | Les pages `src/web/**` sont du React DOM : portables partout. B ajoute un fichier de routes et une config ; C réorganise en `app/`, sépare serveur et client, change la variable d'environnement et le build |
| Hébergement et déploiement | 15 | 5 | 5 | 2 | 4 | A/B : fichiers statiques sur l'Apache actuel (ajuster la réécriture vers le repli SPA). C1 : process Node à maintenir (Vercel = nouveau prestataire à déclarer dans la politique de confidentialité ; O2switch = builds fragiles). C2 : statique, mais `next/image` par défaut et le proxy inutilisables |
| Complexité pour un développeur seul | 10 | 5 | 4 | 3 | 3 | C ajoute le modèle serveur/client, le cache, les conventions de fichiers et une surface de mise à jour (versions majeures fréquentes) |
| **Score / 100** | 100 | **77** | **93** | **69** | **76** | |

Détail : A = (30+20+75+30+30+75+75+50)/5 ; B = (75+50+75+50+40+60+75+40)/5 ; C1 = (75+40+45+40+40+45+30+30)/5 ; C2 = (75+40+60+30+40+45+60+30)/5.

## 5. Recommandation

**Ne pas passer à Next.js maintenant. Retenir l'option B : Vite + React Router 8 en mode framework, `ssr: false`, pré-rendu des pages publiques FR et EN, SPA pour tout ce qui est derrière la connexion, hébergement statique inchangé.**

Pourquoi, honnêtement :
1. Ce qui a besoin de SEO tient en ~8 pages statiques. Le pré-rendu au build le couvre entièrement.
2. Tout le reste est privé, temps réel et piloté par la RLS Supabase côté client, exactement comme l'app. Le rendu serveur de Next.js n'y apporte rien, et l'auth par cookies ajoute une pièce à maintenir.
3. Les besoins « serveur » existent déjà sous forme de fonctions Edge Supabase (import par lien, suppression de compte) : pas besoin d'un serveur Next pour ça.
4. B garde l'hébergement actuel et n'ajoute aucun prestataire (rien à changer dans la politique de confidentialité).
5. Le vrai risque du projet est la **parité et l'intégrité des données** (B1 à B8 de l'audit), pas le framework. Une migration Next.js retarderait ces correctifs.
6. B laisse une porte ouverte : React Router 8 sait faire du SSR si on active `ssr: true` plus tard, sans tout réécrire.

### Ce qui me ferait changer d'avis

Passer à **Next.js (C1)** devient pertinent si **au moins un** de ces points devient vrai :
- des **pages publiques dynamiques** doivent être indexées et mises à jour sans rebuild (recettes ou livres publics partageables, pages d'auteurs, blog alimenté par une base) ;
- il faut des **images de partage (Open Graph) générées par recette** ou du rendu serveur personnalisé ;
- l'utilisateur accepte un hébergement Node (Vercel ou équivalent) et le déclare comme prestataire ;
- de la logique serveur avec secrets ne tient plus dans des fonctions Edge Supabase.

Rester sur **A** suffit si les pages publiques partent sur un site marketing séparé (par exemple HTML statique ou outil de contenu), ou si l'on accepte des pages légales rendues en JS (déconseillé pour les relecteurs des stores et les moteurs autres que Google).

### Point d'attention sur B

- Le mode framework de React Router 8 impose sa structure (fichier `app/routes.ts`, `root.tsx`, plugin Vite). Vite doit monter en 8.x (le projet est en 6.3.5) : à faire dans un lot séparé.
- Le serveur Apache doit servir les fichiers pré-rendus tels quels et renvoyer `__spa-fallback.html` (et non `index.html`) pour les autres chemins : changement d'une ligne dans la réécriture, à tester avant mise en production.
- Les URLs utilisées par l'app (`https://weatly.net/privacy`, `/support`) ne changent pas.

## 6. Décisions à prendre par l'utilisateur

1. **Valider l'option B** (recommandé), ou demander une étude C1 approfondie (avec hébergeur cible) ?
2. **Hébergeur du site** : confirmer l'hébergeur réel (O2switch ?) et le garder (B) ; c'est aussi un `[À COMPLÉTER]` de la politique de confidentialité.
3. **Portée de l'anglais** : tout le site (pages privées incluses, cohérent avec l'app qui est bilingue) ou seulement les pages publiques dans un premier temps ?
4. **Routeur** : accepter le mode framework de React Router (structure imposée, pré-rendu intégré) plutôt qu'un routeur en mode bibliothèque + script de pré-rendu maison ?

## 7. Prochaines actions

1. Corriger d'abord les points bloquants B1 à B3 de l'audit de parité, sur la base actuelle (aucune dépendance au choix du framework).
2. Si B est validée : lancer les lots 0 à 2 de `docs/plan-migration.md` (nettoyage RN, tokens, socle React Router + i18n + pré-rendu).
3. Faire un essai de déploiement du socle B sur l'hébergeur réel (règle de réécriture, `/en/privacy` en accès direct, rafraîchissement d'une page privée) avant de migrer les écrans.
