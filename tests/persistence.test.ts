import { describe, expect, it } from 'vitest';
import { createGameReducer, initialAppState } from '../src/application/gameReducer.ts';
import {
  CORRUPT_BACKUP_KEY,
  DUELS_LIMIT,
  HISTORY_LIMIT,
  SAVE_KEY,
  bestKey,
  emptySave,
  loadSave,
  memoryStorage,
  recordDuel,
  recordResult,
  resetSave,
  withCurrentRun,
  writeSave,
  type StorageLike,
} from '../src/application/persistence.ts';
import { simulateRun } from '../src/domain/analytics.ts';
import { ENGINE_VERSION } from '../src/domain/config.ts';
import { commitPick, createRun, getValidRoles, type RunState } from '../src/domain/draft.ts';
import { assignSpecials, autoDraft, realData } from './helpers.ts';

const data = realData();
const versions = { dataVersion: data.dataVersion, rulesetVersion: data.ruleset.version, engineVersion: ENGINE_VERSION };

function pickFirst(run: RunState): RunState {
  const heroId = run.currentOffer!.candidates[0];
  return commitPick(run, heroId, getValidRoles(run, heroId, data)[0], data);
}

function resultOf(seed: string) {
  const run = autoDraft(data, seed);
  return simulateRun({ runId: `id-${seed}`, seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
}

describe('P01 ricarica a metà draft', () => {
  it('scelte e offerta vengono ripristinate e la partita prosegue identica', () => {
    const storage = memoryStorage();
    let run = createRun({ runId: 'p01', seed: 'P01', modeId: 'classic' }, data);
    run = pickFirst(pickFirst(run));
    writeSave(storage, withCurrentRun(emptySave(), run));

    const loaded = loadSave(storage, versions);
    expect(loaded.notices).toEqual([]);
    expect(loaded.save.currentRun).toEqual(run);

    const reduce = createGameReducer(data);
    const resumed = reduce(initialAppState, { type: 'RESUME_RUN', run: loaded.save.currentRun! });
    expect(resumed.screen).toBe('draft');
    expect(resumed.run!.currentOffer).toEqual(run.currentOffer);

    // Proseguire dopo il ripristino equivale a proseguire senza interruzione.
    let a = run;
    let b = loaded.save.currentRun!;
    while (a.phase === 'draft') {
      a = pickFirst(a);
      b = pickFirst(b);
    }
    expect(b).toEqual(a);
  });

  it('una partita di versioni diverse non viene ripresa ma conservata, con avviso', () => {
    const storage = memoryStorage();
    const run = createRun({ runId: 'old', seed: 'OLD', modeId: 'classic' }, data);
    writeSave(storage, withCurrentRun(emptySave(), { ...run, rulesetVersion: '0.0.1-old' }));
    const loaded = loadSave(storage, versions);
    expect(loaded.save.currentRun).toBeNull();
    expect(loaded.save.legacy).toHaveLength(1);
    expect(loaded.notices.length).toBe(1);
  });
});

describe('P02 ricarica dopo il risultato', () => {
  it('il record viene scritto una sola volta', () => {
    const result = resultOf('P02');
    let save = recordResult(emptySave(), result, '2026-12-14T10:00:00Z');
    save = recordResult(save, result, '2026-12-14T10:05:00Z');
    const storage = memoryStorage();
    writeSave(storage, save);
    const reloaded = loadSave(storage, versions).save;
    const again = recordResult(reloaded, result, '2026-12-14T11:00:00Z');
    expect(again.history).toHaveLength(1);
    const key = bestKey('classic', data.ruleset.version);
    expect(again.totals[key]).toEqual({ games: 1, wins: result.analysis.wins });
    expect(again.bests[key].wins).toBe(result.analysis.wins);
  });

  it('refresh sulla schermata risultati: la partita conclusa si riapre identica e non viene ricontata', () => {
    const reduce = createGameReducer(data);
    let run = createRun({ runId: 'p02r', seed: 'P02R', modeId: 'classic' }, data);
    while (run.phase === 'draft') run = pickFirst(run);
    const simulated = reduce({ ...initialAppState, run: assignSpecials(run), screen: 'confirmation' }, { type: 'START_SIMULATION' });
    expect(simulated.run!.phase).toBe('simulated');
    const save = withCurrentRun(recordResult(emptySave(), simulated.result!, '2026-12-14T10:00:00Z'), simulated.run);
    const storage = memoryStorage();
    writeSave(storage, save);

    const loaded = loadSave(storage, versions);
    expect(loaded.notices).toEqual([]);
    expect(loaded.save.currentRun).toEqual(simulated.run);
    const reopened = reduce(initialAppState, { type: 'RESUME_RUN', run: loaded.save.currentRun! });
    expect(reopened.screen).toBe('results');
    expect(reopened.result!.analysis.wins).toBe(simulated.result!.analysis.wins);
    expect(reopened.result!.missions.map((m) => m.success)).toEqual(simulated.result!.missions.map((m) => m.success));
    expect(recordResult(loaded.save, reopened.result!, '2026-12-14T11:00:00Z').history).toHaveLength(1);
  });

  it('una partita conclusa di una versione precedente viene scartata senza avviso', () => {
    const storage = memoryStorage();
    let run = createRun({ runId: 'oldsim', seed: 'OLDSIM', modeId: 'classic' }, data);
    while (run.phase === 'draft') run = pickFirst(run);
    writeSave(storage, withCurrentRun(emptySave(), { ...run, phase: 'simulated', rulesetVersion: '0.0.1-old' }));
    const loaded = loadSave(storage, versions);
    expect(loaded.save.currentRun).toBeNull();
    expect(loaded.notices).toEqual([]);
  });

  it('il record migliore si aggiorna solo con un risultato migliore e lo storico è limitato', () => {
    let save = emptySave();
    const results = Array.from({ length: 6 }, (_, i) => resultOf(`BEST-${i}`));
    for (const r of results) save = recordResult(save, r, '2026-12-14T10:00:00Z');
    const key = bestKey('classic', data.ruleset.version);
    expect(save.bests[key].wins).toBe(Math.max(...results.map((r) => r.analysis.wins)));
    expect(save.totals[key].games).toBe(6);
    const many = Array.from({ length: HISTORY_LIMIT + 5 }, (_, i) => ({ ...results[0], runId: `h${i}` }));
    let big = emptySave();
    for (const r of many) big = recordResult(big, r, '2026-12-14T10:00:00Z');
    expect(big.history).toHaveLength(HISTORY_LIMIT);
  });
});

describe('P03 storage danneggiato o inaccessibile', () => {
  it('JSON danneggiato: salvataggio reimpostato, copia di sicurezza, avviso', () => {
    const storage = memoryStorage({ [SAVE_KEY]: '{non json' });
    const loaded = loadSave(storage, versions);
    expect(loaded.save).toEqual(emptySave());
    expect(loaded.available).toBe(true);
    expect(loaded.notices.length).toBe(1);
    expect(storage.dump()[CORRUPT_BACKUP_KEY]).toBe('{non json');
  });

  it('formato diverso: dati conservati come legacy', () => {
    const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ schemaVersion: 99, history: [{ runId: 'x' }] }) });
    const loaded = loadSave(storage, versions);
    expect(loaded.save.history).toEqual([]);
    expect(loaded.save.legacy).toHaveLength(1);
  });

  it('storage assente o che lancia eccezioni: nessun blocco', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {
        throw new Error('nope');
      },
    };
    expect(loadSave(null, versions).available).toBe(false);
    const loaded = loadSave(broken, versions);
    expect(loaded.available).toBe(false);
    expect(loaded.save).toEqual(emptySave());
    expect(writeSave(broken, emptySave())).toBe(false);
    expect(writeSave(null, emptySave())).toBe(false);
    expect(resetSave(broken)).toEqual(emptySave());
  });
});

describe('Rivincite nell’arena (D-101)', () => {
  const win = (missionId: string, seconds: number, runId = 'id-A') => ({ runId, missionId, seconds, dateIso: '2026-12-28T10:00:00.000Z' });

  it('cambiano solo il loro elenco: record, storico, Daily e progressi restano gli stessi oggetti', () => {
    const before = recordResult(emptySave(), resultOf('A'), '2026-12-28T09:00:00.000Z', data);
    const { duels, ...rest } = recordDuel(before, win('superboss-01', 80));
    expect(duels).toEqual([win('superboss-01', 80)]);
    for (const [key, value] of Object.entries(rest)) expect(value, key).toBe(before[key as keyof typeof rest]);
  });

  it('una per superboss e per partita, con il tempo migliore; le più vecchie si perdono', () => {
    let save = recordDuel(emptySave(), win('superboss-01', 80));
    expect(recordDuel(save, win('superboss-01', 95))).toBe(save);
    save = recordDuel(save, win('superboss-01', 61));
    save = recordDuel(save, win('superboss-01', 70, 'id-B'));
    expect(save.duels.map((d) => [d.runId, d.seconds])).toEqual([['id-B', 70], ['id-A', 61]]);
    for (let i = 0; i < DUELS_LIMIT + 5; i++) save = recordDuel(save, win('superboss-02', 50, `r${i}`));
    expect(save.duels).toHaveLength(DUELS_LIMIT);
    expect(save.duels[0].runId).toBe(`r${DUELS_LIMIT + 4}`);
  });

  it('si rileggono; un salvataggio di prima non ne ha e le voci rovinate si scartano', () => {
    const storage = memoryStorage();
    writeSave(storage, recordDuel(emptySave(), win('superboss-03', 72.5)));
    expect(loadSave(storage, versions).save.duels).toEqual([win('superboss-03', 72.5)]);
    const { duels: _, ...old } = emptySave();
    storage.setItem(SAVE_KEY, JSON.stringify(old));
    expect(loadSave(storage, versions).save).toEqual(emptySave());
    storage.setItem(SAVE_KEY, JSON.stringify({ ...old, duels: [win('superboss-04', 60), { runId: 5 }, null, win('superboss-05', -1)] }));
    expect(loadSave(storage, versions).save.duels).toEqual([win('superboss-04', 60)]);
    storage.setItem(SAVE_KEY, JSON.stringify({ ...old, duels: 'x' }));
    expect(loadSave(storage, versions).save.duels).toEqual([]);
  });
});
