import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGameReducer, initialAppState, type Action, type AppState } from '../src/application/gameReducer.ts';
import { simulateRun } from '../src/domain/analytics.ts';
import { getValidRoles } from '../src/domain/draft.ts';
import { cyrb53, hashToUnit, makeSeedString, mulberry32, streamFor } from '../src/domain/rng.ts';
import { assignSpecials, autoDraft, realData } from './helpers.ts';

const data = realData();

describe('RNG deterministico', () => {
  it('stesse chiavi, stessa sequenza; chiavi diverse, sequenze diverse', () => {
    const a = streamFor('offer', 'SEED', 'classic', 1, 0);
    const b = streamFor('offer', 'SEED', 'classic', 1, 0);
    const c = streamFor('offer', 'SEED', 'classic', 2, 0);
    const sa = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(sa);
    expect(Array.from({ length: 20 }, () => c.next())).not.toEqual(sa);
  });

  it('valori nell’intervallo [0, 1) e distribuzione ragionevole', () => {
    const r = mulberry32(12345);
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 20000).toBeGreaterThan(0.48);
    expect(sum / 20000).toBeLessThan(0.52);
  });

  it('int, pick, weighted e shuffle sono coerenti', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const n = r.int(7);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
    expect(r.weighted(['a', 'b'], (x) => (x === 'a' ? 0 : 1))).toBe('b');
    const arr = [1, 2, 3, 4, 5, 6];
    expect(r.shuffle(arr).slice().sort()).toEqual(arr);
  });

  it('hash e seed leggibili sono stabili', () => {
    expect(cyrb53('perfect-alliance')).toBe(cyrb53('perfect-alliance'));
    expect(hashToUnit('a', 1)).toBe(hashToUnit('a', 1));
    expect(hashToUnit('a', 1)).not.toBe(hashToUnit('a', 2));
    expect(makeSeedString(123456789)).toMatch(/^[A-Z2-9]{8}$/);
  });
});

describe('V03 le interazioni della UI non consumano lo stream del dominio', () => {
  afterEach(() => vi.restoreAllMocks());

  it('il dominio non usa Math.random', () => {
    const spy = vi.spyOn(Math, 'random');
    const run = autoDraft(data, 'NO-MATH-RANDOM');
    simulateRun({ runId: 'r', seed: run.seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    expect(spy).not.toHaveBeenCalled();
  });

  it('selezioni, deselezioni e navigazione non cambiano offerte e risultati', () => {
    const reduce = createGameReducer(data);
    const apply = (s: AppState, actions: Action[]) => actions.reduce(reduce, s);
    const seed = 'UI-NOISE';
    let quiet = apply(initialAppState, [{ type: 'NEW_RUN', runId: 'q', seed, modeId: 'classic' }]);
    let noisy = apply(initialAppState, [{ type: 'NEW_RUN', runId: 'n', seed, modeId: 'classic' }]);
    while (quiet.run!.phase === 'draft') {
      const offer = quiet.run!.currentOffer!;
      expect(noisy.run!.currentOffer).toEqual(offer);
      const heroId = offer.candidates[offer.candidates.length - 1];
      const role = getValidRoles(quiet.run!, heroId, data)[0];
      quiet = apply(quiet, [{ type: 'SELECT_CANDIDATE', heroId }, { type: 'SELECT_ROLE', role }, { type: 'CONFIRM_PICK' }]);
      // Rumore: selezioni ripetute, deselezioni, pagine del catalogo e regole, ritorno al draft.
      const noise: Action[] = offer.candidates.flatMap((id) => [{ type: 'SELECT_CANDIDATE', heroId: id } as Action, { type: 'SELECT_CANDIDATE', heroId: null } as Action]);
      noisy = apply(noisy, [
        ...noise,
        { type: 'NAVIGATE', screen: 'catalog' },
        { type: 'NAVIGATE', screen: 'rules' },
        { type: 'RESUME_RUN', run: noisy.run! },
        { type: 'SELECT_CANDIDATE', heroId },
        { type: 'SELECT_ROLE', role },
        { type: 'CONFIRM_PICK' },
      ]);
    }
    expect(noisy.run!.picks).toEqual(quiet.run!.picks);
    expect(noisy.run!.offerHistory).toEqual(quiet.run!.offerHistory);
    quiet = { ...quiet, run: assignSpecials(quiet.run!) };
    noisy = { ...noisy, run: assignSpecials(noisy.run!) };
    quiet = apply(quiet, [{ type: 'START_SIMULATION' }]);
    noisy = apply(noisy, [{ type: 'START_SIMULATION' }]);
    expect(noisy.result!.missions).toEqual(quiet.result!.missions);
  });
});
