import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "vitest";

import {
  findNativeReferences,
  moduleSpecifiers,
} from "../scripts/check-no-native.mjs";

const makeProject = (files) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "no-native-"));
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(root, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return root;
};

test("le projet web actuel ne contient aucun module natif", () => {
  const root = path.resolve(import.meta.dirname, "..");
  assert.deepEqual(findNativeReferences(root), []);
});

test("détecte les dépendances natives dans package.json", () => {
  const root = makeProject({
    "package.json": JSON.stringify({
      dependencies: { react: "19", "react-native-web": "1", "expo-router": "1" },
      devDependencies: { "@expo/vector-icons": "1" },
    }),
  });
  assert.equal(findNativeReferences(root).length, 3);
});

test("détecte les imports natifs dans src/", () => {
  const root = makeProject({
    "package.json": "{}",
    "src/a.tsx": 'import { View } from "react-native";\nexport {};',
    "src/b.ts": 'const x = await import("expo-linking");',
    "src/c.ts": 'import AsyncStorage from "@react-native-async-storage/async-storage";',
    "src/ok.ts": 'import { createClient } from "@supabase/supabase-js";\nimport "./styles.css";',
  });
  assert.equal(findNativeReferences(root).length, 3);
});

test("détecte un alias vers un shim et un dossier shims", () => {
  const root = makeProject({
    "package.json": "{}",
    "vite.config.ts": 'alias: { "react-native": "src/shims/react-native.tsx" }',
    "src/shims/x.ts": "export {};",
  });
  assert.ok(findNativeReferences(root).length >= 2);
});

test("moduleSpecifiers lit import, export from, require et import()", () => {
  const specifiers = moduleSpecifiers(`
    import a from "a";
    import { b } from 'b';
    import "c";
    export * from "d";
    const e = require("e");
    const f = import("f");
  `);
  assert.deepEqual(specifiers.sort(), ["a", "b", "c", "d", "e", "f"]);
});

test("ne confond pas les variables EXPO_PUBLIC_ avec un module", () => {
  const root = makeProject({
    "package.json": "{}",
    "src/a.ts": "const v = import.meta.env.EXPO_PUBLIC_SUPABASE_URL;",
  });
  assert.deepEqual(findNativeReferences(root), []);
});
