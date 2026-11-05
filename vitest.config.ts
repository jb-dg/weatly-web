import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Séparé de vite.config.ts : le plugin React Router n'a rien à faire dans les tests.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.{ts,tsx,mjs}"],
    exclude: ["e2e/**", "node_modules/**"],
    environment: "node",
    // jest-dom (toBeInTheDocument…) ; les tests de composants passent en jsdom par
    // un commentaire `@vitest-environment jsdom` en tête de fichier.
    setupFiles: ["tests/setup.ts"],
  },
});
