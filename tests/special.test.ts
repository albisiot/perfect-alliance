/** Abilità speciali (D-087): una categoria per eroe, solo nelle missioni più dure, tanto più utili quanto più l'eroe è adatto. */
import { describe, expect, it } from 'vitest';
import { heroSpecial, specialBoard, specialReports } from '../src/application/selectors.ts';
import { simulateRun } from '../src/domain/analytics.ts';
import { DomainError } from '../src/domain/catalog.ts';
import { markSimulated, setSpecial, specialsReady, type RunState } from '../src/domain/draft.ts';
import { runMissions } from '../src/domain/missions.ts';
import { breakdownModifiers, buildTeam, calculateMissionScore, finalScore, missionProbabilities, resolveOutcome, specialDelta, specialMissions, successProbability } from '../src/domain/simulation.ts';
import { MISSION_TYPES, type MissionType } from '../src/domain/types.ts';
import { assignSpecials, autoDraft, realData } from './helpers.ts';

const data = realData();
const rs = data.ruleset;
const specialOf = (run: RunState, heroId: string) => run.picks.find((p) => p.heroId === heroId)!.special;

describe('assegnazione', () => {
  const run = autoDraft(data, 'ABILITA');
  const [a, b] = run.picks.map((p) => p.heroId);

  it('ogni categoria ne accetta una sola: scegliendo quella di un compagno i due si scambiano', () => {
    let r = setSpecial(run, a, 'combat');
    r = setSpecial(r, b, 'magic');
    r = setSpecial(r, a, 'magic');
    expect([specialOf(r, a), specialOf(r, b)]).toEqual(['magic', 'combat']);
    // Chi non ne aveva una la prende e il compagno resta senza.
    const c = run.picks[2].heroId;
    r = setSpecial(r, c, 'magic');
    expect([specialOf(r, a), specialOf(r, c)]).toEqual([undefined, 'magic']);
    // Lo stato di partenza non cambia.
    expect(run.picks.every((p) => p.special === undefined)).toBe(true);
  });

  it('solo dopo il draft, solo eroi della squadra, e senza tutte e cinque non si simula', () => {
    expect(() => setSpecial({ ...run, phase: 'draft' }, a, 'combat')).toThrow(DomainError);
    expect(() => setSpecial({ ...run, phase: 'simulated' }, a, 'combat')).toThrow(DomainError);
    expect(() => setSpecial(run, 'non-esiste', 'combat')).toThrow(DomainError);
    expect(() => markSimulated(setSpecial(run, a, 'combat'))).toThrow(DomainError);
    const ready = assignSpecials(run);
    expect(specialsReady(ready)).toBe(true);
    expect(markSimulated(ready).phase).toBe('simulated');
  });
});

describe('effetto sulle missioni', () => {
  const run = assignSpecials(autoDraft(data, 'EFFETTO'));
  const missions = runMissions(run.seed, data);
  const targets = specialMissions(missions, rs);
  const team = buildTeam(run.picks, data);

  it('valgono le missioni più difficili della partita in ogni categoria', () => {
    for (const type of MISSION_TYPES) {
      const own = missions.filter((m) => m.type === type);
      const chosen = own.filter((m) => targets.has(m.id));
      expect(chosen).toHaveLength(Math.min(rs.special.missions, own.length));
      const easiest = Math.min(...chosen.map((m) => m.difficulty));
      expect(own.filter((m) => !targets.has(m.id)).every((m) => m.difficulty <= easiest)).toBe(true);
    }
    // L'ordine in cui arrivano le missioni non conta.
    expect([...specialMissions([...missions].reverse(), rs)].sort()).toEqual([...targets].sort());
  });

  it('i punti vanno da 0 al massimo e un eroe poco adatto non aggiunge niente', () => {
    const { pivot, factor, max } = rs.special;
    expect(specialDelta(pivot - 20, rs)).toBe(0);
    expect(specialDelta(pivot, rs)).toBe(0);
    expect(specialDelta(pivot + 10, rs)).toBeCloseTo(10 * factor, 10);
    expect(specialDelta(1000, rs)).toBe(max);
  });

  it('cambia solo le missioni scelte, nella categoria di chi la usa, ed è spiegata nei modificatori', () => {
    const result = simulateRun({ runId: 'x', seed: run.seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
    for (const [i, m] of missions.entries()) {
      const { breakdown, modifiers } = result.missions.find((r) => r.missionId === m.id)!;
      const plain = calculateMissionScore(team, run.captainId, m, data);
      const user = run.picks.find((p) => p.special === m.type);
      if (!targets.has(m.id) || !user) {
        expect(breakdown).toEqual(plain);
        continue;
      }
      const value = specialDelta(plain.contributions.find((c) => c.heroId === user.heroId)!.value, rs);
      expect(breakdown.special).toEqual({ heroId: user.heroId, value });
      expect(breakdown.total).toBeCloseTo(finalScore(plain.rawTotal + value, rs), 10);
      expect(missionProbabilities(team, run.captainId, data, missions)[i]).toBe(result.missions.find((r) => r.missionId === m.id)!.probability);
      expect(modifiers.find((x) => x.id === `special:${user.heroId}`)).toMatchObject({ delta: value, label: expect.stringContaining(data.heroesById.get(user.heroId)!.specialName) });
      expect(breakdown.core + breakdownModifiers(breakdown, data).reduce((s, x) => s + x.delta, 0)).toBeCloseTo(breakdown.total, 9);
    }
  });

  it('senza abilità assegnate, o senza l’eroe che la usa, il punteggio è quello di sempre', () => {
    const m = missions.find((x) => x.type === 'combat' && targets.has(x.id))!;
    const none = buildTeam(run.picks.map(({ heroId, role }) => ({ heroId, role })), data);
    expect(calculateMissionScore(none, run.captainId, m, data, true).special).toEqual({ heroId: null, value: 0 });
    const gone = team.map((s) => (s.special === 'combat' ? { ...s, member: null } : s));
    expect(calculateMissionScore(gone, run.captainId, m, data, true).special).toEqual({ heroId: null, value: 0 });
  });
});

describe('aiuti per il giocatore', () => {
  it('il tabellone copre tutte le categorie e le tacche seguono i punti medi', () => {
    const run = autoDraft(data, 'TABELLONE');
    const missions = runMissions(run.seed, data);
    const targets = specialMissions(missions, rs);
    const team = buildTeam(run.picks, data);
    const board = specialBoard(run.picks, run.captainId, missions, data);
    expect(board.map((c) => c.type)).toEqual([...MISSION_TYPES]);
    for (const { type, levels, outlook } of board) {
      const own = missions.filter((m) => m.type === type && targets.has(m.id)).map((m) => ({ m, b: calculateMissionScore(team, run.captainId, m, data) }));
      const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
      const chance = mean(own.map(({ m, b }) => successProbability(b.total, m.difficulty, rs)));
      expect(outlook).toBe(chance < 0.25 ? 'lost' : chance < 0.8 ? 'open' : 'won');
      for (const [k, { heroId }] of run.picks.entries()) {
        const points = mean(own.map(({ b }) => specialDelta(b.contributions[k].value, rs)));
        expect(levels[heroId]).toBe(points < 1 ? 0 : points < 4 ? 1 : points < 8 ? 2 : 3);
      }
    }
  });

  it('ogni eroe del catalogo ha almeno una categoria in cui la sua abilità è buona', () => {
    const missions = runMissions('CATALOGO', data);
    for (const h of data.heroes) {
      const list = heroSpecial(h.id, data.derived.get(h.id)!.eligibleRoles, missions, data);
      expect(list[0]?.level, h.id).toBeGreaterThanOrEqual(2);
      expect(list.map((x) => x.level)).toEqual(list.map((x) => x.level).sort((x, y) => y - x));
    }
  });

  it('il resoconto conta le missioni usate, vinte e vinte solo grazie all’abilità', () => {
    const run = assignSpecials(autoDraft(data, 'RESOCONTO'));
    const input = { runId: 'x', seed: run.seed, modeId: 'classic', captainId: run.captainId! };
    const result = simulateRun({ ...input, roster: run.picks }, data);
    // La stessa partita senza abilità: stessi tiri, quindi le vittorie in più sono quelle «grazie a lei».
    const without = simulateRun({ ...input, roster: run.picks.map(({ heroId, role }) => ({ heroId, role })) }, data);
    const reports = specialReports(result, data);
    expect(reports.map((r) => [r.heroId, r.type])).toEqual(run.picks.map((p) => [p.heroId, p.special as MissionType]));
    expect(reports.every((r) => r.used === rs.special.missions && r.saved <= r.wins && r.wins <= r.used)).toBe(true);
    expect(reports.reduce((s, r) => s + r.saved, 0)).toBe(result.analysis.wins - without.analysis.wins);
    expect(result.missions.every((m) => m.success === resolveOutcome(m.roll, m.probability))).toBe(true);
    // Partite salvate senza abilità: nessun resoconto.
    expect(specialReports(without, data)).toEqual([]);
  });
});
