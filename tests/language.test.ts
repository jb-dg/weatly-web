import { describe, expect, it } from "vitest";

import {
  getBrowserLanguage,
  isLanguagePreference,
  resolveLanguage,
} from "@/lib/i18n/language";

describe("langue des pages privées", () => {
  it("suit la première langue du navigateur que le site parle", () => {
    expect(getBrowserLanguage(["de-DE", "fr-FR", "en"])).toBe("fr");
    expect(getBrowserLanguage(["en-GB"])).toBe("en");
    expect(getBrowserLanguage(["fr-CA"])).toBe("fr");
  });

  it("passe en anglais si le navigateur ne parle ni français ni anglais (comme l'app)", () => {
    expect(getBrowserLanguage(["de-DE", "es"])).toBe("en");
    expect(getBrowserLanguage([])).toBe("en");
  });

  it("applique la préférence enregistrée, sinon la langue du navigateur", () => {
    expect(resolveLanguage("fr", ["en-US"])).toBe("fr");
    expect(resolveLanguage("en", ["fr-FR"])).toBe("en");
    expect(resolveLanguage("system", ["fr-FR"])).toBe("fr");
  });

  it("n'accepte que system, fr et en comme préférence stockée", () => {
    expect(isLanguagePreference("system")).toBe(true);
    expect(isLanguagePreference("en")).toBe(true);
    expect(isLanguagePreference("de")).toBe(false);
    expect(isLanguagePreference(null)).toBe(false);
  });
});
