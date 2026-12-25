/**
 * Preparazione del catalogo: dai file JSON grezzi a strutture indicizzate e valori derivati
 * (tag funzionali, famiglie di potere, overall, CaptainFit, ruoli idonei).
 * Il catalogo è sostituibile integralmente senza toccare la logica del motore.
 */
import type { Ruleset } from './config';
import type {
  Duo,
  HeroVariant,
  HeroesFile,
  Mission,
  MissionsFile,
  PowerDefinition,
  PowerTagConfig,
  PowersFile,
  Role,
  StatKey,
  SynergiesFile,
  Taxonomy,
} from './types';
import { ROLES, STAT_KEYS } from './types';

export type RawCatalog = {
  taxonomy: Taxonomy;
  powers: PowersFile;
  powerTags: PowerTagConfig;
  heroes: HeroesFile;
  missions: MissionsFile;
  synergies: SynergiesFile;
};

export type HeroDerived = {
  overall: number;
  categories: string[];
  powerTags: string[];
  /** Tag usati per le condizioni "alleato": tag dei poteri + tag di tassonomia prefissati. */
  allyTags: string[];
  captainFit: number;
  eligibleRoles: Role[];
  /** I suoi ruoli migliori, quelli in cui fa funzionare un duo (D-086); a pari affinità valgono tutti. */
  duoRoles: Role[];
  /** false se possiede poteri di rarità esclusa dal draft standard. */
  draftable: boolean;
};

/** Legami fra identità, indicizzati per non scorrere gli elenchi a ogni missione. Le coppie hanno chiave `pairKey`. */
export type Bonds = {
  duos: Map<string, Duo>;
  duosOf: Map<string, Duo[]>;
  /** Legami eroe–villain che annullano il conflitto morale. */
  cooperative: Set<string>;
  rivals: Set<string>;
  rivalsOf: Map<string, string[]>;
};

export type GameData = {
  ruleset: Ruleset;
  dataVersion: string;
  taxonomy: Taxonomy;
  powers: PowerDefinition[];
  powersById: Map<string, PowerDefinition>;
  powerTagsById: Map<string, string[]>;
  /** Etichette leggibili dei tag funzionali dei poteri. */
  tagLabels: Record<string, string>;
  heroes: HeroVariant[];
  heroesById: Map<string, HeroVariant>;
  derived: Map<string, HeroDerived>;
  /** Missioni Classic ordinate per difficoltà crescente, ID come spareggio. */
  missions: Mission[];
  missionsById: Map<string, Mission>;
  synergies: SynergiesFile;
  bonds: Bonds;
  missionSetId: string;
};

/** Valore della statistica sulla scala interna 0–100. */
export function statValue(hero: HeroVariant, key: StatKey, ruleset: Ruleset): number {
  return hero.stats[key] * ruleset.stats.engineMultiplier;
}

/** Overall visualizzato: media delle 12 statistiche sulla scala interna, arrotondata. Non è il punteggio delle missioni. */
export function overallOf(hero: HeroVariant, ruleset: Ruleset): number {
  const sum = STAT_KEYS.reduce((s, k) => s + statValue(hero, k, ruleset), 0);
  return Math.round(sum / STAT_KEYS.length);
}

/** CaptainFit derivato (sezione 7.4): solo INT, VOL, COM con i pesi del ruleset. */
export function captainFitOf(hero: HeroVariant, ruleset: Ruleset): number {
  let fit = 0;
  for (const [k, w] of Object.entries(ruleset.captain.weights) as [StatKey, number][]) fit += w * statValue(hero, k, ruleset);
  return fit;
}

/** Corrispondenza di un pattern con l'ID di un potere (vedi PowerTagRule). */
export function matchesPowerPattern(powerId: string, pattern: string): boolean {
  if (pattern.includes('_')) return powerId.includes(pattern);
  const tokens = powerId.split('_');
  if (pattern.endsWith('*')) {
    const prefix = pattern.slice(0, -1);
    return tokens.some((t) => t.startsWith(prefix));
  }
  return tokens.includes(pattern);
}

/** Deriva i tag funzionali di ogni potere da regole dichiarative. */
export function resolvePowerTags(powers: PowerDefinition[], config: PowerTagConfig): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const p of powers) {
    if (config.replace[p.id]) {
      out.set(p.id, [...new Set(config.replace[p.id])].sort());
      continue;
    }
    const tags = new Set<string>(config.categoryTags[p.categoryId] ?? []);
    for (const rule of config.rules) {
      if (rule.categories && !rule.categories.includes(p.categoryId)) continue;
      if (rule.match.some((m) => matchesPowerPattern(p.id, m))) rule.tags.forEach((t) => tags.add(t));
    }
    (config.add[p.id] ?? []).forEach((t) => tags.add(t));
    out.set(p.id, [...tags].sort());
  }
  return out;
}

export function deriveHero(
  hero: HeroVariant,
  ruleset: Ruleset,
  powersById: Map<string, PowerDefinition>,
  powerTagsById: Map<string, string[]>,
): HeroDerived {
  const categories = new Set<string>();
  const tags = new Set<string>();
  let draftable = true;
  for (const a of hero.powers) {
    const p = powersById.get(a.powerId);
    if (!p) continue;
    categories.add(p.categoryId);
    (powerTagsById.get(a.powerId) ?? []).forEach((t) => tags.add(t));
    if (ruleset.draft.excludedRarities.includes(p.rarity)) draftable = false;
  }
  const eligibleRoles = ROLES.filter((r) => (hero.roleAffinity[r] ?? 0) >= ruleset.roles.minAffinity);
  const byAffinity = eligibleRoles.map((r) => hero.roleAffinity[r]).sort((a, b) => b - a);
  const duoAffinity = byAffinity[Math.min(ruleset.roles.duoBestRoles, byAffinity.length) - 1];
  const allyTags = new Set(tags);
  hero.factionIds.forEach((f) => allyTags.add(`faction:${f}`));
  hero.originIds.forEach((o) => allyTags.add(`origin:${o}`));
  allyTags.add(`alignment:${hero.alignment}`);
  allyTags.add(`tier:${hero.powerTier}`);
  allyTags.add(`universe:${hero.universeId}`);
  return {
    overall: overallOf(hero, ruleset),
    categories: [...categories].sort(),
    powerTags: [...tags].sort(),
    allyTags: [...allyTags].sort(),
    captainFit: captainFitOf(hero, ruleset),
    eligibleRoles,
    duoRoles: eligibleRoles.filter((r) => hero.roleAffinity[r] >= duoAffinity),
    draftable,
  };
}

export function sortMissions(missions: Mission[]): Mission[] {
  return missions.slice().sort((a, b) => a.difficulty - b.difficulty || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Chiave di una coppia di identità, uguale nei due versi. */
export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function indexBonds(synergies: SynergiesFile): Bonds {
  const bonds: Bonds = { duos: new Map(), duosOf: new Map(), cooperative: new Set(synergies.cooperativeBonds.map(([a, b]) => pairKey(a, b))), rivals: new Set(), rivalsOf: new Map() };
  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };
  for (const duo of synergies.duos) {
    bonds.duos.set(pairKey(...duo.heroes), duo);
    for (const id of duo.heroes) push(bonds.duosOf, id, duo);
  }
  for (const [a, b] of synergies.rivals) {
    bonds.rivals.add(pairKey(a, b));
    push(bonds.rivalsOf, a, b);
    push(bonds.rivalsOf, b, a);
  }
  return bonds;
}

/** L'altra identità del duo. */
export const duoPartner = (duo: Duo, characterId: string): string => (duo.heroes[0] === characterId ? duo.heroes[1] : duo.heroes[0]);

/** Costruisce i dati di gioco. Non valida: chiamare validateCatalog prima (vedi loadGameData). */
export function buildGameData(raw: RawCatalog, ruleset: Ruleset): GameData {
  const powersById = new Map(raw.powers.powers.map((p) => [p.id, p]));
  const powerTagsById = resolvePowerTags(raw.powers.powers, raw.powerTags);
  const heroesById = new Map(raw.heroes.heroes.map((h) => [h.id, h]));
  const derived = new Map(raw.heroes.heroes.map((h) => [h.id, deriveHero(h, ruleset, powersById, powerTagsById)]));
  const missions = sortMissions(raw.missions.missions);
  return {
    ruleset,
    dataVersion: raw.heroes.meta.dataVersion,
    taxonomy: raw.taxonomy,
    powers: raw.powers.powers,
    powersById,
    powerTagsById,
    tagLabels: raw.powerTags.labels ?? {},
    heroes: raw.heroes.heroes,
    heroesById,
    derived,
    missions,
    missionsById: new Map(missions.map((m) => [m.id, m])),
    synergies: raw.synergies,
    bonds: indexBonds(raw.synergies),
    missionSetId: raw.missions.meta.missionSetId,
  };
}

export function getHero(data: GameData, heroId: string): HeroVariant {
  const h = data.heroesById.get(heroId);
  if (!h) throw new DomainError('UNKNOWN_HERO', `Eroe sconosciuto: ${heroId}`);
  return h;
}

export function getDerived(data: GameData, heroId: string): HeroDerived {
  const d = data.derived.get(heroId);
  if (!d) throw new DomainError('UNKNOWN_HERO', `Eroe sconosciuto: ${heroId}`);
  return d;
}

/** Errore di dominio esplicito (input non valido), mai mutazione silenziosa dello stato. */
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
