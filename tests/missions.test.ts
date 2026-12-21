/**
 * Missioni della partita (D-077): ogni partita pesca le sue 100 missioni dall'archivio con il proprio seed,
 * sempre con le stesse quantità per categoria e fascia di difficoltà.
 */
import { describe, expect, it } from 'vitest';
import { simulateRun } from '../src/domain/analytics.ts';
import { RAW_CATALOG } from '../src/data/index.ts';
import { DEFAULT_RULESET } from '../src/domain/config.ts';
import { difficultyBandOf, runMissions } from '../src/domain/missions.ts';
import { dailySeedFor } from '../src/domain/modes.ts';
import { MISSION_TYPES } from '../src/domain/types.ts';
import { loadGameData } from '../src/domain/validation.ts';
import { autoDraft, realData } from './helpers.ts';

const data = realData();
const { missionCount, missionCounts, difficultyBands, missionDraw } = data.ruleset.classic;
const ids = (seed: string) => runMissions(seed, data).map((m) => m.id);

describe('Missioni pescate per la partita', () => {
  it('ogni partita ha 100 missioni diverse, con le quantità previste per categoria, fascia e casella', () => {
    for (const seed of ['A', 'B', 'ALBA-42', dailySeedFor('2026-12-21T10:00:00Z')]) {
      const missions = runMissions(seed, data);
      expect(missions).toHaveLength(missionCount);
      expect(new Set(missions.map((m) => m.id)).size).toBe(missionCount);
      for (const t of MISSION_TYPES) {
        expect(missions.filter((m) => m.type === t)).toHaveLength(missionCounts[t]);
        for (const band of difficultyBands) {
          expect(missions.filter((m) => m.type === t && difficultyBandOf(m.difficulty, data) === band.id)).toHaveLength(missionDraw[t][band.id] ?? 0);
        }
      }
      for (const band of difficultyBands) expect(missions.filter((m) => difficultyBandOf(m.difficulty, data) === band.id)).toHaveLength(band.count);
      // Ordine di gioco: difficoltà crescente.
      expect(missions.map((m) => m.difficulty)).toEqual(missions.map((m) => m.difficulty).sort((a, b) => a - b));
    }
  });

  it('stesso seed, stesse missioni (anche con un altro caricamento dei dati); seed diversi, missioni diverse', () => {
    const other = loadGameData(RAW_CATALOG, DEFAULT_RULESET);
    expect(runMissions('DAILY-2026-12-21', other).map((m) => m.id)).toEqual(ids('DAILY-2026-12-21'));
    expect(runMissions('X', data)).toBe(runMissions('X', data));
    expect(ids('DAILY-2026-12-21')).not.toEqual(ids('DAILY-2026-12-22'));
    const shared = ids('A').filter((id) => ids('B').includes(id)).length;
    expect(shared).toBeLessThan(80);
  });

  it("in 200 partite ogni missione dell'archivio esce, circa una volta su due", () => {
    const seen = new Map<string, number>();
    for (let i = 0; i < 200; i++) for (const id of ids(`VARIETA-${i}`)) seen.set(id, (seen.get(id) ?? 0) + 1);
    expect(seen.size).toBe(data.missions.length);
    for (const [id, n] of seen) {
      expect(n, id).toBeGreaterThan(60);
      expect(n, id).toBeLessThan(140);
    }
  });

  it('la simulazione usa le missioni pescate con il seed della partita', () => {
    const run = autoDraft(data, 'PESCA');
    const result = simulateRun({ runId: 'r', seed: run.seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    expect(result.missions.map((m) => m.missionId)).toEqual(ids(run.seed));
  });
});
