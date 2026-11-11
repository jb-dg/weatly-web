import i18n from "@/lib/i18n";

// Grouping by aisle. An item's category is stored when it's added
// (shopping_list_items.category); items without one (older rows) get it
// re-derived from their name via keyword matching, the same guess the add
// bar pre-selects while typing.

export type ShoppingCategory =
  | "Fruits & légumes"
  | "Frais"
  | "Épicerie"
  | "Boissons"
  | "Surgelés"
  | "Autres";

// Display order — roughly the order you'd walk a grocery store, catch-all
// last.
export const CATEGORY_ORDER: ShoppingCategory[] = [
  "Fruits & légumes",
  "Frais",
  "Épicerie",
  "Boissons",
  "Surgelés",
  "Autres",
];

// Checked in this order — first keyword match wins, so put anything prone
// to colliding with a broader category earlier (e.g. "surgelé" before the
// vegetable it's freezing). French and English words share each list: a
// household can mix both, and older items stay in French.
const CATEGORY_KEYWORDS: { category: ShoppingCategory; keywords: string[] }[] = [
  {
    // Exceptions that would otherwise be caught by a later word of the
    // same name ("beurre" → Frais, "vin" / "wine" → Boissons).
    category: "Épicerie",
    keywords: [
      "vinaigre", "vinegar", "beurre de cacahuete", "peanut butter",
      "almond butter", "nut butter",
    ],
  },
  {
    category: "Surgelés",
    keywords: [
      "surgele", "glace", "sorbet", "glacon",
      "frozen", "ice cream", "gelato", "popsicle", "ice pop", "ice cube",
    ],
  },
  {
    category: "Fruits & légumes",
    keywords: [
      "tomate", "pomme de terre", "patate", "pomme", "banane", "carotte",
      "salade", "laitue", "oignon", "echalote", "ail", "citron", "poivron",
      "courgette", "aubergine", "orange", "fraise", "avocat", "concombre",
      "brocoli", "epinard", "champignon", "poireau", "radis", "betterave",
      "chou", "haricot", "petit pois", "coriandre", "persil", "basilic",
      "menthe", "mangue", "ananas", "raisin", "poire", "peche", "abricot",
      "kiwi", "framboise", "myrtille", "cerise", "melon", "pasteque",
      "gingembre", "courge", "potiron", "butternut", "navet", "artichaut",
      "asperge", "endive", "fenouil", "celeri", "herbes",
      "tomato", "potato", "apple", "banana", "carrot", "lettuce", "salad",
      "onion", "shallot", "garlic", "lemon", "lime", "bell pepper", "chili",
      "chilli", "jalapeno", "zucchini", "eggplant", "strawberry", "avocado",
      "cucumber", "broccoli", "cauliflower", "spinach", "kale", "arugula",
      "rocket", "mushroom", "leek", "radish", "beet", "cabbage", "green bean",
      "string bean", "bean sprout", "pea", "snow pea", "sugar snap", "corn",
      "sweet corn", "cilantro", "parsley", "basil", "mint", "dill", "chives",
      "thyme", "rosemary", "sage", "mango", "pineapple", "grape", "pear",
      "peach", "plum", "apricot", "raspberry", "blueberry", "blackberry",
      "cranberry", "cherry", "watermelon", "grapefruit", "clementine",
      "mandarin", "tangerine", "fig", "ginger", "squash", "pumpkin", "turnip",
      "artichoke", "asparagus", "fennel", "celery", "scallion",
      "spring onion", "herbs",
    ],
  },
  {
    category: "Frais",
    keywords: [
      "lait", "oeuf", "fromage", "yaourt", "yogourt", "beurre", "creme",
      "jambon", "poulet", "boeuf", "porc", "saucisse", "saucisson",
      "poisson", "saumon", "crevette", "viande", "steak", "charcuterie",
      "tofu", "mozzarella", "parmesan", "chevre", "camembert", "comte",
      "emmental", "escalope", "dinde", "agneau", "lardons", "bacon", "thon",
      "cabillaud", "moules", "huitres",
      "milk", "egg", "cheese", "yogurt", "yoghurt", "butter", "cream",
      "mascarpone", "ricotta", "feta", "halloumi", "brie", "cheddar", "ham",
      "prosciutto", "pancetta", "chicken", "beef", "mince", "pork",
      "sausage", "salami", "chorizo", "turkey", "lamb", "cutlet", "fillet",
      "meat", "deli", "fish", "salmon", "tuna", "cod", "trout", "shrimp",
      "prawn", "mussel", "oyster", "crab", "tempeh",
    ],
  },
  {
    category: "Boissons",
    keywords: [
      "eau", "jus", "soda", "vin", "biere", "limonade", "cidre",
      "champagne", "the glace",
      "water", "juice", "wine", "beer", "lemonade", "cider", "prosecco",
      "sparkling", "iced tea", "cola", "tonic", "kombucha", "whisky",
      "whiskey", "vodka", "liqueur",
    ],
  },
  {
    category: "Épicerie",
    keywords: [
      "riz", "pates", "farine", "sucre", "sel", "poivre", "huile",
      "conserve", "epice", "curry", "cafe", "the", "chocolat",
      "biscuit", "cereale", "pain", "levure", "sauce", "moutarde", "miel",
      "confiture", "lentille", "pois chiche", "quinoa", "semoule",
      "boulgour", "coulis", "ketchup", "mayonnaise", "pesto", "bouillon",
      "gateau", "cannelle", "vanille", "paprika", "cumin",
      "rice", "pasta", "spaghetti", "noodle", "macaroni", "penne", "flour",
      "sugar", "salt", "pepper", "oil", "canned", "tinned", "spice",
      "coffee", "tea", "chocolate", "cookie", "cracker", "cereal", "oat",
      "granola", "bread", "bagel", "tortilla", "pita", "yeast",
      "baking powder", "baking soda", "mustard", "honey", "jam", "jelly",
      "nut", "bean", "lentil", "chickpea", "couscous", "semolina", "bulgur",
      "mayo", "broth", "stock", "cake", "cinnamon", "vanilla", "nutmeg",
      "olive", "syrup",
    ],
  },
];

const normalize = (value: string) =>
  value
    .toLowerCase()
    // "œ" doesn't decompose via NFD like an accented letter does — it's a
    // distinct ligature codepoint, so "œuf" would otherwise never match
    // the "oeuf" keyword.
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// One keyword word, singular or plural: "tomate(s)", "chou(x)",
// "potato(es)", "cherr(y|ies)". A keyword listed in the plural
// ("lardons") also matches its singular.
const wordPattern = (word: string) => {
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}(?:y|ies)`;
  const base = word.length > 3 ? word.replace(/[sx]$/, "") : word;
  return `${base}(?:s|es|x)?`;
};

// Whole words only: as plain substrings, short words matched inside
// unrelated ones ("eau" in "gâteau" → Boissons, "vin" in "vinaigre",
// "ail" in "cocktail", "ice" in "rice").
const CATEGORY_PATTERNS = CATEGORY_KEYWORDS.map(({ category, keywords }) => ({
  category,
  patterns: keywords.map(
    (keyword) =>
      new RegExp(`(?:^|[^a-z])${keyword.split(" ").map(wordPattern).join(" ")}(?=$|[^a-z])`),
  ),
}));

export const categorizeItem = (name: string): ShoppingCategory => {
  const normalized = normalize(name).replace(/\s+/g, " ");
  for (const { category, patterns } of CATEGORY_PATTERNS) {
    if (patterns.some((pattern) => pattern.test(normalized))) {
      return category;
    }
  }
  return "Autres";
};

const isKnownCategory = (value: string): value is ShoppingCategory =>
  (CATEGORY_ORDER as string[]).includes(value);

// The stored value (shopping_list_items.category) stays the French name —
// it's the identifier, so existing lists keep their grouping in any
// language — and is translated only when shown.
const CATEGORY_KEYS = {
  "Fruits & légumes": "produce",
  Frais: "fresh",
  Épicerie: "pantry",
  Boissons: "drinks",
  Surgelés: "frozen",
  Autres: "other",
} as const satisfies Record<ShoppingCategory, string>;

export const categoryLabel = (category: ShoppingCategory): string =>
  i18n.t(`shopping:categories.${CATEGORY_KEYS[category]}`);

export type ShoppingCategoryGroup<T> = {
  category: ShoppingCategory;
  items: T[];
};

// Groups already-ordered items into category buckets, in CATEGORY_ORDER,
// skipping any category with nothing in it. Prefers the item's own stored
// category (set when it was added); only falls back to guessing from the
// name for items that predate the category column, or were written by
// something that didn't set one.
export const groupByCategory = <T extends { name: string; category?: string | null }>(
  items: T[],
): ShoppingCategoryGroup<T>[] => {
  const buckets = new Map<ShoppingCategory, T[]>();
  for (const item of items) {
    const category =
      item.category && isKnownCategory(item.category)
        ? item.category
        : categorizeItem(item.name);
    const bucket = buckets.get(category);
    if (bucket) {
      bucket.push(item);
    } else {
      buckets.set(category, [item]);
    }
  }
  return CATEGORY_ORDER.filter((category) => buckets.has(category)).map(
    (category) => ({ category, items: buckets.get(category)! }),
  );
};
