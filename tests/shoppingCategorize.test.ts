import { describe, expect, it } from "vitest";

import i18n from "@/lib/i18n";
import {
  CATEGORY_ORDER,
  categorizeItem,
  categoryLabel,
  groupByCategory,
} from "@/features/shoppingList/categorizeItem";

describe("categorizeItem", () => {
  it.each([
    ["Tomates", "Fruits & légumes"],
    ["Petits pois surgelés", "Surgelés"],
    ["Œufs", "Frais"],
    ["lardon", "Frais"],
    ["Choux de Bruxelles", "Fruits & légumes"],
    ["Pommes de terre", "Fruits & légumes"],
    ["Jus d'orange", "Fruits & légumes"],
    ["Eau gazeuse", "Boissons"],
    ["Pâtes", "Épicerie"],
  ])("classes the French item %s", (name, category) => {
    expect(categorizeItem(name)).toBe(category);
  });

  // Each used to land in the wrong aisle by matching inside another word.
  it.each([
    ["Gâteau au chocolat", "Épicerie"], // "eau"
    ["Vinaigre de vin", "Épicerie"], // "vin"
    ["Beurre de cacahuète", "Épicerie"], // "beurre"
    ["cocktail", "Autres"], // "ail"
  ])("no longer misclasses %s", (name, category) => {
    expect(categorizeItem(name)).toBe(category);
  });

  // The expected aisles from marketing/mots-cles-rayons-en.md, with the
  // whole-word fixes for peanut butter and wine vinegar.
  it.each([
    ["tomatoes", "Fruits & légumes"],
    ["milk", "Frais"],
    ["chicken breast", "Frais"],
    ["rice", "Épicerie"],
    ["olive oil", "Épicerie"],
    ["orange juice", "Fruits & légumes"],
    ["frozen peas", "Surgelés"],
    ["peanut butter", "Épicerie"],
    ["wine vinegar", "Épicerie"],
    ["bell pepper", "Fruits & légumes"],
    ["pepper", "Épicerie"],
    ["strawberries", "Fruits & légumes"],
    ["eggplant", "Fruits & légumes"],
    ["eggs", "Frais"],
    ["ice cream", "Surgelés"],
    ["paper towels", "Autres"],
  ])("classes the English item %s", (name, category) => {
    expect(categorizeItem(name)).toBe(category);
  });
});

// Ajouts du web : les libellés et le regroupement (portés tels quels de l'app).
describe("rayons : libellés et regroupement", () => {
  it("garde l'ordre des rayons de l'app", () => {
    expect(CATEGORY_ORDER).toEqual(["Fruits & légumes", "Frais", "Épicerie", "Boissons", "Surgelés", "Autres"]);
  });

  it("traduit le rayon à l'affichage, l'identifiant stocké reste français", async () => {
    await i18n.changeLanguage("fr");
    expect(categoryLabel("Frais")).toBe("Frais");
    await i18n.changeLanguage("en");
    expect(categoryLabel("Frais")).toBe("Fridge");
    expect(categoryLabel("Fruits & légumes")).toBe("Produce");
    await i18n.changeLanguage("fr");
  });

  it("préfère le rayon enregistré à celui deviné du nom, et devine pour les lignes anciennes", () => {
    const groups = groupByCategory([
      { name: "Lait", category: "Boissons" },
      { name: "Tomates", category: null },
      { name: "Lait d'amande" },
      { name: "Inconnu", category: "Rayon disparu" },
    ]);
    expect(groups.map((group) => [group.category, group.items.map((item) => item.name)])).toEqual([
      ["Fruits & légumes", ["Tomates"]],
      ["Frais", ["Lait d'amande"]],
      ["Boissons", ["Lait"]],
      ["Autres", ["Inconnu"]],
    ]);
  });

  it("saute les rayons vides et garde l'ordre d'arrivée dans un rayon", () => {
    const groups = groupByCategory([{ name: "Riz" }, { name: "Pâtes" }, { name: "Farine" }]);
    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((item) => item.name)).toEqual(["Riz", "Pâtes", "Farine"]);
  });
});
