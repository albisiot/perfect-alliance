/** Catalogo alleggerito nel file del gioco (D-042): stessi dati per il motore, senza la documentazione del master. */
import { describe, expect, it } from 'vitest';
import { POWER_FIELDS_NOT_BUNDLED, slimPowers } from '../scripts/lib/catalog-bundle-plugin.ts';
import { RAW_CATALOG } from '../src/data/index.ts';
import { simulateRun } from '../src/domain/analytics.ts';
import { buildGameData } from '../src/domain/catalog.ts';
import { DEFAULT_RULESET } from '../src/domain/config.ts';
import type { PowerDefinition } from '../src/domain/types.ts';
import { validateCatalog } from '../src/domain/validation.ts';
import { autoDraft } from './helpers.ts';

const slim = { ...RAW_CATALOG, powers: slimPowers(RAW_CATALOG.powers) };

describe('poteri nel file del gioco', () => {
  it('toglie solo la documentazione del master e gli esempi vuoti', () => {
    const full = RAW_CATALOG.powers.powers;
    expect(slim.powers.powers).toHaveLength(full.length);
    slim.powers.powers.forEach((p, i) => {
      for (const k of POWER_FIELDS_NOT_BUNDLED) expect(p).not.toHaveProperty(k);
      const kept = { ...full[i] } as Partial<PowerDefinition>;
      for (const k of POWER_FIELDS_NOT_BUNDLED) delete kept[k];
      if (!kept.examplesMarvel) delete kept.examplesMarvel;
      if (!kept.examplesDC) delete kept.examplesDC;
      expect(p).toEqual(kept);
    });
    expect(slim.powers.meta).toEqual(RAW_CATALOG.powers.meta);
    expect(JSON.stringify(slim.powers)).not.toMatch(/fandom/);
  });

  it('gli esempi non vuoti restano (build locale con --include-editorial)', () => {
    const p = { ...RAW_CATALOG.powers.powers[0], examplesMarvel: 'Esempio', examplesDC: '' };
    const [out] = slimPowers({ ...RAW_CATALOG.powers, powers: [p] }).powers;
    expect(out.examplesMarvel).toBe('Esempio');
    expect(out).not.toHaveProperty('examplesDC');
  });

  it('il catalogo alleggerito è valido e il motore dà gli stessi risultati', () => {
    expect(validateCatalog(slim, DEFAULT_RULESET).ok).toBe(true);
    const a = buildGameData(RAW_CATALOG, DEFAULT_RULESET);
    const b = buildGameData(slim, DEFAULT_RULESET);
    expect(b.derived).toEqual(a.derived);
    for (const seed of ['SLIM-1', 'SLIM-2', 'SLIM-3']) {
      const ra = autoDraft(a, seed);
      const rb = autoDraft(b, seed);
      expect(rb.offerHistory).toEqual(ra.offerHistory);
      const input = { runId: seed, seed, modeId: 'classic', roster: ra.picks, captainId: ra.captainId! };
      expect(simulateRun(input, b)).toEqual(simulateRun(input, a));
    }
  });
});
