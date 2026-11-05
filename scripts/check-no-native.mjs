#!/usr/bin/env node
// Garde-fou : le web ne doit contenir aucun React Native ni Expo.
// Échoue (code 1) si package.json déclare, ou si un fichier de src/ (ou la
// configuration vite / tsconfig) référence : react-native, react-native-*,
// react-native-web, expo, expo-*, @expo/*, @react-native*, @react-native-*/*.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const NATIVE_SPECIFIER =
  /^(react-native($|[-/])|expo($|[-/])|@expo\/|@react-native($|[-/]))/;

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?)$/;
const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

const isNativeSpecifier = (specifier) => NATIVE_SPECIFIER.test(specifier);

/** Spécificateurs de modules d'un fichier source (import, export from, require, import()). */
export const moduleSpecifiers = (source) => {
  const found = [];
  const patterns = [
    /\b(?:import|export)\s[^'"`;]*?\sfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      found.push(match[1]);
    }
  }
  return found;
};

/** Chaînes entre guillemets d'un fichier de configuration (alias, paths). */
const quotedStrings = (source) =>
  [...source.matchAll(/["']([^"'\n]+)["']/g)].map((match) => match[1]);

export const findNativeReferences = (root) => {
  const problems = [];

  const packagePath = path.join(root, "package.json");
  if (fs.existsSync(packagePath)) {
    const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
    for (const field of DEPENDENCY_FIELDS) {
      for (const name of Object.keys(pkg[field] ?? {})) {
        if (isNativeSpecifier(name)) {
          problems.push(`package.json (${field}) : ${name}`);
        }
      }
    }
  }

  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "shims") {
          problems.push(`${path.relative(root, full)} : le dossier shims ne doit pas exister`);
        }
        walk(full);
      } else if (SOURCE_FILE.test(entry.name)) {
        const source = fs.readFileSync(full, "utf8");
        for (const specifier of moduleSpecifiers(source)) {
          if (isNativeSpecifier(specifier)) {
            problems.push(`${path.relative(root, full)} : import de ${specifier}`);
          }
        }
      }
    }
  };
  walk(path.join(root, "src"));

  for (const configFile of [
    "vite.config.ts",
    "vite.config.js",
    "vitest.config.ts",
    "react-router.config.ts",
    "tsconfig.json",
  ]) {
    const configPath = path.join(root, configFile);
    if (!fs.existsSync(configPath)) continue;
    for (const value of quotedStrings(fs.readFileSync(configPath, "utf8"))) {
      if (isNativeSpecifier(value)) {
        problems.push(`${configFile} : alias ou chemin vers ${value}`);
      }
    }
  }

  return problems;
};

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const problems = findNativeReferences(root);
  if (problems.length > 0) {
    console.error("React Native / Expo détecté dans weatly-web (interdit) :");
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log("check-no-native : aucun React Native / Expo.");
}
