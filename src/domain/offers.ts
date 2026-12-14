/**
 * Strategie di generazione delle offerte del draft ("come arrivano gli eroi").
 * Ogni strategia è registrata per ID: aggiungere un nuovo modo di proporre i personaggi
 * significa aggiungere una strategia, senza toccare il motore di draft.
 */
import type { GameData, HeroDerived } from './catalog';
import type { Rng } from './rng';
import { DRAFT_DIMENSIONS, type DraftCondition, type DraftDimension, type DraftOffer, type HeroVariant, type Role } from './types';

export type AssignableHero = { hero: HeroVariant; derived: HeroDerived; validRoles: Role[] };

export type OfferContext = {
  data: GameData;
  round: number; // 1-based
  freeRoles: Role[];
  assignable: AssignableHero[];
  /** Chiavi delle condizioni già offerte in questo draft (da non ripetere salvo necessità). */
  usedConditionKeys: ReadonlySet<string>;
  /** Chiavi da escludere sempre (es. l'offerta corrente durante un reroll). */
  excludeKeys: ReadonlySet<string>;
  rng: Rng;
  rerollIndex: number;
};

export type OfferStrategy = {
  id: string;
  generate(ctx: OfferContext): DraftOffer;
};

// ---------------------------------------------------------------------------
// Utilità comuni
// ---------------------------------------------------------------------------

export function dimensionValues(dim: DraftDimension, entry: AssignableHero): string[] {
  const { hero, derived, validRoles } = entry;
  switch (dim) {
    case 'universe':
      return [hero.universeId];
    case 'faction':
      return hero.factionIds;
    case 'origin':
      return hero.originIds;
    case 'power':
      return derived.categories;
    case 'alignment':
      return [hero.alignment];
    case 'powerTier':
      return [hero.powerTier];
    case 'role':
      return validRoles;
  }
}

export function conditionKey(conditions: DraftCondition[]): string {
  return conditions
    .slice()
    .sort((a, b) => DRAFT_DIMENSIONS.indexOf(a.dimension) - DRAFT_DIMENSIONS.indexOf(b.dimension) || (a.value < b.value ? -1 : 1))
    .map((c) => `${c.dimension}=${c.value}`)
    .join('&');
}

export function offerKey(offer: Pick<DraftOffer, 'conditions' | 'candidates' | 'strategyId'>): string {
  return offer.conditions.length ? conditionKey(offer.conditions) : `${offer.strategyId}:${offer.candidates.slice().sort().join(',')}`;
}

/** true se la variante soddisfa la condizione (per il ruolo: può occupare quel ruolo libero). */
export function satisfiesCondition(entry: AssignableHero, condition: DraftCondition): boolean {
  return dimensionValues(condition.dimension, entry).includes(condition.value);
}

type Bucket = { key: string; conditions: DraftCondition[]; identities: Map<string, string[]> };

function addToBucket(buckets: Map<string, Bucket>, conditions: DraftCondition[], entry: AssignableHero) {
  const key = conditionKey(conditions);
  let b = buckets.get(key);
  if (!b) buckets.set(key, (b = { key, conditions, identities: new Map() }));
  const list = b.identities.get(entry.hero.characterId);
  if (list) list.push(entry.hero.id);
  else b.identities.set(entry.hero.characterId, [entry.hero.id]);
}

/** Estrae al massimo `max` identità (una variante casuale per identità) e ordina per nome. */
export function sampleCandidates(identities: Map<string, string[]>, max: number, rng: Rng, data: GameData): string[] {
  const ids = [...identities.keys()].sort();
  const chosen = ids.length > max ? rng.shuffle(ids).slice(0, max) : ids;
  const heroIds = chosen.map((cid) => {
    const variants = identities.get(cid)!.slice().sort();
    return variants.length === 1 ? variants[0] : rng.pick(variants);
  });
  return heroIds.sort((a, b) => {
    const ha = data.heroesById.get(a)!;
    const hb = data.heroesById.get(b)!;
    return ha.name.localeCompare(hb.name, 'it') || ha.variantName.localeCompare(hb.variantName, 'it') || (a < b ? -1 : 1);
  });
}

/** Sceglie prima il gruppo (es. coppia di dimensioni) con pesi, poi un elemento uniforme nel gruppo. */
function pickGrouped<T>(items: T[], groupOf: (t: T) => string, groupWeight: (g: string) => number, rng: Rng): T {
  const groups = new Map<string, T[]>();
  for (const it of items) {
    const g = groupOf(it);
    const arr = groups.get(g);
    if (arr) arr.push(it);
    else groups.set(g, [it]);
  }
  const groupKeys = [...groups.keys()].sort();
  const g = rng.weighted(groupKeys, groupWeight);
  return rng.pick(groups.get(g)!);
}

function freeChoiceOffer(ctx: OfferContext, strategyId: string): DraftOffer {
  const identities = new Map<string, string[]>();
  for (const e of ctx.assignable) {
    const l = identities.get(e.hero.characterId);
    if (l) l.push(e.hero.id);
    else identities.set(e.hero.characterId, [e.hero.id]);
  }
  return {
    round: ctx.round,
    strategyId,
    conditions: [],
    candidates: sampleCandidates(identities, ctx.data.ruleset.draft.maxCandidates, ctx.rng, ctx.data),
    eligibleIdentities: identities.size,
    fallback: true,
    rerollIndex: ctx.rerollIndex,
  };
}

// ---------------------------------------------------------------------------
// Strategia "twoConditions" (sezione 5.1): due vincoli di dimensioni diverse
// ---------------------------------------------------------------------------

export const twoConditionsStrategy: OfferStrategy = {
  id: 'twoConditions',
  generate(ctx) {
    const { data, rng } = ctx;
    const cfg = data.ruleset.draft;
    const weights = cfg.dimensionWeights;
    const tiers = [...new Set([cfg.preferredMinIdentities, 2, 1])].filter((t) => t >= 1).sort((a, b) => b - a);

    const choose = (buckets: Bucket[], dimsOf: (b: Bucket) => DraftDimension[], allowUsed: boolean): Bucket | null => {
      const pool = buckets.filter((b) => !ctx.excludeKeys.has(b.key) && (allowUsed || !ctx.usedConditionKeys.has(b.key)));
      for (const tier of tiers) {
        const eligible = pool.filter((b) => b.identities.size >= tier);
        if (eligible.length) {
          return pickGrouped(
            eligible.sort((a, b) => (a.key < b.key ? -1 : 1)),
            (b) => dimsOf(b).join('+'),
            (g) => g.split('+').reduce((p, d) => p * (weights[d as DraftDimension] ?? 1), 1),
            rng,
          );
        }
      }
      return null;
    };

    // 1) Coppie di condizioni
    const pairBuckets = new Map<string, Bucket>();
    for (let i = 0; i < DRAFT_DIMENSIONS.length; i++) {
      for (let j = i + 1; j < DRAFT_DIMENSIONS.length; j++) {
        const dA = DRAFT_DIMENSIONS[i];
        const dB = DRAFT_DIMENSIONS[j];
        if ((weights[dA] ?? 0) <= 0 || (weights[dB] ?? 0) <= 0) continue;
        for (const entry of ctx.assignable) {
          for (const a of dimensionValues(dA, entry)) {
            for (const b of dimensionValues(dB, entry)) {
              addToBucket(pairBuckets, [{ dimension: dA, value: a }, { dimension: dB, value: b }], entry);
            }
          }
        }
      }
    }
    const pairs = [...pairBuckets.values()];
    const dimsOf = (b: Bucket) => b.conditions.map((c) => c.dimension);
    let chosen = choose(pairs, dimsOf, false) ?? choose(pairs, dimsOf, true);
    let fallback = false;

    // 2) Fallback: una sola condizione
    if (!chosen) {
      const singleBuckets = new Map<string, Bucket>();
      for (const d of DRAFT_DIMENSIONS) {
        if ((weights[d] ?? 0) <= 0) continue;
        for (const entry of ctx.assignable) for (const v of dimensionValues(d, entry)) addToBucket(singleBuckets, [{ dimension: d, value: v }], entry);
      }
      const singles = [...singleBuckets.values()];
      chosen = choose(singles, dimsOf, false) ?? choose(singles, dimsOf, true);
      fallback = true;
    }

    // 3) Fallback: scelta libera
    if (!chosen) return freeChoiceOffer(ctx, this.id);

    return {
      round: ctx.round,
      strategyId: this.id,
      conditions: chosen.conditions,
      candidates: sampleCandidates(chosen.identities, cfg.maxCandidates, rng, data),
      eligibleIdentities: chosen.identities.size,
      fallback,
      rerollIndex: ctx.rerollIndex,
    };
  },
};

// ---------------------------------------------------------------------------
// Strategia "randomPack" (sperimentale): un pacchetto di identità casuali senza vincoli
// ---------------------------------------------------------------------------

export const RANDOM_PACK_SIZE = 5;

export const randomPackStrategy: OfferStrategy = {
  id: 'randomPack',
  generate(ctx) {
    const identities = new Map<string, string[]>();
    for (const e of ctx.assignable) {
      const l = identities.get(e.hero.characterId);
      if (l) l.push(e.hero.id);
      else identities.set(e.hero.characterId, [e.hero.id]);
    }
    let candidates = sampleCandidates(identities, RANDOM_PACK_SIZE, ctx.rng, ctx.data);
    // In caso di reroll evita di riproporre lo stesso pacchetto, se possibile.
    for (let attempt = 0; attempt < 5 && ctx.excludeKeys.has(`${this.id}:${candidates.slice().sort().join(',')}`); attempt++) {
      candidates = sampleCandidates(identities, RANDOM_PACK_SIZE, ctx.rng, ctx.data);
    }
    return {
      round: ctx.round,
      strategyId: this.id,
      conditions: [],
      candidates,
      eligibleIdentities: identities.size,
      fallback: false,
      rerollIndex: ctx.rerollIndex,
    };
  },
};

const STRATEGIES = new Map<string, OfferStrategy>([
  [twoConditionsStrategy.id, twoConditionsStrategy],
  [randomPackStrategy.id, randomPackStrategy],
]);

export function registerOfferStrategy(strategy: OfferStrategy): void {
  STRATEGIES.set(strategy.id, strategy);
}

export function getOfferStrategy(id: string): OfferStrategy {
  const s = STRATEGIES.get(id);
  if (!s) throw new Error(`Strategia di offerta sconosciuta: ${id}`);
  return s;
}
