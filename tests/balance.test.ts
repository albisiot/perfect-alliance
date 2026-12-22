/**
 * Forbice dei risultati (D-081): chi ragiona deve vincere molte più missioni di chi sceglie a caso, e le squadre
 * devono dare risultati molto diversi fra loro. Campione piccolo e soglie larghe: serve ad accorgersi se una modifica a
 * regole, eroi o missioni richiude la forbice. Soglie a metà fra le regole 0.4.0 (distanza 5,5; forbice 21 a caso e 20
 * ragionando) e le 0.5.0 (13,2; 42 e 30). Le misure vere sono in docs/BALANCE_REPORT.md (`npm run balance`).
 */
import { describe, expect, it } from 'vitest';
import { getHero } from '../src/domain/catalog.ts';
import { getValidRoles } from '../src/domain/draft.ts';
import { runMissions } from '../src/domain/missions.ts';
import { baseScore, buildTeam, missionProbabilities, primaryFactor, roleFit } from '../src/domain/simulation.ts';
import type { Role } from '../src/domain/types.ts';
import { autoDraft, realData, type PickPolicy } from './helpers.ts';

const data = realData();
const DRAFTS = 60;

/** Un ragionamento semplice: l'eroe e il ruolo che rendono di più nelle missioni della partita, senza guardare le sinergie. */
const reasoned: PickPolicy = (run) => {
  const missions = runMissions(run.seed, data).filter((_, i) => i % 5 === 0);
  let best: { heroId: string; role: Role; value: number } | null = null;
  for (const heroId of run.currentOffer!.candidates) {
    const hero = getHero(data, heroId);
    for (const role of getValidRoles(run, heroId, data)) {
      const value = missions.reduce((s, m) => s + baseScore(hero, m, data.ruleset) * primaryFactor(role, m, data.ruleset), 0) * roleFit(hero, role, data.ruleset);
      if (!best || value > best.value) best = { heroId, role, value };
    }
  }
  return best!;
};

function expectedWins(policy?: PickPolicy): number[] {
  return Array.from({ length: DRAFTS }, (_, i) => {
    const run = autoDraft(data, `FORBICE-${i}`, 'classic', policy);
    return missionProbabilities(buildTeam(run.picks, data), run.captainId, data, runMissions(run.seed, data)).reduce((s, p) => s + p, 0);
  }).sort((a, b) => a - b);
}
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const spread = (v: number[]) => v[Math.floor(v.length * 0.95)] - v[Math.floor(v.length * 0.05)];

describe('Forbice dei risultati (D-081)', () => {
  const random = expectedWins();
  const smart = expectedWins(reasoned);

  it('chi ragiona vince molte più missioni di chi sceglie a caso', () => {
    expect(mean(random)).toBeGreaterThan(50);
    expect(mean(random)).toBeLessThan(70);
    expect(mean(smart) - mean(random)).toBeGreaterThan(9);
  });

  it('le squadre danno risultati molto diversi fra loro', () => {
    expect(spread(random)).toBeGreaterThan(30);
    expect(spread(smart)).toBeGreaterThan(25);
  });
});
