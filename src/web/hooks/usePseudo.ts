import { useEffect, useState } from "react";

import { PSEUDO_CHANGED_EVENT } from "@/lib/profileActions";
import { fetchHeaderProfile } from "@/web/utils/profile";

/**
 * Pseudo du profil (`profiles.pseudo`), comme l'app : jamais le début de l'e-mail.
 * `loaded` passe à vrai une fois la lecture terminée (pseudo vide si absent ou en
 * échec) ; un changement de pseudo depuis le profil est suivi sans recharger.
 */
export function usePseudo(userId: string) {
  const [state, setState] = useState({ pseudo: "", loaded: false });

  useEffect(() => {
    let cancelled = false;
    fetchHeaderProfile(userId).then((profile) => {
      if (!cancelled) setState({ pseudo: profile.pseudo, loaded: true });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    const onChange = (event: Event) =>
      setState({ pseudo: String((event as CustomEvent<string>).detail ?? ""), loaded: true });
    window.addEventListener(PSEUDO_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(PSEUDO_CHANGED_EVENT, onChange);
  }, []);

  return state;
}
