import type { DraftDimension, MissionType, Rarity, StatKey } from './types';

/**
 * Versione del motore: cambia quando cambiano algoritmi o la derivazione dei numeri casuali.
 * Fa parte del seed dei roll delle missioni: due versioni diverse non sono confrontabili.
 */
export const ENGINE_VERSION = '1.1.0';

export type RatingBand = { grade: 'S' | 'A' | 'B' | 'C' | 'D'; minExpectedWins: number };

export type Ruleset = {
  id: string;
  version: string;
  stats: {
    min: number;
    max: number;
    /** Moltiplicatore verso la scala interna 0–100 (1 per la scala 0–99, 10 per la scala 0–10). */
    engineMultiplier: number;
  };
  roles: { minAffinity: number };
  roleFit: { base: number; affinityWeight: number };
  /**
   * Specializzazione: la media pesata delle statistiche si allontana da `pivot` di `factor` volte
   * (1 = nessun effetto), poi resta fra 0 e 100. Fa contare di più i punti forti dell'eroe nella missione.
   */
  specialization: { pivot: number; factor: number };
  primaryFactor: { primary: number; secondary: number };
  coreWeights: number[];
  coverage: { min: number; range: number; masteryBase: number; utilityWeight: number };
  captain: { weights: Partial<Record<StatKey, number>>; pivot: number; factor: number };
  synergyCap: { min: number; max: number };
  passiveCap: { min: number; max: number };
  passiveDelta: { min: number; max: number };
  teamScoreClamp: { min: number; max: number };
  probability: { advantageBias: number; temperature: number; min: number; max: number };
  mastery: { min: number; max: number };
  draft: {
    rounds: number;
    conditionsPerOffer: number;
    preferredMinIdentities: number;
    maxCandidates: number;
    maxRerolls: number;
    dimensionWeights: Record<DraftDimension, number>;
    /** Rarità escluse dal draft standard (un eroe che ne possiede una non entra nel pool). */
    excludedRarities: Rarity[];
  };
  classic: {
    missionCount: number;
    missionCounts: Record<MissionType, number>;
    difficultyBands: { id: string; min: number; max: number; count: number }[];
    /**
     * Missioni per partita di ogni categoria in ogni fascia di difficoltà (D-077): ogni partita le pesca
     * dall'archivio di `missions.json` con il proprio seed. Le somme devono dare `missionCounts` e il
     * `count` delle fasce; l'archivio deve averne almeno altrettante per casella.
     */
    missionDraw: Record<MissionType, Record<string, number>>;
  };
  perfectMissionThreshold: number;
  rating: RatingBand[];
};

/**
 * Ruleset di default. Tutti i numeri di bilanciamento stanno qui, versionati.
 * Scala statistiche 0–99 (decisione D-002 in docs/DECISIONS.md): per tornare alla scala 0–10
 * impostare max = 10 e engineMultiplier = 10, poi riscalare heroes.json.
 */
export const DEFAULT_RULESET: Ruleset = {
  id: 'classic',
  version: '0.4.0-s99',
  stats: { min: 0, max: 99, engineMultiplier: 1 },
  roles: { minAffinity: 50 },
  // D-077: il ruolo giusto, la specializzazione e i ruoli chiave della missione contano di più
  // (prima base 0,85 / affinità 0,15, nessuna specializzazione, ruolo non chiave 0,9).
  roleFit: { base: 0.7, affinityWeight: 0.3 },
  specialization: { pivot: 50, factor: 2 },
  primaryFactor: { primary: 1.0, secondary: 0.8 },
  coreWeights: [0.35, 0.25, 0.18, 0.13, 0.09],
  coverage: { min: -7, range: 12, masteryBase: 0.5, utilityWeight: 0.5 },
  captain: { weights: { INT: 0.45, VOL: 0.35, COM: 0.2 }, pivot: 60, factor: 0.1 },
  synergyCap: { min: -8, max: 8 },
  passiveCap: { min: -10, max: 10 },
  passiveDelta: { min: -8, max: 8 },
  teamScoreClamp: { min: 0, max: 100 },
  // Calibrato col benchmark (docs/BALANCE_REPORT.md): la specifica partiva da bias 12 / temperatura 5,
  // con cui il 100-0 della strategia Balanced risultava ~0,001% (target 0,1–2%). Con le regole di D-077
  // il bias passa da 17 a 8,5: la strategia Balanced resta attorno a 91–92 successi, quella casuale scende.
  probability: { advantageBias: 8.5, temperature: 3.5, min: 0.005, max: 0.9995 },
  mastery: { min: 1, max: 100 },
  draft: {
    rounds: 5,
    conditionsPerOffer: 2,
    preferredMinIdentities: 3,
    maxCandidates: 8,
    maxRerolls: 1,
    dimensionWeights: {
      universe: 1,
      faction: 1.2,
      origin: 1,
      power: 1,
      alignment: 0.6,
      powerTier: 0.8,
      role: 0.8,
    },
    excludedRarities: ['mythic', 'absolute'],
  },
  classic: {
    missionCount: 100,
    missionCounts: {
      combat: 25,
      rescue: 15,
      infiltration: 10,
      investigation: 10,
      magic: 10,
      cosmic: 10,
      mental: 10,
      catastrophe: 5,
      superboss: 5,
    },
    // D-077: difficoltà più vicine fra loro (prima 36–49, 50–65, 66–80, 81–90): le facili non si vincono più
    // senza pensarci e le superboss non sono quasi impossibili.
    difficultyBands: [
      { id: 'easy', min: 43, max: 52, count: 30 },
      { id: 'medium', min: 53, max: 63, count: 40 },
      { id: 'hard', min: 64, max: 74, count: 25 },
      { id: 'superboss', min: 75, max: 81, count: 5 },
    ],
    missionDraw: {
      combat: { easy: 8, medium: 11, hard: 6 },
      rescue: { easy: 5, medium: 7, hard: 3 },
      infiltration: { easy: 3, medium: 4, hard: 3 },
      investigation: { easy: 4, medium: 4, hard: 2 },
      magic: { easy: 3, medium: 4, hard: 3 },
      cosmic: { easy: 3, medium: 4, hard: 3 },
      mental: { easy: 3, medium: 4, hard: 3 },
      catastrophe: { easy: 1, medium: 2, hard: 2 },
      superboss: { superboss: 5 },
    },
  },
  perfectMissionThreshold: 0.99,
  rating: [
    { grade: 'S', minExpectedWins: 98 },
    { grade: 'A', minExpectedWins: 90 },
    { grade: 'B', minExpectedWins: 80 },
    { grade: 'C', minExpectedWins: 65 },
    { grade: 'D', minExpectedWins: -Infinity },
  ],
};

/** Copia profonda con override parziale (utile per test e benchmark). */
export function withRuleset(overrides: DeepPartial<Ruleset>, base: Ruleset = DEFAULT_RULESET): Ruleset {
  return deepMerge(base, overrides) as Ruleset;
}

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

function deepMerge(base: unknown, over: unknown): unknown {
  if (over === undefined) return structuredClone(base);
  if (Array.isArray(over) || typeof over !== 'object' || over === null) return over;
  const out: Record<string, unknown> = { ...(structuredClone(base) as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    out[k] = deepMerge((base as Record<string, unknown>)?.[k], v);
  }
  return out;
}
