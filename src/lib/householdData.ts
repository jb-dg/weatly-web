import { supabase } from "./supabase";

// Même logique que cook-planner/lib/householdData.ts : ce que l'utilisateur a
// créé seul avant de rejoindre un foyer, et son transfert vers le foyer.

export type SoloContentCounts = {
  recipes: number;
  books: number;
  shopping: number;
  menus: number;
};

export type MigrationResult = SoloContentCounts & { menus_skipped: number };

export const countSoloContent = (counts: SoloContentCounts) =>
  counts.recipes + counts.books + counts.shopping + counts.menus;

export async function fetchSoloContentCounts(): Promise<SoloContentCounts> {
  const { data, error } = await supabase.rpc("my_solo_content_counts");
  if (error) throw error;
  return {
    recipes: Number(data?.recipes ?? 0),
    books: Number(data?.books ?? 0),
    shopping: Number(data?.shopping ?? 0),
    menus: Number(data?.menus ?? 0),
  };
}

// Un planning que le foyer a déjà pour la même semaine est conservé tel quel
// (voir menus_skipped).
export async function migrateSoloContentToHousehold(
  householdId: string,
): Promise<MigrationResult> {
  const { data, error } = await supabase.rpc("migrate_my_data_to_household", {
    p_household_id: householdId,
  });
  if (error) throw error;
  return {
    recipes: Number(data?.recipes ?? 0),
    books: Number(data?.books ?? 0),
    shopping: Number(data?.shopping ?? 0),
    menus: Number(data?.menus ?? 0),
    menus_skipped: Number(data?.menus_skipped ?? 0),
  };
}
