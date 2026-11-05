import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// Démonte les composants rendus entre deux tests (pas de globals Vitest, donc
// pas de nettoyage automatique de Testing Library).
afterEach(async () => {
  if (typeof document === "undefined") return;
  const { cleanup } = await import("@testing-library/react");
  cleanup();
});
