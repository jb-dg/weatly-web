import type { CustomBook } from "@/web/types";

export const buildBooksStorageKey = (userId: string, householdId: string | null) =>
  `recipe-books:${householdId ?? `user-${userId}`}`;

export const parseStoredBooks = (value: string | null): CustomBook[] => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          Array.isArray(item.recipeIds),
      )
      .map((item) => ({
        id: item.id as string,
        name: item.name as string,
        recipeIds: (item.recipeIds as unknown[]).filter(
          (id): id is string => typeof id === "string",
        ),
      }));
  } catch {
    return [];
  }
};
