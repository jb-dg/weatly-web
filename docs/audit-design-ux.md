# Audit design et UX : weatly-web vs design system Hearth

*Rédigé le 26 octobre 2026 par l'agent `web-architect`. Lecture seule. Références : `cook-planner/design-system-refonte.md`, `cook-planner/theme/design.ts` (tokens réellement utilisés par l'app), `cook-planner/components/*`, `cook-planner/marketing/handoff-refonte-ux.md`. Web : `src/styles.css` (2 604 lignes, modifié non commité) et `src/web/**`.*

Légende **Preuve** : **V** vérifié dans le code, **S** supposé (pas de capture d'écran ni de test navigateur dans cette mission).

## 1. Tokens

| Élément | App (`theme/design.ts`) | Web (`styles.css`) | Écart | Preuve |
|---|---|---|---|---|
| Palette Hearth (6 couleurs) | `background #FDF8F1`, `text #2D2D2A`, `accent #BC6C25`, `accentSoft #DDA15E`, `muted/sage #6B705C`, `clay #A5A58D` | Mêmes 6 valeurs en variables `--hearth-*` | **Conforme** | V |
| Couleurs de support | `surface #FFF`, `surfaceAlt #F5EFE4`, `surfaceWarm #F7EFE2`, `danger #C75252`, `cardBorder #E4D9C8`, + 5 `tints` nommés | `danger` codé en dur 6 fois, `#8F3434`, `#8B4513`, `#FEFAE0` hors palette ; **53 `rgba()` différents** ; bordure en `rgba(165,165,141,0.24)` au lieu de `#E4D9C8` | Pas de tokens pour surfaces, bordures, danger | V |
| Échelle typographique | 7 tailles : 28 / 22 / 18 / 16 / 14 / 13 / 12 | **27 tailles** de 10 à 64 px | Pas d'échelle ; titres beaucoup plus grands que l'app (44–64 px) | V |
| Graisses | 400 / 500 / 600 / 700 (doc : 300 à 800) | 550 à **950**, surtout 850 et 900 (39 occurrences) ; Google Fonts ne charge Inter que jusqu'à 900 : 950 retombe sur 900 | Rendu nettement plus lourd que l'app | V |
| Rayons | 4 valeurs : 10 / 16 / 24 / 999 | **15 valeurs** (10, 12, 13, 18, 22, 24, 26, 28, 30, 32, 34, 40, 48, 999…) | Pas d'échelle | V |
| Espacements | Échelle `xxs 4` → `xxl 36`, `screen 20`, `card 18` | Valeurs libres | Pas d'échelle | V |
| Ombres | 4 ombres nommées, légères (`subtle`, `card`, `soft`, `floating`) | `--hearth-shadow` (30/60 px) + ombres libres | Plus marquées que l'app | V |
| Polices | Inter + Covered By Your Grace (réservée aux touches « humaines », peu fréquentes) | Mêmes polices via Google Fonts | Conforme ; vérifier l'usage de `.handwritten` (ex. « Menu de saison », texte décoratif non issu des locales) | V |
| Grain + mesh gradient | Grain 4 %, mesh | `.grain-overlay` + 3 `radial-gradient` sur `body` | Conforme | V |
| Contrôles | — | `--control-height: 48px` | Bon pour le tactile | V |

**Recommandation** : un fichier unique de tokens CSS (`src/styles/tokens.css`) généré ou recopié depuis `theme/design.ts` (couleurs, tints, tailles, graisses, rayons, espacements, ombres), et l'interdiction des valeurs brutes dans les composants (lint `stylelint` avec `declaration-property-value-disallowed-list` ou revue). La source de vérité reste l'app ; un script de vérification (voir plan, lot 1) compare les deux.

## 2. Composants

L'app a une bibliothèque de base : `Text`, `PhysicalButton` / `PhysicalIconButton`, `Chip`, `SegmentedControl`, `ModalSheet`, `EmptyState`, `ErrorBanner`, `ProgressRing`, `AppTabButton`, vues `SplitView` pour tablette. Le web n'a que `ConfirmModal`, `LoadingCard`, `LoadingScreen`, `MealSlot`, `TopNav`, `Footer` ; tout le reste est du balisage par page avec des classes CSS globales.

| Composant app | Équivalent web | Écart | Preuve |
|---|---|---|---|
| `PhysicalButton` (bouton « physique », variantes) | `.primary-button`, `.secondary-button`, `.danger-button`, `.text-button`, `.square-button` | Plusieurs styles proches sans variantes formalisées | V |
| `ModalSheet` | 4 modales recodées (`ConfirmModal`, `BookCreatorModal`, `BookEditorModal`, `RecipePickerModal`) | Pas de composant commun ; voir accessibilité | V |
| `EmptyState` (illustration + texte, handoff du 24/10 « Images : états vides ») | Paragraphes simples (« Aucun article pour l'instant », « Aucune recette pour le moment. ») | Pas d'illustrations ni d'action | V |
| `ErrorBanner` | `.status-line` ou `console.error` silencieux | Erreurs souvent invisibles (ex. modification de recette) | V |
| `SegmentedControl` (vue jour/semaine, sources) | Boutons ad hoc | — | V |
| `ProgressRing` (semaine) | Barre `progress-track` | Forme différente | V |
| `SaveStatusIndicator` | Message texte | — | V |
| `Chip` | `.chip-row span` | — | V |

## 3. Navigation et structure

| Sujet | App | Web | Écart | Preuve |
|---|---|---|---|---|
| Onglets | 5 : Accueil, Planning, Recettes, Courses, Profil (`common.tabs.*`) | 4 pilules + puce « <pseudo>'s Kitchen » vers le profil | Libellé anglais, pas un onglet Profil | V |
| Sous-routes | `/recipes/[id]`, `/recipes/books/[bookId]`, `/recipes/create` | Tout dans `/recipes` avec état local : pas d'URL par recette ni par livre, bouton retour du navigateur inopérant | V |
| Pied de page | — | `Settings` mort, année codée en dur | V |
| Liens publics | Profil → Paramètres → Aide / Confidentialité | Pied de page uniquement | V |
| 404 | Expo Router | Inexistant : toute URL inconnue affiche l'accueil | V |

## 4. États vides, chargement, erreurs

- Chargement : `LoadingCard` / `LoadingScreen` génériques ; l'app affiche des squelettes par écran (S).
- Vides : textes en dur, pas les clés `*.empty*` des locales (ex. `recipes.list.emptyFirst`, `shopping.emptyTitle/emptyText`, `home.recentRecipes.empty`), pas d'illustrations.
- Erreurs : beaucoup d'erreurs seulement en console ; pas de bannière de réessai (`common.actions.retry`).
- Textes : **aucun texte d'interface du web ne vient de `cook-planner/locales/`**. Exemples d'écarts avec l'app ou le handoff : « Ajouter un membre par email » / « Membre ajouté au foyer » (le handoff du 24/10 impose « Invitation enregistrée »), « Effacer toutes mes données » avec un message qui annonce la suppression du foyer, « Menu de saison », « Synchronisé / En temps réel » dans le panneau foyer (le planning web n'est pas en temps réel : affirmation fausse). Je ne rédige pas de remplacement : à faire valider par l'agent `marketing`.

## 5. Responsive

Le web a 3 points de rupture (1020, 900, 640 px). L'app a, elle, des vues `SplitView` pour tablette (accueil, livres, courses, profil) : c'est le meilleur modèle pour le bureau.

| Format | Constat | Preuve |
|---|---|---|
| Bureau ≥ 1024 | Barre du haut + contenu centré. Pas d'exploitation de la largeur pour liste + détail (recettes, livres) comme les `SplitView` de l'app | V (CSS) / S (rendu) |
| Tablette 768–1023 | Pilules de navigation qui se tassent ; à vérifier visuellement | S |
| Mobile web < 640 | Pas de barre d'onglets en bas comme l'app ; titres de 44–64 px probablement trop grands | S |

Recommandation : reproduire la logique de l'app (onglets en bas sous 768 px, barre du haut au-delà, liste + détail au-delà de 1024 px), sans copier les composants RN.

## 6. Accessibilité

| Point | Constat | Preuve |
|---|---|---|
| Langue du document | `<html lang="fr">` fixe | V |
| Modales | `role="alertdialog"`/`aria-modal` présents, mais **pas de fermeture par Échap**, pas de focus initial ni de piège à focus, bouton « × » sans `aria-label` | V |
| Focus clavier | `:focus` sur les champs ; `:focus-visible` sur une seule classe (`.recipe-card-button`) ; boutons et pilules sans style de focus | V |
| Mouvement | Pas de `prefers-reduced-motion` ; `scroll-behavior: smooth` global | V |
| Contraste (formule WCAG, calculé) | Noir chaud sur crème 13,1:1 ; sauge sur crème 4,85:1 (AA) ; **argile sur crème 2,38:1** (insuffisant pour du texte) ; **blanc sur accent 3,95:1** et **accent sur crème 3,74:1** (sous AA 4,5:1 pour le texte normal, OK pour du texte ≥ 18,66 px gras ou ≥ 24 px) ; **blanc sur soft 2,25:1**. Ces limites valent aussi pour l'app : c'est le design system qui est en cause, pas seulement le web | V (calcul) / S (usages réels à relever) |
| Titres | `h1` multiples dans le profil (un par panneau) | V |
| Images | `alt=""` partout (12), correct pour les décoratives, mais les couvertures de recettes mériteraient le titre | V |
| Navigation | Boutons `<button>` au lieu de liens `<a href>` : pas d'ouverture dans un nouvel onglet, pas d'URL partageable | V |

## 7. Décisions à prendre par l'utilisateur

1. **Source de vérité des tokens** : `theme/design.ts` de l'app (recommandé) avec une copie CSS vérifiée par script, ou un paquet de tokens partagé ?
2. **Densité du web** : s'aligner strictement sur l'échelle de l'app (28 px max pour un `h1`), ou autoriser une échelle « bureau » plus grande pour la landing seulement ?
3. **Mobile web** : barre d'onglets en bas comme l'app (recommandé), ou garder la barre du haut partout ?
4. **Niveau d'accessibilité visé** : WCAG 2.2 AA (recommandé) — implique de revoir l'usage de l'argile en texte, et du blanc sur l'accent pour les petits libellés de boutons (décision commune avec l'app).
5. **Illustrations des états vides** : réutiliser les visuels de l'app (handoff du 24/10) ?

## 8. Prochaines actions

1. Extraire les tokens dans un fichier CSS unique et lister les valeurs brutes à remplacer (lot 1 du plan).
2. Écrire 8 à 10 composants web de base (bouton, champ, puce, segmenté, modale accessible, état vide, bannière d'erreur, indicateur d'enregistrement, avatar, barre d'onglets) avant de réécrire les écrans.
3. Demander à l'agent `marketing` la liste des textes du web à remplacer par les clés des locales, et les textes manquants (pages publiques EN).
4. Faire une passe visuelle navigateur (bureau / tablette / mobile) une fois le lot 1 livré, pour confirmer les points marqués S.

## 9. Lot 10 : état final (responsive, accessibilité), 2026-11-11

*Ajouté par `web-dev`. Mesuré en navigateur réel (Chromium) avec axe-core (WCAG 2.2 A + AA), sur toutes les pages publiques et privées, aux largeurs 375, 768, 1023 et 1440 px (`e2e/finitions.spec.ts`, `e2e/public-pages.spec.ts`, `e2e/auth.spec.ts`, `e2e/onboarding.spec.ts`, plus les parcours de modales des lots 6 à 9).*

**Décision 3 (mobile web) appliquée** : la `TabBar` du kit est branchée dans `src/web/components/AppHeader.tsx` (qui remplace `TopNav`). Sous 768 px : bandeau étroit (marque + photo de profil) et barre d'onglets opaque fixée en bas (4 onglets, cibles ≥ 44 px, zone de sécurité iOS) ; à partir de 768 px : pilule de navigation dans l'en-tête. Le profil reste accessible par la pastille (photo ou initiale) ; la déconnexion est dans Profil > Paramètres (comme avant et comme dans l'app). Tablette 768–1023 : la marque se réduit au logo et la pastille de profil à la photo (noms lus par les lecteurs d'écran). Le contenu, les messages (toasts) et les barres collantes réservent la hauteur de la barre (`--tabbar-offset`, `--header-offset`).

**Contraste (décision 4)**
- Couleur de marque `#BC6C25` **inchangée** pour les fonds de boutons (décision de l'utilisateur, parité avec l'app).
- Textes d'accent sur fond clair : `--color-accent-strong` (`#8B4513`, ≥ 6:1) partout (liens, « Se connecter », lien actif de la barre, messages, étiquettes). Argile (2,38:1) retirée des **textes** (sauge à la place) ; elle reste pour les éléments décoratifs.
- Texte atténué sur fonds teintés : jeton `--text-muted-strong` (promu dans `tokens.css`, ~4,5:1 minimum).
- **Bouton principal (blanc sur `#BC6C25` = 3,74:1 à 3,95:1 selon le fond)** : aucun changement de couleur. Le libellé est en **19 px gras** (`--text-button-lg`, ≥ 18,66 px gras = « grand texte » WCAG 1.4.3), seuil de 3:1 : conforme AA. Il n'y a plus **aucune exception** dans les tests (les filtres de contraste des lots 7 à 9 sont supprimés ; `e2e/helpers/axe.ts` ne tolère rien). **Écart de design à valider** : le libellé des boutons principaux passe de 16 px à 19 px (app : 16 px), y compris pour les petits boutons principaux (hauteur 40 px au lieu de 36). Si le design préfère 16 px, il faut alors soit un fond plus foncé pour ce bouton (hors décision actuelle), soit accepter l'échec AA : l'une ou l'autre se règle en un seul endroit (`--text-button-lg` dans `src/tokens.css`).
- Les boutons peuvent désormais passer à la ligne (plus de `nowrap`) : un libellé long ne déborde plus de sa carte sur mobile.

**Autres corrections** : titre `h1` de la landing de nouveau visible sous 1020 px (il était masqué, la page n'avait plus de titre visible sur mobile et tablette) ; page de connexion et landing coupées horizontalement (les halos décoratifs faisaient défiler la page de 541 px sur un écran de 375 px) ; pastilles décoratives « S J M » stylées (initiales nues auparavant) ; focus clavier visible global ; `prefers-reduced-motion` (défilement animé et animations d'entrée) ; bandeau d'en-tête opaque pour que la page qui défile ne traverse pas la marque ni les onglets.

**Points laissés ouverts** : contraste de texte non mesurable par axe sur des images (couvertures de recettes : aucune légende en surimpression aujourd'hui) ; lecteurs d'écran réels (VoiceOver, NVDA) non essayés, seulement axe-core et les rôles ARIA ; Safari et Firefox non essayés (Chromium seulement).
