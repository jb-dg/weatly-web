export type Route = "home" | "planner" | "recipes" | "shopping-list" | "profile";

export type MealKey = "lunch" | "dinner";

export type DayPlan = {
  label: string;
  lunch: { recipe: string };
  dinner: { recipe: string };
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
