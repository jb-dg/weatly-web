import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Faux client Supabase : seule l'edge function `recipe-html` est appelée par addFlow.
const invoke = vi.fn();
vi.mock("@/lib/supabase", () => ({ supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } } }));

import {
  canContinueFromReview,
  canContinueFromSource,
  createEmptyAddRecipeDraft,
  getExtractionFromSource,
  getMissingFields,
  parseStoredAddRecipeDraft,
  toRecipeInput,
} from "@/features/recipes/addFlow";
import i18n from "@/lib/i18n";

const JSON_LD_PAGE = `<html><head><script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Recipe",
  name: "Tarte aux pommes",
  recipeYield: "6 personnes",
  totalTime: "PT1H30M",
  recipeIngredient: ["200 g de farine", "3 pommes"],
  recipeInstructions: [{ "@type": "HowToStep", text: "Étaler la pâte." }, { "@type": "HowToStep", text: "Cuire 40 minutes." }],
})}</script></head><body></body></html>`;

beforeEach(async () => {
  invoke.mockReset();
  await i18n.changeLanguage("fr");
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await i18n.changeLanguage("fr");
});

describe("lien web", () => {
  it("lit la page par l'edge function recipe-html (JSON-LD)", async () => {
    invoke.mockResolvedValue({ data: { html: JSON_LD_PAGE }, error: null });
    const result = await getExtractionFromSource("url", "exemple.fr/tarte");
    expect(invoke).toHaveBeenCalledWith("recipe-html", { body: { url: "https://exemple.fr/tarte" } });
    expect(result.title).toBe("Tarte aux pommes");
    expect(result.servings).toBe("6");
    expect(result.duration).toBe("1 h 30 min");
    expect(result.ingredients.map((item) => item.name)).toEqual(expect.arrayContaining(["farine", "pommes"]));
    expect(result.steps.map((step) => step.text)).toEqual(["Étaler la pâte.", "Cuire 40 minutes."]);
    expect(result.sourceUrl).toBe("https://exemple.fr/tarte");
  });

  it("n'essaie jamais de lire la page directement (CORS) quand la fonction échoue", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    invoke.mockResolvedValue({ data: null, error: { message: "boom" } });
    const result = await getExtractionFromSource("url", "https://exemple.fr/recettes/gratin-dauphinois");
    expect(fetchSpy).not.toHaveBeenCalled();
    // Repli : titre tiré de l'URL, message « page lue en partie » de l'app.
    expect(result.title).toBe("Gratin Dauphinois");
    expect(result.message).toBe(i18n.t("recipes:create.messages.pagePartlyRead"));
  });

  it("affiche le message de session expirée sur un 401 de la fonction", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    invoke.mockResolvedValue({ data: null, error: { context: { status: 401 } } });
    const result = await getExtractionFromSource("url", "https://exemple.fr/recettes/gratin-dauphinois");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.message).toBe(i18n.t("recipes:create.messages.sessionExpired"));
    expect(result.title).toBe("Gratin Dauphinois");
  });

  it("garde le message générique pour les autres erreurs (502 too_large, 500)", async () => {
    for (const status of [502, 500]) {
      invoke.mockResolvedValue({ data: null, error: { context: { status } } });
      const result = await getExtractionFromSource("url", "https://exemple.fr/recettes/gratin-dauphinois");
      expect(result.message).toBe(i18n.t("recipes:create.messages.pagePartlyRead"));
    }
  });

  it("n'essaie pas non plus quand la fonction lève une exception", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    invoke.mockRejectedValue(new Error("network"));
    const result = await getExtractionFromSource("url", "https://exemple.fr/");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.message).toBe(i18n.t("recipes:create.messages.linkTooThin"));
  });
});

describe("messages d'extraction traduits (clés de l'app)", () => {
  it("passent par i18n, en français puis en anglais", async () => {
    const fr = await getExtractionFromSource("paste", "   ");
    expect(fr.message).toBe("Le texte est vide : complète les champs à la main.");

    await i18n.changeLanguage("en");
    const en = await getExtractionFromSource("paste", "   ");
    expect(en.message).toBe(i18n.t("recipes:create.messages.emptyText"));
    expect(en.message).not.toBe(fr.message);
    expect((await getExtractionFromSource("manual", "")).message).toBe(i18n.t("recipes:create.messages.manualEnabled"));
  });

  it("aucun message d'extraction n'est écrit en dur dans addFlow.ts", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(new URL("../src/features/recipes/addFlow.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/message:\s*["'`]/);
    expect(source).not.toMatch(/Saisie manuelle|Texte vide|Recette extraite|Extraction partielle/);
  });
});

describe("copier-coller", () => {
  it("reconnaît le titre, les personnes, les ingrédients et leurs unités", async () => {
    const result = await getExtractionFromSource(
      "paste",
      "Gratin dauphinois\nPour 4 personnes\n- 800 g de pommes de terre\n- 3 oeufs",
    );
    expect(result.title).toBe("Gratin dauphinois");
    expect(result.servings).toBe("4");
    const potatoes = result.ingredients.find((item) => item.name === "pommes de terre");
    expect(potatoes).toMatchObject({ quantity: "800", unit: "gr" });
    expect(result.ingredients.find((item) => item.name === "oeufs")).toMatchObject({ quantity: "3", unit: "pièce" });
  });
});

describe("brouillon", () => {
  it("un brouillon enregistré avec une source retirée (photo, recherche) revient en saisie manuelle", () => {
    const stored = JSON.stringify({ sourceType: "photo", title: "Soupe", bookId: "b-1" });
    const draft = parseStoredAddRecipeDraft(stored, null);
    expect(draft?.sourceType).toBe("manual");
    expect(draft?.title).toBe("Soupe");
    expect(draft?.bookId).toBe("b-1");
    expect(parseStoredAddRecipeDraft(JSON.stringify({ sourceType: "search" }), null)?.sourceType).toBe("manual");
  });

  it("reprend le livre demandé quand le brouillon n'en a pas, ignore un JSON illisible", () => {
    expect(parseStoredAddRecipeDraft(JSON.stringify({ title: "A" }), "b-9")?.bookId).toBe("b-9");
    expect(parseStoredAddRecipeDraft("{pas du json", null)).toBeNull();
    expect(parseStoredAddRecipeDraft(null, null)).toBeNull();
  });

  it("ramène une unité inconnue du brouillon à une unité connue", () => {
    const draft = parseStoredAddRecipeDraft(
      JSON.stringify({ ingredients: [{ id: "i", name: "Lait", quantity: "1", unit: "millilitres" }] }),
      null,
    );
    expect(draft?.ingredients[0].unit).toBe("ml");
  });
});

describe("règles de l'assistant", () => {
  it("la source manuelle suffit pour continuer ; lien et texte exigent une valeur", () => {
    const draft = createEmptyAddRecipeDraft(null);
    expect(canContinueFromSource(draft)).toBe(true);
    expect(canContinueFromSource({ ...draft, sourceType: "url", sourceValue: " " })).toBe(false);
    expect(canContinueFromSource({ ...draft, sourceType: "paste", sourceValue: "x" })).toBe(true);
  });

  it("exige un titre, un ingrédient (le nom suffit) et une étape", () => {
    const draft = createEmptyAddRecipeDraft(null);
    expect(getMissingFields(draft)).toEqual(["title", "ingredients", "steps"]);
    const filled = {
      ...draft,
      title: "Soupe",
      ingredients: [{ id: "1", name: "Poireau", quantity: "", unit: "pièce" as const }],
      steps: [{ id: "1", order: 1, text: "Cuire" }],
    };
    expect(getMissingFields(filled)).toEqual([]);
    expect(canContinueFromReview(filled)).toBe(true);
  });

  it("la charge utile enregistrée est nettoyée (titre, personnes, photos, couverture)", () => {
    const draft = {
      ...createEmptyAddRecipeDraft(null),
      title: "  Soupe  ",
      servings: "0",
      sourceUrl: "  ",
      imageUrls: ["u1", " ", "u2"],
      coverImageUrl: "",
      ingredients: [
        { id: "1", name: " Poireau ", quantity: " 2 ", unit: "kg" as const },
        { id: "2", name: " ", quantity: "1", unit: "l" as const },
      ],
      steps: [{ id: "1", order: 7, text: " Cuire " }, { id: "2", order: 8, text: " " }],
    };
    const input = toRecipeInput(draft);
    expect(input).toMatchObject({
      title: "Soupe",
      servings: 1,
      source_url: null,
      image_urls: ["u1", "u2"],
      cover_image_url: "u1",
    });
    expect(input.ingredients).toEqual([{ id: "1", name: "Poireau", quantity: "2", unit: "kg" }]);
    expect(input.steps).toEqual([{ id: "1", order: 1, text: "Cuire" }]);
  });
});
