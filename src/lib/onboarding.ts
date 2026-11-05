import type { PostgrestError } from "@supabase/supabase-js";

import { supabase } from "./supabase";

// Même règle que cook-planner/lib/onboarding.ts, sur la même colonne
// (profiles.onboarding_completed_at) : un compte est onboardé seulement si la
// colonne est remplie. Ce module est le SEUL endroit du web qui l'écrit.

// Utilisateurs déjà passés, mémorisés pour la session : évite un écran de
// chargement (ou le parcours) au retour sur l'accueil juste après la fin.
const completedUsers = new Set<string>();

/** Connu comme terminé en mémoire (sans appel réseau). */
export const isOnboardingKnownCompleted = (userId: string): boolean =>
  completedUsers.has(userId);

/** Pour les tests : oublie les utilisateurs mémorisés. */
export const resetOnboardingMemory = () => completedUsers.clear();

// Ligne profiles absente = compte tout neuf (ensureProfileRecord ne l'a pas
// encore créée) : parcours à faire. 42703 : colonne absente (migration non
// appliquée) : on ne bloque personne derrière un parcours que le serveur ne
// sait pas enregistrer.
export const fetchOnboardingCompleted = async (userId: string): Promise<boolean> => {
  if (completedUsers.has(userId)) return true;

  const { data, error } = await supabase
    .from("profiles")
    .select("onboarding_completed_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if ((error as PostgrestError).code === "42703") return true;
    throw error;
  }

  const done = !!data?.onboarding_completed_at;
  if (done) completedUsers.add(userId);
  return done;
};

export const markOnboardingCompleted = async (userId: string): Promise<void> => {
  completedUsers.add(userId);
  const { error } = await supabase
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error && (error as PostgrestError).code !== "42703") throw error;
};

/** Chemin de l'onboarding, avec la page demandée à rouvrir ensuite (lien profond). */
export const onboardingPath = (returnTo?: string | null): string =>
  returnTo && returnTo !== "/" && returnTo !== "/home" && !returnTo.startsWith("/onboarding")
    ? `/onboarding?redirect=${encodeURIComponent(returnTo)}`
    : "/onboarding";
