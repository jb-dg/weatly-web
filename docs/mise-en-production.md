# Checklist de mise en production — Weatly (web + app)

Rédigée le 2026-11-14 d'après l'état de `weatly-web` (commit `3433739`, branche `develop`) et de `cook-planner` (modifications de la session UX non commitées).
Cocher chaque case au fur et à mesure. **Ne jamais utiliser `supabase db push` pour les étapes 1 à 5** : il enverrait aussi les migrations du foyer (`20261026100000` et `20261125100000`), qui doivent passer en dernier.

Rien de ce qui suit n'a été exécuté contre le vrai Supabase ni sur O2switch : tous les tests tournent sur un Supabase simulé. Si possible, répéter toute la liste d'abord sur un projet Supabase de préproduction.

---

## 0. Avant de commencer

- [ ] **Offre Pro de Supabase** : l'offre gratuite n'a **aucune sauvegarde**. Passer à Pro (jusqu'à 7 jours de sauvegardes planifiées) avant d'avoir de vrais utilisateurs, puis mettre à jour la politique (§ sauvegardes : « aucune sauvegarde planifiée à ce jour »).
- [ ] **Sauvegarde manuelle** avant toute migration : Database > Backups si disponible, sinon exporter les tables (`profiles`, `households`, `household_members`, `household_invites`, `recipes`, `recipe_books`, `weekly_menus`, `shopping_list_items`) depuis l'éditeur SQL ou `pg_dump`.
- [ ] **Migrations déjà appliquées en production** : `supabase migration list` (projet lié). Les migrations suivantes doivent être **appliquées avant** le nouveau web, car il en dépend :
  - `20260911120000` et `20260912090000` (livres de recettes), `20260924100000` (rayons), `20260924110000` (favoris), `20260926120000` (transfert d'admin),
  - `20261010120000` (onboarding), `20261024100000` (temps réel `weekly_menus`), `20261024120000` à `20261024150000` (migration des données, détachement, suppression du foyer, photos des membres).
  Ne pas deviner : si l'une manque, l'appliquer seule dans l'éditeur SQL, puis `supabase migration repair --status applied <version>`.
- [ ] **DPA Supabase** : il est intégré par référence aux conditions d'utilisation de Supabase et s'applique à la date d'effet de ton contrat (la date où tu as accepté les conditions en créant le compte ou l'organisation), selon [les conditions](https://supabase.com/terms) et [le DPA](https://supabase.com/legal/customer-resources/data-processing-addendum). Aucune signature séparée n'est nécessaire sauf si tu veux un exemplaire signé. Noter Supabase et cette date dans ton registre des traitements (article 30 du RGPD, hors site) ; la date figure dans l'e-mail de bienvenue ou dans l'historique de ton compte Supabase.
- [ ] **JWT activé sur la fonction `recipe-html`** (Edge Functions > recipe-html > « Verify JWT ») ; faire de même pour `recipe-media`. Laisser « Verify JWT » activé : la clé publique le satisfait, la vraie vérification de l'utilisateur est dans le code.

## 1. Supabase : authentification

Authentication > URL Configuration :

- [ ] **Site URL** : `https://weatly.net`.
- [ ] **Redirect URLs** : ajouter `https://weatly.net/auth/callback` (les liens d'e-mail et Google y reviennent). Garder `cookplanner://auth/callback`, `cookplanner://**` et `https://weatly.net/auth` pour l'app. Ajouter `http://localhost:5173/auth/callback` seulement pour le développement local ; retirer `http://192.168.1.19:8081/auth` avant le lancement public si elle ne sert plus.
- [ ] **E-mails** : coller les modèles de `marketing/emails-auth.md` (« Confirm signup » et « Reset password »), **après** adaptation par marketing pour les comptes créés sur le web (le modèle actuel parle du téléphone où l'app est installée).
- [ ] **SMTP** : `noreply@weatly.net` (O2switch, port 465) déjà configuré ; envoyer un e-mail de test. Vérifier SPF, DKIM et DMARC de `weatly.net`, et que la boîte `contact@weatly.net` reçoit.
- [x] **Apple** : configuré (Services ID, clé, Supabase) ; le bouton « Se connecter avec Apple » est affiché par `VITE_AUTH_APPLE_ENABLED=true`, écrit dans `.env.production` (**versionné**, sans secret : il est donc pris par `npm run build` sans rien faire) et dans `.env.development` (local). Vérifier que le `.env` de la machine de build ne le contredit pas (`.env.production` prime sur `.env`) et que le bouton apparaît sur `/login` après la mise en ligne. Dans Supabase, Apple doit rester activé avec le Services ID `com.jbdg.weatly.web` et l'adresse de retour `https://<projet>.supabase.co/auth/v1/callback`.

## 2. Supabase : stockage (faille corrigée)

La migration `20261113110000_media_writes_own_folder_only.sql` limite l'écriture du bucket `media` au dossier de chaque utilisateur.

- [ ] Dans l'éditeur SQL, voir les règles en place :
  ```sql
  select policyname, cmd, roles, qual, with_check from pg_policies where schemaname='storage' and tablename='objects';
  ```
- [ ] Lister les fichiers hors format (doit renvoyer 0 ligne) :
  ```sql
  select name from storage.objects where bucket_id='media' and not ((storage.foldername(name))[1] in ('profiles','recipes') and array_length(storage.foldername(name),1) >= 2);
  ```
- [ ] Coller et exécuter **seul** `supabase/migrations/20261113110000_media_writes_own_folder_only.sql` (elle s'arrête et nomme toute règle d'écriture inattendue au lieu de la supprimer).
- [ ] Marquer comme appliquée :
  ```bash
  supabase migration repair --status applied 20261113110000
  ```
- [ ] Tester dans l'app (ou le web de préproduction) : changer sa photo de profil, ajouter une photo à une recette.

## 3. Supabase : suppression des photos de recettes

- [ ] Coller et exécuter **seule** `supabase/migrations/20261113100000_recipe_media_in_use.sql`, puis :
  ```bash
  supabase migration repair --status applied 20261113100000
  ```
- [ ] Déployer les deux fonctions (le dossier `_shared` est inclus automatiquement) :
  ```bash
  supabase functions deploy recipe-media
  supabase functions deploy delete-account
  supabase functions deploy recipe-html   # exige maintenant un utilisateur connecté et bloque les adresses internes (indépendant des migrations)
  ```
- [ ] Vérifier dans le tableau de bord : les deux fonctions apparaissent, JWT activé.
- [ ] Test sur un compte jetable : créer une recette avec photo, la supprimer, vérifier que le fichier a disparu de `media/recipes/<id>/`.
- Non couvert (à ne pas promettre) : les photos **déjà orphelines** avant ce correctif (nettoyage ponctuel à prévoir, en épargnant les fichiers récents) et les photos retirées en **modifiant** une recette.

## 4. Application mobile

À faire avec la session « Refonte UX avec palette Hearth ».

- [ ] Relire puis commiter les modifications de `cook-planner` (écho temps réel du planning, « Depuis la semaine » par `recipeId`, clés de traduction, `recipe-media`, migrations).
- [ ] `npx eslint .`, `npx tsc --noEmit` et les tests passent.
- [ ] Build **EAS** (il n'y a pas de build locale) ; tester sur un appareil : planning en direct web ↔ app, courses, suppression d'une recette, effacement des données.
- [ ] Publier la nouvelle version **avant** l'étape 6 (migration du foyer), car les anciennes versions de l'app écrivent directement dans les tables du foyer et cesseront de fonctionner.

## 5. Site web (O2switch)

Machine de build : **Node ≥ 22.22**.

- [ ] Variables du `.env` de production : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (anciens noms `EXPO_PUBLIC_*` supprimés), `VITE_WEB_URL=https://weatly.net` **ou ligne supprimée** (valeur par défaut). `VITE_AUTH_APPLE_ENABLED=true` vient de `.env.production` (versionné) : ne pas le retirer. **Ne pas laisser l'adresse locale** (`http://192.168.x.x:…`) : elle serait écrite dans le build.
- [ ] Pages légales : renseigner les dates (politique, Aide) le jour de la mise en ligne ; **les Conditions restent non publiées** (`TERMS_PUBLISHED = false`, `terms` non servi) tant que le juriste ne les a pas relues et que le SIRET n'est pas renseigné.
- [ ] Construire :
  ```bash
  npm ci && npm run build
  ```
- [ ] Contrôles sur le build :
  ```bash
  grep -r "192.168" dist/client   # ne doit rien renvoyer
  grep -rE "fonts.googleapis|fonts.gstatic" dist/client   # ne doit rien renvoyer
  ls dist/client   # index.html, en/, privacy/, support/, .htaccess, sitemap.xml, robots.txt, __spa-fallback.html
  ```
- [ ] **Ne pas déployer tant qu'il reste un `[À COMPLÉTER]` visible** dans la politique ou l'Aide (hors Conditions, qui ne sont pas servies).
- [ ] Sauvegarder le `public_html` actuel (archive), puis envoyer **le contenu de `dist/client/`**, `.htaccess` compris, à la racine du domaine. Ne pas envoyer `dist/server/`.
- [ ] Vérifier à l'adresse réelle : `/`, `/en`, `/privacy`, `/en/privacy`, `/support`, `/en/support`, `/sitemap.xml`, `/robots.txt` ; rafraîchissement direct sur `/planner` et `/recipes/<id>` ; `/privacy/` → `/privacy` (301) ; `http://` → `https://weatly.net` ; `weatly.fr` et `www` → `https://weatly.net` ; `/terms` doit renvoyer la page 404 de l'app.
- [ ] Retour arrière : renvoyer l'archive de `public_html` telle quelle.

## 6. Supabase : migration du foyer (en dernier)

`supabase/migrations/20261026100000_household_join_by_code_or_invite_only.sql` crée `join_household_by_code` et `accept_household_invite` et durcit les règles du foyer. **Le nouveau web et la nouvelle app en dépendent, mais les anciennes versions cessent de fonctionner une fois qu'elle est appliquée** : l'appliquer **le même jour** que les étapes 4 et 5, juste après leur mise en ligne.

- [ ] Nouveau web **et** nouvelle app en ligne.
- [ ] Coller et exécuter **seule** la migration dans l'éditeur SQL, puis :
  ```bash
  supabase migration repair --status applied 20261026100000
  ```
- [ ] **Juste après**, coller et exécuter **seule** `supabase/migrations/20261125100000_*.sql` (codes d'invitation de 12 caractères, limite d'essais, retrait de `resolve_household_by_invite_code`), puis :
  ```bash
  supabase migration repair --status applied 20261125100000
  ```
  Le web fonctionne avant ces deux migrations grâce au repli PGRST202 de `src/lib/households.ts` ; **après `20261125100000`, le repli ne marche plus** (`resolve_household_by_invite_code` n'est plus appelable) : seul `join_household_by_code` reste. Le web traite déjà `PT429` (« Trop d'essais. Réessaie plus tard. »). Une fois tout déployé, le repli peut être supprimé du web.
- [ ] **Décision prise : les codes de foyer existants (8 caractères) sont régénérés.** Après `20261125100000`, exécuter **une seule fois** dans l'éditeur SQL :
  ```sql
  update public.households set invite_code = public.generate_household_invite_code() where length(invite_code) < 12;
  ```
  Conséquences : les codes déjà partagés mais pas encore utilisés cessent de marcher (message « Aucun foyer associé à ce code. ») ; les administrateurs repartagent le nouveau code, visible dans l'app et sur le web ; les membres actuels ne perdent rien.
- [ ] **Test à la main après la régénération** : un ancien code est refusé et le nouveau fonctionne, sur le web et dans l'app (compte jetable sans foyer). Vérifier aussi le message « Trop d'essais. Réessaie plus tard. » après 10 codes faux en une heure.
- [ ] Contrôler : `supabase migration list` montre toutes les migrations appliquées, local et distant alignés.

**Ordre final de déploiement** : (1) `20261113110000` ; (2) `20261113100000`, puis `supabase functions deploy recipe-media` et `delete-account` ; (3) app et web mis en ligne ; (4) `20261026100000` ; (5) `20261125100000` juste après ; (6) régénération des codes existants (requête SQL ci-dessus, une seule fois) et test à la main ; `supabase migration repair --status applied <numéro>` après **chaque** migration.

## 7. Tests à la main, web et app sur le même foyer

Avec deux comptes de test dans un même foyer (A et B), le web et l'app :

- [ ] **Inscription web** (e-mail) : e-mail de confirmation, lien → `https://weatly.net/auth/callback`, onboarding (pseudo, photo, foyer), arrivée sur `/home`. Même chose avec Google.
- [ ] **Compte créé sur le web ouvert dans l'app**, et l'inverse : aucune étape d'onboarding manquante ni rejouée.
- [ ] **Mot de passe oublié** : lien reçu, nouveau mot de passe, reconnexion.
- [ ] **Foyer** : créer, copier le message d'invitation, rejoindre par code (B), inviter par e-mail, accepter/refuser, renommer, retirer un membre, transférer l'admin, quitter, supprimer un foyer.
- [ ] **Planning en direct** : A modifie un repas sur le web → visible tout de suite chez B (web et app) ; le **même compte** web + app se voit en direct ; deux onglets du même compte ; conflit de modification (dernier enregistrement gagne : limite connue).
- [ ] **Courses** : article ajouté sur le web (« Œufs », « Tomates », « peanut butter ») rangé dans le même rayon que dans l'app ; coché sur l'un, coché chez l'autre ; « Depuis la semaine » donne le même résultat sur le web et dans l'app.
- [ ] **Livres et recettes** : un livre créé sur le web apparaît dans l'app et chez B ; ajout d'une recette par lien, texte et manuel ; photo ; favoris ; « Ajouter au planning ».
- [ ] **Zone sensible** (compte jetable uniquement) : « Effacer mes données », puis « Supprimer le compte » (double confirmation) ; vérifier en base et dans le stockage.
- [ ] **Langue** : Navigateur / Français / English, pages publiques `/en`.

## 8. Après la mise en ligne

- [ ] Surveiller les journaux Supabase (Auth, Edge Functions) les premiers jours.
- [ ] Vérifier la durée de conservation des journaux Supabase sur la documentation officielle (le texte public dit « de l'ordre de quelques jours au plus »).
- [ ] Soumettre `https://weatly.net/sitemap.xml` à la Search Console (optionnel).
- [ ] Confirmer le fonctionnement du formulaire de contact : écrire à `contact@weatly.net`.

## 9. À faire plus tard (suivi)

- [ ] **SIRET** : à l'obtention, l'ajouter aux Conditions §11, afficher l'adresse de la société, passer le statut de « particulier » à « professionnel » et relire les pages ; vérifier le SIRET d'o2switch dans un registre officiel avant de le citer.
- [ ] **Fonctions payantes** : désigner un médiateur de la consommation, mettre à jour Conditions et politique, relecture juridique.
- [ ] **Relecture juridique** des Conditions et de la politique (limitation de responsabilité, droit applicable, transferts hors UE, formule sur l'identité communiquée à l'hébergeur), puis `TERMS_PUBLISHED = true` et `published: true` pour `terms` dans `src/seo/publicPages.ts`.
- [ ] Corriger le domaine `weatly.app` dans le user-agent de l'import de recettes (`recipe-html`) et la mention « en temps réel » de `profile:householdScreen.intro` (fausse pour les recettes).
- [ ] Nettoyer les photos déjà orphelines du bucket `media`.
- [ ] Textes à valider par marketing : `docs/demandes-contenu.md` §7 à §18.
- [ ] Options de design : couleur du bouton principal (contraste 3,74:1, compensé par un libellé de 19 px gras), `og:image` à recompresser, images inutilisées (`book-icon.png`, `favicon.png`).
