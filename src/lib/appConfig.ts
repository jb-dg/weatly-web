// La marque en un seul endroit, comme `lib/appConfig.ts` de l'app
// (cook-planner) : nom, domaine, e-mail de support et URLs publiques ne sont
// jamais écrits en dur dans les composants. Garder les valeurs identiques à
// celles de l'app.
export const APP_NAME = "Weatly";

export const APP_DOMAIN = "weatly.net";
export const APP_URL = `https://${APP_DOMAIN}`;

// URL de base du site pour les liens qui reviennent dans le navigateur
// (confirmation d'inscription, réinitialisation du mot de passe, retour
// OAuth). Production : https://weatly.net (APP_URL), sans rien configurer ;
// VITE_WEB_URL la remplace (ex. http://localhost:5173 en développement).
// Les URLs de retour doivent figurer dans Supabase > Authentication > URL
// Configuration > Redirect URLs (p. ex. https://weatly.net/**).
export const WEB_URL = (import.meta.env?.VITE_WEB_URL?.trim() || APP_URL).replace(/\/+$/, "");

// « Se connecter avec Apple » sur le web demande un Services ID Apple, une clé
// et un domaine vérifié configurés dans Supabase (Authentication > Providers >
// Apple) : décision en attente (docs/plan-migration.md, Lot 5). Masqué par
// défaut ; VITE_AUTH_APPLE_ENABLED=true l'affiche une fois Apple configuré.
export const APPLE_SIGN_IN_ENABLED = import.meta.env?.VITE_AUTH_APPLE_ENABLED === "true";

// Domaine secondaire qui redirige vers le principal (cité par la politique de
// confidentialité). Propre au web : absent de la configuration de l'app.
export const APP_ALIAS_DOMAIN = "weatly.fr";

export const PRIVACY_POLICY_URL = `${APP_URL}/privacy`;
export const SUPPORT_URL = `${APP_URL}/support`;

// Reçoit le courrier (noreply@weatly.net n'envoie que : ne jamais l'afficher
// comme contact).
export const SUPPORT_EMAIL = `contact@${APP_DOMAIN}`;
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;

// Conditions d'utilisation (/terms, /en/terms) : texte prêt (src/content/terms.*.ts)
// mais NON PUBLIÉ tant que la relecture juridique n'a pas eu lieu et que tous les
// champs [À COMPLÉTER] ne sont pas remplis. false : la page reste accessible par
// son URL mais en noindex, hors sitemap, sans lien dans le pied de page et sans
// mention dans la politique de confidentialité. Ne passer à true qu'après avoir
// rempli les champs : tests/legalContent.test.ts échoue sinon.
export const TERMS_PUBLISHED = false;
