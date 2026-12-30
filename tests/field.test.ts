/** La missione sul campo (D-104): quale esce e come si ricorda. */
import { describe, expect, it } from 'vitest';
import { fieldKind, fieldMissionFor, fieldMissionIds, fieldReport, FREE_MISSIONS, type FieldKind } from '../src/application/field.ts';
import { emptySave, FIELD_LIMIT, loadSave, memoryStorage, recordField, writeSave, type FieldMission } from '../src/application/persistence.ts';
import { MISSIONS } from '../src/arena/missions.ts';
import { runMissions } from '../src/domain/missions.ts';
import { realData } from './helpers.ts';

const data = realData();
const played = (runId: string, missionId: string, won = true, seconds = 80): FieldMission => ({ runId, missionId, won, seconds, dateIso: '2026-12-30T10:00:00.000Z' });
const run = (seed: string, runId = 'nuova', modeId = 'classic') => ({ runId, seed, modeId });
const after = (missionId: string) => ({ fieldMissions: [played('prima', missionId)] });
const SEEDS = Array.from({ length: 600 }, (_, i) => `CAMPO-${i}`);

describe('quale missione esce', () => {
  it('sono tutte missioni che l’arena sa far giocare, con lo stesso titolo', () => {
    const ids = fieldMissionIds(data);
    expect(ids).toHaveLength(13);
    expect([...ids].sort()).toEqual(Object.keys(MISSIONS).sort());
    for (const missionId of ids) {
      const { title } = fieldReport(run('X', 'a'), { fieldMissions: [played('a', missionId)] }, data);
      expect(title).toBe(MISSIONS[missionId as keyof typeof MISSIONS].title);
    }
  });

  it('escono tutte, ogni tipo spesso, e con lo stesso seed sempre la stessa', () => {
    const seen = SEEDS.map((s) => fieldMissionFor(run(s), emptySave(), data));
    expect(new Set(seen).size).toBe(13);
    for (const kind of Object.keys(FREE_MISSIONS)) expect(seen.filter((id) => id === kind).length / seen.length).toBeCloseTo(0.2, 1);
    expect(SEEDS.map((s) => fieldMissionFor(run(s, 'altra'), emptySave(), data))).toEqual(seen);
  });

  it('mai due volte di fila lo stesso tipo, nemmeno rigiocando lo stesso seed', () => {
    for (const last of ['deliver', 'protect', 'boss', 'superboss-04']) {
      const kinds = new Set(SEEDS.map((s) => fieldKind(fieldMissionFor(run(s), after(last), data))));
      const all: FieldKind[] = ['deliver', 'protect', 'boss', 'superboss'];
      expect([...kinds].sort()).toEqual(all.filter((k) => k !== fieldKind(last)).sort());
    }
  });

  it('conta la partita prima, non questa: tornando alla propria missione la si ritrova', () => {
    const save = after('deliver');
    const missionId = fieldMissionFor(run('TORNO'), save, data);
    expect(fieldMissionFor(run('TORNO'), recordField({ ...emptySave(), ...save }, played('nuova', missionId, false)), data)).toBe(missionId);
  });

  it('nella Daily è la stessa per tutti, qualunque cosa abbiano giocato prima', () => {
    for (let day = 10; day < 30; day++) {
      const daily = run(`DAILY-2026-12-${day}`, 'x', 'daily');
      const missionId = fieldMissionFor(daily, emptySave(), data);
      for (const last of ['deliver', 'protect', 'boss', 'superboss-01']) expect(fieldMissionFor(daily, after(last), data)).toBe(missionId);
    }
  });

  it('non è mai un superboss che la squadra incontra nelle sue 100 missioni', () => {
    for (const seed of SEEDS.slice(0, 150)) {
      const missionId = fieldMissionFor(run(seed), emptySave(), data);
      expect(runMissions(seed, data).some((m) => m.id === missionId)).toBe(false);
    }
  });
});

describe('come si ricorda', () => {
  it('una per partita, con l’esito migliore; il resto del salvataggio non cambia', () => {
    const start = emptySave();
    let save = recordField(start, played('a', 'boss', false, 60));
    expect({ ...save, fieldMissions: [] }).toEqual(start);
    expect(recordField(save, played('a', 'boss', false, 90))).toBe(save);
    save = recordField(save, played('a', 'boss', true, 120));
    expect(recordField(save, played('a', 'boss', false, 10))).toBe(save);
    expect(recordField(save, played('a', 'boss', true, 130))).toBe(save);
    save = recordField(save, played('a', 'boss', true, 100));
    save = recordField(save, played('b', 'deliver', false));
    expect(save.fieldMissions.map((f) => [f.runId, f.won, f.seconds])).toEqual([['b', false, 80], ['a', true, 100]]);
    for (let i = 0; i < FIELD_LIMIT + 5; i++) save = recordField(save, played(`r${i}`, 'boss'));
    expect(save.fieldMissions).toHaveLength(FIELD_LIMIT);
  });

  it('resta dopo una ricarica; i salvataggi di prima e le voci rovinate non danno problemi', () => {
    const versions = { dataVersion: 'd', rulesetVersion: 'r', engineVersion: 'e' };
    const storage = memoryStorage();
    writeSave(storage, recordField(emptySave(), played('a', 'protect')));
    expect(loadSave(storage, versions).save.fieldMissions).toEqual([played('a', 'protect')]);
    const { fieldMissions: _, ...old } = emptySave();
    for (const [stored, want] of [[old, []], [{ ...old, fieldMissions: 'x' }, []], [{ ...old, fieldMissions: [null, { runId: 'a' }, { ...played('b', 'boss'), seconds: 0 }, played('c', 'boss')] }, [played('c', 'boss')]]] as const) {
      expect(loadSave(memoryStorage({ 'perfect-alliance/save': JSON.stringify(stored) }), versions).save.fieldMissions).toEqual(want);
    }
  });
});
