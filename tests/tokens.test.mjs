import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// Tout fichier CSS de src/ (sauf tokens.css, qui définit les valeurs, et fonts.css, qui
// ne contient que des @font-face : la graisse y décrit le fichier de police) ne doit
// utiliser que des tokens pour les couleurs, tailles de texte, graisses et rayons.
// La liste est parcourue : un nouveau fichier CSS est contrôlé sans rien ajouter ici.
const root = new URL("../", import.meta.url).pathname;
const cssFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? cssFiles(path) : path.endsWith(".css") ? [path] : [];
  });
const files = cssFiles(join(root, "src")).filter((file) => !file.endsWith("/tokens.css") && !file.endsWith("/fonts.css"));

test("la liste des feuilles de style est complète (rien d'oublié)", () => {
  const names = files.map((file) => relative(root, file)).sort();
  for (const expected of [
    "src/styles.css",
    "src/components/ui/ui.css",
    "src/components/ui/demo/demo.css",
    "src/web/pages/PlannerPage/planner.css",
    "src/web/pages/HomePage/home.css",
    "src/web/pages/RecipesPage/recipes.css",
    "src/web/pages/ShoppingListPage/shopping.css",
    "src/web/pages/ProfilePage/profile.css",
    "src/web/pages/auth/auth.css",
    "src/web/pages/OnboardingPage/onboarding.css",
  ]) {
    assert.ok(names.includes(expected), `${expected} absent de la liste`);
  }
});

for (const file of files) {
  test(`${relative(root, file)} n'utilise que des tokens`, () => {
    const source = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, "couleur hexadécimale brute");
    assert.doesNotMatch(source, /\brgba?\(|\bhsla?\(/, "couleur rgb/hsl brute");
    assert.doesNotMatch(source, /font-size:\s*[\d.]+(px|rem|em)/, "taille de texte brute");
    assert.doesNotMatch(source, /font-weight:\s*\d/, "graisse brute");
    assert.doesNotMatch(source, /border(-[a-z]+)*-radius:\s*[^;]*\d+(px|rem)/, "rayon brut");
    assert.doesNotMatch(source, /(?<![-\w])line-height:\s*[\d.]+(px|rem)/, "interligne en px");
  });
}

test("aucune classe de styles.css n'est orpheline (CSS mort)", () => {
  const css = readFileSync(join(root, "src/styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const classes = new Set([...css.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((m) => m[1]));
  const sources = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? sources(path) : /\.(tsx?|ts)$/.test(name) ? [path] : [];
    });
  const code = sources(join(root, "src")).map((file) => readFileSync(file, "utf8")).join("\n");
  const dead = [...classes].filter((name) => !new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(code));
  assert.deepEqual(dead.sort(), [], "classes de styles.css utilisées nulle part dans src/");
});
