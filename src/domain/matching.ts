/**
 * Fattibilità del roster: matching bipartito ruoli liberi -> identità (characterId) residue.
 * Algoritmo di Kuhn (cammini aumentanti) per la verifica singola; `RosterFeasibility` per le verifiche in blocco.
 */
import type { GameData } from './catalog';
import { ROLES, type HeroVariant, type Role } from './types';

/** Ruoli coperti da ciascuna identità (unione delle varianti ammesse). */
export function identityRoleMap(
  data: GameData,
  usedCharacterIds: ReadonlySet<string>,
  heroFilter: (h: HeroVariant) => boolean = () => true,
): Map<string, Set<Role>> {
  const map = new Map<string, Set<Role>>();
  for (const h of data.heroes) {
    if (usedCharacterIds.has(h.characterId) || !heroFilter(h)) continue;
    const d = data.derived.get(h.id)!;
    let set = map.get(h.characterId);
    if (!set) map.set(h.characterId, (set = new Set()));
    d.eligibleRoles.forEach((r) => set!.add(r));
  }
  return map;
}

/** true se ogni ruolo può essere assegnato a un'identità distinta. */
export function hasPerfectMatching(roles: readonly Role[], identities: Map<string, Set<Role>>): boolean {
  if (roles.length === 0) return true;
  if (identities.size < roles.length) return false;
  const ids = [...identities.keys()];
  const matchOfIdentity = new Map<string, number>(); // identità -> indice ruolo
  const tryAssign = (roleIdx: number, seen: Set<string>): boolean => {
    for (const id of ids) {
      if (seen.has(id) || !identities.get(id)!.has(roles[roleIdx])) continue;
      seen.add(id);
      const current = matchOfIdentity.get(id);
      if (current === undefined || tryAssign(current, seen)) {
        matchOfIdentity.set(id, roleIdx);
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < roles.length; i++) if (!tryAssign(i, new Set())) return false;
  return true;
}

/** Verifica che i ruoli liberi siano ancora completabili con le identità non usate. */
export function canCompleteRoster(
  freeRoles: readonly Role[],
  usedCharacterIds: ReadonlySet<string>,
  data: GameData,
  heroFilter?: (h: HeroVariant) => boolean,
): boolean {
  return hasPerfectMatching(freeRoles, identityRoleMap(data, usedCharacterIds, heroFilter));
}

/** Maschera di bit dei ruoli (un bit per ruolo). */
export function roleMask(roles: Iterable<Role>): number {
  let m = 0;
  for (const r of roles) m |= 1 << ROLES.indexOf(r);
  return m;
}

/** Maschera dei ruoli idonei di ogni variante, calcolata una volta per catalogo. */
const eligibleMasks = new WeakMap<GameData, Map<string, number>>();
function eligibleMask(data: GameData, heroId: string): number {
  let masks = eligibleMasks.get(data);
  if (!masks) eligibleMasks.set(data, (masks = new Map([...data.derived].map(([id, d]) => [id, roleMask(d.eligibleRoles)]))));
  return masks.get(heroId)!;
}

const popcount = (x: number) => {
  let n = 0;
  for (; x; x &= x - 1) n++;
  return n;
};

/**
 * Indice di fattibilità equivalente a `canCompleteRoster`, pensato per valutare molti eroi sullo stesso stato.
 * Conta le identità per insieme di ruoli coperti (con 5 ruoli al massimo 32 combinazioni) e applica la
 * condizione di Hall: esiste un'assegnazione dei ruoli liberi a identità distinte se e solo se, per ogni
 * sottoinsieme S di quei ruoli, almeno |S| identità coprono un ruolo di S.
 * Costruzione O(eroi), poi ogni domanda costa al più 32 × 32 passi ed è memorizzata: valutare tutto il
 * catalogo diventa lineare invece che quadratico.
 */
export class RosterFeasibility {
  private readonly counts = new Array<number>(1 << ROLES.length).fill(0);
  private readonly maskOfIdentity = new Map<string, number>();
  private readonly memo = new Map<number, boolean>();

  constructor(data: GameData, usedCharacterIds: ReadonlySet<string>, heroFilter?: (h: HeroVariant) => boolean) {
    // Come identityRoleMap, ma con maschere di bit invece di insiemi: si costruisce a ogni scelta e a ogni offerta (D-041).
    for (const h of data.heroes) {
      if (usedCharacterIds.has(h.characterId) || (heroFilter && !heroFilter(h))) continue;
      this.maskOfIdentity.set(h.characterId, (this.maskOfIdentity.get(h.characterId) ?? 0) | eligibleMask(data, h.id));
    }
    for (const m of this.maskOfIdentity.values()) this.counts[m]++;
  }

  /** true se i ruoli liberi restano completabili senza usare l'identità indicata. */
  canComplete(freeRoles: readonly Role[], withoutIdentity?: string): boolean {
    const free = roleMask(freeRoles);
    const removed = withoutIdentity === undefined ? -1 : (this.maskOfIdentity.get(withoutIdentity) ?? -1);
    const key = free * 64 + removed + 1;
    const cached = this.memo.get(key);
    if (cached !== undefined) return cached;
    let ok = true;
    for (let s = free; s > 0 && ok; s = (s - 1) & free) {
      let covering = 0;
      for (let m = 1; m < this.counts.length; m++) if (m & s) covering += this.counts[m] - (m === removed ? 1 : 0);
      if (covering < popcount(s)) ok = false;
    }
    this.memo.set(key, ok);
    return ok;
  }
}
