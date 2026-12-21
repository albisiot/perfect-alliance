/**
 * Missioni di una partita (D-077). L'archivio di `missions.json` ne contiene più di quante ne servano: ogni partita
 * pesca, con il proprio seed, quante missioni indica `classic.missionDraw` per ogni categoria e fascia di difficoltà.
 * Le partite hanno quindi sempre la stessa struttura (categorie e difficoltà) ma missioni diverse; con lo stesso seed
 * le missioni sono le stesse, quindi la Daily Challenge resta uguale per tutti.
 */
import { sortMissions, type GameData } from './catalog';
import { streamFor } from './rng';
import { MISSION_TYPES, type Mission } from './types';

/** Fascia di difficoltà di una missione (id del ruleset), oppure undefined se è fuori da tutte. */
export function difficultyBandOf(difficulty: number, data: Pick<GameData, 'ruleset'>): string | undefined {
  return data.ruleset.classic.difficultyBands.find((b) => difficulty >= b.min && difficulty <= b.max)?.id;
}

const cache = new WeakMap<GameData, Map<string, Mission[]>>();

/** Le missioni della partita con questo seed, nell'ordine di gioco (difficoltà crescente). */
export function runMissions(seed: string, data: GameData): Mission[] {
  let bySeed = cache.get(data);
  if (!bySeed) cache.set(data, (bySeed = new Map()));
  const cached = bySeed.get(seed);
  if (cached) return cached;

  const { difficultyBands, missionDraw } = data.ruleset.classic;
  const rng = streamFor('missions', data.missionSetId, seed);
  const picked: Mission[] = [];
  for (const type of MISSION_TYPES) {
    for (const band of difficultyBands) {
      const count = missionDraw[type]?.[band.id] ?? 0;
      if (!count) continue;
      // data.missions è già in ordine stabile (difficoltà, id): il mescolamento dipende solo dal seed.
      const pool = data.missions.filter((m) => m.type === type && m.difficulty >= band.min && m.difficulty <= band.max);
      picked.push(...rng.shuffle(pool).slice(0, count));
    }
  }
  const missions = sortMissions(picked);
  if (bySeed.size >= 64) bySeed.clear();
  bySeed.set(seed, missions);
  return missions;
}
