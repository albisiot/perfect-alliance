/** Utilità condivise dai test: catalogo reale, fixture minime, draft automatici deterministici. */
import { RAW_CATALOG } from '../src/data/index.ts';
import { buildGameData, deriveHero, type GameData, type RawCatalog } from '../src/domain/catalog.ts';
import { DEFAULT_RULESET, type Ruleset } from '../src/domain/config.ts';
import { commitPick, createRun, getValidRoles, setSpecial, type RunState } from '../src/domain/draft.ts';
import { streamFor, type Rng } from '../src/domain/rng.ts';
import type { TeamSlot } from '../src/domain/simulation.ts';
import { loadGameData } from '../src/domain/validation.ts';
import { MISSION_TYPES, ROLES, STAT_KEYS, type HeroVariant, type Mission, type PassiveEffect, type Role, type RosterSlot, type StatKey, type SynergiesFile } from '../src/domain/types.ts';

let cached: GameData | null = null;
/** Catalogo reale incluso nel gioco, validato. */
export function realData(): GameData {
  cached ??= loadGameData(RAW_CATALOG, DEFAULT_RULESET);
  return cached;
}

export const clone = <T>(v: T): T => structuredClone(v);

export function rawCopy(): RawCatalog {
  return clone(RAW_CATALOG);
}

const NO_PASSIVE: PassiveEffect = { id: 'none', name: 'Nessuna', description: '', missionTypes: ['rescue'], requiredMissionTags: ['flood', 'fire', 'space'], scoreDelta: 0 };

export type HeroSpec = {
  id: string;
  characterId?: string;
  stats?: Partial<Record<StatKey, number>>;
  baseStat?: number;
  affinity?: Partial<Record<Role, number>>;
  baseAffinity?: number;
  powers?: { powerId: string; mastery: number }[];
  passive?: PassiveEffect;
  alignment?: HeroVariant['alignment'];
  factionIds?: string[];
  originIds?: string[];
  universeId?: string;
  powerTier?: HeroVariant['powerTier'];
};

export function makeHero(s: HeroSpec): HeroVariant {
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, s.stats?.[k] ?? s.baseStat ?? 50])) as HeroVariant['stats'];
  const roleAffinity = Object.fromEntries(ROLES.map((r) => [r, s.affinity?.[r] ?? s.baseAffinity ?? 60])) as HeroVariant['roleAffinity'];
  return {
    id: s.id,
    characterId: s.characterId ?? s.id,
    name: s.id.toUpperCase(),
    variantName: 'Classica',
    universeId: s.universeId ?? 'prime',
    factionIds: s.factionIds ?? ['independent'],
    originIds: s.originIds ?? ['training'],
    powers: s.powers ?? [],
    alignment: s.alignment ?? 'hero',
    powerTier: s.powerTier ?? 'elite',
    stats,
    roleAffinity,
    passive: s.passive ?? { ...NO_PASSIVE, id: `${s.id}-none` },
    specialName: `Abilità ${s.id}`,
    bio: 'Fixture di test.',
  };
}

export function makeMission(m: Partial<Mission> & { id: string }): Mission {
  return {
    title: m.id,
    type: 'combat',
    difficulty: 60,
    tags: [],
    requiredPowerTags: [],
    utilityWeights: { offense: 1 },
    primaryRoles: [...ROLES],
    statWeights: { FOR: 1 },
    ...m,
  };
}

export const EMPTY_SYNERGIES: SynergiesFile = { meta: { dataVersion: 'test' }, rules: [], duos: [], rivals: [], cooperativeBonds: [], combos: [] };

/** Catalogo di fixture: tassonomia, poteri e tag reali; eroi, missioni e sinergie forniti dal test. */
export function fixtureData(opts: { heroes: HeroVariant[]; missions?: Mission[]; synergies?: SynergiesFile; ruleset?: Ruleset }): GameData {
  const raw = rawCopy();
  raw.heroes = { meta: { dataVersion: 'test' }, heroes: opts.heroes };
  raw.missions = { meta: { dataVersion: 'test', missionSetId: 'test' }, missions: opts.missions ?? [makeMission({ id: 'm1' })] };
  raw.synergies = opts.synergies ?? EMPTY_SYNERGIES;
  return buildGameData(raw, opts.ruleset ?? DEFAULT_RULESET);
}

/** Slot di squadra con eroi eventualmente modificati (senza ricostruire il catalogo). */
export function teamOf(data: GameData, slots: { hero: HeroVariant; role: Role }[]): TeamSlot[] {
  return slots.map(({ hero, role }) => ({ role, member: { hero, derived: deriveHero(hero, data.ruleset, data.powersById, data.powerTagsById), role } }));
}

/** Primo potere reale con un'utilità a 100 e almeno un tag: per fixture di copertura. */
export function perfectPower(data: GameData): { powerId: string; tag: string; utilityKey: keyof Mission['utilityWeights'] } {
  for (const p of data.powers) {
    const tags = data.powerTagsById.get(p.id) ?? [];
    const key = (Object.keys(p.utility) as (keyof typeof p.utility)[]).find((k) => p.utility[k] === 100);
    if (key && tags.length) return { powerId: p.id, tag: tags[0], utilityKey: key };
  }
  throw new Error('Nessun potere con utilità 100 nel catalogo');
}

export type PickPolicy = (run: RunState, data: GameData, rng: Rng) => { heroId: string; role: Role };

export const randomPolicy: PickPolicy = (run, data, rng) => {
  const heroId = rng.pick(run.currentOffer!.candidates);
  return { heroId, role: rng.pick(getValidRoles(run, heroId, data)) };
};

/** Draft completo automatico e deterministico (seed della partita + seed della politica). */
export function autoDraft(data: GameData, seed: string, modeId = 'classic', policy: PickPolicy = randomPolicy, onOffer?: (run: RunState) => void): RunState {
  let run = createRun({ runId: `run-${seed}`, seed, modeId }, data);
  const rng = streamFor('test-policy', seed);
  while (run.phase === 'draft') {
    onOffer?.(run);
    const { heroId, role } = policy(run, data, rng);
    run = commitPick(run, heroId, role, data);
  }
  return run;
}

/** Abilità speciali assegnate nell'ordine delle scelte e delle categorie (D-087): serve per poter simulare. */
export const assignSpecials = (run: RunState): RunState => run.picks.reduce((r, p, i) => setSpecial(r, p.heroId, MISSION_TYPES[i]), run);

export function rosterOf(run: RunState): RosterSlot[] {
  return run.picks;
}
