// Échos de nos propres écritures sur la liste de courses.
//
// L'app fusionne les événements temps réel par id, sans jamais ignorer les
// siens : c'est idempotent, sauf quand on coche / décoche vite. L'événement de la
// première bascule arrive alors après la seconde appliquée localement et la
// remet à l'ancien état un instant. Le web retient donc ce qu'il vient d'écrire :
//  - `expectToggle` / `consumeToggleEcho` : un événement qui porte la valeur
//    `is_checked` que nous avons écrite est notre écho, la case locale reste
//    telle quelle (les autres champs de la ligne sont quand même appliqués) ;
//  - `markDeleted` / `wasDeleted` : un événement tardif d'une ligne que nous
//    venons de supprimer ne la fait pas réapparaître.
// Un événement qui ne ressemble à aucune attente prouve que la file de cet id
// est périmée : elle est vidée et l'événement est appliqué (une attente jamais
// consommée ne peut donc pas masquer un vrai changement d'un autre membre).
// Aucune horloge : tout est borné en nombre. Vrai Supabase : jamais testé ici.
export type ShoppingEchoes = {
  toggles: Map<string, boolean[]>;
  deleted: Set<string>;
};

const MAX_TOGGLES_PER_ITEM = 6;
const MAX_DELETED = 50;

export const createEchoes = (): ShoppingEchoes => ({ toggles: new Map(), deleted: new Set() });

export const clearEchoes = (echoes: ShoppingEchoes) => {
  echoes.toggles.clear();
  echoes.deleted.clear();
};

export const expectToggle = (echoes: ShoppingEchoes, id: string, isChecked: boolean) => {
  const queue = [...(echoes.toggles.get(id) ?? []), isChecked];
  echoes.toggles.set(id, queue.slice(-MAX_TOGGLES_PER_ITEM));
};

/** L'écriture a échoué : son écho n'arrivera jamais. */
export const forgetToggle = (echoes: ShoppingEchoes, id: string, isChecked: boolean) => {
  const queue = echoes.toggles.get(id);
  if (!queue) return;
  const index = queue.lastIndexOf(isChecked);
  if (index < 0) return;
  const next = [...queue.slice(0, index), ...queue.slice(index + 1)];
  if (next.length) echoes.toggles.set(id, next);
  else echoes.toggles.delete(id);
};

/** Vrai (et consomme l'attente et les plus anciennes) si l'événement est l'écho d'une de nos bascules. */
export const consumeToggleEcho = (echoes: ShoppingEchoes, id: string, isChecked: boolean): boolean => {
  const queue = echoes.toggles.get(id);
  if (!queue?.length) return false;
  const index = queue.indexOf(isChecked);
  if (index < 0) {
    echoes.toggles.delete(id);
    return false;
  }
  const rest = queue.slice(index + 1);
  if (rest.length) echoes.toggles.set(id, rest);
  else echoes.toggles.delete(id);
  return true;
};

export const markDeleted = (echoes: ShoppingEchoes, ids: string[]) => {
  for (const id of ids) {
    echoes.deleted.delete(id);
    echoes.deleted.add(id);
    echoes.toggles.delete(id);
  }
  while (echoes.deleted.size > MAX_DELETED) {
    const oldest = echoes.deleted.values().next().value;
    if (oldest === undefined) break;
    echoes.deleted.delete(oldest);
  }
};

/** La suppression a échoué : la ligne existe toujours. */
export const unmarkDeleted = (echoes: ShoppingEchoes, ids: string[]) => {
  for (const id of ids) echoes.deleted.delete(id);
};

export const wasDeleted = (echoes: ShoppingEchoes, id: string) => echoes.deleted.has(id);
