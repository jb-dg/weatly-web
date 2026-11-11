// Règles du foyer, sans réseau, identiques à celles de l'app
// (cook-planner/features/profile/hooks/useProfileScreenState.ts et
// components/profile/HouseholdScreen.tsx). Testées dans tests/householdRules.test.ts.

import type { AppT } from "@/lib/i18n/useT";
import { countSoloContent, type SoloContentCounts } from "@/lib/householdData";
import { validateEmail } from "@/lib/validation/auth";

export const JOIN_CODE_MIN = 4;

/** Admin = propriétaire du foyer (households.owner_id). */
export const isHouseholdOwner = (
  household: { owner_id: string } | null,
  userId: string | null | undefined,
): boolean => Boolean(household && userId && household.owner_id === userId);

export type LeaveAction =
  /** Admin seul : le foyer est supprimé (delete_my_household). */
  | "delete"
  /** Admin avec d'autres membres : choisir le successeur, puis quitter. */
  | "transfer"
  /** Simple membre : quitte le foyer. */
  | "leave";

/**
 * Ce que fait le bouton du bas de « Mon foyer » : l'admin avec d'autres membres
 * transmet le rôle avant de partir, l'admin seul supprime le foyer, un membre
 * le quitte. La suppression d'un foyer à plusieurs n'existe pas (elle
 * effacerait les données partagées de tous).
 */
export const leaveAction = (isOwner: boolean, memberCount: number): LeaveAction =>
  isOwner ? (memberCount > 1 ? "transfer" : "delete") : "leave";

/** Code saisi pour rejoindre : espaces retirés aux bords, majuscules. */
export const normalizeJoinCode = (raw: string): string => raw.trim().toUpperCase();

export const isJoinCodeComplete = (code: string): boolean => code.length >= JOIN_CODE_MIN;

export type InviteEmailCheck =
  | { ok: true; email: string }
  | { ok: false; reason: "invalid"; message: string }
  | { ok: false; reason: "self" };

/** Validation de l'e-mail à inviter : format, puis refus de s'inviter soi-même. */
export const checkInviteEmail = (
  raw: string,
  ownEmail: string | null | undefined,
): InviteEmailCheck => {
  const message = validateEmail(raw);
  if (message) return { ok: false, reason: "invalid", message };
  const email = raw.trim().toLowerCase();
  if (email === ownEmail?.trim().toLowerCase()) return { ok: false, reason: "self" };
  return { ok: true, email };
};

/** « 2 recettes, 1 planning » : le contenu perso proposé au partage (comme l'app). */
export const describeSoloContent = (t: AppT, counts: SoloContentCounts): string =>
  [
    counts.recipes > 0 && t("profile:household.shareContent.recipes", { count: counts.recipes }),
    counts.books > 0 && t("profile:household.shareContent.books", { count: counts.books }),
    counts.shopping > 0 && t("profile:household.shareContent.shopping", { count: counts.shopping }),
    counts.menus > 0 && t("profile:household.shareContent.menus", { count: counts.menus }),
  ]
    .filter(Boolean)
    .join(", ");

export const hasSoloContent = (counts: SoloContentCounts): boolean => countSoloContent(counts) > 0;

/** Un membre sans pseudo s'affiche comme « ce membre » dans les confirmations. */
export const memberLabel = (t: AppT, pseudo: string | null): string =>
  pseudo ?? t("profile:household.thisMember");
