/**
 * Motore matematico della simulazione (sezione 7). Funzioni pure e deterministiche.
 * Nessun arrotondamento intermedio: arrotondare solo in visualizzazione.
 */
import { getDerived, getHero, sortMissions, statValue, type GameData } from './catalog';
import { ENGINE_VERSION, type Ruleset } from './config';
import { runMissions } from './missions';
import { hashToUnit } from './rng';
import { evaluatePassives, evaluateSynergies, type TeamMember } from './synergies';
import {
  STAT_KEYS,
  UTILITY_KEYS,
  type HeroVariant,
  type Mission,
  type MissionResult,
  type MissionType,
  type Modifier,
  type PowerDefinition,
  type Role,
  type RosterSlot,
  type ScoreBreakdown,
  type SlotContribution,
} from './types';

export type TeamSlot = { role: Role; member: TeamMember | null; special?: MissionType };

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function buildTeam(roster: RosterSlot[], data: GameData): TeamSlot[] {
  return roster.map((s) => ({ role: s.role, special: s.special, member: { hero: getHero(data, s.heroId), derived: getDerived(data, s.heroId), role: s.role } }));
}

// --- 7.1 Prestazione del singolo personaggio ---------------------------------

export function baseScore(hero: HeroVariant, mission: Mission, ruleset: Ruleset): number {
  let sum = 0;
  for (const k of STAT_KEYS) {
    const w = mission.statWeights[k];
    if (w) sum += statValue(hero, k, ruleset) * w;
  }
  const { pivot, factor } = ruleset.specialization;
  return factor === 1 ? sum : clamp(pivot + factor * (sum - pivot), 0, 100);
}

export function roleFit(hero: HeroVariant, role: Role, ruleset: Ruleset): number {
  return ruleset.roleFit.base + (ruleset.roleFit.affinityWeight * hero.roleAffinity[role]) / 100;
}

export function primaryFactor(role: Role, mission: Mission, ruleset: Ruleset): number {
  return mission.primaryRoles.includes(role) ? ruleset.primaryFactor.primary : ruleset.primaryFactor.secondary;
}

export function slotContribution(slot: TeamSlot, mission: Mission, ruleset: Ruleset): SlotContribution {
  if (!slot.member) return { heroId: null, role: slot.role, base: 0, roleFit: 0, primaryFactor: 0, value: 0 };
  const hero = slot.member.hero;
  const base = baseScore(hero, mission, ruleset);
  const rf = roleFit(hero, slot.role, ruleset);
  const pf = primaryFactor(slot.role, mission, ruleset);
  return { heroId: hero.id, role: slot.role, base, roleFit: rf, primaryFactor: pf, value: base * rf * pf };
}

// --- 7.2 Prestazione collettiva ------------------------------------------

/** Core = somma pesata dei contributi ordinati in modo decrescente (spareggio per ID). */
export function coreScore(contributions: { heroId: string | null; value: number }[], weights: number[]): number {
  const sorted = contributions
    .slice()
    .sort((a, b) => b.value - a.value || ((a.heroId ?? '~') < (b.heroId ?? '~') ? -1 : 1));
  let core = 0;
  for (let i = 0; i < weights.length; i++) core += weights[i] * (sorted[i]?.value ?? 0);
  return core;
}

// --- 7.3 Copertura dei poteri e padronanza -----------------------------------

export function powerUtilityFor(power: PowerDefinition, mission: Mission): number {
  let u = 0;
  for (const k of UTILITY_KEYS) u += power.utility[k] * (mission.utilityWeights[k] ?? 0);
  return u / 100;
}

export function powerFit(mastery: number, utility: number, ruleset: Ruleset): number {
  const c = ruleset.coverage;
  return (mastery / 100) * (c.masteryBase + c.utilityWeight * utility);
}

export function coverageScore(members: TeamMember[], mission: Mission, data: GameData): ScoreBreakdown['coverage'] {
  const required = mission.requiredPowerTags;
  if (!required.length) return { value: 0, required, best: null };
  const c = data.ruleset.coverage;
  let best: NonNullable<ScoreBreakdown['coverage']['best']> | null = null;
  for (const m of members) {
    for (const a of m.hero.powers) {
      const tags = data.powerTagsById.get(a.powerId) ?? [];
      if (!tags.some((t) => required.includes(t))) continue;
      const power = data.powersById.get(a.powerId)!;
      const utility = powerUtilityFor(power, mission);
      const fit = powerFit(a.mastery, utility, data.ruleset);
      if (!best || fit > best.fit || (fit === best.fit && `${m.hero.id}/${a.powerId}` < `${best.heroId}/${best.powerId}`)) {
        best = { heroId: m.hero.id, powerId: a.powerId, mastery: a.mastery, utility, fit };
      }
    }
  }
  return { value: c.min + c.range * (best?.fit ?? 0), required, best };
}

// --- 7.4 Capitanato -----------------------------------------------------

export function captainScore(captain: TeamMember | null, ruleset: Ruleset): ScoreBreakdown['captain'] {
  if (!captain) return { heroId: null, captainFit: 0, value: 0 };
  const fit = captain.derived.captainFit;
  return { heroId: captain.hero.id, captainFit: fit, value: (fit - ruleset.captain.pivot) * ruleset.captain.factor };
}

/** Capitano effettivo: quello indicato se presente, altrimenti il CaptainFit più alto (spareggio ID). */
export function effectiveCaptain(members: TeamMember[], captainId: string | null): TeamMember | null {
  const chosen = members.find((m) => m.hero.id === captainId);
  if (chosen) return chosen;
  let best: TeamMember | null = null;
  for (const m of members) {
    if (!best || m.derived.captainFit > best.derived.captainFit || (m.derived.captainFit === best.derived.captainFit && m.hero.id < best.hero.id)) best = m;
  }
  return best;
}

// --- Abilità speciali (D-087) ---------------------------------------------

/** ID delle missioni in cui si usano le abilità speciali: in ogni categoria, le più difficili fra quelle della partita. */
export function specialMissions(missions: readonly Mission[], ruleset: Ruleset): ReadonlySet<string> {
  const left = new Map<MissionType, number>();
  const out = new Set<string>();
  for (const m of sortMissions([...missions]).reverse()) {
    const n = left.get(m.type) ?? ruleset.special.missions;
    if (n <= 0) continue;
    out.add(m.id);
    left.set(m.type, n - 1);
  }
  return out;
}

/** Punti dell'abilità di un eroe in una missione, dal suo contributo: un eroe poco adatto non aggiunge niente. */
export function specialDelta(contribution: number, ruleset: Ruleset): number {
  const { pivot, factor, max } = ruleset.special;
  return clamp((contribution - pivot) * factor, 0, max);
}

// --- Punteggio completo ---------------------------------------------------

/** `special`: la missione è fra quelle in cui si usano le abilità speciali (`specialMissions`). */
export function calculateMissionScore(team: TeamSlot[], captainId: string | null, mission: Mission, data: GameData, special = false): ScoreBreakdown {
  const rs = data.ruleset;
  const members = team.map((s) => s.member).filter((m): m is TeamMember => m !== null);
  const contributions = team.map((s) => slotContribution(s, mission, rs));
  const core = coreScore(contributions, rs.coreWeights);
  const coverage = coverageScore(members, mission, data);
  const captainMember = captainId === null ? null : effectiveCaptain(members, captainId);
  const captain = captainScore(captainMember, rs);

  const ctx = { data, members, mission };
  const synItems = evaluateSynergies(ctx);
  const synRaw = synItems.reduce((s, i) => s + i.delta, 0);
  const synergy = { items: synItems, raw: synRaw, value: clamp(synRaw, rs.synergyCap.min, rs.synergyCap.max) };
  const pasItems = evaluatePassives(ctx);
  const pasRaw = pasItems.reduce((s, i) => s + i.delta, 0);
  const passives = { items: pasItems, raw: pasRaw, value: clamp(pasRaw, rs.passiveCap.min, rs.passiveCap.max) };

  // In una categoria c'è al massimo un'abilità: lo garantisce `setSpecial`.
  const user = special ? team.findIndex((s) => s.member && s.special === mission.type) : -1;
  const ability = user < 0 ? { heroId: null, value: 0 } : { heroId: contributions[user].heroId, value: specialDelta(contributions[user].value, rs) };

  const rawTotal = core + coverage.value + captain.value + synergy.value + passives.value + ability.value;
  const amplified = amplifiedScore(rawTotal, rs);
  return { missionId: mission.id, contributions, core, coverage, captain, synergy, passives, special: ability, rawTotal, amplified, total: finalScore(rawTotal, rs) };
}

/** Punteggio con il distacco (D-081): la distanza dal perno conta `factor` volte. Non ancora limitato fra 0 e 100. */
export function amplifiedScore(rawTotal: number, ruleset: Ruleset): number {
  const { pivot, factor } = ruleset.amplification;
  return factor === 1 ? rawTotal : pivot + factor * (rawTotal - pivot);
}

/** Punteggio di squadra finale a partire dalla somma di nucleo e modificatori: distacco, poi limite 0–100. */
export function finalScore(rawTotal: number, ruleset: Ruleset): number {
  return clamp(amplifiedScore(rawTotal, ruleset), ruleset.teamScoreClamp.min, ruleset.teamScoreClamp.max);
}

/** Elenco dei modificatori riconciliato con il TeamScore (Core + somma dei delta = TeamScore). */
export function breakdownModifiers(b: ScoreBreakdown, data: GameData): Modifier[] {
  const out: Modifier[] = [];
  if (b.coverage.required.length) out.push({ id: 'coverage', label: 'Copertura dei poteri', delta: b.coverage.value });
  if (b.captain.heroId) out.push({ id: 'captain', label: 'Capitanato', delta: b.captain.value });
  out.push(...b.synergy.items);
  if (b.synergy.value !== b.synergy.raw) out.push({ id: 'synergy:cap', label: 'Limite complessivo sinergie', delta: b.synergy.value - b.synergy.raw });
  out.push(...b.passives.items);
  if (b.passives.value !== b.passives.raw) out.push({ id: 'passives:cap', label: 'Limite complessivo passive', delta: b.passives.value - b.passives.raw });
  if (b.special.heroId) {
    const hero = getHero(data, b.special.heroId);
    out.push({ id: `special:${hero.id}`, label: `Abilità speciale: ${hero.specialName} (${hero.name})`, delta: b.special.value });
  }
  if (b.amplified !== b.rawTotal) out.push({ id: 'amplification', label: b.amplified > b.rawTotal ? 'Distacco (somma alta: si guadagna)' : 'Distacco (somma bassa: si perde)', delta: b.amplified - b.rawTotal });
  if (b.total !== b.amplified) out.push({ id: 'teamscore:clamp', label: 'Limite punteggio 0–100', delta: b.total - b.amplified });
  return out;
}

// --- 7.5 Esito probabilistico ----------------------------------------------

export function successProbability(teamScore: number, difficulty: number, ruleset: Ruleset): number {
  const { advantageBias, temperature, min, max } = ruleset.probability;
  const margin = teamScore - difficulty + advantageBias;
  return clamp(1 / (1 + Math.exp(-margin / temperature)), min, max);
}

/** Probabilità di una missione a partire dalla somma di nucleo e modificatori: per chiedersi «e senza questo?». */
export function chanceFor(rawTotal: number, difficulty: number, ruleset: Ruleset): number {
  return successProbability(finalScore(rawTotal, ruleset), difficulty, ruleset);
}

/** Roll deterministico: dipende solo da seed, missione e versione del motore (non dalla squadra). */
export function missionRoll(runSeed: string, missionId: string, engineVersion = ENGINE_VERSION): number {
  return hashToUnit('mission-roll', runSeed, missionId, engineVersion);
}

/** Regola stretta: successo solo se roll < p (roll == p è un fallimento). */
export function resolveOutcome(roll: number, probability: number): boolean {
  return roll < probability;
}

export function simulateMission(team: TeamSlot[], captainId: string | null, mission: Mission, runSeed: string, data: GameData, special = false): MissionResult {
  const breakdown = calculateMissionScore(team, captainId, mission, data, special);
  const probability = successProbability(breakdown.total, mission.difficulty, data.ruleset);
  const roll = missionRoll(runSeed, mission.id);
  const contributions: Record<string, number> = {};
  for (const c of breakdown.contributions) if (c.heroId) contributions[c.heroId] = c.value;
  return {
    missionId: mission.id,
    type: mission.type,
    success: resolveOutcome(roll, probability),
    teamScore: breakdown.total,
    difficulty: mission.difficulty,
    probability,
    roll,
    contributions,
    modifiers: breakdownModifiers(breakdown, data),
    breakdown,
  };
}

/** Simula le missioni della partita (di default quelle pescate con il seed, D-077). */
export function simulateMissions(roster: RosterSlot[], captainId: string | null, runSeed: string, data: GameData, missions: Mission[] = runMissions(runSeed, data)): MissionResult[] {
  const team = buildTeam(roster, data);
  const targets = specialMissions(missions, data.ruleset);
  return missions.map((m) => simulateMission(team, captainId, m, runSeed, data, targets.has(m.id)));
}

/** Probabilità di successo per missione senza roll (per anteprime, MVP e benchmark). `missions`: tutte quelle della partita. */
export function missionProbabilities(team: TeamSlot[], captainId: string | null, data: GameData, missions: readonly Mission[]): number[] {
  const targets = specialMissions(missions, data.ruleset);
  return missions.map((m) => successProbability(calculateMissionScore(team, captainId, m, data, targets.has(m.id)).total, m.difficulty, data.ruleset));
}
