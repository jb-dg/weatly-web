import { useEffect, useState } from "react";

import { isPseudoTaken, PSEUDO_MIN, type PseudoAvailability } from "@/lib/pseudo";

/**
 * Disponibilité d'un pseudo en direct (profiles.pseudo est unique), vérifiée
 * 400 ms après la dernière frappe. `skip` : pas de vérification (pseudo déjà
 * enregistré pour ce compte). La contrainte d'unicité a le dernier mot à
 * l'enregistrement ; si la vérification échoue, l'état reste « idle ».
 */
export function usePseudoAvailability(
  pseudo: string,
  userId: string,
  skip = false,
): PseudoAvailability {
  const trimmed = pseudo.trim();
  const inactive = skip || trimmed.length < PSEUDO_MIN;
  const [check, setCheck] = useState<{ pseudo: string; result: PseudoAvailability } | null>(null);

  useEffect(() => {
    if (inactive) return;
    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      const taken = await isPseudoTaken(trimmed, userId);
      if (cancelled) return;
      setCheck({ pseudo: trimmed, result: taken === null ? "idle" : taken ? "taken" : "available" });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [trimmed, inactive, userId]);

  if (inactive) return "idle";
  return check?.pseudo === trimmed ? check.result : "checking";
}
