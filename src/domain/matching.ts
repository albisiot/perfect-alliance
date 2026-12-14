/**
 * Fattibilità del roster: matching bipartito ruoli liberi -> identità (characterId) residue.
 * Algoritmo di Kuhn (cammini aumentanti): al massimo 5 ruoli, quindi costo trascurabile.
 */
import type { GameData } from './catalog';
import type { HeroVariant, Role } from './types';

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
