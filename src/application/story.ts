/**
 * Racconto della simulazione (D-100): quali missioni meritano una pausa e perché. Non decide niente: legge il risultato
 * già calcolato e si chiede, con lo stesso tiro, che cosa sarebbe successo senza un'abilità, una mossa o un eroe.
 */
import { missionMarginals, type RunResult } from '../domain/analytics';
import { getHero, type GameData } from '../domain/catalog';
import { buildTeam, chanceFor, clamp, resolveOutcome } from '../domain/simulation';
import { duoDelta, presentDuos, type TeamMember } from '../domain/synergies';
import type { MissionResult } from '../domain/types';

/** Che cosa ha fatto vincere una missione che altrimenti, con lo stesso tiro, era persa. */
export type Decider = {
  kind: 'special' | 'duo' | 'hero';
  heroIds: string[];
  /** Nome dell'abilità, della mossa o dell'eroe. */
  name: string;
  /** Probabilità che la missione avrebbe avuto senza. */
  without: number;
};

/** `upset`: vinta con poche probabilità. `miss`: persa quando sembrava fatta. */
export type StopKind = 'boss' | 'special' | 'duo' | 'hero' | 'upset' | 'miss';

export type Stop = {
  /** Posto della missione nella partita. */
  index: number;
  kind: StopKind;
  decider: Decider | null;
  /** Eroi in primo piano; nessuno se un superboss ha vinto. */
  heroIds: string[];
};

export type RunStory = {
  /** In ordine di gioco: al massimo `MAX_MOMENTS` fra le missioni normali, poi tutti i superboss. */
  stops: Stop[];
  /** Per ogni eroe, quanto vale in ciascuna missione; la media è quella che sceglie l'MVP. */
  marginals: Record<string, number[]>;
};

export const MAX_MOMENTS = 3;
/** Sotto questa probabilità una vittoria è un colpaccio; sopra il suo opposto una sconfitta è una beffa. */
export const LONG_SHOT = 0.35;

/** L'elemento con il punteggio più alto; a parità l'ultimo, cioè la missione più difficile. */
function best<T>(items: T[], score: (item: T) => number): T | undefined {
  let top: T | undefined;
  for (const item of items) if (top === undefined || score(item) >= score(top)) top = item;
  return top;
}

export function runStory(result: Pick<RunResult, 'roster' | 'captainId' | 'missions'>, data: GameData): RunStory {
  const { roster, captainId, missions } = result;
  const members = buildTeam(roster, data).flatMap((s): TeamMember[] => (s.member ? [s.member] : []));
  const marginals = missionMarginals(roster, captainId, data, missions.map((m) => data.missionsById.get(m.missionId)!), missions.map((m) => m.probability));
  const duos = presentDuos(data, members).filter((d) => d.active);
  const movePoints = duoDelta(data, 'duoMove');
  const cap = data.ruleset.synergyCap;

  /** Solo se senza `without` la missione era persa. */
  const decisive = (m: MissionResult, d: Decider): Decider | null => (m.success && !resolveOutcome(m.roll, d.without) ? d : null);

  const bySpecial = (m: MissionResult): Decider | null => {
    const { heroId, value } = m.breakdown.special;
    if (!heroId) return null;
    return decisive(m, { kind: 'special', heroIds: [heroId], name: getHero(data, heroId).specialName, without: chanceFor(m.breakdown.rawTotal - value, m.difficulty, data.ruleset) });
  };

  const byDuo = (m: MissionResult): Decider | null => {
    const pair = duos.find((d) => d.duo.missionTypes.includes(m.type));
    if (!pair) return null;
    const { raw, value } = m.breakdown.synergy;
    const without = chanceFor(m.breakdown.rawTotal - value + clamp(raw - movePoints, cap.min, cap.max), m.difficulty, data.ruleset);
    return decisive(m, { kind: 'duo', heroIds: [pair.a.hero.id, pair.b.hero.id], name: pair.duo.move, without });
  };

  /** L'eroe che pesa di più in una missione. */
  const lead = (i: number, among = members.map((x) => x.hero.id)) => among.reduce((a, b) => (marginals[b][i] > marginals[a][i] ? b : a));
  const byHero = (i: number, heroId = lead(i)): Decider | null =>
    decisive(missions[i], { kind: 'hero', heroIds: [heroId], name: getHero(data, heroId).name, without: missions[i].probability - marginals[heroId][i] });

  const all = missions.map((_, i) => i);
  const normal = all.filter((i) => missions[i].type !== 'superboss');
  const gap = (s: Stop) => missions[s.index].probability - s.decider!.without;
  const stopsBy = (kind: 'special' | 'duo' | 'hero', find: (i: number) => Decider | null): Stop[] =>
    normal.flatMap((index) => {
      const decider = find(index);
      return decider ? [{ index, kind, decider, heroIds: decider.heroIds }] : [];
    });

  const special = best(stopsBy('special', (i) => bySpecial(missions[i])), gap);
  const duo = best(stopsBy('duo', (i) => byDuo(missions[i])), gap);
  // Un eroe diverso da quello dell'abilità, così in scena vanno persone diverse.
  const others = members.map((x) => x.hero.id).filter((id) => id !== special?.heroIds[0]);
  const hero = best(others.length ? stopsBy('hero', (i) => byHero(i, lead(i, others))) : [], gap);
  const odds = (i: number) => (missions[i].success ? 1 - missions[i].probability : missions[i].probability);
  const surprises = normal
    .filter((i) => odds(i) > 1 - LONG_SHOT)
    .sort((a, b) => odds(b) - odds(a) || b - a)
    .map((index): Stop => ({ index, kind: missions[index].success ? 'upset' : 'miss', decider: null, heroIds: [lead(index)] }));

  // Prima ciò che dipende dalle scelte di chi gioca, poi la fortuna; mai due volte la stessa missione.
  const moments: Stop[] = [];
  for (const s of [special, duo, surprises[0], hero, ...surprises.slice(1)]) {
    if (s && moments.length < MAX_MOMENTS && !moments.some((x) => x.index === s.index)) moments.push(s);
  }

  const bosses = all
    .filter((i) => missions[i].type === 'superboss')
    .map((index): Stop => {
      const decider = bySpecial(missions[index]) ?? byDuo(missions[index]) ?? byHero(index);
      return { index, kind: 'boss', decider, heroIds: decider?.heroIds ?? (missions[index].success ? members.map((x) => x.hero.id) : []) };
    });
  return { stops: [...moments, ...bosses].sort((a, b) => a.index - b.index), marginals };
}
