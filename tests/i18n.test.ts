import { describe, expect, it } from "vitest";

import { APP_DOMAIN, APP_NAME, PRIVACY_POLICY_URL, SUPPORT_EMAIL, SUPPORT_URL } from "@/lib/appConfig";
import i18n, { getPublicI18n } from "@/lib/i18n";
import { getDateLocale, getLocaleTag } from "@/lib/i18n/dates";
import { difficultyLabel, unitLabel } from "@/lib/i18n/labels";
import { NAMESPACES } from "@/lib/i18n/useT";
import { APP_NAMESPACES, resources, type Namespace } from "@/locales";

// Clés à plat ("settings.language.label"), comme tests/i18n-keys.test.ts de l'app.
const flattenKeys = (value: unknown, prefix = ""): string[] =>
  value && typeof value === "object"
    ? Object.entries(value).flatMap(([key, child]) =>
        flattenKeys(child, prefix ? `${prefix}.${key}` : key),
      )
    : [prefix];

const flattenValues = (value: unknown): string[] =>
  value && typeof value === "object" ? Object.values(value).flatMap(flattenValues) : [String(value)];

const namespaces = Object.keys(resources.fr) as Namespace[];

describe("traductions", () => {
  it.each(namespaces)("a les mêmes clés en français et en anglais pour %s", (namespace) => {
    expect(flattenKeys(resources.en[namespace]).sort()).toEqual(
      flattenKeys(resources.fr[namespace]).sort(),
    );
  });

  it("garde les clés propres au web hors des namespaces de l'app", () => {
    expect(namespaces).toEqual([...APP_NAMESPACES, "web"]);
  });

  it("met une espace insécable avant : ! ? en français (namespace web)", () => {
    const french = flattenValues(resources.fr.web);
    expect(french.filter((text) => / [:!?]/.test(text))).toEqual([]);
  });

  it("garde la typographie française hors de l'anglais (namespace web)", () => {
    expect(JSON.stringify(resources.en.web)).not.toMatch(/ [:!?]|[«»]/);
  });
});

describe("instance des pages privées", () => {
  it("applique les pluriels et l'interpolation de l'app", () => {
    const fr = i18n.getFixedT("fr", NAMESPACES);
    expect(fr("home:week.missingMeals", { count: 1 })).toBe("1 repas manquant");
    expect(fr("home:week.missingMeals", { count: 2 })).toBe("2 repas manquants");
    expect(fr("planner:meal.addLabel", { context: "dinner", day: "LUN 3" })).toBe(
      "Ajouter un dîner le LUN 3",
    );
    const en = i18n.getFixedT("en", NAMESPACES);
    expect(en("home:week.missingMeals", { count: 0 })).toBe("0 meals missing");
  });

  it("garde le message d'invitation de l'app, avec le nom, l'app et le code", () => {
    expect(
      i18n.getFixedT("fr", NAMESPACES)("profile:household.shareMessage", {
        name: "Famille Durand",
        appName: APP_NAME,
        code: "ABCD1234",
      }),
    ).toBe("Rejoins notre foyer « Famille Durand » sur Weatly ! Code d'invitation : ABCD1234");
  });

  it("a les deux étapes de confirmation (effacement, suppression de compte)", () => {
    const fr = i18n.getFixedT("fr", NAMESPACES);
    for (const key of [
      "profile:account.erase.title",
      "profile:account.erase.finalTitle",
      "profile:account.erase.finalConfirm",
      "profile:account.delete.finalTitle",
      "profile:account.delete.finalMessage",
      "profile:account.delete.finalConfirm",
    ] as const) {
      expect(fr(key)).not.toBe(key.split(":")[1]);
    }
  });
});

describe("instances des pages publiques", () => {
  it("sont figées dans leur langue et ne changent pas l'instance privée", () => {
    expect(getPublicI18n("en").t("web:public.switchTo")).toBe("Français");
    expect(getPublicI18n("fr").t("web:public.switchTo")).toBe("English");
    expect(i18n.language).toBe("fr");
  });
});

describe("libellés traduits à l'affichage", () => {
  const en = i18n.getFixedT("en", NAMESPACES);
  it("traduit la difficulté et les unités enregistrées en français", () => {
    expect(difficultyLabel(en, "Moyen")).toBe("Medium");
    expect(unitLabel(en, "càs")).toBe("tbsp");
    expect(unitLabel(en, "poignée")).toBe("poignée");
  });

  it("choisit la locale date-fns et l'étiquette BCP 47", () => {
    expect(getDateLocale("en").code).toBe("en-US");
    expect(getDateLocale("fr").code).toBe("fr");
    expect(getLocaleTag("en")).toBe("en-US");
  });
});

describe("configuration de marque", () => {
  it("est identique à celle de l'app", () => {
    expect(APP_NAME).toBe("Weatly");
    expect(APP_DOMAIN).toBe("weatly.net");
    expect(SUPPORT_EMAIL).toBe("contact@weatly.net");
    expect(PRIVACY_POLICY_URL).toBe("https://weatly.net/privacy");
    expect(SUPPORT_URL).toBe("https://weatly.net/support");
  });
});
