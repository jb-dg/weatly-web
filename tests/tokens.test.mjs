import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("styles.css n'utilise que des tokens pour couleurs, tailles, rayons et graisses", () => {
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, "couleur hexadécimale brute");
  assert.doesNotMatch(css, /\brgba?\(|\bhsla?\(/, "couleur rgb/hsl brute");
  assert.doesNotMatch(css, /font-size:\s*[\d.]+(px|rem)/, "taille de texte brute");
  assert.doesNotMatch(css, /font-weight:\s*\d/, "graisse brute");
  assert.doesNotMatch(css, /border(-[a-z]+)*-radius:\s*[^;]*\d+px/, "rayon brut");
});

test("le kit de composants (ui.css) n'utilise que des tokens", () => {
  const ui = readFileSync(new URL("../src/components/ui/ui.css", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /#[0-9a-fA-F]{3,8}\b/, "couleur hexadécimale brute");
  assert.doesNotMatch(ui, /\brgba?\(|\bhsla?\(/, "couleur rgb/hsl brute");
  assert.doesNotMatch(ui, /font-size:\s*[\d.]+(px|rem)/, "taille de texte brute");
  assert.doesNotMatch(ui, /font-weight:\s*\d/, "graisse brute");
  assert.doesNotMatch(ui, /border(-[a-z]+)*-radius:\s*[^;]*\d+px/, "rayon brut");
});

for (const file of [
  "src/web/pages/PlannerPage/planner.css",
  "src/web/pages/HomePage/home.css",
  "src/web/pages/RecipesPage/recipes.css",
  "src/web/pages/ShoppingListPage/shopping.css",
  "src/web/pages/ProfilePage/profile.css",
]) {
  test(`${file} n'utilise que des tokens`, () => {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, "couleur hexadécimale brute");
    assert.doesNotMatch(source, /\brgba?\(|\bhsla?\(/, "couleur rgb/hsl brute");
    assert.doesNotMatch(source, /font-size:\s*[\d.]+(px|rem)/, "taille de texte brute");
    assert.doesNotMatch(source, /font-weight:\s*\d/, "graisse brute");
    assert.doesNotMatch(source, /border(-[a-z]+)*-radius:\s*[^;]*\d+px/, "rayon brut");
  });
}
