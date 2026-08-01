import type { Route } from "@/web/types";

export const routeFromPath = (pathname: string): Route => {
  if (pathname.includes("planner")) return "planner";
  if (pathname.includes("recipes")) return "recipes";
  if (pathname.includes("shopping-list")) return "shopping-list";
  if (pathname.includes("profile")) return "profile";
  return "home";
};

export const routeToPath: Record<Route, string> = {
  home: "/",
  planner: "/planner",
  recipes: "/recipes",
  "shopping-list": "/shopping-list",
  profile: "/profile",
};

export const SYSTEM_BOOK_ID = "household-book";

export const RECIPE_SELECT =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,cover_image_url";

export const SHOPPING_ITEMS_SELECT =
  "id,name,quantity,unit,is_checked,source,recipe_id,created_at";

export const SHOPPING_RECIPE_SELECT =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,cover_image_url";
