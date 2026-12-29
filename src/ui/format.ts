/** Formattazione e ricerca nomi per la UI. Arrotondamenti solo in visualizzazione. */
import type { GameData } from '../domain/catalog';
import type { DraftCondition, DraftDimension, Role } from '../domain/types';
import { DIMENSION_LABELS } from './strings';

type Named = { id: string; name: string };
const cache = new WeakMap<GameData, Map<string, string>>();

/** Nome leggibile di una voce di tassonomia: `name(data, 'factions', 'guardians')`. */
export function name(data: GameData, group: 'universes' | 'factions' | 'origins' | 'powerCategories' | 'alignments' | 'powerTiers' | 'roles' | 'rarities' | 'missionTypes', id: string): string {
  let m = cache.get(data);
  if (!m) {
    m = new Map();
    const t = data.taxonomy;
    const groups: Record<string, Named[]> = {
      universes: t.universes,
      factions: t.factions,
      origins: t.origins,
      powerCategories: t.powerCategories,
      alignments: t.alignments,
      powerTiers: t.powerTiers,
      roles: t.roles,
      rarities: t.rarities,
      missionTypes: t.missionTypes,
    };
    for (const [g, list] of Object.entries(groups)) for (const e of list) m.set(`${g}:${e.id}`, e.name);
    cache.set(data, m);
  }
  return m.get(`${group}:${id}`) ?? id;
}

const variantCounts = new WeakMap<GameData, Map<string, number>>();

/** Nome della variante da mostrare solo se l'identità ne ha più di una. */
export function shownVariant(data: GameData, hero: { characterId: string; variantName: string }): string | null {
  let m = variantCounts.get(data);
  if (!m) {
    m = new Map();
    for (const h of data.heroes) m.set(h.characterId, (m.get(h.characterId) ?? 0) + 1);
    variantCounts.set(data, m);
  }
  return (m.get(hero.characterId) ?? 0) > 1 && hero.variantName ? hero.variantName : null;
}

export const roleName = (data: GameData, role: Role) => name(data, 'roles', role);

export function roleNames(data: GameData): Record<Role, string> {
  return Object.fromEntries(data.taxonomy.roles.map((r) => [r.id, r.name])) as Record<Role, string>;
}

const DIMENSION_GROUPS = {
  universe: 'universes',
  faction: 'factions',
  origin: 'origins',
  power: 'powerCategories',
  alignment: 'alignments',
  powerTier: 'powerTiers',
  role: 'roles',
} as const satisfies Record<DraftDimension, string>;

export function conditionText(data: GameData, c: DraftCondition): { label: string; value: string } {
  return { label: DIMENSION_LABELS[c.dimension], value: name(data, DIMENSION_GROUPS[c.dimension], c.value) };
}

/** Nomi di tutti i valori possibili di una dimensione del draft (per l'estrazione animata delle condizioni). */
export function dimensionValueNames(data: GameData, dimension: DraftDimension): string[] {
  return data.taxonomy[DIMENSION_GROUPS[dimension]].map((e) => e.name);
}

export const pct = (p: number, digits = 0) => `${(p * 100).toFixed(digits)}%`;

export const signed = (v: number, digits = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`;

/** Durata in minuti e secondi: «1:07». */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Probabilità molto piccole in forma leggibile ("1 su 3,2 milioni" o notazione scientifica). */
export function tinyProbability(p: number): string {
  if (p >= 0.001) return pct(p, 2);
  if (p <= 0) return '≈ 0';
  const oneIn = 1 / p;
  if (oneIn < 1e9) return `1 su ${Math.round(oneIn).toLocaleString('it-IT')}`;
  const exp = Math.floor(Math.log10(p));
  const mant = p / 10 ** exp;
  return `${mant.toFixed(1).replace('.', ',')} × 10^${exp}`;
}

/** Nome leggibile di un tag. I tag degli alleati possono essere anche `faction:…` e `origin:…`: valgono i nomi della tassonomia. */
export function tagLabel(data: GameData, tag: string): string {
  const [group, id] = tag.split(':');
  if (group === 'faction' && id) return `fazione ${name(data, 'factions', id)}`;
  if (group === 'origin' && id) return `origine ${name(data, 'origins', id)}`;
  return data.tagLabels[tag] ?? data.taxonomy.missionTags[tag] ?? tag.replace(/^(\w+):/, '').replace(/_/g, ' ');
}

/** Colore stabile derivato da un ID (avatar generati, nessuna immagine protetta). */
export function hueFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return h;
}

export function initials(fullName: string): string {
  const parts = fullName.replace(/[^\p{L}\s'-]/gu, '').split(/[\s'-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
