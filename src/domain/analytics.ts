/**
 * Analisi del risultato (sezione 7.7): record, successi attesi, probabilità del 100-0,
 * MVP per contributo marginale, debolezza principale, rating.
 */
import type { GameData } from './catalog';
import { ENGINE_VERSION, type RatingBand } from './config';
import { runMissions } from './missions';
import { buildTeam, missionProbabilities, simulateMissions, type TeamSlot } from './simulation';
import { MISSION_TYPES, type Mission, type MissionResult, type MissionType, type RosterSlot } from './types';

export type CategoryStats = { type: MissionType; count: number; wins: number; expected: number; avgProbability: number };

export type RunAnalysis = {
  wins: number;
  losses: number;
  expectedWins: number;
  /** log naturale della probabilità teorica di 100-0 (stabile numericamente). */
  logPerfectRun: number;
  perfectRunProbability: number;
  rating: RatingBand['grade'];
  byCategory: CategoryStats[];
  weakestCategory: MissionType;
  perfectMissions: number;
  /** Differenza media di probabilità tra squadra completa e squadra senza l'eroe. */
  marginal: Record<string, number>;
  mvpId: string;
  averageContribution: Record<string, number>;
};

export type RunResult = {
  runId: string;
  seed: string;
  modeId: string;
  dataVersion: string;
  rulesetVersion: string;
  engineVersion: string;
  roster: RosterSlot[];
  captainId: string;
  missions: MissionResult[];
  analysis: RunAnalysis;
};

export function ratingFor(expectedWins: number, bands: RatingBand[]): RatingBand['grade'] {
  const sorted = bands.slice().sort((a, b) => b.minExpectedWins - a.minExpectedWins);
  return (sorted.find((b) => expectedWins >= b.minExpectedWins) ?? sorted[sorted.length - 1]).grade;
}

/**
 * Quanto vale ogni eroe in ciascuna missione: probabilità con lui meno probabilità con il suo posto vuoto a contributo
 * zero, con sinergie, tag e passive ricalcolati.
 */
export function missionMarginals(roster: RosterSlot[], captainId: string, data: GameData, missions: readonly Mission[], baseline?: number[]): Record<string, number[]> {
  const team = buildTeam(roster, data);
  const full = baseline ?? missionProbabilities(team, captainId, data, missions);
  const out: Record<string, number[]> = {};
  roster.forEach((slot, idx) => {
    const reduced: TeamSlot[] = team.map((s, i) => (i === idx ? { role: s.role, member: null } : s));
    // Se l'eroe rimosso era il capitano, il capitanato passa al CaptainFit più alto fra i rimasti.
    const cap = slot.heroId === captainId ? '__auto__' : captainId;
    const without = missionProbabilities(reduced, cap, data, missions);
    out[slot.heroId] = full.map((p, i) => p - without[i]);
  });
  return out;
}

/** Contributo marginale medio di ogni eroe sulle missioni della partita. */
export function marginalContributions(roster: RosterSlot[], captainId: string, data: GameData, missions: readonly Mission[], baseline?: number[]): Record<string, number> {
  const byMission = missionMarginals(roster, captainId, data, missions, baseline);
  return Object.fromEntries(Object.entries(byMission).map(([id, values]) => [id, values.reduce((s, v) => s + v, 0) / values.length]));
}

export function analyzeMissions(results: MissionResult[], roster: RosterSlot[], captainId: string, data: GameData): RunAnalysis {
  const wins = results.filter((r) => r.success).length;
  const expectedWins = results.reduce((s, r) => s + r.probability, 0);
  const logPerfectRun = results.reduce((s, r) => s + Math.log(r.probability), 0);

  const byCategory: CategoryStats[] = MISSION_TYPES.map((type) => {
    const rs = results.filter((r) => r.type === type);
    const expected = rs.reduce((s, r) => s + r.probability, 0);
    return { type, count: rs.length, wins: rs.filter((r) => r.success).length, expected, avgProbability: rs.length ? expected / rs.length : 1 };
  }).filter((c) => c.count > 0);
  let weakest = byCategory[0];
  for (const c of byCategory) if (c.avgProbability < weakest.avgProbability) weakest = c;

  const marginal = marginalContributions(
    roster,
    captainId,
    data,
    results.map((r) => data.missionsById.get(r.missionId)!),
    results.map((r) => r.probability),
  );
  let mvpId = roster[0].heroId;
  for (const s of roster) {
    const v = marginal[s.heroId];
    const best = marginal[mvpId];
    if (v > best || (v === best && s.heroId < mvpId)) mvpId = s.heroId;
  }

  const averageContribution: Record<string, number> = {};
  for (const s of roster) averageContribution[s.heroId] = results.reduce((acc, r) => acc + (r.contributions[s.heroId] ?? 0), 0) / results.length;

  return {
    wins,
    losses: results.length - wins,
    expectedWins,
    logPerfectRun,
    perfectRunProbability: Math.exp(logPerfectRun),
    rating: ratingFor(expectedWins, data.ruleset.rating),
    byCategory,
    weakestCategory: weakest.type,
    perfectMissions: results.filter((r) => r.success && r.probability >= data.ruleset.perfectMissionThreshold).length,
    marginal,
    mvpId,
    averageContribution,
  };
}

export type SimulateRunInput = { runId: string; seed: string; modeId: string; roster: RosterSlot[]; captainId: string };

/** Simula le missioni della partita (pescate con il seed, D-077) e analizza il risultato in un'unica operazione sincrona e pura. */
export function simulateRun(input: SimulateRunInput, data: GameData): RunResult {
  const missions = simulateMissions(input.roster, input.captainId, input.seed, data, runMissions(input.seed, data));
  return {
    runId: input.runId,
    seed: input.seed,
    modeId: input.modeId,
    dataVersion: data.dataVersion,
    rulesetVersion: data.ruleset.version,
    engineVersion: ENGINE_VERSION,
    roster: input.roster,
    captainId: input.captainId,
    missions,
    analysis: analyzeMissions(missions, input.roster, input.captainId, data),
  };
}
