// Port fidèle de cook-planner/features/planner/utils/sync.ts : comparaison des
// semaines, mémoire de « ce que le serveur détient » par semaine et file des
// enregistrements en attente (une entrée par semaine). Fonctions pures.
import type { DayPlan } from "@/web/types";

// Comparaison champ par champ (pas de JSON.stringify sur des objets d'état).
export const daysEqual = (a: DayPlan[], b: DayPlan[]): boolean => {
  if (a.length !== b.length) return false;
  return a.every((day, i) => {
    const other = b[i];
    return (
      day.lunch?.recipe === other.lunch?.recipe &&
      day.dinner?.recipe === other.dinner?.recipe &&
      day.lunch?.status === other.lunch?.status &&
      day.dinner?.status === other.dinner?.status &&
      day.lunch?.recipeId === other.lunch?.recipeId &&
      day.dinner?.recipeId === other.dinner?.recipeId &&
      (day.notes ?? "") === (other.notes ?? "")
    );
  });
};

// Identité d'une semaine pour les hooks du planning (le mois se déduit du
// lundi : année + semaine ISO suffisent).
export const getWeekKey = (year: number, weekNumber: number) => `${year}-${weekNumber}`;

// Dernier état connu du serveur par semaine : un enregistrement n'est ignoré
// que si les données sont égales à ce que le serveur détient pour CETTE semaine.
export type SyncedWeeks = Map<string, DayPlan[]>;

export const isAlreadySynced = (synced: SyncedWeeks, weekKey: string, days: DayPlan[]): boolean => {
  const known = synced.get(weekKey);
  return !!known && daysEqual(days, known);
};

export type SaveEntry = {
  weekKey: string;
  referenceDate: Date;
  days: DayPlan[];
};

// Ne garde que la dernière entrée de chaque semaine, dans l'ordre d'arrivée.
export const enqueueSave = (queue: SaveEntry[], entry: SaveEntry): SaveEntry[] => [
  ...queue.filter((item) => item.weekKey !== entry.weekKey),
  entry,
];

// Prochaine entrée qui diffère encore de l'état serveur de sa propre semaine.
export const takeNextSave = (
  queue: SaveEntry[],
  synced: SyncedWeeks,
): { next: SaveEntry | null; rest: SaveEntry[] } => {
  for (let i = 0; i < queue.length; i++) {
    if (!isAlreadySynced(synced, queue[i].weekKey, queue[i].days)) {
      return { next: queue[i], rest: queue.slice(i + 1) };
    }
  }
  return { next: null, rest: [] };
};

// ---- Ajout du web : échos de nos propres enregistrements ---------------------
// L'app ignore tout événement temps réel dont `user_id` est l'utilisateur : une
// modification faite par le MÊME compte dans un autre navigateur (ou sur
// l'app) ne serait alors jamais reçue en direct. Le web ignore seulement les
// échos de SES enregistrements : chaque enregistrement ajoute à la file de sa
// semaine les jours envoyés, et un événement du même utilisateur qui égale une
// entrée de la file la consomme (ainsi que les plus anciennes) au lieu d'être appliqué.
export type ExpectedEchoes = Map<string, DayPlan[][]>;

const MAX_EXPECTED_ECHOES = 8;

export const expectEcho = (echoes: ExpectedEchoes, weekKey: string, days: DayPlan[]) => {
  const queue = [...(echoes.get(weekKey) ?? []), days];
  echoes.set(weekKey, queue.slice(-MAX_EXPECTED_ECHOES));
};

/** Vrai (et consomme l'entrée) si `days` est l'écho d'un de nos enregistrements. */
export const consumeEcho = (echoes: ExpectedEchoes, weekKey: string, days: DayPlan[]): boolean => {
  const queue = echoes.get(weekKey) ?? [];
  const index = queue.findIndex((expected) => daysEqual(expected, days));
  if (index < 0) return false;
  echoes.set(weekKey, queue.slice(index + 1));
  return true;
};
