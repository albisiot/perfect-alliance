/**
 * Strategie di generazione delle offerte del draft ("come arrivano gli eroi").
 * Ogni strategia è registrata per ID: aggiungere un nuovo modo di proporre i personaggi
 * significa aggiungere una strategia, senza toccare il motore di draft.
 */
import { getDerived, getHero, pairKey, type GameData, type HeroDerived } from './catalog';
import type { Rng } from './rng';
import { DRAFT_DIMENSIONS, type DraftCondition, type DraftDimension, type DraftOffer, type HeroVariant, type Role, type RosterSlot } from './types';

export type AssignableHero = { hero: HeroVariant; derived: HeroDerived; validRoles: Role[] };

export type OfferContext = {
  data: GameData;
  round: number; // 1-based
  /** Eroi già in squadra, con il loro ruolo. */
  team: readonly RosterSlot[];
  freeRoles: Role[];
  assignable: AssignableHero[];
  /** Chiavi delle condizioni già offerte in questo draft (da non ripetere salvo necessità). */
  usedConditionKeys: ReadonlySet<string>;
  /** Chiavi da escludere sempre (es. l'offerta corrente durante un reroll). */
  excludeKeys: ReadonlySet<string>;
  rng: Rng;
  /** Stream uguale in tutti i round della partita, per ciò che si decide una volta sola (es. i round dei duo). */
  runRng: Rng;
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

/**
 * Gruppo di eroi che rispettano le stesse condizioni: chiave (`conditionKey`), dimensioni unite da «+»
 * (es. "faction+origin") e numero di identità distinte. Gli eroi del gruppo si raccolgono solo per quello
 * estratto (`identitiesMatching`).
 */
type Bucket = { key: string; group: string; conditions: DraftCondition[]; size: number };

const byKey = (a: Bucket, b: Bucket) => (a.key < b.key ? -1 : 1);

/** Varianti che rispettano tutte le condizioni, raggruppate per identità (nessuna condizione: tutte). */
function identitiesMatching(assignable: AssignableHero[], conditions: DraftCondition[]): Map<string, string[]> {
  const identities = new Map<string, string[]>();
  for (const entry of assignable) {
    if (!conditions.every((c) => satisfiesCondition(entry, c))) continue;
    const list = identities.get(entry.hero.characterId);
    if (list) list.push(entry.hero.id);
    else identities.set(entry.hero.characterId, [entry.hero.id]);
  }
  return identities;
}

/**
 * Tutte le coppie di condizioni su dimensioni diverse (in ordine di DRAFT_DIMENSIONS) con le identità che le
 * rispettano. Con 337 identità sono decine di migliaia di combinazioni per offerta: per
 * contarle si usano indici numerici dei valori e un contatore per coppia, invece di chiavi testuali e mappe di
 * eroi per ogni gruppo, che erano la parte più lenta del draft (D-041).
 */
function pairBuckets(assignable: AssignableHero[], dims: DraftDimension[]): Bucket[] {
  const valueIds = dims.map(() => new Map<string, number>());
  const valueNames: string[][] = dims.map(() => []);
  const idOf = (d: number, v: string) => {
    let id = valueIds[d].get(v);
    if (id === undefined) {
      id = valueNames[d].length;
      valueIds[d].set(v, id);
      valueNames[d].push(v);
    }
    return id;
  };
  const values = assignable.map((entry) => dims.map((dim, d) => dimensionValues(dim, entry).map((v) => idOf(d, v))));
  // Varianti in ordine di identità: così ogni identità si conta una volta sola per gruppo (vedi `last`).
  const identityIds = new Map<string, number>();
  const identityOf = assignable.map((e) => {
    let k = identityIds.get(e.hero.characterId);
    if (k === undefined) identityIds.set(e.hero.characterId, (k = identityIds.size));
    return k;
  });
  const order = assignable.map((_, e) => e).sort((x, y) => identityOf[x] - identityOf[y] || x - y);

  const buckets: Bucket[] = [];
  for (let i = 0; i < dims.length; i++) {
    for (let j = i + 1; j < dims.length; j++) {
      const nB = valueNames[j].length;
      const size = new Int32Array(valueNames[i].length * nB);
      const last = new Int32Array(size.length).fill(-1);
      for (const e of order) {
        const k = identityOf[e];
        for (const a of values[e][i]) {
          for (const b of values[e][j]) {
            const slot = a * nB + b;
            if (last[slot] !== k) {
              last[slot] = k;
              size[slot]++;
            }
          }
        }
      }
      const dA = dims[i];
      const dB = dims[j];
      const group = `${dA}+${dB}`;
      size.forEach((n, slot) => {
        if (n === 0) return;
        const va = valueNames[i][Math.floor(slot / nB)];
        const vb = valueNames[j][slot % nB];
        buckets.push({ key: `${dA}=${va}&${dB}=${vb}`, group, conditions: [{ dimension: dA, value: va }, { dimension: dB, value: vb }], size: n });
      });
    }
  }
  return buckets;
}

/** Condizioni singole con le identità che le rispettano (solo per il fallback). */
function singleBuckets(assignable: AssignableHero[], dims: DraftDimension[]): Bucket[] {
  const found = new Map<string, { bucket: Bucket; identities: Set<string> }>();
  for (const d of dims) {
    for (const entry of assignable) {
      for (const v of dimensionValues(d, entry)) {
        const key = `${d}=${v}`;
        let f = found.get(key);
        if (!f) found.set(key, (f = { bucket: { key, group: d, conditions: [{ dimension: d, value: v }], size: 0 }, identities: new Set() }));
        f.identities.add(entry.hero.characterId);
      }
    }
  }
  return [...found.values()].map(({ bucket, identities }) => ({ ...bucket, size: identities.size }));
}

/** Estrae al massimo `max` identità (una variante casuale per identità) e ordina per nome; `guest` c'è sempre. */
export function sampleCandidates(identities: Map<string, string[]>, max: number, rng: Rng, data: GameData, guest?: HeroVariant): string[] {
  const ids = [...identities.keys()].sort();
  const chosen = ids.length > max ? rng.shuffle(ids).slice(0, max) : ids;
  if (guest && !chosen.includes(guest.characterId)) chosen[chosen.length - 1] = guest.characterId;
  const heroIds = chosen.map((cid) => {
    if (cid === guest?.characterId) return guest.id;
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
  const identities = identitiesMatching(ctx.assignable, []);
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

/**
 * Offerta con due condizioni. Con `guest` (il compagno di duo) le condizioni sono scelte fra quelle che l'eroe rispetta e la
 * sua carta c'è sempre. Il resto dell'offerta non deve aiutare chi pesca a caso: niente fazioni già in squadra, che darebbero
 * l'affiliazione a ogni carta, e se possibile un'offerta piena, così il compagno è una carta su otto.
 */
function twoConditionsOffer(ctx: OfferContext, strategyId: string, guest?: AssignableHero): DraftOffer {
  const { data, rng } = ctx;
  const cfg = data.ruleset.draft;
  const weights = cfg.dimensionWeights;
  const tiers = [...new Set([...(guest ? [cfg.maxCandidates] : []), cfg.preferredMinIdentities, 2, 1])].filter((t) => t >= 1).sort((a, b) => b - a);
  const dims = DRAFT_DIMENSIONS.filter((d) => (weights[d] ?? 0) > 0);
  const teamFactions = new Set(ctx.team.flatMap((p) => getHero(data, p.heroId).factionIds));
  const guestValues = guest && new Set(dims.flatMap((d) => dimensionValues(d, guest).filter((v) => d !== 'faction' || !teamFactions.has(v)).map((v) => `${d}=${v}`)));

  const choose = (buckets: Bucket[], allowUsed: boolean): Bucket | null => {
    const pool = buckets.filter(
      (b) => !ctx.excludeKeys.has(b.key) && (allowUsed || !ctx.usedConditionKeys.has(b.key)) && (!guestValues || b.conditions.every((c) => guestValues.has(`${c.dimension}=${c.value}`))),
    );
    for (const tier of tiers) {
      const eligible = pool.filter((b) => b.size >= tier);
      if (eligible.length) {
        return pickGrouped(
          eligible.sort(byKey),
          (b) => b.group,
          (g) => g.split('+').reduce((p, d) => p * (weights[d as DraftDimension] ?? 1), 1),
          rng,
        );
      }
    }
    return null;
  };

  // 1) Coppie di condizioni
  const pairs = pairBuckets(ctx.assignable, dims);
  let chosen = choose(pairs, false) ?? choose(pairs, true);
  let fallback = false;

  // 2) Fallback: una sola condizione
  if (!chosen) {
    const singles = singleBuckets(ctx.assignable, dims);
    chosen = choose(singles, false) ?? choose(singles, true);
    fallback = true;
  }

  // 3) Fallback: scelta libera
  if (!chosen) return freeChoiceOffer(ctx, strategyId);

  const identities = identitiesMatching(ctx.assignable, chosen.conditions);
  return {
    round: ctx.round,
    strategyId,
    conditions: chosen.conditions,
    candidates: sampleCandidates(identities, cfg.maxCandidates, rng, data, guest?.hero),
    eligibleIdentities: identities.size,
    fallback,
    rerollIndex: ctx.rerollIndex,
  };
}

export const twoConditionsStrategy: OfferStrategy = {
  id: 'twoConditions',
  generate(ctx) {
    return twoConditionsOffer(ctx, this.id);
  },
};

// ---------------------------------------------------------------------------
// Strategia "duo" (D-086): due condizioni, e in alcuni round il compagno di un eroe già scelto
// ---------------------------------------------------------------------------

/** Round della partita in cui l'offerta porta un compagno: gli stessi per tutta la partita, mai il primo. */
export function duoRoundsOf(ctx: Pick<OfferContext, 'data' | 'runRng'>): Set<number> {
  const { rounds, duoRounds } = ctx.data.ruleset.draft;
  return new Set(ctx.runRng.shuffle(Array.from({ length: rounds - 1 }, (_, i) => i + 2)).slice(0, duoRounds));
}

/**
 * Un compagno, a caso, di chi è già in squadra, fra gli eroi assegnabili; undefined se non ce ne sono. Conta solo se il duo
 * può ancora funzionare: chi è in squadra è in uno dei suoi ruoli migliori, e al compagno ne resta libero uno dei suoi.
 */
function pickDuoPartner(ctx: OfferContext): AssignableHero | undefined {
  const ready = ctx.team.filter((p) => getDerived(ctx.data, p.heroId).duoRoles.includes(p.role)).map((p) => getHero(ctx.data, p.heroId).characterId);
  const partners = ctx.assignable.filter(
    (e) => e.validRoles.some((r) => e.derived.duoRoles.includes(r)) && ready.some((id) => ctx.data.bonds.duos.has(pairKey(id, e.hero.characterId))),
  );
  if (!partners.length) return undefined;
  const identity = ctx.rng.pick([...new Set(partners.map((e) => e.hero.characterId))].sort());
  return ctx.rng.pick(partners.filter((e) => e.hero.characterId === identity));
}

export const duoStrategy: OfferStrategy = {
  id: 'duo',
  generate(ctx) {
    return twoConditionsOffer(ctx, this.id, duoRoundsOf(ctx).has(ctx.round) ? pickDuoPartner(ctx) : undefined);
  },
};

// ---------------------------------------------------------------------------
// Strategia "randomPack" (sperimentale): un pacchetto di identità casuali senza vincoli
// ---------------------------------------------------------------------------

export const RANDOM_PACK_SIZE = 5;

export const randomPackStrategy: OfferStrategy = {
  id: 'randomPack',
  generate(ctx) {
    const identities = identitiesMatching(ctx.assignable, []);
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
  [duoStrategy.id, duoStrategy],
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
