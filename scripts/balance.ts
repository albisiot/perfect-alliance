/**
 * Benchmark di bilanciamento (sezione 12).
 *
 *   npm run balance                       # 10.000 draft per strategia, report in docs/BALANCE_REPORT.md
 *   npm run balance -- --drafts 1000      # esecuzione rapida
 *   npm run balance -- --workers 4        # processi paralleli (default: core − 1)
 *
 * Le strategie ricevono le stesse seed ("BAL-<i>") e vedono solo l'offerta del round corrente.
 * L'oracle è una ricerca offline sull'intero catalogo, esplicitamente fuori dal draft.
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { RAW_CATALOG } from '../src/data/index.ts';
import type { GameData, HeroDerived } from '../src/domain/catalog.ts';
import { getDerived, getHero } from '../src/domain/catalog.ts';
import { DEFAULT_RULESET, ENGINE_VERSION } from '../src/domain/config.ts';
import { commitPick, createRun, freeRoles, getValidRoles, type RunState } from '../src/domain/draft.ts';
import { difficultyBandOf, runMissions } from '../src/domain/missions.ts';
import { streamFor, type Rng } from '../src/domain/rng.ts';
import { buildTeam, calculateMissionScore, captainScore, finalScore, missionProbabilities, simulateMissions, specialDelta, specialMissions, successProbability, type TeamSlot } from '../src/domain/simulation.ts';
import { duoDelta, presentDuos, type TeamMember } from '../src/domain/synergies.ts';
import { MISSION_TYPES, ROLES, STAT_KEYS, type HeroVariant, type Mission, type MissionType, type Role, type RosterSlot } from '../src/domain/types.ts';
import { loadGameData } from '../src/domain/validation.ts';

const STRATEGIES = ['worst', 'random', 'overall', 'role', 'balanced'] as const;
type StrategyId = (typeof STRATEGIES)[number];
const STRATEGY_LABEL: Record<StrategyId, string> = { worst: 'Worst', random: 'Random', overall: 'Overall greedy', role: 'Role greedy', balanced: 'Balanced' };

/** Worst sceglie apposta il peggio (D-081): serve a misurare l'intera forbice e costa quanto Balanced, quindi bastano meno draft. */
const WORST_MAX_DRAFTS = 2000;

/**
 * Compagno medio per gli slot ancora vuoti nelle strategie Balanced e Worst: niente tag, poteri, sinergie o passive.
 * Con il distacco (D-081) un profilo da 50/75 dava probabilità quasi nulle alle squadre a metà draft e nascondeva le differenze.
 */
const NEUTRAL_PROFILE = { stat: 60, affinity: 80 };

const data: GameData = loadGameData(RAW_CATALOG, DEFAULT_RULESET);

// ---------------------------------------------------------------------------
// Politiche di scelta
// ---------------------------------------------------------------------------

type Choice = { heroId: string; role: Role };
type Policy = (run: RunState, rng: Rng) => Choice;

function options(run: RunState): { hero: HeroVariant; d: HeroDerived; role: Role }[] {
  const out: { hero: HeroVariant; d: HeroDerived; role: Role }[] = [];
  for (const id of run.currentOffer!.candidates) for (const role of getValidRoles(run, id, data)) out.push({ hero: getHero(data, id), d: getDerived(data, id), role });
  return out;
}

const better = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
};

function argmax<T>(items: T[], key: (t: T) => number[]): T {
  let best = items[0];
  let bk = key(best);
  for (const it of items.slice(1)) {
    const k = key(it);
    if (better(k, bk)) {
      best = it;
      bk = k;
    }
  }
  return best;
}

const placeholderDerived: HeroDerived = { overall: NEUTRAL_PROFILE.stat, categories: [], powerTags: [], allyTags: [], captainFit: NEUTRAL_PROFILE.stat, eligibleRoles: [...ROLES], duoRoles: [...ROLES], draftable: true };

function placeholder(role: Role): TeamMember {
  const hero: HeroVariant = {
    id: `__placeholder_${role}`,
    characterId: `__placeholder_${role}`,
    name: 'Segnaposto',
    variantName: '',
    universeId: '',
    factionIds: [],
    originIds: [],
    powers: [],
    alignment: 'antihero',
    powerTier: 'elite',
    stats: Object.fromEntries(STAT_KEYS.map((k) => [k, NEUTRAL_PROFILE.stat])) as HeroVariant['stats'],
    roleAffinity: Object.fromEntries(ROLES.map((r) => [r, NEUTRAL_PROFILE.affinity])) as HeroVariant['roleAffinity'],
    passive: { id: 'none', name: '', description: '', missionTypes: [], scoreDelta: 0 },
    specialName: '',
    bio: '',
  };
  return { hero, derived: { ...placeholderDerived, eligibleRoles: [role] }, role };
}

/**
 * Campione stratificato per categoria (1 missione su 4) delle missioni della partita, con pesi per riportarsi al
 * totale. Balanced vede le missioni pescate per la partita (D-077), come il giocatore nelle anteprime del draft.
 */
const samples = new Map<string, { mission: Mission; weight: number }[]>();
function sampleFor(seed: string): { mission: Mission; weight: number }[] {
  let sample = samples.get(seed);
  if (!sample) {
    const missions = runMissions(seed, data);
    sample = MISSION_TYPES.flatMap((t) => {
      const all = missions.filter((m) => m.type === t);
      const picked = all.filter((_, i) => i % 4 === 0);
      return picked.map((mission) => ({ mission, weight: all.length / picked.length }));
    });
    if (samples.size >= 32) samples.clear();
    samples.set(seed, sample);
  }
  return sample;
}
const SAMPLE_SIZE = MISSION_TYPES.reduce((s, t) => s + Math.ceil(data.ruleset.classic.missionCounts[t] / 4), 0);

function balancedValue(run: RunState, choice: { hero: HeroVariant; role: Role }): number {
  const picks: RosterSlot[] = [...run.picks, { heroId: choice.hero.id, role: choice.role }];
  const team: TeamSlot[] = buildTeam(picks, data);
  for (const r of freeRoles({ picks })) team.push({ role: r, member: placeholder(r) });
  let v = 0;
  for (const { mission, weight } of sampleFor(run.seed)) v += weight * successProbability(calculateMissionScore(team, '__auto__', mission, data).total, mission.difficulty, data.ruleset);
  return v;
}

const policies: Record<StrategyId, Policy> = {
  worst: (run) => {
    const o = argmax(options(run), (x) => [-balancedValue(run, x), -x.d.overall]);
    return { heroId: o.hero.id, role: o.role };
  },
  random: (run, rng) => {
    const heroId = rng.pick(run.currentOffer!.candidates);
    return { heroId, role: rng.pick(getValidRoles(run, heroId, data)) };
  },
  overall: (run) => {
    const o = argmax(options(run), (x) => [x.d.overall, x.hero.roleAffinity[x.role], -ROLES.indexOf(x.role)]);
    return { heroId: o.hero.id, role: o.role };
  },
  role: (run) => {
    const o = argmax(options(run), (x) => [x.hero.roleAffinity[x.role], x.d.overall, -ROLES.indexOf(x.role)]);
    return { heroId: o.hero.id, role: o.role };
  },
  balanced: (run) => {
    const o = argmax(options(run), (x) => [balancedValue(run, x), x.d.overall]);
    return { heroId: o.hero.id, role: o.role };
  },
};

/** Balanced sceglie anche il capitano migliore; le altre strategie usano il predefinito. */
function chooseCaptain(strategy: StrategyId, run: RunState): string {
  if (strategy !== 'balanced') return run.captainId!;
  const team = buildTeam(run.picks, data);
  const missions = runMissions(run.seed, data);
  return argmax(run.picks, (p) => [missionProbabilities(team, p.heroId, data, missions).reduce((s, x) => s + x, 0)]).heroId;
}

/** Effetto delle abilità speciali (D-087) per ogni eroe e categoria (`MISSION_TYPES`): bonus medio e successi attesi guadagnati. */
type SpecialEffects = { power: number[][]; gain: number[][]; withoutSpecials: number };

function specialEffects(picks: RosterSlot[], captainId: string, missions: readonly Mission[]): SpecialEffects {
  const rs = data.ruleset;
  const team = buildTeam(picks, data);
  const targets = specialMissions(missions, rs);
  const table = () => picks.map(() => MISSION_TYPES.map(() => 0));
  const out: SpecialEffects = { power: table(), gain: table(), withoutSpecials: 0 };
  for (const m of missions) {
    const b = calculateMissionScore(team, captainId, m, data);
    const p = successProbability(b.total, m.difficulty, rs);
    out.withoutSpecials += p;
    if (!targets.has(m.id)) continue;
    const c = MISSION_TYPES.indexOf(m.type);
    b.contributions.forEach((x, h) => {
      const delta = specialDelta(x.value, rs);
      out.power[h][c] += delta / rs.special.missions;
      out.gain[h][c] += successProbability(finalScore(b.rawTotal + delta, rs), m.difficulty, rs) - p;
    });
  }
  return out;
}

/** Assegna ogni eroe a una categoria diversa in modo che la somma dei valori sia la più alta possibile. */
function assign(values: number[][]): number[] {
  let best = new Map<number, { sum: number; cats: number[] }>([[0, { sum: 0, cats: [] }]]);
  for (const row of values) {
    const next: typeof best = new Map();
    for (const [used, { sum, cats }] of best)
      row.forEach((v, c) => {
        if (used & (1 << c)) return;
        const key = used | (1 << c);
        const old = next.get(key);
        if (!old || sum + v > old.sum) next.set(key, { sum: sum + v, cats: [...cats, c] });
      });
    best = next;
  }
  return [...best.values()].reduce((a, b) => (b.sum > a.sum ? b : a)).cats;
}

const negated = (t: number[][]) => t.map((r) => r.map((v) => -v));
const sumOf = (t: number[][], cats: number[]) => cats.reduce((s, c, h) => s + t[h][c], 0);

/**
 * Categorie delle abilità speciali: Random le tira a sorte, le strategie greedy guardano solo dove ogni eroe è più forte,
 * Balanced conta anche quanto servono lì (come il giocatore che legge «in bilico»), Worst le spreca.
 */
function chooseSpecials(strategy: StrategyId, fx: SpecialEffects, rng: Rng): number[] {
  if (strategy === 'random') return rng.shuffle(MISSION_TYPES.map((_, c) => c)).slice(0, fx.gain.length);
  if (strategy === 'worst') return assign(negated(fx.gain));
  return assign(strategy === 'balanced' ? fx.gain : fx.power);
}

const withSpecials = (picks: RosterSlot[], cats: number[]): RosterSlot[] => picks.map((p, h) => ({ ...p, special: MISSION_TYPES[cats[h]] as MissionType }));

/** Draft completo con una strategia (usato anche da script di analisi). */
export function draftWith(strategy: StrategyId, seed: string): { picks: RosterSlot[]; captainId: string } {
  let run = createRun({ runId: seed, seed, modeId: 'classic' }, data);
  const rng = streamFor('balance-policy', strategy, seed);
  while (run.phase === 'draft') {
    const choice = policies[strategy](run, rng);
    run = commitPick(run, choice.heroId, choice.role, data);
  }
  const captainId = chooseCaptain(strategy, run);
  const fx = specialEffects(run.picks, captainId, runMissions(seed, data));
  return { picks: withSpecials(run.picks, chooseSpecials(strategy, fx, rng)), captainId };
}

// ---------------------------------------------------------------------------
// Influenza della specializzazione (sezione 12)
// ---------------------------------------------------------------------------

type Pick = { name: string; overall: number; gain: number };
type SpecializationRow = { mission: Mission; best: Pick; topOverall: Pick; bestLow: Pick | null };

/**
 * Per ogni missione: guadagno di probabilità di ciascun eroe inserito (nel suo ruolo migliore)
 * in una squadra di quattro segnaposto neutri, senza capitano. Confronta il migliore fra gli eroi
 * sotto la mediana di overall con l'eroe di overall più alto del catalogo.
 */
function specialization(): { median: number; rows: SpecializationRow[] } {
  const heroes = data.heroes.filter((h) => getDerived(data, h.id).draftable);
  const overalls = heroes.map((h) => getDerived(data, h.id).overall).sort((a, b) => a - b);
  const median = overalls[Math.floor(overalls.length / 2)];
  const top = argmax(heroes, (h) => [getDerived(data, h.id).overall]);
  const probWith = (mission: Mission, hero: HeroVariant | null, role: Role | null) => {
    const team: TeamSlot[] = hero && role ? buildTeam([{ heroId: hero.id, role }], data) : [];
    for (const r of ROLES) if (r !== role) team.push({ role: r, member: placeholder(r) });
    return successProbability(calculateMissionScore(team, null, mission, data).total, mission.difficulty, data.ruleset);
  };
  const rows = data.missions.map((mission) => {
    const base = probWith(mission, null, null);
    const gainOf = (h: HeroVariant): Pick => ({
      name: heroName(h.characterId),
      overall: getDerived(data, h.id).overall,
      gain: Math.max(...getDerived(data, h.id).eligibleRoles.map((r) => probWith(mission, h, r) - base)),
    });
    const picks = heroes.map(gainOf);
    const best = picks.reduce((a, b) => (b.gain > a.gain ? b : a));
    const low = picks.filter((x) => x.overall < median);
    const bestLow = low.length ? low.reduce((a, b) => (b.gain > a.gain ? b : a)) : null;
    return { mission, best, topOverall: gainOf(top), bestLow };
  });
  return { median, rows };
}

// ---------------------------------------------------------------------------
// Esecuzione di un blocco di draft (processo worker)
// ---------------------------------------------------------------------------

type Chunk = {
  strategy: StrategyId;
  drafts: number;
  valid: number;
  wins: number[];
  expected: number[];
  logPerfect: number[];
  heroUse: Record<string, number>;
  heroRoleUse: Record<string, number>;
  catWins: Record<string, number>;
  catExpected: Record<string, number>;
  /** Per draft: duo in squadra, duo attivi (ruoli migliori), missioni con una mossa combinata attiva (D-086). */
  duos: number[];
  activeDuos: number[];
  moveMissions: number;
  /** Successi attesi della stessa squadra (D-087): senza abilità, a caso (media esatta), dove l'eroe è più forte, assegnate al meglio. */
  specials: { none: number; random: number; power: number; best: number };
  /** Quante volte ogni categoria riceve un'abilità. */
  specialUse: Record<string, number>;
  offers: number;
  offersGe3: number;
  fallbacks: number;
  emptyOffers: number;
  pairCounts: Record<string, number>;
  draftMs: number;
  simMs: number;
  errors: string[];
};

function runChunk(strategy: StrategyId, from: number, to: number): Chunk {
  const c: Chunk = { strategy, drafts: 0, valid: 0, wins: [], expected: [], logPerfect: [], heroUse: {}, heroRoleUse: {}, catWins: {}, catExpected: {}, duos: [], activeDuos: [], moveMissions: 0, specials: { none: 0, random: 0, power: 0, best: 0 }, specialUse: {}, offers: 0, offersGe3: 0, fallbacks: 0, emptyOffers: 0, pairCounts: {}, draftMs: 0, simMs: 0, errors: [] };
  const inc = (o: Record<string, number>, k: string, v = 1) => (o[k] = (o[k] ?? 0) + v);
  for (let i = from; i < to; i++) {
    const seed = `BAL-${i}`;
    c.drafts++;
    try {
      const t0 = performance.now();
      let run = createRun({ runId: seed, seed, modeId: 'classic' }, data);
      const rng = streamFor('balance-policy', strategy, seed);
      while (run.phase === 'draft') {
        const offer = run.currentOffer!;
        c.offers++;
        if (offer.eligibleIdentities >= 3) c.offersGe3++;
        if (offer.fallback) c.fallbacks++;
        if (!offer.candidates.length) c.emptyOffers++;
        inc(c.pairCounts, offer.conditions.map((x) => x.dimension).sort().join(' + ') || '(scelta libera)');
        const choice = policies[strategy](run, rng);
        run = commitPick(run, choice.heroId, choice.role, data);
      }
      const captain = chooseCaptain(strategy, run);
      const fx = specialEffects(run.picks, captain, runMissions(seed, data));
      const cats = chooseSpecials(strategy, fx, rng);
      const roster = withSpecials(run.picks, cats);
      c.draftMs += performance.now() - t0;
      const t1 = performance.now();
      const results = simulateMissions(roster, captain, seed, data, runMissions(seed, data));
      c.simMs += performance.now() - t1;
      const ok = new Set(run.picks.map((p) => getHero(data, p.heroId).characterId)).size === 5 && new Set(run.picks.map((p) => p.role)).size === 5;
      if (ok) c.valid++;
      c.wins.push(results.filter((r) => r.success).length);
      c.expected.push(results.reduce((s, r) => s + r.probability, 0));
      c.logPerfect.push(results.reduce((s, r) => s + Math.log(r.probability), 0));
      const duos = presentDuos(data, buildTeam(run.picks, data).map((s) => s.member!));
      const active = duos.filter((d) => d.active);
      c.duos.push(duos.length);
      c.activeDuos.push(active.length);
      c.moveMissions += results.filter((r) => active.some((d) => d.duo.missionTypes.includes(r.type))).length;
      c.specials.none += fx.withoutSpecials;
      c.specials.random += fx.withoutSpecials + fx.gain.flat().reduce((s, x) => s + x, 0) / MISSION_TYPES.length;
      c.specials.power += fx.withoutSpecials + sumOf(fx.gain, assign(fx.power));
      c.specials.best += fx.withoutSpecials + sumOf(fx.gain, assign(fx.gain));
      for (const k of cats) inc(c.specialUse, MISSION_TYPES[k]);
      for (const p of run.picks) {
        inc(c.heroUse, getHero(data, p.heroId).characterId);
        inc(c.heroRoleUse, `${getHero(data, p.heroId).characterId}|${p.role}`);
      }
      for (const r of results) {
        inc(c.catWins, r.type, r.success ? 1 : 0);
        inc(c.catExpected, r.type, r.probability);
      }
    } catch (e) {
      c.errors.push(`${seed}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return c;
}

function mergeChunks(chunks: Chunk[]): Chunk {
  const [first, ...rest] = chunks;
  const out = structuredClone(first);
  const add = (a: Record<string, number>, b: Record<string, number>) => {
    for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v;
  };
  for (const c of rest) {
    out.drafts += c.drafts;
    out.valid += c.valid;
    out.wins.push(...c.wins);
    out.expected.push(...c.expected);
    out.logPerfect.push(...c.logPerfect);
    add(out.heroUse, c.heroUse);
    add(out.heroRoleUse, c.heroRoleUse);
    add(out.catWins, c.catWins);
    add(out.catExpected, c.catExpected);
    out.duos.push(...c.duos);
    out.activeDuos.push(...c.activeDuos);
    out.moveMissions += c.moveMissions;
    add(out.specials, c.specials);
    add(out.specialUse, c.specialUse);
    out.offers += c.offers;
    out.offersGe3 += c.offersGe3;
    out.fallbacks += c.fallbacks;
    out.emptyOffers += c.emptyOffers;
    add(out.pairCounts, c.pairCounts);
    out.draftMs += c.draftMs;
    out.simMs += c.simMs;
    out.errors.push(...c.errors);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Oracle: ricerca offline (coordinate ascent con riavvii) sull'intero catalogo
// ---------------------------------------------------------------------------

type OracleTeam = { roster: RosterSlot[]; captainId: string; expected: number; perfect: number };

/**
 * L'oracle valuta le squadre sull'intero archivio di missioni (D-077): ogni missione pesa quanto la probabilità di
 * essere pescata (missioni per partita della sua casella / missioni della casella), così i successi attesi sono
 * quelli di una partita media. La ricerca ignora le abilità speciali, che dipendono dalle missioni pescate: contano nella
 * misura finale, che è la media su 200 partite di prova.
 */
const INCLUSION = data.missions.map((m) => {
  const band = difficultyBandOf(m.difficulty, data)!;
  const cell = data.missions.filter((x) => x.type === m.type && difficultyBandOf(x.difficulty, data) === band).length;
  return (data.ruleset.classic.missionDraw[m.type][band] ?? 0) / cell;
});
const MISSION_INDEX = new Map(data.missions.map((m, i) => [m.id, i]));
const ORACLE_DRAWS = Array.from({ length: 200 }, (_, k) => runMissions(`ORACLE-${k}`, data).map((m) => MISSION_INDEX.get(m.id)!));

function evaluateTeam(roster: RosterSlot[]): { expected: number; captainId: string } {
  const team = buildTeam(roster, data);
  const rs = data.ruleset;
  // Il capitano cambia solo il termine di capitanato: il resto del punteggio si calcola una volta sola.
  const withoutCaptain = data.missions.map((m) => calculateMissionScore(team, null, m, data).rawTotal);
  let best = { expected: -1, captainId: roster[0].heroId };
  for (const slot of team) {
    const captain = captainScore(slot.member, rs).value;
    const expected = data.missions.reduce((s, m, i) => s + successProbability(finalScore(withoutCaptain[i] + captain, rs), m.difficulty, rs) * INCLUSION[i], 0);
    if (expected > best.expected) best = { expected, captainId: slot.member!.hero.id };
  }
  return best;
}

/** Successi attesi e probabilità del 100-0 di una squadra, in media sulle partite di prova, con le abilità speciali assegnate al meglio in ognuna. */
function overDraws(roster: RosterSlot[], captainId: string): { expected: number; perfect: number } {
  const runs = ORACLE_DRAWS.map((draw) => {
    const missions = draw.map((i) => data.missions[i]);
    const best = withSpecials(roster, assign(specialEffects(roster, captainId, missions).gain));
    return missionProbabilities(buildTeam(best, data), captainId, data, missions);
  });
  return { expected: mean(runs.map((probs) => probs.reduce((s, p) => s + p, 0))), perfect: mean(runs.map((probs) => Math.exp(probs.reduce((s, p) => s + Math.log(p), 0)))) };
}

/** Riavvii da `from` a `to`: ognuno ha il proprio stream casuale, quindi si possono dividere fra i processi senza cambiare il risultato. */
function oracleSearch(from: number, to: number): OracleTeam[] {
  const pool = data.heroes.filter((h) => getDerived(data, h.id).draftable);
  const minAff = data.ruleset.roles.minAffinity;
  const found: OracleTeam[] = [];
  for (let r = from; r < to; r++) {
    const rng = streamFor('oracle', r);
    // Partenza: squadra casuale valida.
    let roster: RosterSlot[] = [];
    for (const role of rng.shuffle(ROLES)) {
      const used = new Set(roster.map((s) => getHero(data, s.heroId).characterId));
      const cands = pool.filter((h) => !used.has(h.characterId) && h.roleAffinity[role] >= minAff);
      roster.push({ heroId: rng.pick(cands).id, role });
    }
    let score = evaluateTeam(roster).expected;
    for (let pass = 0; pass < 6; pass++) {
      let improved = false;
      for (let idx = 0; idx < 5; idx++) {
        const role = roster[idx].role;
        const used = new Set(roster.filter((_, i) => i !== idx).map((s) => getHero(data, s.heroId).characterId));
        for (const h of pool) {
          if (used.has(h.characterId) || h.roleAffinity[role] < minAff || h.id === roster[idx].heroId) continue;
          const trial = roster.map((s, i) => (i === idx ? { heroId: h.id, role } : s));
          const v = evaluateTeam(trial).expected;
          if (v > score + 1e-9) {
            roster = trial;
            score = v;
            improved = true;
          }
        }
      }
      // Scambio di ruoli tra due membri.
      for (let a = 0; a < 5; a++)
        for (let b = a + 1; b < 5; b++) {
          const ha = getHero(data, roster[a].heroId);
          const hb = getHero(data, roster[b].heroId);
          if (ha.roleAffinity[roster[b].role] < minAff || hb.roleAffinity[roster[a].role] < minAff) continue;
          const trial = roster.map((s, i) => (i === a ? { heroId: s.heroId, role: roster[b].role } : i === b ? { heroId: s.heroId, role: roster[a].role } : s));
          const v = evaluateTeam(trial).expected;
          if (v > score + 1e-9) {
            roster = trial;
            score = v;
            improved = true;
          }
        }
      if (!improved) break;
    }
    const ev = evaluateTeam(roster);
    found.push({ roster, captainId: ev.captainId, ...overDraws(roster, ev.captainId) });
  }
  return found;
}

/** Le cinque squadre migliori fra tutti i riavvii, senza doppioni. */
function bestTeams(teams: OracleTeam[]): OracleTeam[] {
  const found = new Map<string, OracleTeam>();
  for (const t of teams) {
    const key = t.roster
      .map((s) => `${s.heroId}:${s.role}`)
      .sort()
      .join(',');
    found.set(key, t);
  }
  return [...found.values()].sort((a, b) => b.expected - a.expected).slice(0, 5);
}

// ---------------------------------------------------------------------------
// Orchestrazione e report
// ---------------------------------------------------------------------------

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

function runWorker<T>(job: StrategyId | 'oracle', from: number, to: number): Promise<T> {
  return new Promise((resolvePromise, reject) => {
    const script = fileURLToPath(import.meta.url);
    const child = spawn(process.execPath, [...process.execArgv, script, '--worker', job, '--from', String(from), '--to', String(to)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolvePromise(JSON.parse(out) as T) : reject(new Error(`worker ${job} ${from}-${to} uscito con codice ${code}`))));
  });
}

async function pool<T>(tasks: (() => Promise<T>)[], size: number): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, tasks.length) }, async () => {
      while (next < tasks.length) {
        const i = next++;
        results[i] = await tasks[i]();
      }
    }),
  );
  return results;
}

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const std = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length);
};
const draftsFor = (s: StrategyId, drafts: number) => (s === 'worst' ? Math.min(drafts, WORST_MAX_DRAFTS) : drafts);
const pctl = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
const f1 = (v: number) => v.toFixed(1);
const f2 = (v: number) => v.toFixed(2);
const pc = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const sci = (v: number) => (v === 0 ? '0' : v >= 1e-3 ? pc(v, 3) : v.toExponential(2));

function heroName(characterId: string): string {
  return data.heroes.find((h) => h.characterId === characterId)?.name ?? characterId;
}

function report(results: Record<StrategyId, Chunk>, oracleTeams: OracleTeam[], drafts: number, elapsedS: number, spec: ReturnType<typeof specialization>): string {
  const L: string[] = [];
  const rs = data.ruleset;
  L.push('# Report di bilanciamento', '');
  L.push(`Generato da \`npm run balance\` (scripts/balance.ts) — ${new Date().toISOString().slice(0, 10)}.`, '');
  L.push(`- Ruleset \`${rs.version}\`, motore \`${ENGINE_VERSION}\`, dati \`${data.dataVersion}\`.`);
  L.push(`- Catalogo: ${data.heroes.length} varianti, ${new Set(data.heroes.map((h) => h.characterId)).size} identità, ${data.powers.length} poteri, ${data.missions.length} missioni in archivio.`);
  L.push(`- Missioni: ogni partita ne pesca ${rs.classic.missionCount} dall'archivio con il proprio seed, sempre con le stesse quantità per categoria e fascia di difficoltà (\`missionDraw\`, D-077).`);
  L.push(`- Punteggio: specializzazione ×${rs.specialization.factor} attorno a ${rs.specialization.pivot}, adattamento al ruolo ${rs.roleFit.base} + ${rs.roleFit.affinityWeight} × affinità/100, ruolo non chiave ×${rs.primaryFactor.secondary}, distacco ×${rs.amplification.factor} attorno a ${rs.amplification.pivot} (D-081).`);
  L.push(`- Probabilità: logistic((score − difficoltà ${rs.probability.advantageBias < 0 ? '−' : '+'} ${Math.abs(rs.probability.advantageBias)}) / ${rs.probability.temperature}), limiti ${rs.probability.min}–${rs.probability.max}.`);
  L.push(`- ${drafts.toLocaleString('it-IT')} draft per strategia con seed fisse \`BAL-0 … BAL-${drafts - 1}\` (le stesse per tutte le strategie; Worst solo i primi ${draftsFor('worst', drafts).toLocaleString('it-IT')}); durata totale ${f1(elapsedS)} s su ${os.cpus().length} core.`);
  L.push(`- Balanced valuta ogni (candidato, ruolo) su un campione stratificato di ${SAMPLE_SIZE} missioni della partita, con gli slot vuoti riempiti da un profilo neutro (statistiche ${NEUTRAL_PROFILE.stat}, affinità ${NEUTRAL_PROFILE.affinity}, nessun tag/potere/sinergia) e sceglie il capitano migliore; Worst usa la stessa stima ma prende apposta la scelta peggiore; le altre strategie usano il capitano predefinito.`);
  L.push('- Abilità speciali (D-087): a squadra completa Random le assegna a caso, le strategie greedy dove ogni eroe è più forte, Balanced dove guadagna più successi attesi, Worst dove ne guadagna meno. Nessuna strategia ne tiene conto durante il draft.');
  L.push('- Le strategie vedono solo l’offerta del round corrente. L’oracle è una ricerca offline sull’intero catalogo e sull’intero archivio di missioni e non è un avversario giocabile.', '');

  L.push('## Risultati per strategia', '');
  L.push('| Strategia | Draft validi | Successi medi | Attesi medi | Dev. std | P5 | P25 | P50 | P75 | P95 | ≥90 | ≥95 | ≥99 | 100-0 reali | P(100-0) teorica media |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of STRATEGIES) {
    const c = results[s];
    const w = c.wins.slice().sort((a, b) => a - b);
    const rate = (t: number) => pc(c.wins.filter((x) => x >= t).length / c.wins.length, 2);
    L.push(
      `| ${STRATEGY_LABEL[s]} | ${pc(c.valid / c.drafts, 2)} | ${f2(mean(c.wins))} | ${f2(mean(c.expected))} | ${f2(std(c.wins))} | ${pctl(w, 0.05)} | ${pctl(w, 0.25)} | ${pctl(w, 0.5)} | ${pctl(w, 0.75)} | ${pctl(w, 0.95)} | ${rate(90)} | ${rate(95)} | ${rate(99)} | ${rate(100)} | ${sci(mean(c.logPerfect.map(Math.exp)))} |`,
    );
  }
  L.push('');

  L.push('## Obiettivi orientativi (sezione 12)', '');
  const r = results.random;
  const b = results.balanced;
  const o = results.overall;
  const offersGe3 = r.offersGe3 / r.offers;
  const fallback = r.fallbacks / r.offers;
  const perfB = b.wins.filter((x) => x === 100).length / b.wins.length;
  const perfR = r.wins.filter((x) => x === 100).length / r.wins.length;
  const range = (wins: number[]) => {
    const w = wins.slice().sort((x, y) => x - y);
    return pctl(w, 0.95) - pctl(w, 0.05);
  };
  const specWins = spec.rows.filter((x) => x.bestLow && x.bestLow.gain > x.topOverall.gain);
  const rows: [string, string, string, boolean | null][] = [
    ['Draft validi che arrivano a cinque scelte', '100%', STRATEGIES.map((s) => pc(results[s].valid / results[s].drafts, 2)).join(' / '), STRATEGIES.every((s) => results[s].valid === results[s].drafts)],
    ['Offerte con almeno 3 identità disponibili', '≥ 70% (catalogo a regime 200+)', pc(offersGe3), offersGe3 >= 0.7],
    ['Frequenza fallback', '< 1% (catalogo a regime)', pc(fallback, 2), fallback < 0.01],
    ['Media successi random', '50–70 (D-081)', f2(mean(r.wins)), mean(r.wins) >= 50 && mean(r.wins) <= 70],
    ['Balanced vs random', '≥ +20 (D-081)', `+${f2(mean(b.wins) - mean(r.wins))}`, mean(b.wins) - mean(r.wins) >= 20],
    ['Forbice delle squadre a caso (P95 − P5)', '≥ 35 (D-081)', String(range(r.wins)), range(r.wins) >= 35],
    ['Forbice delle squadre ragionate (P95 − P5)', '≥ 20 (D-081)', String(range(b.wins)), range(b.wins) >= 20],
    ['Balanced vs overall greedy', '≥ +1', `${mean(b.wins) - mean(o.wins) >= 0 ? '+' : ''}${f2(mean(b.wins) - mean(o.wins))}`, mean(b.wins) - mean(o.wins) >= 1],
    ['Frequenza 100-0 con balanced', '≈ 0,1–2%', pc(perfB, 2), perfB >= 0.001 && perfB <= 0.02],
    ['100-0 random inferiore a balanced', 'random < balanced', `${pc(perfR, 2)} < ${pc(perfB, 2)}`, perfR < perfB || (perfR === 0 && perfB === 0 ? null : false)],
    ['Simulazione pura (100 missioni)', '< 250 ms', `${f2(r.simMs / r.drafts)} ms`, r.simMs / r.drafts < 250],
    ['Influenza della specializzazione', 'un eroe a basso overall può superare uno a overall alto nelle missioni pertinenti', `${specWins.length}/${spec.rows.length} missioni`, specWins.length > 0],
  ];
  L.push('| Metrica | Target | Misurato | Esito |', '|---|---|---|---|');
  for (const [m, t, v, ok] of rows) L.push(`| ${m} | ${t} | ${v} | ${ok === null ? 'n/d' : ok ? 'raggiunto' : '**non raggiunto**'} |`);
  L.push('');

  L.push('## Tempi del motore', '');
  L.push('| Strategia | Draft + scelte (ms/partita) | Simulazione 100 missioni (ms) |', '|---|---|---|');
  for (const s of STRATEGIES) L.push(`| ${STRATEGY_LABEL[s]} | ${f2(results[s].draftMs / results[s].drafts)} | ${f2(results[s].simMs / results[s].drafts)} |`);
  L.push('');

  L.push('## Successo per categoria (tasso reale / atteso)', '');
  L.push(`| Categoria | ${STRATEGIES.map((s) => STRATEGY_LABEL[s]).join(' | ')} |`, `|---|${STRATEGIES.map(() => '---').join('|')}|`);
  for (const t of MISSION_TYPES) {
    const n = rs.classic.missionCounts[t];
    L.push(`| ${t} (${n}) | ${STRATEGIES.map((s) => `${pc(results[s].catWins[t] / (n * results[s].drafts))} / ${pc(results[s].catExpected[t] / (n * results[s].drafts))}`).join(' | ')} |`);
  }
  L.push('');

  L.push('## Duo dinamici (D-086)', '');
  L.push(
    `In ${rs.draft.duoRounds} round a partita l’offerta contiene il compagno di un eroe già scelto. Se ognuno dei due è in uno dei suoi ${rs.roles.duoBestRoles} ruoli migliori il duo è attivo: ${duoDelta(data, 'duoBond')} punti in ogni missione e altri ${duoDelta(data, 'duoMove')} nelle due categorie della sua mossa.`,
    '',
  );
  L.push('| Strategia | Draft con un duo | Con un duo attivo | Con due o più attivi | Missioni con mossa attiva (media) | Successi medi con duo attivo | Senza |', '|---|---|---|---|---|---|---|');
  for (const s of STRATEGIES) {
    const c = results[s];
    const share = (a: number[], min: number) => pc(a.filter((n) => n >= min).length / a.length);
    const winsWhere = (test: (n: number) => boolean) => {
      const w = c.wins.filter((_, i) => test(c.activeDuos[i]));
      return w.length ? f2(mean(w)) : 'n/d';
    };
    L.push(`| ${STRATEGY_LABEL[s]} | ${share(c.duos, 1)} | ${share(c.activeDuos, 1)} | ${share(c.activeDuos, 2)} | ${f1(c.moveMissions / c.drafts)} | ${winsWhere((n) => n > 0)} | ${winsWhere((n) => n === 0)} |`);
  }
  L.push('');

  L.push('## Abilità speciali (D-087)', '');
  L.push(
    `Ogni eroe usa la sua in una categoria diversa, nelle ${rs.special.missions} missioni più difficili che la partita ha lì: vale (contributo − ${rs.special.pivot}) × ${rs.special.factor}, da 0 a ${rs.special.max} punti. Successi attesi della stessa squadra secondo come vengono assegnate:`,
    '',
  );
  L.push('| Squadra scelta da | Senza abilità | A caso | Dove l’eroe è più forte | Assegnate al meglio | Bene invece che a caso |', '|---|---|---|---|---|---|');
  for (const s of STRATEGIES) {
    const { none, random, power, best } = results[s].specials;
    const n = results[s].drafts;
    L.push(`| ${STRATEGY_LABEL[s]} | ${f2(none / n)} | ${f2(random / n)} | ${f2(power / n)} | ${f2(best / n)} | +${f2((best - random) / n)} |`);
  }
  L.push('', `Categorie scelte da Balanced: ${[...MISSION_TYPES].sort((x, y) => (b.specialUse[y] ?? 0) - (b.specialUse[x] ?? 0)).map((t) => `${t} ${pc((b.specialUse[t] ?? 0) / b.drafts, 0)}`).join(', ')}.`, '');

  L.push('## Offerte (stessa generazione per tutte le strategie fino alla prima scelta divergente; dati della strategia Random)', '');
  L.push(`- Offerte generate: ${r.offers.toLocaleString('it-IT')}; con ≥ 3 identità eleggibili: ${pc(offersGe3)}; fallback: ${pc(fallback, 2)}; offerte vuote: ${r.emptyOffers}.`, '');
  L.push('| Coppia di dimensioni | Frequenza |', '|---|---|');
  for (const [k, v] of Object.entries(r.pairCounts).sort((a, b) => b[1] - a[1])) L.push(`| ${k} | ${pc(v / r.offers, 2)} |`);
  L.push('');

  L.push('## Utilizzo degli eroi (percentuale di draft in cui l’identità è scelta)', '');
  const ids = [...new Set(data.heroes.map((h) => h.characterId))].sort((a, b) => (results.balanced.heroUse[b] ?? 0) - (results.balanced.heroUse[a] ?? 0));
  L.push(`| Identità | ${STRATEGIES.map((s) => STRATEGY_LABEL[s]).join(' | ')} | Ruolo più usato (Balanced) |`, `|---|${STRATEGIES.map(() => '---').join('|')}|---|`);
  for (const id of ids) {
    const roles = ROLES.map((role) => [role, results.balanced.heroRoleUse[`${id}|${role}`] ?? 0] as const).sort((a, b) => b[1] - a[1]);
    L.push(`| ${heroName(id)} | ${STRATEGIES.map((s) => pc((results[s].heroUse[id] ?? 0) / results[s].drafts)).join(' | ')} | ${roles[0][1] ? roles[0][0] : '—'} |`);
  }
  L.push('');

  L.push('## Oracle (ricerca offline, intero catalogo)', '');
  L.push('Successi attesi e P(100-0) sono medie su 200 partite di prova, con le abilità speciali assegnate al meglio in ognuna.', '');
  L.push('| # | Squadra (ruolo) | Capitano | Successi attesi | P(100-0) teorica |', '|---|---|---|---|---|');
  oracleTeams.forEach((t, i) => {
    L.push(`| ${i + 1} | ${t.roster.map((s) => `${getHero(data, s.heroId).name} (${s.role})`).join(', ')} | ${getHero(data, t.captainId).name} | ${f2(t.expected)} | ${sci(t.perfect)} |`);
  });
  L.push('');

  L.push('', '## Influenza della specializzazione', '');
  L.push(
    `Ogni eroe viene inserito, nel suo ruolo migliore, in una squadra di quattro segnaposto neutri (senza capitano); si misura quanto aumenta la probabilità di successo di ogni missione. Overall mediano del catalogo: ${spec.median}. Eroe di overall più alto: ${spec.rows[0].topOverall.name} (${spec.rows[0].topOverall.overall}).`,
    '',
    `- Missioni in cui un eroe sotto la mediana di overall aumenta la probabilità più dell’eroe di overall più alto: **${specWins.length}/${spec.rows.length}** (tutto l’archivio).`,
    `- Missioni in cui l’eroe più utile in assoluto è sotto la mediana di overall: **${spec.rows.filter((x) => x.best.overall < spec.median).length}/${spec.rows.length}**.`,
    '',
    'Esempi con lo scarto maggiore:',
    '',
    '| Missione | Categoria | Eroe a basso overall | Guadagno | Eroe a overall più alto | Guadagno |',
    '|---|---|---|---|---|---|',
  );
  for (const x of [...specWins].sort((a, b) => b.bestLow!.gain - b.topOverall.gain - (a.bestLow!.gain - a.topOverall.gain)).slice(0, 8))
    L.push(`| ${x.mission.title} | ${x.mission.type} | ${x.bestLow!.name} (${x.bestLow!.overall}) | +${pc(x.bestLow!.gain)} | ${x.topOverall.name} (${x.topOverall.overall}) | +${pc(x.topOverall.gain)} |`);
  L.push('');
  const errors = STRATEGIES.flatMap((s) => results[s].errors);
  L.push('## Errori', '', errors.length ? errors.slice(0, 20).map((e) => `- ${e}`).join('\n') : 'Nessun errore durante i draft.', '');
  L.push('## Note', '');
  L.push('- I target sono orientativi e riferiti a un catalogo a regime (200+ eroi): con ~40 identità le metriche di varietà delle offerte possono non essere raggiungibili; sono riportate senza correzioni a posteriori.');
  L.push('- Gli esiti non vengono mai alterati per forzare i target: eventuali ritocchi vanno fatti in configurazione (bias, temperatura, difficoltà, limiti) e il benchmark va rieseguito.');
  L.push('- Storia della calibrazione (valori iniziali della specifica, combinazioni provate, scelta finale): `docs/DECISIONS.md`, voci D-022, D-077, D-081, D-082, D-086 e D-087.');
  return L.join('\n') + '\n';
}

async function main() {
  if (process.argv.includes('--worker')) {
    const job = arg('worker', 'random') as StrategyId | 'oracle';
    const from = Number(arg('from', '0'));
    const to = Number(arg('to', '0'));
    process.stdout.write(JSON.stringify(job === 'oracle' ? oracleSearch(from, to) : runChunk(job, from, to)));
    return;
  }
  const drafts = Number(arg('drafts', '10000'));
  const workers = Number(arg('workers', String(Math.max(1, os.cpus().length - 1))));
  const out = resolve(fileURLToPath(new URL('..', import.meta.url)), arg('out', 'docs/BALANCE_REPORT.md'));
  const t0 = performance.now();
  // Balanced e Worst sono ~10× più costose: blocchi più piccoli per distribuire il carico.
  const tasks: { strategy: StrategyId; from: number; to: number }[] = [];
  for (const s of STRATEGIES) {
    const n = draftsFor(s, drafts);
    const size = s === 'balanced' ? Math.ceil(n / (workers * 4)) : Math.ceil(n / workers);
    for (let from = 0; from < n; from += size) tasks.push({ strategy: s, from, to: Math.min(n, from + size) });
  }
  tasks.sort((a, b) => (a.strategy === 'balanced' ? 0 : 1) - (b.strategy === 'balanced' ? 0 : 1));
  // I riavvii dell'oracle durano quanto un blocco di draft: partono per primi, uno per processo.
  const restarts = drafts >= 10000 ? 24 : 8;
  let done = 0;
  const track = async <T>(job: Promise<T>): Promise<T> => {
    const result = await job;
    process.stderr.write(`\r  blocchi completati ${++done}/${restarts + tasks.length}`);
    return result;
  };
  const chunks: Chunk[] = new Array(tasks.length);
  const oracleRuns: OracleTeam[][] = new Array(restarts);
  await pool(
    [
      ...Array.from({ length: restarts }, (_, r) => async () => void (oracleRuns[r] = await track(runWorker<OracleTeam[]>('oracle', r, r + 1)))),
      ...tasks.map((t, i) => async () => void (chunks[i] = await track(runWorker<Chunk>(t.strategy, t.from, t.to)))),
    ],
    workers,
  );
  process.stderr.write('\n');
  const results = Object.fromEntries(STRATEGIES.map((s) => [s, mergeChunks(chunks.filter((c) => c.strategy === s))])) as Record<StrategyId, Chunk>;
  const oracleTeams = bestTeams(oracleRuns.flat());
  const md = report(results, oracleTeams, drafts, (performance.now() - t0) / 1000, specialization());
  writeFileSync(out, md);
  for (const s of STRATEGIES) console.log(`${STRATEGY_LABEL[s].padEnd(15)} successi medi ${f2(mean(results[s].wins))}  attesi ${f2(mean(results[s].expected))}  100-0 ${results[s].wins.filter((x) => x === 100).length}`);
  console.log(`Oracle migliore: ${f2(oracleTeams[0].expected)} successi attesi`);
  console.log(`✔ Report scritto in ${out}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
