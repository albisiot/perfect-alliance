/**
 * Catalogo alleggerito nel file del gioco: stessi dati per il motore, senza la documentazione del master (D-042),
 * nel formato compatto per colonne (D-044).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POWER_FIELDS_NOT_BUNDLED, bundledCatalogFile, slimPowers } from '../scripts/lib/catalog-bundle-plugin.ts';
import { compact, expand } from '../src/data/compact.ts';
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
  }, 20_000);
});

describe('formato compatto del catalogo', () => {
  /** Uguali anche nell'ordine dei campi (JSON.stringify lo rispetta). */
  const same = (a: unknown, b: unknown) => expect(JSON.stringify(a)).toBe(JSON.stringify(b));

  it('ricostruisce esattamente ogni file del catalogo, come lo vede il gioco', () => {
    const files = ['taxonomy.json', 'powers.json', 'power-tags.json', 'heroes.json', 'missions.json', 'synergies.json'];
    for (const f of files) {
      const raw = readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8');
      const original = f === 'powers.json' ? slimPowers(JSON.parse(raw)) : JSON.parse(raw);
      const bundled = bundledCatalogFile(f, raw);
      same(expand(JSON.parse(bundled)), original);
      expect(bundled.length).toBeLessThanOrEqual(JSON.stringify(original).length);
    }
  });

  it('il gioco con il catalogo compatto dà le stesse offerte e gli stessi risultati', () => {
    const read = (f: string) => expand(JSON.parse(bundledCatalogFile(f, readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'))));
    const bundled = {
      taxonomy: read('taxonomy.json'),
      powers: read('powers.json'),
      powerTags: read('power-tags.json'),
      heroes: read('heroes.json'),
      missions: read('missions.json'),
      synergies: read('synergies.json'),
    } as typeof RAW_CATALOG;
    same(bundled, slim);
    const a = buildGameData(slim, DEFAULT_RULESET);
    const b = buildGameData(bundled, DEFAULT_RULESET);
    for (const seed of ['COMPACT-1', 'COMPACT-2']) {
      const ra = autoDraft(a, seed);
      expect(autoDraft(b, seed).offerHistory).toEqual(ra.offerHistory);
      const input = { runId: seed, seed, modeId: 'classic', roster: ra.picks, captainId: ra.captainId! };
      expect(simulateRun(input, b)).toEqual(simulateRun(input, a));
    }
  });

  it('casi particolari: elenchi misti, elenchi di elenchi, valori vuoti; i dati non compattati restano gli stessi', () => {
    const data = {
      uguali: [{ a: 1, b: 'x', c: null }, { a: 2, b: 'y', c: [1, 2] }],
      ordineDiverso: [{ a: 1, b: 2 }, { b: 3, a: 4 }],
      campiDiversi: [{ a: 1 }, { a: 2, b: 3 }],
      misti: [{ a: 1 }, 5, 'testo', null, [{ a: 1 }]],
      gruppi: [[{ id: 'p', n: 1 }, { id: 'q', n: 2 }], [], [{ id: 'r', n: 3 }]],
      annidati: [{ s: { x: 1, y: 2 }, l: [{ k: 1 }, { k: 2 }] }, { s: { x: 3, y: 4 }, l: [] }],
      vuoti: [[], {}, '', 0, false],
      singolo: [{ a: 1 }],
      numeri: { 10: 'dieci', 2: 'due', z: 'zeta' },
    };
    same(expand(JSON.parse(JSON.stringify(compact(data)))), data);
    expect(expand(data)).toBe(data);
    expect(() => compact({ $x: 1 })).toThrow(/\$x/);
  });
});
