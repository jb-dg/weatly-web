import axe, { type AxeResults, type RunOptions } from "axe-core";

// jsdom ne calcule ni mise en page ni couleurs : la règle de contraste y est
// inopérante (résultats « incomplets »). Elle est vérifiée en navigateur réel
// (voir docs/plan-migration.md, lot 4).
export async function runAxe(container: Element, options: RunOptions = {}): Promise<AxeResults> {
  return axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
    ...options,
  });
}

export const violationsSummary = (results: AxeResults) =>
  results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
