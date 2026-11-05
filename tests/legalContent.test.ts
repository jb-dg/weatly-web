import { describe, expect, it } from "vitest";

import { PRIVACY, SUPPORT, TERMS } from "@/content";
import { findPlaceholders, termsPublicationErrors } from "@/content/placeholders";
import { SUPPORT_MAILTO, TERMS_PUBLISHED } from "@/lib/appConfig";

describe("publication des conditions d'utilisation", () => {
  // Garde-fou : ce test échoue si on passe TERMS_PUBLISHED à true alors qu'un
  // champ [À COMPLÉTER] / [TO COMPLETE] subsiste dans les conditions (FR ou EN).
  it("n'est publiée que si aucun champ [À COMPLÉTER] ne subsiste", () => {
    if (!TERMS_PUBLISHED) return;
    expect(termsPublicationErrors(TERMS)).toEqual([]);
  });

  it("le garde-fou détecte un champ restant, dans chaque langue", () => {
    expect(termsPublicationErrors(TERMS).length).toBeGreaterThan(0);
    expect(termsPublicationErrors({ fr: { title: "ok" }, en: { title: "ok" } })).toEqual([]);
    expect(
      termsPublicationErrors({ fr: { title: "ok" }, en: { sections: [{ blocks: [{ ul: ["x [TO COMPLETE: a]"] }] }] } }),
    ).toEqual(["en : [TO COMPLETE: a]"]);
    expect(termsPublicationErrors({ fr: { title: "[À COMPLÉTER : date]" } })).toEqual([
      "fr : [À COMPLÉTER : date]",
      "conditions d'utilisation (en) : contenu manquant",
    ]);
  });

  it("liste les champs que l'éditeur doit fournir", () => {
    const fields = findPlaceholders(TERMS.fr);
    for (const expected of [
      "[À COMPLÉTER : nom ou raison sociale]",
      "[À COMPLÉTER : nom et coordonnées du médiateur]",
    ]) {
      expect(fields).toContain(expected);
    }
    expect(fields.filter((f) => f === "[À COMPLÉTER]")).toHaveLength(3); // statut/SIRET, adresse, directeur
  });
});

describe("cohérence des contenus", () => {
  const all = { privacyFr: PRIVACY.fr, privacyEn: PRIVACY.en, supportFr: SUPPORT.fr, supportEn: SUPPORT.en, termsFr: TERMS.fr, termsEn: TERMS.en };

  it("tout mailto: pointe vers l'adresse de contact, jamais noreply@ comme contact", () => {
    for (const [name, doc] of Object.entries(all)) {
      const text = JSON.stringify(doc);
      for (const match of text.matchAll(/mailto:([^)\s"]+)/g)) {
        expect(`mailto:${match[1]}`, name).toBe(SUPPORT_MAILTO);
      }
    }
  });

  it("la politique ne cite les conditions que si elles sont publiées", () => {
    for (const doc of [PRIVACY.fr, PRIVACY.en]) {
      expect(JSON.stringify(doc).includes("/terms")).toBe(TERMS_PUBLISHED);
    }
  });
});
