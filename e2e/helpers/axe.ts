import { createRequire } from "node:module";

import type { Page } from "@playwright/test";

const require = createRequire(import.meta.url);

/**
 * axe-core (WCAG 2.2 A + AA) sur la page ouverte, en navigateur réel. Renvoie une
 * ligne par règle violée (`règle: sélecteurs`), `[]` si tout est conforme. AUCUNE
 * exception : aucun contraste n'est écarté (le libellé du bouton principal est en
 * « grand texte », voir docs/audit-design-ux.md §6).
 */
export const axeViolations = async (page: Page, { keepScroll = false } = {}): Promise<string[]> => {
  if (!keepScroll) await page.evaluate(() => window.scrollTo(0, 0));
  // Laisse finir les animations d'entrée (couleurs en transition) avant la mesure.
  await page.waitForTimeout(900);
  await page.addScriptTag({ path: require.resolve("axe-core") });
  return page.evaluate(async () => {
    // @ts-expect-error injecté par addScriptTag
    const result = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag22aa"] });
    return (result.violations as Array<{ id: string; nodes: Array<{ target: unknown[] }> }>).map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
    );
  });
};
