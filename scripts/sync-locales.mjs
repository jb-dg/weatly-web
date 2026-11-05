#!/usr/bin/env node
// Copie les locales de l'app (../cook-planner/locales/{fr,en}/*.json) dans
// src/locales/app/{fr,en}/, à l'identique. cook-planner est lu, jamais écrit.
//
//   node scripts/sync-locales.mjs          copie (npm run sync:locales)
//   node scripts/sync-locales.mjs --check  contrôle d'écart (npm run check:locales) :
//                                          échoue si la copie diffère de l'app
//
// Dans les deux cas, échoue si un namespace n'a pas exactement les mêmes clés
// en français et en anglais (règle de l'app, tests/i18n-keys.test.ts).
// Les clés propres au web ne vont jamais ici : elles vivent dans
// src/locales/web/ (namespace « web »).
// Le dossier de l'app se change avec COOK_PLANNER_DIR. S'il est absent (ex. :
// machine de déploiement sans l'app), --check se contente de vérifier les clés
// de la copie et prévient.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const LANGUAGES = ["fr", "en"];

const here = path.dirname(fileURLToPath(import.meta.url));
export const WEB_ROOT = path.resolve(here, "..");
export const DEFAULT_APP_DIR = path.resolve(
  WEB_ROOT,
  process.env.COOK_PLANNER_DIR ?? "../cook-planner",
);
export const TARGET_DIR = path.join(WEB_ROOT, "src/locales/app");

/** Clés à plat ("settings.language.label"), comme le test de l'app. */
export const flattenKeys = (value, prefix = "") =>
  value && typeof value === "object"
    ? Object.entries(value).flatMap(([key, child]) =>
        flattenKeys(child, prefix ? `${prefix}.${key}` : key),
      )
    : [prefix];

const listNamespaces = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((name) => name.endsWith(".json"))
        .map((name) => name.slice(0, -".json".length))
        .sort()
    : [];

const readJsonText = (file) => fs.readFileSync(file, "utf8");

/** Différences de clés FR/EN d'un dossier de locales ({fr,en}/<ns>.json). */
export const keyMismatches = (localesDir) => {
  const problems = [];
  const frNamespaces = listNamespaces(path.join(localesDir, "fr"));
  const enNamespaces = listNamespaces(path.join(localesDir, "en"));
  for (const ns of new Set([...frNamespaces, ...enNamespaces])) {
    if (!frNamespaces.includes(ns) || !enNamespaces.includes(ns)) {
      problems.push(`${ns} : fichier absent en ${frNamespaces.includes(ns) ? "en" : "fr"}`);
      continue;
    }
    const fr = new Set(flattenKeys(JSON.parse(readJsonText(path.join(localesDir, "fr", `${ns}.json`)))));
    const en = new Set(flattenKeys(JSON.parse(readJsonText(path.join(localesDir, "en", `${ns}.json`)))));
    for (const key of fr) if (!en.has(key)) problems.push(`${ns} : « ${key} » manque en anglais`);
    for (const key of en) if (!fr.has(key)) problems.push(`${ns} : « ${key} » manque en français`);
  }
  return problems;
};

/** Écarts entre les locales de l'app et la copie du web (fichiers manquants, en trop, différents). */
export const copyDrift = (appLocalesDir, targetDir) => {
  const drift = [];
  for (const lang of LANGUAGES) {
    const source = listNamespaces(path.join(appLocalesDir, lang));
    const copy = listNamespaces(path.join(targetDir, lang));
    for (const ns of source) {
      const copied = path.join(targetDir, lang, `${ns}.json`);
      if (!fs.existsSync(copied)) {
        drift.push(`${lang}/${ns}.json : absent de la copie`);
      } else if (readJsonText(copied) !== readJsonText(path.join(appLocalesDir, lang, `${ns}.json`))) {
        drift.push(`${lang}/${ns}.json : différent de l'app`);
      }
    }
    for (const ns of copy) {
      if (!source.includes(ns)) drift.push(`${lang}/${ns}.json : n'existe plus dans l'app`);
    }
  }
  return drift;
};

/** Copie les fichiers (lecture seule côté app). Renvoie la liste des fichiers écrits. */
export const syncLocales = (appLocalesDir, targetDir) => {
  const written = [];
  for (const lang of LANGUAGES) {
    const destination = path.join(targetDir, lang);
    fs.mkdirSync(destination, { recursive: true });
    const source = listNamespaces(path.join(appLocalesDir, lang));
    for (const ns of listNamespaces(destination)) {
      if (!source.includes(ns)) fs.rmSync(path.join(destination, `${ns}.json`));
    }
    for (const ns of source) {
      const text = readJsonText(path.join(appLocalesDir, lang, `${ns}.json`));
      const file = path.join(destination, `${ns}.json`);
      if (!fs.existsSync(file) || readJsonText(file) !== text) {
        fs.writeFileSync(file, text);
        written.push(`${lang}/${ns}.json`);
      }
    }
  }
  return written;
};

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const checkOnly = process.argv.includes("--check");
  const appLocalesDir = path.join(DEFAULT_APP_DIR, "locales");
  const appAvailable = fs.existsSync(path.join(appLocalesDir, "fr"));
  let failed = false;

  if (!appAvailable) {
    const message = `sync-locales : ${appLocalesDir} introuvable (COOK_PLANNER_DIR ?)`;
    if (!checkOnly) {
      console.error(message);
      process.exit(1);
    }
    console.warn(`${message} : écart avec l'app non vérifié.`);
  } else if (checkOnly) {
    const drift = copyDrift(appLocalesDir, TARGET_DIR);
    if (drift.length) {
      failed = true;
      console.error("Locales du web désynchronisées de l'app (lancer npm run sync:locales) :");
      for (const line of drift) console.error(`  - ${line}`);
    }
  } else {
    const written = syncLocales(appLocalesDir, TARGET_DIR);
    console.log(
      written.length
        ? `sync-locales : ${written.length} fichier(s) mis à jour : ${written.join(", ")}`
        : "sync-locales : déjà à jour.",
    );
  }

  const mismatches = keyMismatches(TARGET_DIR);
  if (mismatches.length) {
    failed = true;
    console.error("Clés différentes entre le français et l'anglais :");
    for (const line of mismatches) console.error(`  - ${line}`);
  }

  if (failed) process.exit(1);
  if (checkOnly) console.log("check-locales : copie conforme à l'app, clés FR/EN identiques.");
}
