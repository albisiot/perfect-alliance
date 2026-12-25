/**
 * Contratti dati del dominio (sezione 4.3 della specifica, adattati).
 * Nessuna dipendenza da Preact, DOM o storage: solo tipi e costanti.
 */

export const ROLES = ['tank', 'assault', 'specialist', 'strategist', 'support'] as const;
export type Role = (typeof ROLES)[number];

export const STAT_KEYS = ['FOR', 'VEL', 'RES', 'INT', 'VOL', 'PER', 'ENE', 'MAG', 'PSI', 'COM', 'TEC', 'FUR'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
/** Interi nella scala configurata (default 0–99, vedi config.stats). */
export type Stats = Record<StatKey, number>;

export const UTILITY_KEYS = ['offense', 'defense', 'support', 'control', 'rescue', 'mobility'] as const;
export type UtilityKey = (typeof UTILITY_KEYS)[number];

export const MISSION_TYPES = [
  'combat',
  'rescue',
  'infiltration',
  'investigation',
  'magic',
  'cosmic',
  'mental',
  'catastrophe',
  'superboss',
] as const;
export type MissionType = (typeof MISSION_TYPES)[number];

export const ALIGNMENTS = ['hero', 'antihero', 'villain'] as const;
export type Alignment = (typeof ALIGNMENTS)[number];

export const POWER_TIERS = ['street', 'enhanced', 'elite', 'global', 'cosmic'] as const;
export type PowerTier = (typeof POWER_TIERS)[number];

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'absolute'] as const;
export type Rarity = (typeof RARITIES)[number];

export const DRAFT_DIMENSIONS = ['universe', 'faction', 'origin', 'power', 'alignment', 'powerTier', 'role'] as const;
export type DraftDimension = (typeof DRAFT_DIMENSIONS)[number];

// ---------------------------------------------------------------------------
// Poteri (master Excel importato)
// ---------------------------------------------------------------------------

export type PowerDefinition = {
  id: string;
  nameIt: string;
  nameEn: string;
  categoryId: string;
  subcategory: string;
  description: string;
  rarity: Rarity;
  utility: Record<UtilityKey, number>; // 0–100
  complementaryIds: string[];
  antagonistIds: string[];
  /** Vuoti nel catalogo pubblicato (D-019); nel file del gioco si tolgono se vuoti (D-042). */
  examplesMarvel?: string;
  examplesDC?: string;
  primaryStat: StatKey;
  // Documentazione del master Excel: presenti in powers.json, assenti nel file del gioco (D-042).
  origin?: string;
  evidence?: string;
  source?: string;
  notes?: string;
};

export type PowersFile = {
  meta: {
    dataVersion: string;
    sourceFile: string;
    sourceSheet: string;
    sourceSha256: string;
    count: number;
    categoryCount: number;
    /** 'excluded': esempi Marvel/DC rimossi dal catalogo distribuito (default). */
    editorialExamples?: 'included' | 'excluded';
  };
  powers: PowerDefinition[];
};

/** Regola dichiarativa per derivare i tag funzionali dai poteri. */
export type PowerTagRule = {
  /** Pattern: "volo" = token esatto, "elettric*" = prefisso di token, "campi_di_forza" = sottostringa dell'ID. */
  match: string[];
  tags: string[];
  /** Limita la regola a determinate categorie (facoltativo). */
  categories?: string[];
};

export type PowerTagConfig = {
  version: string;
  /** Tag assegnati a tutti i poteri di una categoria. */
  categoryTags: Record<string, string[]>;
  rules: PowerTagRule[];
  /** Tag aggiuntivi per singolo potere. */
  add: Record<string, string[]>;
  /** Sostituzione completa dei tag derivati per singolo potere. */
  replace: Record<string, string[]>;
  /** Descrizioni leggibili dei tag (per UI e documentazione). */
  labels: Record<string, string>;
};

export type PowerAssignment = { powerId: string; mastery: number }; // intero 1–100

// ---------------------------------------------------------------------------
// Personaggi
// ---------------------------------------------------------------------------

export type PassiveEffect = {
  id: string;
  name: string;
  description: string;
  missionTypes: MissionType[];
  requiredMissionTags?: string[]; // tutti richiesti
  requiredAllyTags?: string[]; // coperti dagli altri membri (escluso il possessore)
  scoreDelta: number; // da -8 a +8
};

export type HeroVariant = {
  id: string;
  characterId: string;
  name: string;
  variantName: string;
  universeId: string;
  factionIds: string[];
  originIds: string[];
  powers: PowerAssignment[];
  alignment: Alignment;
  powerTier: PowerTier;
  stats: Stats;
  roleAffinity: Record<Role, number>;
  passive: PassiveEffect;
  /** Nome dell'abilità speciale (D-087); quanto vale dipende da statistiche, ruolo e missione. */
  specialName: string;
  bio: string;
  imageUrl?: string;
};

export type HeroesFile = { meta: { dataVersion: string }; heroes: HeroVariant[] };

/** `special`: categoria di missioni in cui l'eroe usa la sua abilità speciale, scelta a squadra completa (D-087). */
export type RosterSlot = { heroId: string; role: Role; special?: MissionType };

// ---------------------------------------------------------------------------
// Missioni
// ---------------------------------------------------------------------------

export type Mission = {
  id: string;
  title: string;
  type: MissionType;
  difficulty: number; // 1–100
  tags: string[];
  requiredPowerTags: string[];
  utilityWeights: Partial<Record<UtilityKey, number>>; // somma = 1
  primaryRoles: Role[];
  statWeights: Partial<Record<StatKey, number>>; // somma = 1
  description?: string;
};

export type MissionsFile = { meta: { dataVersion: string; missionSetId: string }; missions: Mission[] };

// ---------------------------------------------------------------------------
// Tassonomia
// ---------------------------------------------------------------------------

export type TaxonomyEntry = { id: string; name: string; description?: string };

export type Taxonomy = {
  meta: { dataVersion: string };
  universes: TaxonomyEntry[];
  factions: (TaxonomyEntry & { generic: boolean })[];
  origins: TaxonomyEntry[];
  powerCategories: (TaxonomyEntry & { sourceName: string })[];
  alignments: TaxonomyEntry[];
  powerTiers: TaxonomyEntry[];
  roles: TaxonomyEntry[];
  rarities: (TaxonomyEntry & { sourceName: string; order: number })[];
  missionTypes: TaxonomyEntry[];
  missionTags: Record<string, string>;
};

// ---------------------------------------------------------------------------
// Sinergie (regole dichiarative interpretate dal motore)
// ---------------------------------------------------------------------------

export type SynergyRule =
  | { id: string; type: 'sharedFaction'; label: string; minMembers: number; delta: number }
  /** Duo in squadra (D-086): vale in ogni missione. */
  | { id: string; type: 'duoBond'; label: string; deltaPerDuo: number; limit: number }
  /** Mossa combinata di un duo (D-086): vale solo nelle categorie di missioni del duo. */
  | { id: string; type: 'duoMove'; label: string; deltaPerDuo: number; limit: number }
  | { id: string; type: 'declaredPairs'; label: string; pairs: 'rivals'; deltaPerPair: number; limit: number }
  | { id: string; type: 'moralConflict'; label: string; delta: number }
  | { id: string; type: 'captainFitCrowd'; label: string; threshold: number; minMembers: number; delta: number }
  | { id: string; type: 'distinctPowerFamilies'; label: string; min: number; delta: number }
  | { id: string; type: 'complementaryCombos'; label: string; deltaPerCombo: number; limit: number };

export type SynergyCombo = {
  id: string;
  label: string;
  tagsA: string[]; // almeno uno
  tagsB: string[]; // almeno uno, da un eroe diverso
  missionTypes: MissionType[];
  missionTags?: string[]; // tutti richiesti
};

/** Duo dinamico (D-086): due identità legate e la loro mossa combinata, forte solo in certe categorie di missioni. */
export type Duo = {
  heroes: [string, string]; // characterId
  move: string;
  missionTypes: MissionType[];
};

export type SynergiesFile = {
  meta: { dataVersion: string };
  rules: SynergyRule[];
  duos: Duo[];
  rivals: [string, string][];
  cooperativeBonds: [string, string][]; // legami hero–villain che annullano il conflitto morale
  combos: SynergyCombo[];
};

// ---------------------------------------------------------------------------
// Draft
// ---------------------------------------------------------------------------

export type DraftCondition = { dimension: DraftDimension; value: string };

export type DraftOffer = {
  round: number;
  strategyId: string;
  conditions: DraftCondition[]; // 2 normalmente, 1 o 0 nel fallback
  candidates: string[]; // ID varianti, ordinati per nome
  /** Identità eleggibili prima del campionamento (per metriche). */
  eligibleIdentities: number;
  fallback: boolean;
  rerollIndex: number;
};

// ---------------------------------------------------------------------------
// Simulazione
// ---------------------------------------------------------------------------

export type Modifier = { id: string; label: string; delta: number };

export type SlotContribution = {
  heroId: string | null;
  role: Role;
  base: number;
  roleFit: number;
  primaryFactor: number;
  value: number;
};

export type ScoreBreakdown = {
  missionId: string;
  contributions: SlotContribution[];
  core: number;
  coverage: {
    value: number;
    required: string[];
    best: { heroId: string; powerId: string; mastery: number; utility: number; fit: number } | null;
  };
  captain: { heroId: string | null; captainFit: number; value: number };
  synergy: { items: Modifier[]; raw: number; value: number };
  passives: { items: Modifier[]; raw: number; value: number };
  /** Abilità speciale usata nella missione (D-087); `heroId` null se nessuno la usa qui. */
  special: { heroId: string | null; value: number };
  /** Nucleo + modificatori, prima del distacco. */
  rawTotal: number;
  /** Dopo il distacco (D-081), prima del limite 0–100. */
  amplified: number;
  total: number;
};

export type MissionResult = {
  missionId: string;
  type: MissionType;
  success: boolean;
  teamScore: number;
  difficulty: number;
  probability: number;
  roll: number;
  contributions: Record<string, number>;
  modifiers: Modifier[];
  breakdown: ScoreBreakdown;
};
