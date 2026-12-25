/**
 * Motore di draft: stato della partita, offerte, scelte, reroll, capitano.
 * Funzioni pure: ogni operazione restituisce un nuovo stato e rifiuta input non validi
 * con DomainError, senza mutare lo stato originale.
 */
import { DomainError, getDerived, getHero, type GameData } from './catalog';
import { ENGINE_VERSION } from './config';
import { RosterFeasibility } from './matching';
import { getMode } from './modes';
import { getOfferStrategy, offerKey, satisfiesCondition, type AssignableHero } from './offers';
import { streamFor } from './rng';
import { ROLES, type DraftOffer, type HeroVariant, type MissionType, type Role, type RosterSlot } from './types';

export const RUN_SCHEMA_VERSION = 1;

export type RunPhase = 'draft' | 'confirmation' | 'simulated';

export type RunState = {
  schemaVersion: number;
  runId: string;
  seed: string;
  modeId: string;
  dataVersion: string;
  engineVersion: string;
  rulesetVersion: string;
  picks: RosterSlot[];
  currentOffer: DraftOffer | null;
  /** Offerte da cui è stata effettuata una scelta, una per round. */
  offerHistory: DraftOffer[];
  rerollsUsed: number;
  captainId: string | null;
  phase: RunPhase;
};

export type RoleStatus = 'ok' | 'taken' | 'affinity' | 'condition' | 'blocked';
export type RoleExplanation = { role: Role; status: RoleStatus; affinity: number };

const isDraftable = (data: GameData) => (h: HeroVariant) => getDerived(data, h.id).draftable;

export function freeRoles(state: Pick<RunState, 'picks'>): Role[] {
  const taken = new Set(state.picks.map((p) => p.role));
  return ROLES.filter((r) => !taken.has(r));
}

export function usedCharacterIds(state: Pick<RunState, 'picks'>, data: GameData): Set<string> {
  return new Set(state.picks.map((p) => getHero(data, p.heroId).characterId));
}

/** Ruoli liberi che l'eroe può occupare lasciando completabili gli altri, senza la sua identità. */
function rolesKeepingRosterFeasible(index: RosterFeasibility, free: Role[], hero: HeroVariant, minAffinity: number): Role[] {
  return free.filter((r) => hero.roleAffinity[r] >= minAffinity && index.canComplete(free.filter((x) => x !== r), hero.characterId));
}

/** Ruoli che l'eroe può occupare ora senza rendere impossibile il completamento (ignora le condizioni dell'offerta). */
export function feasibleRoles(state: Pick<RunState, 'picks'>, hero: HeroVariant, data: GameData): Role[] {
  const used = usedCharacterIds(state, data);
  if (used.has(hero.characterId) || !getDerived(data, hero.id).draftable) return [];
  const index = new RosterFeasibility(data, used, isDraftable(data));
  return rolesKeepingRosterFeasible(index, freeRoles(state), hero, data.ruleset.roles.minAffinity);
}

/** Tutti gli eroi proponibili nello stato attuale, con i ruoli validi. Lineare nel numero di eroi. */
export function assignableHeroes(state: Pick<RunState, 'picks'>, data: GameData): AssignableHero[] {
  const used = usedCharacterIds(state, data);
  const free = freeRoles(state);
  const minAffinity = data.ruleset.roles.minAffinity;
  const index = new RosterFeasibility(data, used, isDraftable(data));
  const out: AssignableHero[] = [];
  for (const hero of data.heroes) {
    if (used.has(hero.characterId) || !getDerived(data, hero.id).draftable) continue;
    const validRoles = rolesKeepingRosterFeasible(index, free, hero, minAffinity);
    if (validRoles.length) out.push({ hero, derived: getDerived(data, hero.id), validRoles });
  }
  return out;
}

export function generateOffer(state: RunState, data: GameData, rerollIndex = 0, excludeKeys: ReadonlySet<string> = new Set()): DraftOffer {
  const mode = getMode(state.modeId);
  const strategy = getOfferStrategy(mode.offerStrategyId);
  const round = state.picks.length + 1;
  const assignable = assignableHeroes(state, data);
  if (assignable.length === 0) throw new DomainError('DRAFT_BLOCKED', 'Nessun personaggio assegnabile: il catalogo non permette di completare la squadra');
  const usedConditionKeys = new Set(state.offerHistory.map((o) => offerKey(o)));
  return strategy.generate({
    data,
    round,
    team: state.picks,
    freeRoles: freeRoles(state),
    assignable,
    usedConditionKeys,
    excludeKeys,
    rng: streamFor(state.seed, 'offer', state.modeId, round, rerollIndex),
    runRng: streamFor(state.seed, 'offer-run', state.modeId),
    rerollIndex,
  });
}

export type CreateRunInput = { runId: string; seed: string; modeId: string };

export function createRun(input: CreateRunInput, data: GameData): RunState {
  if (!input.seed) throw new DomainError('INVALID_SEED', 'Seed mancante');
  getMode(input.modeId);
  const base: RunState = {
    schemaVersion: RUN_SCHEMA_VERSION,
    runId: input.runId,
    seed: input.seed,
    modeId: input.modeId,
    dataVersion: data.dataVersion,
    engineVersion: ENGINE_VERSION,
    rulesetVersion: data.ruleset.version,
    picks: [],
    currentOffer: null,
    offerHistory: [],
    rerollsUsed: 0,
    captainId: null,
    phase: 'draft',
  };
  return { ...base, currentOffer: generateOffer(base, data) };
}

/** Ruoli selezionabili per un candidato dell'offerta corrente (condizioni + fattibilità). */
export function getValidRoles(state: RunState, heroId: string, data: GameData): Role[] {
  return explainRoles(state, heroId, data)
    .filter((e) => e.status === 'ok')
    .map((e) => e.role);
}

/** Spiega, ruolo per ruolo, perché un candidato può o non può occuparlo. */
export function explainRoles(state: RunState, heroId: string, data: GameData): RoleExplanation[] {
  const hero = getHero(data, heroId);
  const offer = state.currentOffer;
  const taken = new Set(state.picks.map((p) => p.role));
  const roleCondition = offer?.conditions.find((c) => c.dimension === 'role')?.value as Role | undefined;
  const feasible = new Set(feasibleRoles(state, hero, data));
  const inOffer = !!offer && offer.candidates.includes(heroId);
  return ROLES.map((role) => {
    const affinity = hero.roleAffinity[role];
    let status: RoleStatus;
    if (taken.has(role)) status = 'taken';
    else if (affinity < data.ruleset.roles.minAffinity) status = 'affinity';
    else if (roleCondition && roleCondition !== role) status = 'condition';
    else if (!feasible.has(role) || !inOffer) status = 'blocked';
    else status = 'ok';
    return { role, status, affinity };
  });
}

export function commitPick(state: RunState, heroId: string, role: Role, data: GameData): RunState {
  if (state.phase !== 'draft') throw new DomainError('WRONG_PHASE', 'Il draft è già concluso');
  const offer = state.currentOffer;
  if (!offer) throw new DomainError('NO_OFFER', 'Nessuna offerta attiva');
  if (!offer.candidates.includes(heroId)) throw new DomainError('NOT_OFFERED', `${heroId} non fa parte dell'offerta corrente`);
  const hero = getHero(data, heroId);
  if (usedCharacterIds(state, data).has(hero.characterId)) throw new DomainError('DUPLICATE_IDENTITY', `${hero.name} è già in squadra (stessa identità)`);
  const valid = feasibleRoles(state, hero, data);
  const entry: AssignableHero = { hero, derived: getDerived(data, heroId), validRoles: valid };
  for (const c of offer.conditions) {
    if (!satisfiesCondition(entry, c)) throw new DomainError('CONDITION_FAILED', `${hero.name} non rispetta la condizione ${c.dimension}=${c.value}`);
    if (c.dimension === 'role' && c.value !== role) throw new DomainError('ROLE_CONDITION', `Questa offerta richiede il ruolo ${c.value}`);
  }
  if (!getValidRoles(state, heroId, data).includes(role)) throw new DomainError('INVALID_ROLE', `${hero.name} non può occupare il ruolo ${role}`);

  const picks = [...state.picks, { heroId, role }];
  const next: RunState = {
    ...state,
    picks,
    offerHistory: [...state.offerHistory, offer],
    currentOffer: null,
  };
  if (picks.length >= data.ruleset.draft.rounds) {
    return { ...next, phase: 'confirmation', captainId: defaultCaptain(picks, data) };
  }
  return { ...next, currentOffer: generateOffer(next, data) };
}

export function canReroll(state: RunState, data: GameData): boolean {
  if (state.phase !== 'draft' || !state.currentOffer) return false;
  if (state.rerollsUsed >= data.ruleset.draft.maxRerolls) return false;
  return rerollCandidate(state, data) !== null;
}

function rerollCandidate(state: RunState, data: GameData): DraftOffer | null {
  const current = state.currentOffer!;
  const currentKey = offerKey(current);
  const offer = generateOffer(state, data, state.rerollsUsed + 1, new Set([currentKey]));
  if (offerKey(offer) === currentKey) return null;
  // Un fallback peggiore di un'offerta regolare non è un'alternativa valida.
  if (offer.fallback && !current.fallback) return null;
  return offer;
}

/** Reroll (max uno per partita): sostituisce l'offerta corrente; se non ci sono alternative non viene consumato. */
export function rerollOffer(state: RunState, data: GameData): RunState {
  if (state.phase !== 'draft' || !state.currentOffer) throw new DomainError('WRONG_PHASE', 'Reroll disponibile solo durante il draft');
  if (state.rerollsUsed >= data.ruleset.draft.maxRerolls) throw new DomainError('NO_REROLL', 'Reroll già utilizzato');
  const offer = rerollCandidate(state, data);
  if (!offer) return state;
  return { ...state, currentOffer: offer, rerollsUsed: state.rerollsUsed + 1 };
}

/** Capitano predefinito: CaptainFit più alto, spareggio per ID. */
export function defaultCaptain(picks: RosterSlot[], data: GameData): string | null {
  let best: { id: string; fit: number } | null = null;
  for (const p of picks) {
    const fit = getDerived(data, p.heroId).captainFit;
    if (!best || fit > best.fit || (fit === best.fit && p.heroId < best.id)) best = { id: p.heroId, fit };
  }
  return best?.id ?? null;
}

export function setCaptain(state: RunState, heroId: string): RunState {
  if (state.phase !== 'confirmation') throw new DomainError('WRONG_PHASE', 'Il capitano si sceglie a draft completato, prima della simulazione');
  if (!state.picks.some((p) => p.heroId === heroId)) throw new DomainError('NOT_IN_ROSTER', `${heroId} non fa parte della squadra`);
  return { ...state, captainId: heroId };
}

/**
 * Assegna l'abilità speciale di un eroe a una categoria di missioni (D-087). Ogni categoria ne accetta una sola: se
 * è già di un compagno, i due si scambiano (il compagno resta senza se questo eroe non l'aveva ancora assegnata).
 */
export function setSpecial(state: RunState, heroId: string, type: MissionType): RunState {
  if (state.phase !== 'confirmation') throw new DomainError('WRONG_PHASE', 'Le abilità speciali si assegnano a draft completato, prima della simulazione');
  const slot = state.picks.find((p) => p.heroId === heroId);
  if (!slot) throw new DomainError('NOT_IN_ROSTER', `${heroId} non fa parte della squadra`);
  const picks = state.picks.map((p) => (p === slot ? { ...p, special: type } : p.special === type ? { ...p, special: slot.special } : p));
  return { ...state, picks };
}

export const specialsReady = (state: Pick<RunState, 'picks'>): boolean => state.picks.every((p) => p.special);

export function markSimulated(state: RunState): RunState {
  if (state.phase !== 'confirmation') throw new DomainError('WRONG_PHASE', 'Simulazione già eseguita o draft incompleto');
  if (!state.captainId) throw new DomainError('NO_CAPTAIN', 'Capitano non selezionato');
  if (!specialsReady(state)) throw new DomainError('NO_SPECIALS', "Manca l'abilità speciale di almeno un eroe");
  return { ...state, phase: 'simulated' };
}
