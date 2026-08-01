export type Route = "home" | "planner" | "recipes" | "shopping-list" | "profile";

export type MealKey = "lunch" | "dinner";

export type DayPlan = {
  label: string;
  lunch: { recipe: string };
  dinner: { recipe: string };
};

export type Ingredient = {
  id: string;
  name: string;
  quantity: string;
  unit: string;
};

export type RecipeStep = {
  id: string;
  order: number;
  text: string;
};

export type Recipe = {
  id: string;
  title: string;
  duration: string;
  difficulty: string;
  servings: number;
  description: string;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  source_url?: string | null;
  cover_image_url?: string | null;
};

export type ShoppingItem = {
  id: string;
  name: string;
  quantity: string | null;
  unit: string | null;
  isChecked: boolean;
  source: "manual" | "recipe" | "planner";
  recipeId: string | null;
  createdAt: string;
};

export type RecipeDraft = {
  title: string;
  duration: string;
  difficulty: string;
  servings: string;
  description: string;
  ingredientsText: string;
  stepsText: string;
  sourceUrl: string;
};

export type CustomBook = {
  id: string;
  name: string;
  recipeIds: string[];
};

export type RecipeBook = CustomBook & {
  isSystem: boolean;
};

export type ProfilePanel = "profile" | "create-household" | "join-household" | "manage-household";

export type ProfileHousehold = {
  id: string;
  name: string;
  owner_id: string;
};

export type ProfileHouseholdMember = {
  user_id: string;
  pseudo: string | null;
  isCurrentUser: boolean;
};
