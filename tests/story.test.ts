/** Racconto della simulazione (D-100): i momenti scelti sono veri, vari e nell'ordine giusto; il ritmo segue i tocchi. */
import { describe, expect, it } from 'vitest';
import { LONG_SHOT, MAX_MOMENTS, runStory } from '../src/application/story.ts';
import { simulateRun, type RunResult } from '../src/domain/analytics.ts';
import type { GameData } from '../src/domain/catalog.ts';
import { buildTeam, missionProbabilities, simulateMissions } from '../src/domain/simulation.ts';
import { SIGIL_IDS } from '../src/ui/components/BossSigil.tsx';
import { beatsFor, duration, frameAt, nextBreak } from '../src/ui/playback.ts';
import { assignSpecials, autoDraft, realData } from './helpers.ts';

const data = realData();

function play(seed: string): RunResult {
  const run = assignSpecials(autoDraft(data, seed));
  return simulateRun({ runId: seed, seed, modeId: 'classic', roster: run.picks, captainId: run.captainId! }, data);
}

const games = Array.from({ length: 40 }, (_, i) => play(`STORY-${i}`));
const stories = games.map((result) => ({ result, ...runStory(result, data) }));
const every = stories.flatMap(({ result, stops }) => stops.map((stop) => ({ result, stop, mission: result.missions[stop.index] })));

describe('momenti della partita', () => {
  it('pochi, in ordine, mai due volte la stessa missione, e alla fine tutti i superboss', () => {
    for (const { result, stops } of stories) {
      const at = stops.map((s) => s.index);
      expect(at).toEqual([...new Set(at)].sort((a, b) => a - b));
      expect(stops.filter((s) => s.kind !== 'boss').length).toBeLessThanOrEqual(MAX_MOMENTS);
      const bosses = result.missions.flatMap((m, i) => (m.type === 'superboss' ? [i] : []));
      expect(stops.filter((s) => s.kind === 'boss').map((s) => s.index)).toEqual(bosses);
      expect(at.slice(-bosses.length)).toEqual(bosses);
    }
  });

  it('ogni partita ha almeno un momento, e fra le partite se ne vedono di tutti i tipi', () => {
    for (const { stops } of stories) expect(stops.some((s) => s.kind !== 'boss')).toBe(true);
    expect(new Set(every.map((x) => x.stop.kind))).toEqual(new Set(['boss', 'special', 'duo', 'hero', 'upset', 'miss']));
  });

  it('«senza X era persa» è vero anche rigiocando la partita senza X', () => {
    const without = (d: GameData, roster: RunResult['roster'], r: RunResult, i: number) => simulateMissions(roster, r.captainId, r.seed, d)[i];
    const noMoves: GameData = { ...data, synergies: { ...data.synergies, rules: data.synergies.rules.filter((r) => r.type !== 'duoMove') } };
    const seen = { special: 0, duo: 0, hero: 0 };
    for (const { result, stop, mission } of every) {
      const d = stop.decider;
      if (!d) continue;
      seen[d.kind]++;
      expect(mission.success).toBe(true);
      if (d.kind === 'hero') {
        const team = buildTeam(result.roster, data).map((s) => (s.member!.hero.id === d.heroIds[0] ? { role: s.role, member: null } : s));
        const captain = result.captainId === d.heroIds[0] ? '__auto__' : result.captainId;
        const missions = result.missions.map((m) => data.missionsById.get(m.missionId)!);
        expect(missionProbabilities(team, captain, data, missions)[stop.index]).toBeCloseTo(d.without, 10);
        expect(mission.roll).toBeGreaterThanOrEqual(d.without);
        continue;
      }
      const again = d.kind === 'special' ? without(data, result.roster.map((s) => (s.heroId === d.heroIds[0] ? { ...s, special: undefined } : s)), result, stop.index) : without(noMoves, result.roster, result, stop.index);
      expect(again.probability).toBeCloseTo(d.without, 10);
      expect(again.success).toBe(false);
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
  });

  it('colpacci e beffe sono davvero improbabili', () => {
    for (const { stop, mission } of every) {
      if (stop.kind === 'upset') expect([mission.success, mission.probability < LONG_SHOT]).toEqual([true, true]);
      if (stop.kind === 'miss') expect([mission.success, mission.probability > 1 - LONG_SHOT]).toEqual([false, true]);
    }
  });

  it('la gara fra gli eroi finisce con i numeri e l’MVP dei risultati', () => {
    for (const { result, marginals } of stories) {
      const mean = Object.fromEntries(Object.entries(marginals).map(([id, v]) => [id, v.reduce((s, x) => s + x, 0) / v.length]));
      expect(mean).toEqual(result.analysis.marginal);
      expect(mean[result.analysis.mvpId]).toBe(Math.max(...Object.values(mean)));
    }
  });

  it('ogni superboss dell’archivio ha il suo emblema', () => {
    expect([...SIGIL_IDS].sort()).toEqual(data.missions.filter((m) => m.type === 'superboss').map((m) => m.id).sort());
  });
});

describe('ritmo della simulazione', () => {
  const { result, stops } = stories[0];
  const beats = beatsFor(stops, result.missions);
  const total = duration(beats);

  it('dura meno di 30 secondi, le missioni si scoprono in ordine e alla fine ci sono tutte', () => {
    for (const s of stories) expect(duration(beatsFor(s.stops, s.result.missions))).toBeLessThan(30_000);
    let shown = 0;
    for (let t = 0; t < total; t += 40) {
      const f = frameAt(beats, t);
      expect(f.done).toBe(false);
      expect(f.shown).toBeGreaterThanOrEqual(shown);
      // L'esito di una pausa non si vede prima che la lancetta si fermi.
      if (f.stop) expect(f.shown).toBe(f.stop.index + (f.revealed ? 1 : 0));
      shown = f.shown;
    }
    expect(frameAt(beats, total)).toMatchObject({ shown: result.missions.length, done: true, stop: null });
  });

  it('un tocco va alla tappa dopo: attesa, esito, pausa successiva, fine', () => {
    const seen: string[] = [];
    let t = 0;
    for (let i = 0; i < 50 && !frameAt(beats, t).done; i++) {
      t = nextBreak(beats, t);
      const f = frameAt(beats, t);
      seen.push(f.done ? 'fine' : `${f.stop!.index}${f.revealed ? ' esito' : ''}`);
    }
    expect(seen).toEqual([...stops.flatMap((s) => [`${s.index}`, `${s.index} esito`]), 'fine']);
  });

  it('con le animazioni ridotte si passa da un esito al successivo', () => {
    const seen: (number | 'fine')[] = [];
    let t = 0;
    for (let i = 0; i < 50 && !frameAt(beats, t).done; i++) {
      t = nextBreak(beats, t, true);
      const f = frameAt(beats, t);
      if (!f.done) expect(f.revealed).toBe(true);
      seen.push(f.done ? 'fine' : f.stop!.index);
    }
    expect(seen).toEqual([...stops.map((s) => s.index), 'fine']);
  });
});
