import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Les polices sont hébergées avec le site : aucune requête vers Google Fonts, ni dans le
// code source (src), ni dans le site construit (dist, vérifié s'il existe). Les domaines sont
// assemblés ici pour que ce fichier ne se signale pas lui-même.
const FORBIDDEN = ["fonts." + "googleapis.com", "fonts." + "gstatic.com"];
const TEXT_FILE = /\.(html|css|js|mjs|json|ts|tsx|svg|xml|txt|webmanifest)$/;

const files = (dir: string): string[] =>
  !existsSync(dir)
    ? []
    : readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : TEXT_FILE.test(name) ? [path] : [];
      });

const offenders = (dir: string) =>
  files(dir).filter((file) => {
    const content = readFileSync(file, "utf8");
    return FORBIDDEN.some((domain) => content.includes(domain));
  });

describe("polices : aucun appel à Google Fonts", () => {
  it("src ne référence ni fonts.googleapis.com ni fonts.gstatic.com", () => {
    expect(offenders(resolve(__dirname, "../src"))).toEqual([]);
  });

  it("public ne les référence pas non plus", () => {
    expect(offenders(resolve(__dirname, "../public"))).toEqual([]);
  });

  it.skipIf(!existsSync(resolve(__dirname, "../dist")))("dist (site construit) ne les référence pas", () => {
    expect(offenders(resolve(__dirname, "../dist"))).toEqual([]);
  });

  it("les polices sont déclarées localement (font-display: swap)", () => {
    const css = readFileSync(resolve(__dirname, "../src/fonts.css"), "utf8");
    expect(css).toContain('font-family: "Inter"');
    expect(css).toContain('font-family: "Covered By Your Grace"');
    expect(css.match(/font-display: swap/g)?.length).toBe(css.match(/@font-face/g)?.length);
    expect(css).not.toMatch(/url\(["']?https?:/);
  });
});
