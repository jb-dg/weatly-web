export type MealKey = "lunch" | "dinner";

// Même format que l'app (weekly_menus.days). `day` est un identifiant stocké
// (toujours en français), pas un libellé d'affichage. Les champs que le web
// n'affiche pas (recipeId, status, notes, et tout champ inconnu) sont conservés
// tels quels à chaque enregistrement.
export type Meal = {
  recipe: string;
  recipeId?: string;
  status?: "tentative";
  [extra: string]: unknown;
};

export type DayPlan = {
  day: string;
  lunch: Meal;
  dinner: Meal;
  notes?: string;
  [extra: string]: unknown;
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

export type ProfilePanel =
  | "profile"
  | "settings"
  | "create-household"
  | "join-household"
  | "manage-household";

export type ProfileHousehold = {
  id: string;
  name: string;
  owner_id: string;
  invite_code: string | null;
};

// Invitation reçue (rpc fetch_my_pending_invites) et invitation envoyée.
export type PendingInvite = {
  id: string;
  household_id: string;
  household_name: string;
  invited_by_pseudo: string | null;
  created_at: string;
};

export type SentInvite = {
  id: string;
  email: string;
  created_at: string;
};

export type ProfileHouseholdMember = {
  user_id: string;
  pseudo: string | null;
  isCurrentUser: boolean;
  avatarUrl?: string | null;
};
