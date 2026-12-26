import { describe, expect, it } from 'vitest';
import { analyzeMissions, marginalContributions, simulateRun } from '../src/domain/analytics.ts';
import { captainFitOf, getDerived, getHero } from '../src/domain/catalog.ts';
import { defaultCaptain } from '../src/domain/draft.ts';
import {
  breakdownModifiers,
  buildTeam,
  calculateMissionScore,
  coverageScore,
  coreScore,
  finalScore,
  missionProbabilities,
  missionRoll,
  resolveOutcome,
  simulateMission,
  successProbability,
  type TeamSlot,
} from '../src/domain/simulation.ts';
import { evaluatePassives } from '../src/domain/synergies.ts';
import { MISSION_TYPES, ROLES, STAT_KEYS, type HeroVariant, type Mission, type Role } from '../src/domain/types.ts';
import { withRuleset } from '../src/domain/config.ts';
import { runMissions } from '../src/domain/missions.ts';
import { autoDraft, EMPTY_SYNERGIES, fixtureData, makeHero, makeMission, perfectPower, realData, teamOf } from './helpers.ts';

const data = realData();
const rs = data.ruleset;
/**
 * Parametri di riferimento dell'esempio 7.6 della specifica (indipendenti dalla calibrazione corrente):
 * probabilità della specifica e punteggio senza specializzazione né distacco, con il ruolo come nella specifica (D-077, D-081).
 */
const SPEC = withRuleset({
  probability: { advantageBias: 12, temperature: 5 },
  specialization: { factor: 1 },
  amplification: { factor: 1 },
  roleFit: { base: 0.85, affinityWeight: 0.15 },
  primaryFactor: { secondary: 0.9 },
});

describe('S01 esempio numerico della sezione 7.6', () => {
  const pp = perfectPower(data);
  const mission = makeMission({ id: 'ex', type: 'superboss', difficulty: 85, statWeights: { FOR: 1 }, utilityWeights: { [pp.utilityKey]: 1 }, requiredPowerTags: [pp.tag] });
  const values = [88, 80, 72, 64, 55];
  const heroes = values.map((v, i) =>
    makeHero({
      id: `h${i}`,
      baseStat: 0,
      stats: i === 0 ? { FOR: v, INT: 80, VOL: 80, COM: 80 } : { FOR: v },
      baseAffinity: 100,
      powers: i === 1 ? [{ powerId: pp.powerId, mastery: 100 }] : [],
      passive: i === 2 ? { id: 'p', name: 'P', description: '', missionTypes: ['superboss'], scoreDelta: 4 } : undefined,
    }),
  );
  const fx = fixtureData({
    heroes,
    missions: [mission],
    synergies: { ...EMPTY_SYNERGIES, rules: [{ id: 'syn', type: 'distinctPowerFamilies', label: 'Sinergia di prova', min: 0, delta: 3 }] },
    ruleset: SPEC,
  });
  const team = buildTeam(heroes.map((h, i) => ({ heroId: h.id, role: ROLES[i] })), fx);
  const b = calculateMissionScore(team, 'h0', fx.missions[0], fx);

  it('Core 77.03, Coverage +5, Captain +2, Synergy +3, Passives +4, TeamScore 91.03, p ≈ 97.36%', () => {
    expect(b.core).toBeCloseTo(77.03, 10);
    expect(b.coverage.value).toBeCloseTo(5, 10);
    expect(b.captain.value).toBeCloseTo(2, 10);
    expect(b.synergy.value).toBe(3);
    expect(b.passives.value).toBe(4);
    expect(b.total).toBeCloseTo(91.03, 10);
    expect(successProbability(b.total, 85, SPEC)).toBeCloseTo(0.9736, 4);
  });

  it('la spiegazione è riconciliata: Core + modificatori = TeamScore', () => {
    const sum = b.core + breakdownModifiers(b, fx).reduce((s, m) => s + m.delta, 0);
    expect(sum).toBeCloseTo(b.total, 10);
  });

  it('la tabella di esempio delle probabilità è rispettata', () => {
    const table: [number, number, number][] = [
      [58, 65, 0.731],
      [60, 75, 0.354],
      [70, 70, 0.917],
      [80, 90, 0.599],
      [95, 90, 0.968],
    ];
    for (const [score, diff, p] of table) expect(successProbability(score, diff, SPEC)).toBeCloseTo(p, 3);
  });
});

/** Squadra reale di riferimento per le proprietà di monotonia. */
const refRun = autoDraft(data, 'PROPERTY-TEAM');
const refSlots = refRun.picks.map((p) => ({ hero: getHero(data, p.heroId), role: p.role }));

describe('S02 monotonia rispetto alle statistiche', () => {
  it('aumentare una statistica con peso positivo non diminuisce la probabilità', () => {
    const missions = data.missions.filter((_, i) => i % 5 === 0);
    for (const m of missions) {
      const base = calculateMissionScore(teamOf(data, refSlots), refRun.captainId, m, data).total;
      for (const k of STAT_KEYS) {
        if (!m.statWeights[k]) continue;
        for (let idx = 0; idx < refSlots.length; idx++) {
          const slots = refSlots.map((s, i) => (i === idx ? { ...s, hero: { ...s.hero, stats: { ...s.hero.stats, [k]: Math.min(99, s.hero.stats[k] + 9) } } } : s));
          const after = calculateMissionScore(teamOf(data, slots), refRun.captainId, m, data).total;
          expect(after).toBeGreaterThanOrEqual(base - 1e-12);
        }
      }
    }
  });
});

describe('S03 monotonia rispetto alla difficoltà', () => {
  it('aumentare la difficoltà non aumenta la probabilità', () => {
    for (let score = 0; score <= 100; score += 5) {
      let prev = 1;
      for (let d = 1; d <= 100; d++) {
        const p = successProbability(score, d, rs);
        expect(p).toBeLessThanOrEqual(prev);
        expect(p).toBeGreaterThanOrEqual(rs.probability.min);
        expect(p).toBeLessThanOrEqual(rs.probability.max);
        prev = p;
      }
    }
  });
});

describe('S04/S11/V06 copertura dei poteri', () => {
  const pp = perfectPower(data);
  const mission = makeMission({ id: 'cov', utilityWeights: { [pp.utilityKey]: 1 }, requiredPowerTags: [pp.tag] });
  const member = (powers: { powerId: string; mastery: number }[], stats?: Partial<HeroVariant['stats']>) => teamOf(data, [{ hero: makeHero({ id: `x${powers.length}${powers[0]?.mastery ?? 0}`, powers, stats }), role: 'tank' }])[0].member!;

  it('da nessun potere pertinente (−7) a potere pertinente con padronanza e utilità 100 (+5)', () => {
    expect(coverageScore([member([])], mission, data).value).toBe(-7);
    expect(coverageScore([member([{ powerId: pp.powerId, mastery: 100 }])], mission, data).value).toBeCloseTo(5, 10);
  });

  it('senza tag richiesti la copertura è 0', () => {
    expect(coverageScore([member([{ powerId: pp.powerId, mastery: 100 }])], { ...mission, requiredPowerTags: [] }, data).value).toBe(0);
  });

  it('S11: più padronanza non riduce la copertura; poteri ridondanti non si cumulano', () => {
    let prev = -Infinity;
    for (let mastery = 1; mastery <= 100; mastery += 11) {
      const v = coverageScore([member([{ powerId: pp.powerId, mastery }])], mission, data).value;
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    const one = coverageScore([member([{ powerId: pp.powerId, mastery: 70 }])], mission, data).value;
    const two = coverageScore([member([{ powerId: pp.powerId, mastery: 70 }]), member([{ powerId: pp.powerId, mastery: 70 }])], mission, data).value;
    expect(two).toBe(one);
  });

  it('V06: statistiche altissime senza il potere non danno copertura', () => {
    const strong = member([], Object.fromEntries(STAT_KEYS.map((k) => [k, 99])));
    expect(coverageScore([strong], mission, data).value).toBe(-7);
  });
});

describe('S05 passive condizionate', () => {
  const passive = { id: 'cond', name: 'Cond', description: '', missionTypes: ['rescue' as const], requiredMissionTags: ['fire'], requiredAllyTags: ['faction:guardians'], scoreDelta: 5 };
  const owner = makeHero({ id: 'owner', passive, factionIds: ['independent'] });
  const ally = makeHero({ id: 'ally', factionIds: ['guardians'] });
  const other = makeHero({ id: 'other', factionIds: ['vanguard'] });
  const fire = makeMission({ id: 'fire', type: 'rescue', tags: ['fire', 'civilians'] });
  const ctx = (members: HeroVariant[], mission: Mission) => ({ data, mission, members: teamOf(data, members.map((h, i) => ({ hero: h, role: ROLES[i] }))).map((s) => s.member!) });

  it('si attiva solo quando tutte le condizioni sono soddisfatte', () => {
    expect(evaluatePassives(ctx([owner, ally], fire)).map((m) => m.delta)).toEqual([5]);
    expect(evaluatePassives(ctx([owner, other], fire))).toEqual([]); // manca l'alleato
    expect(evaluatePassives(ctx([owner, ally], { ...fire, tags: ['civilians'] }))).toEqual([]); // manca il tag missione
    expect(evaluatePassives(ctx([owner, ally], { ...fire, type: 'combat' }))).toEqual([]); // tipo diverso
  });

  it("il possessore non soddisfa da solo le condizioni sugli alleati", () => {
    const selfGuardian = makeHero({ id: 'self', passive, factionIds: ['guardians'] });
    expect(evaluatePassives(ctx([selfGuardian, other], fire))).toEqual([]);
  });
});

describe('S06 limiti e riconciliazione', () => {
  it('passive oltre il limite vengono troncate e la spiegazione resta riconciliata', () => {
    const passive = { id: 'big', name: 'Big', description: '', missionTypes: ['combat' as const], scoreDelta: 8 };
    const heroes = ROLES.map((_, i) => makeHero({ id: `p${i}`, passive: { ...passive, id: `big${i}` } }));
    const fx = fixtureData({
      heroes,
      synergies: {
        ...EMPTY_SYNERGIES,
        rules: [
          { id: 's1', type: 'distinctPowerFamilies', label: 'S1', min: 0, delta: 15 },
          { id: 's2', type: 'captainFitCrowd', label: 'S2', threshold: 0, minMembers: 1, delta: 15 },
        ],
      },
    });
    const team = buildTeam(heroes.map((h, i) => ({ heroId: h.id, role: ROLES[i] })), fx);
    const b = calculateMissionScore(team, 'p0', fx.missions[0], fx);
    expect(b.passives.raw).toBe(40);
    expect(b.passives.value).toBe(rs.passiveCap.max);
    expect(b.synergy.raw).toBe(30);
    expect(b.synergy.value).toBe(rs.synergyCap.max);
    const mods = breakdownModifiers(b, fx);
    expect(mods.some((m) => m.id === 'passives:cap')).toBe(true);
    expect(mods.some((m) => m.id === 'synergy:cap')).toBe(true);
    expect(b.core + mods.reduce((s, m) => s + m.delta, 0)).toBeCloseTo(b.total, 10);
  });

  it('distacco (D-081): la distanza dal perno raddoppia, è spiegata nei modificatori e si ferma a 0 e 100', () => {
    const { pivot, factor } = rs.amplification;
    expect(factor).toBeGreaterThan(1);
    expect(finalScore(pivot, rs)).toBe(pivot);
    expect(finalScore(pivot + 10, rs)).toBe(pivot + 10 * factor);
    expect(finalScore(pivot - 10, rs)).toBe(pivot - 10 * factor);
    expect(finalScore(99, rs)).toBe(100);
    expect(finalScore(5, rs)).toBe(0);
    const run = autoDraft(data, 'DISTACCO');
    const b = calculateMissionScore(buildTeam(run.picks, data), run.captainId, data.missions[0], data);
    const item = breakdownModifiers(b, data).find((m) => m.id === 'amplification')!;
    expect(item.delta).toBeCloseTo((factor - 1) * (b.rawTotal - pivot), 10);
  });

  it('su squadre reali ogni missione è riconciliata e il TeamScore resta in 0–100', () => {
    for (let i = 0; i < 20; i++) {
      const run = autoDraft(data, `RECON-${i}`);
      const team = buildTeam(run.picks, data);
      for (const m of data.missions) {
        const b = calculateMissionScore(team, run.captainId, m, data);
        expect(b.core + breakdownModifiers(b, data).reduce((s, x) => s + x.delta, 0)).toBeCloseTo(b.total, 9);
        expect(b.total).toBeGreaterThanOrEqual(0);
        expect(b.total).toBeLessThanOrEqual(100);
        expect(b.synergy.value).toBeGreaterThanOrEqual(rs.synergyCap.min);
        expect(b.synergy.value).toBeLessThanOrEqual(rs.synergyCap.max);
      }
    }
  }, 20_000);
});

describe('S07 squadra completa in Classic', () => {
  it('esattamente 100 risultati nelle quantità previste per categoria', () => {
    const run = autoDraft(data, 'S07');
    const result = simulateRun({ runId: 'r', seed: run.seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    expect(result.missions).toHaveLength(100);
    for (const t of MISSION_TYPES) expect(result.missions.filter((m) => m.type === t).length).toBe(rs.classic.missionCounts[t]);
    expect(result.analysis.wins + result.analysis.losses).toBe(100);
    expect(result.analysis.wins).toBe(result.missions.filter((m) => m.success).length);
    expect(result.analysis.expectedWins).toBeCloseTo(result.missions.reduce((s, m) => s + m.probability, 0), 10);
    expect(Math.log(result.analysis.perfectRunProbability)).toBeCloseTo(result.analysis.logPerfectRun, 6);
  });

  it('il roll dipende solo da seed e missione, non dalla squadra', () => {
    const a = autoDraft(data, 'ROLL-SEED');
    const team1 = buildTeam(a.picks, data);
    const other = autoDraft(data, 'ALTRA-SQUADRA');
    const team2 = buildTeam(other.picks, data);
    const m = data.missions[10];
    expect(simulateMission(team1, a.captainId, m, 'X', data).roll).toBe(simulateMission(team2, other.captainId, m, 'X', data).roll);
    expect(missionRoll('X', m.id)).toBeGreaterThanOrEqual(0);
    expect(missionRoll('X', m.id)).toBeLessThan(1);
  });
});

describe('S08 regola stretta', () => {
  it('roll uguale alla probabilità è un fallimento', () => {
    expect(resolveOutcome(0.5, 0.5)).toBe(false);
    expect(resolveOutcome(0.4999999, 0.5)).toBe(true);
    expect(resolveOutcome(0.9995, 0.9995)).toBe(false);
  });
});

describe('S09 MVP per rimozione', () => {
  it('slot vuoto a contributo zero, sinergie e capitano ricalcolati', () => {
    const run = autoDraft(data, 'S09');
    const captain = run.captainId!;
    const missions = runMissions(run.seed, data);
    const marginal = marginalContributions(run.picks, captain, data, missions);
    const team = buildTeam(run.picks, data);
    const full = missionProbabilities(team, captain, data, missions);
    run.picks.forEach((slot, idx) => {
      const reduced: TeamSlot[] = team.map((s, i) => (i === idx ? { role: s.role, member: null } : s));
      // Rimuovendo il capitano, il capitanato passa al CaptainFit più alto fra i rimasti.
      const remaining = run.picks.filter((_, i) => i !== idx);
      const cap = slot.heroId === captain ? defaultCaptain(remaining, data)! : captain;
      const without = missionProbabilities(reduced, cap, data, missions);
      const expected = full.reduce((s, p, i) => s + p - without[i], 0) / full.length;
      expect(marginal[slot.heroId]).toBeCloseTo(expected, 12);
      const b = calculateMissionScore(reduced, cap, data.missions[0], data);
      expect(b.contributions[idx].value).toBe(0);
      expect(b.contributions[idx].heroId).toBeNull();
    });
    const results = simulateRun({ runId: 'r', seed: run.seed, modeId: 'classic', roster: run.picks, captainId: captain }, data);
    const best = Math.max(...Object.values(results.analysis.marginal));
    expect(results.analysis.marginal[results.analysis.mvpId]).toBe(best);
  });
});

describe('S10 specialista contro generalista', () => {
  it('nella missione specifica lo specialista a overall inferiore aiuta di più', () => {
    const pp = perfectPower(data);
    const mission = makeMission({ id: 'spec', type: 'magic', difficulty: 70, statWeights: { MAG: 0.6, PSI: 0.4 }, utilityWeights: { [pp.utilityKey]: 1 }, requiredPowerTags: [pp.tag], primaryRoles: ['specialist'] });
    const specialist = makeHero({ id: 'specialista', baseStat: 25, stats: { MAG: 95, PSI: 90 }, baseAffinity: 60, affinity: { specialist: 95 }, powers: [{ powerId: pp.powerId, mastery: 90 }] });
    const generalist = makeHero({ id: 'generalista', baseStat: 70, baseAffinity: 60, affinity: { specialist: 70 } });
    const others = (['tank', 'assault', 'strategist', 'support'] as Role[]).map((r) => ({ hero: makeHero({ id: `o-${r}`, baseStat: 60 }), role: r }));
    const fx = fixtureData({ heroes: [specialist, generalist, ...others.map((o) => o.hero)], missions: [mission] });
    expect(getDerived(fx, 'specialista').overall).toBeLessThan(getDerived(fx, 'generalista').overall);
    const withSpec = calculateMissionScore(teamOf(fx, [{ hero: specialist, role: 'specialist' }, ...others]), null, mission, fx).total;
    const withGen = calculateMissionScore(teamOf(fx, [{ hero: generalist, role: 'specialist' }, ...others]), null, mission, fx).total;
    expect(withSpec).toBeGreaterThan(withGen);
    expect(successProbability(withSpec, 70, rs)).toBeGreaterThan(successProbability(withGen, 70, rs));
  });
});

describe('S12 capitanato derivato', () => {
  it('CaptainFit dipende solo da INT/VOL/COM con i pesi configurati', () => {
    const h = makeHero({ id: 'c', baseStat: 10, stats: { INT: 90, VOL: 70, COM: 50 } });
    expect(captainFitOf(h, rs)).toBeCloseTo(0.45 * 90 + 0.35 * 70 + 0.2 * 50, 10);
    const changed = { ...h, stats: { ...h.stats, FOR: 99, MAG: 99, TEC: 99 } };
    expect(captainFitOf(changed, rs)).toBe(captainFitOf(h, rs));
  });

  it('il capitano predefinito ha il CaptainFit più alto (spareggio per ID)', () => {
    const run = autoDraft(data, 'S12');
    const fits = run.picks.map((p) => getDerived(data, p.heroId).captainFit);
    expect(getDerived(data, run.captainId!).captainFit).toBe(Math.max(...fits));
  });

  it('la scelta del capitano cambia solo il termine di capitanato', () => {
    const run = autoDraft(data, 'S12b');
    const team = buildTeam(run.picks, data);
    const m = data.missions[42];
    const a = calculateMissionScore(team, run.picks[0].heroId, m, data);
    const b = calculateMissionScore(team, run.picks[1].heroId, m, data);
    expect(a.core).toBe(b.core);
    expect(a.synergy).toEqual(b.synergy);
    expect(a.rawTotal - a.captain.value).toBeCloseTo(b.rawTotal - b.captain.value, 10);
  });
});

describe('Analisi del risultato', () => {
  it('rating, categoria più debole e missioni quasi certe coerenti', () => {
    const run = autoDraft(data, 'ANALYSIS');
    const res = simulateRun({ runId: 'r', seed: run.seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    const a = analyzeMissions(res.missions, run.picks, run.captainId!, data);
    const weakest = a.byCategory.find((c) => c.type === a.weakestCategory)!;
    for (const c of a.byCategory) expect(weakest.avgProbability).toBeLessThanOrEqual(c.avgProbability);
    expect(a.perfectMissions).toBe(res.missions.filter((m) => m.success && m.probability >= rs.perfectMissionThreshold).length);
    expect(['S', 'A', 'B', 'C', 'D']).toContain(a.rating);
  });

  it('coreScore ordina i contributi in modo decrescente', () => {
    expect(coreScore([{ heroId: 'a', value: 55 }, { heroId: 'b', value: 88 }, { heroId: 'c', value: 64 }, { heroId: 'd', value: 80 }, { heroId: 'e', value: 72 }], rs.coreWeights)).toBeCloseTo(77.03, 10);
  });
});
