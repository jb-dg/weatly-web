import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  copyDrift,
  DEFAULT_APP_DIR,
  keyMismatches,
  syncLocales,
  TARGET_DIR,
} from "../scripts/sync-locales.mjs";

const makeLocales = (files) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "locales-"));
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(root, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, typeof content === "string" ? content : JSON.stringify(content, null, 2));
  }
  return root;
};

describe("sync-locales", () => {
  it("la copie du web a les mêmes clés en français et en anglais", () => {
    expect(keyMismatches(TARGET_DIR)).toEqual([]);
  });

  it.runIf(fs.existsSync(path.join(DEFAULT_APP_DIR, "locales/fr")))(
    "la copie du web est identique aux locales de l'app",
    () => {
      expect(copyDrift(path.join(DEFAULT_APP_DIR, "locales"), TARGET_DIR)).toEqual([]);
    },
  );

  it("signale une clé absente d'une langue", () => {
    const root = makeLocales({
      "fr/common.json": { a: "A", b: { c: "C" } },
      "en/common.json": { a: "A" },
    });
    expect(keyMismatches(root)).toEqual(["common : « b.c » manque en anglais"]);
  });

  it("copie à l'identique, sans toucher la source, et détecte l'écart", () => {
    const app = makeLocales({
      "fr/home.json": '{ "a": "Bonjour" }\n',
      "en/home.json": '{ "a": "Hello" }\n',
    });
    const target = fs.mkdtempSync(path.join(os.tmpdir(), "copy-"));
    expect(copyDrift(app, target)).toEqual([
      "fr/home.json : absent de la copie",
      "en/home.json : absent de la copie",
    ]);
    const before = fs.readFileSync(path.join(app, "fr/home.json"), "utf8");
    expect(syncLocales(app, target)).toEqual(["fr/home.json", "en/home.json"]);
    expect(fs.readFileSync(path.join(app, "fr/home.json"), "utf8")).toBe(before);
    expect(copyDrift(app, target)).toEqual([]);

    fs.writeFileSync(path.join(target, "en/home.json"), '{ "a": "Hi" }\n');
    fs.writeFileSync(path.join(target, "en/old.json"), "{}");
    expect(copyDrift(app, target)).toEqual([
      "en/home.json : différent de l'app",
      "en/old.json : n'existe plus dans l'app",
    ]);
  });
});
