/** La missione sul campo (D-104): quale esce e come si ricorda. */
import { describe, expect, it } from 'vitest';
import { fieldKind, fieldMissionFor, fieldMissionIds, fieldReport, FREE_MISSIONS, twistFor, TWISTS, TWIST_IDS, type FieldKind, type TwistId } from '../src/application/field.ts';
import { emptySave, FIELD_LIMIT, loadSave, memoryStorage, recordField, writeSave, type FieldMission } from '../src/application/persistence.ts';
import { MISSIONS } from '../src/arena/missions.ts';
import { runMissions } from '../src/domain/missions.ts';
import { realData } from './helpers.ts';

const data = realData();
const played = (runId: string, missionId: string, won = true, seconds = 80, twist: TwistId | null = 'glass'): FieldMission => ({ runId, missionId, twist, won, seconds, dateIso: '2026-12-30T10:00:00.000Z' });
const run = (seed: string, runId = 'nuova', modeId = 'classic') => ({ runId, seed, modeId });
const after = (missionId: string) => ({ fieldMissions: [played('prima', missionId)] });
const SEEDS = Array.from({ length: 600 }, (_, i) => `CAMPO-${i}`);

describe('quale missione esce', () => {
  it('sono tutte missioni che l’arena sa far giocare, con lo stesso titolo', () => {
    const ids = fieldMissionIds(data);
    expect(ids).toHaveLength(18);
    expect([...ids].sort()).toEqual(Object.keys(MISSIONS).sort());
    for (const missionId of ids) {
      const { title } = fieldReport(run('X', 'a'), { fieldMissions: [played('a', missionId)] }, data);
      expect(title).toBe(MISSIONS[missionId as keyof typeof MISSIONS].title);
    }
  });

  it('escono tutte, ogni tipo spesso, e con lo stesso seed sempre la stessa', () => {
    const seen = SEEDS.map((s) => fieldMissionFor(run(s), emptySave(), data));
    expect(new Set(seen).size).toBe(18);
    // Otto tipi di missione, ognuno una volta su undici; un superboss tre volte su undici.
    for (const kind of Object.keys(FREE_MISSIONS)) expect(seen.filter((id) => id === kind).length / seen.length, kind).toBeCloseTo(1 / 11, 1);
    expect(seen.filter((id) => fieldKind(id) === 'superboss').length / seen.length).toBeCloseTo(3 / 11, 1);
    expect(SEEDS.map((s) => fieldMissionFor(run(s, 'altra'), emptySave(), data))).toEqual(seen);
  });

  it('mai due volte di fila lo stesso tipo, nemmeno rigiocando lo stesso seed', () => {
    for (const last of [...Object.keys(FREE_MISSIONS), 'superboss-04']) {
      const kinds = new Set(SEEDS.map((s) => fieldKind(fieldMissionFor(run(s), after(last), data))));
      const all = [...Object.keys(FREE_MISSIONS), 'superboss'] as FieldKind[];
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

describe('quale imprevisto', () => {
  const kept = (twist: TwistId | null) => ({ fieldMissions: [played('prima', 'boss', true, 80, twist)] });

  it('escono tutti, ognuno con nome e spiegazione suoi; con lo stesso seed sempre lo stesso', () => {
    const seen = SEEDS.map((s) => twistFor(run(s), emptySave()));
    expect(new Set(seen).size).toBe(TWIST_IDS.length);
    expect(SEEDS.map((s) => twistFor(run(s, 'altra'), emptySave()))).toEqual(seen);
    for (const field of ['icon', 'name', 'help'] as const) expect(new Set(TWIST_IDS.map((t) => TWISTS[t][field])).size).toBe(TWIST_IDS.length);
  });

  it('mai due volte di fila lo stesso, tranne nella Daily, dove è uguale per tutti', () => {
    for (const last of TWIST_IDS) {
      const seen = new Set(SEEDS.map((s) => twistFor(run(s), kept(last))));
      expect(seen.has(last)).toBe(false);
      expect(seen.size).toBe(TWIST_IDS.length - 1);
      const daily = run('DAILY-2026-12-30', 'x', 'daily');
      expect(twistFor(daily, kept(last))).toBe(twistFor(daily, emptySave()));
    }
  });

  it('giocata, la missione tiene il suo; quelle giocate prima che ci fossero non ne hanno', () => {
    expect(fieldReport(run('X', 'a'), { fieldMissions: [played('a', 'boss', false, 80, 'hurry')] }, data).twist).toBe('hurry');
    const old = { ...played('a', 'boss'), twist: null };
    expect(fieldReport(run('X', 'a'), { fieldMissions: [old] }, data).twist).toBeNull();
    const { twist: _, ...before } = played('a', 'boss');
    const save = JSON.stringify({ ...emptySave(), fieldMissions: [before] });
    expect(loadSave(memoryStorage({ 'perfect-alliance/save': save }), { dataVersion: 'd', rulesetVersion: 'r', engineVersion: 'e' }).save.fieldMissions).toEqual([old]);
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
