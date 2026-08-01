import type { ShoppingItem } from "@/web/types";

export const mapShoppingItem = (row: Record<string, any>): ShoppingItem => ({
  id: String(row.id),
  name: row.name ?? "",
  quantity: row.quantity ?? null,
  unit: row.unit ?? null,
  isChecked: Boolean(row.is_checked),
  source: row.source ?? "manual",
  recipeId: row.recipe_id ?? null,
  createdAt: row.created_at ?? "",
});
