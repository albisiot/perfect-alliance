import { describe, expect, it } from 'vitest';
import { simulateRun } from '../src/domain/analytics.ts';
import { getDerived, getHero, DomainError } from '../src/domain/catalog.ts';
import {
  assignableHeroes,
  canReroll,
  commitPick,
  createRun,
  explainRoles,
  feasibleRoles,
  getValidRoles,
  rerollOffer,
  setCaptain,
  type RunState,
} from '../src/domain/draft.ts';
import { canCompleteRoster, RosterFeasibility } from '../src/domain/matching.ts';
import { RANDOM_PACK_SIZE, satisfiesCondition } from '../src/domain/offers.ts';
import { streamFor } from '../src/domain/rng.ts';
import { ROLES, type Role } from '../src/domain/types.ts';
import { validateCatalog } from '../src/domain/validation.ts';
import { DEFAULT_RULESET } from '../src/domain/config.ts';
import { autoDraft, fixtureData, makeHero, rawCopy, realData } from './helpers.ts';

const data = realData();

function manualRun(overrides: Partial<RunState>): RunState {
  return {
    schemaVersion: 1,
    runId: 'manual',
    seed: 'MANUAL',
    modeId: 'classic',
    dataVersion: 'test',
    engineVersion: 'test',
    rulesetVersion: 'test',
    picks: [],
    currentOffer: null,
    offerHistory: [],
    rerollsUsed: 0,
    captainId: null,
    phase: 'draft',
    ...overrides,
  };
}

describe('D01 determinismo', () => {
  it('stessa seed e stesse scelte producono offerte, roll e risultati identici', () => {
    const a = autoDraft(data, 'D01-SEED');
    const b = autoDraft(data, 'D01-SEED');
    expect(b.offerHistory).toEqual(a.offerHistory);
    expect(b.picks).toEqual(a.picks);
    const ra = simulateRun({ runId: 'x', seed: a.seed, modeId: a.modeId, roster: a.picks, captainId: a.captainId! }, data);
    const rb = simulateRun({ runId: 'x', seed: b.seed, modeId: b.modeId, roster: b.picks, captainId: b.captainId! }, data);
    expect(rb).toEqual(ra);
  });

  it('seed diverse producono offerte diverse', () => {
    const offers = new Set(['S1', 'S2', 'S3', 'S4', 'S5'].map((s) => JSON.stringify(createRun({ runId: s, seed: s, modeId: 'classic' }, data).currentOffer)));
    expect(offers.size).toBeGreaterThan(1);
  });
});

describe('D02/D03/D05 draft automatici sul catalogo reale', () => {
  it('1.000 draft con seed diverse terminano con 5 identità e 5 ruoli distinti; ogni candidato rispetta i filtri', () => {
    let fallbacks = 0;
    for (let i = 0; i < 1000; i++) {
      const run = autoDraft(data, `D02-${i}`, 'classic', undefined, (r) => {
        const offer = r.currentOffer!;
        expect(offer.candidates.length).toBeGreaterThan(0);
        expect(offer.candidates.length).toBeLessThanOrEqual(data.ruleset.draft.maxCandidates);
        if (offer.fallback) fallbacks++;
        const used = new Set(r.picks.map((p) => getHero(data, p.heroId).characterId));
        const identities = new Set<string>();
        for (const id of offer.candidates) {
          const hero = getHero(data, id);
          // D05: nessuna variante di un'identità già in squadra, una sola variante per identità nell'offerta.
          expect(used.has(hero.characterId)).toBe(false);
          expect(identities.has(hero.characterId)).toBe(false);
          identities.add(hero.characterId);
          // D03: almeno un ruolo valido e tutte le condizioni rispettate.
          const valid = getValidRoles(r, id, data);
          expect(valid.length).toBeGreaterThan(0);
          const entry = { hero, derived: getDerived(data, id), validRoles: feasibleRoles(r, hero, data) };
          for (const c of offer.conditions) expect(satisfiesCondition(entry, c)).toBe(true);
        }
      });
      expect(run.phase).toBe('confirmation');
      expect(run.picks).toHaveLength(5);
      expect(new Set(run.picks.map((p) => p.role)).size).toBe(5);
      expect(new Set(run.picks.map((p) => getHero(data, p.heroId).characterId)).size).toBe(5);
      expect(run.captainId).not.toBeNull();
    }
    // Il fallback deve restare un'eccezione sul catalogo reale.
    expect(fallbacks / 5000).toBeLessThan(0.05);
  }, 120_000);

  it('le offerte regolari hanno due condizioni su dimensioni diverse', () => {
    for (let i = 0; i < 100; i++) {
      const offer = createRun({ runId: 'r', seed: `DIM-${i}`, modeId: 'classic' }, data).currentOffer!;
      if (offer.fallback) continue;
      expect(offer.conditions).toHaveLength(2);
      expect(offer.conditions[0].dimension).not.toBe(offer.conditions[1].dimension);
    }
  });

  it('la modalità sperimentale "pack" propone eroi assegnabili senza condizioni', () => {
    for (let i = 0; i < 50; i++) {
      const run = autoDraft(data, `PACK-${i}`, 'pack', undefined, (r) => {
        expect(r.currentOffer!.conditions).toHaveLength(0);
        expect(r.currentOffer!.candidates.length).toBeLessThanOrEqual(RANDOM_PACK_SIZE);
      });
      expect(new Set(run.picks.map((p) => p.role)).size).toBe(5);
    }
  });
});

describe('D04 scelte che renderebbero impossibile completare la squadra', () => {
  // Solo A può fare il Supporto: se A prende il Tank, la squadra non si completa più.
  const fx = fixtureData({
    heroes: [
      makeHero({ id: 'a', baseAffinity: 0, affinity: { tank: 90, support: 90 } }),
      makeHero({ id: 'b', baseAffinity: 0, affinity: { tank: 90 } }),
      makeHero({ id: 'c', baseAffinity: 0, affinity: { assault: 90 } }),
      makeHero({ id: 'd', baseAffinity: 0, affinity: { specialist: 90 } }),
      makeHero({ id: 'e', baseAffinity: 0, affinity: { strategist: 90 } }),
    ],
  });
  const run = manualRun({ currentOffer: { round: 1, strategyId: 'test', conditions: [], candidates: ['a', 'b'], eligibleIdentities: 2, fallback: true, rerollIndex: 0 } });

  it('il ruolo non fattibile è disabilitato con spiegazione', () => {
    expect(getValidRoles(run, 'a', fx)).toEqual(['support']);
    const tank = explainRoles(run, 'a', fx).find((e) => e.role === 'tank')!;
    expect(tank.status).toBe('blocked');
    expect(explainRoles(run, 'a', fx).find((e) => e.role === 'assault')!.status).toBe('affinity');
  });

  it('il commit rifiuta la scelta non fattibile senza mutare lo stato', () => {
    const before = JSON.stringify(run);
    expect(() => commitPick(run, 'a', 'tank', fx)).toThrow(DomainError);
    expect(JSON.stringify(run)).toBe(before);
    const ok = commitPick(run, 'a', 'support', fx);
    expect(ok.picks).toEqual([{ heroId: 'a', role: 'support' }]);
  });

  it('gli eroi senza ruoli fattibili sono esclusi dalle offerte', () => {
    // Dopo che B ha preso il Tank, nessun altro eroe può fare il Tank: A resta assegnabile solo come Supporto.
    const after = manualRun({ picks: [{ heroId: 'b', role: 'tank' }] });
    const assignable = assignableHeroes(after, fx);
    expect(assignable.find((x) => x.hero.id === 'a')!.validRoles).toEqual(['support']);
    expect(assignable.find((x) => x.hero.id === 'b')).toBeUndefined();
  });
});

describe('D05 varianti della stessa identità', () => {
  it('la seconda variante non può essere selezionata', () => {
    const variants = data.heroes.filter((h) => h.characterId === 'voltaria');
    expect(variants.length).toBeGreaterThanOrEqual(2);
    const [v1, v2] = variants;
    const r1 = manualRun({ picks: [{ heroId: v1.id, role: getDerived(data, v1.id).eligibleRoles[0] }] });
    expect(feasibleRoles(r1, v2, data)).toEqual([]);
    expect(assignableHeroes(r1, data).some((x) => x.hero.characterId === 'voltaria')).toBe(false);
    const withOffer: RunState = { ...r1, currentOffer: { round: 2, strategyId: 'test', conditions: [], candidates: [v2.id], eligibleIdentities: 1, fallback: true, rerollIndex: 0 } };
    expect(() => commitPick(withOffer, v2.id, getDerived(data, v2.id).eligibleRoles[0], data)).toThrow(/stessa identità/);
  });
});

describe('D06 catalogo piccolo ma fattibile', () => {
  it('offerte mai vuote, fallback valido, draft sempre completabile', () => {
    const fx = fixtureData({
      heroes: ROLES.map((r, i) =>
        makeHero({ id: `h${i}`, baseAffinity: 0, affinity: { [r]: 80 } as Partial<Record<Role, number>>, universeId: ['prime', 'rift', 'eclipse', 'astral', 'prime'][i], factionIds: [['guardians', 'sentinels', 'vanguard', 'nightfall', 'arcane_order'][i]] }),
      ),
    });
    for (let i = 0; i < 50; i++) {
      const run = autoDraft(fx, `D06-${i}`, 'classic', undefined, (r) => expect(r.currentOffer!.candidates.length).toBeGreaterThan(0));
      expect(run.picks).toHaveLength(5);
    }
  });
});

describe('D07 catalogo senza quintetto fattibile', () => {
  it('la validazione fallisce con un errore chiaro', () => {
    const raw = rawCopy();
    for (const h of raw.heroes.heroes) {
      h.roleAffinity.support = 10;
      // Gli eroi solo-supporto restano validi singolarmente (altrimenti l'errore sarebbe un altro).
      if (Object.values(h.roleAffinity).every((v) => v < 50)) h.roleAffinity.strategist = 50;
    }
    const res = validateCatalog(raw, DEFAULT_RULESET);
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => /quintetto/.test(e.message))).toBe(true);
  });
});

describe('D09 indice di fattibilità', () => {
  it('dà sempre la stessa risposta del matching per cammini aumentanti', () => {
    const rng = streamFor('d09', 'fattibilita');
    const ids = [...new Set(data.heroes.map((h) => h.characterId))];
    const draftable = (h: { id: string }) => getDerived(data, h.id).draftable;
    let infeasible = 0;
    for (let t = 0; t < 400; t++) {
      // Metà dei casi lascia al massimo 12 identità libere: così compaiono spesso anche stati impossibili.
      const left = t % 2 ? 1 + rng.int(12) : 1 + rng.int(ids.length);
      const used = new Set(rng.shuffle(ids).slice(0, ids.length - left));
      const free = rng.shuffle(ROLES).slice(0, 1 + rng.int(5)) as Role[];
      const without = rng.pick(ids);
      const index = new RosterFeasibility(data, used, draftable);
      const expected = canCompleteRoster(free, new Set(used).add(without), data, draftable);
      expect(index.canComplete(free, without)).toBe(expected);
      expect(index.canComplete(free)).toBe(canCompleteRoster(free, used, data, draftable));
      if (!expected) infeasible++;
    }
    expect(infeasible).toBeGreaterThan(40);
  });
});

describe('D08 filtro ruolo', () => {
  it("con la condizione Ruolo non si può assegnare l'eroe a un altro ruolo", () => {
    const hero = data.heroes.find((h) => getDerived(data, h.id).eligibleRoles.length >= 2 && getDerived(data, h.id).draftable)!;
    const [required, other] = getDerived(data, hero.id).eligibleRoles;
    const run = manualRun({ currentOffer: { round: 1, strategyId: 'test', conditions: [{ dimension: 'role', value: required }], candidates: [hero.id], eligibleIdentities: 1, fallback: false, rerollIndex: 0 } });
    expect(getValidRoles(run, hero.id, data)).toEqual([required]);
    expect(explainRoles(run, hero.id, data).find((e) => e.role === other)!.status).toBe('condition');
    expect(() => commitPick(run, hero.id, other, data)).toThrow(DomainError);
    expect(commitPick(run, hero.id, required, data).picks[0].role).toBe(required);
  });

  it('le offerte reali con condizione Ruolo propongono solo eroi idonei a quel ruolo', () => {
    let seen = 0;
    for (let i = 0; i < 300 && seen < 10; i++) {
      const run = createRun({ runId: 'r', seed: `ROLE-${i}`, modeId: 'classic' }, data);
      const rc = run.currentOffer!.conditions.find((c) => c.dimension === 'role');
      if (!rc) continue;
      seen++;
      for (const id of run.currentOffer!.candidates) expect(getValidRoles(run, id, data)).toEqual([rc.value]);
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('Reroll e capitano', () => {
  it('un solo reroll per partita, deterministico, offerta diversa', () => {
    const run = createRun({ runId: 'r', seed: 'REROLL', modeId: 'classic' }, data);
    expect(canReroll(run, data)).toBe(true);
    const r1 = rerollOffer(run, data);
    expect(r1.rerollsUsed).toBe(1);
    expect(r1.currentOffer).not.toEqual(run.currentOffer);
    expect(rerollOffer(run, data)).toEqual(r1);
    expect(canReroll(r1, data)).toBe(false);
    expect(() => rerollOffer(r1, data)).toThrow(DomainError);
  });

  it('il capitano può essere solo un membro della squadra, a draft concluso', () => {
    const run = autoDraft(data, 'CAPTAIN');
    const other = run.picks[1].heroId;
    expect(setCaptain(run, other).captainId).toBe(other);
    expect(() => setCaptain(run, 'non-esiste')).toThrow(DomainError);
    expect(() => setCaptain(createRun({ runId: 'r', seed: 'X', modeId: 'classic' }, data), other)).toThrow(DomainError);
  });

  it('commitPick dopo la fine del draft viene rifiutato', () => {
    const run = autoDraft(data, 'DONE');
    expect(() => commitPick(run, run.picks[0].heroId, run.picks[0].role, data)).toThrow(DomainError);
  });
});
