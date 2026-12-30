/**
 * Potenziamenti dell'arena (D-093): dopo ogni ondata se ne sceglie uno su tre e vale fino alla fine del combattimento.
 * Ogni offerta ha un potenziamento d'attacco, uno di difesa e uno per una mossa di un eroe della squadra, così la
 * scelta dipende da chi si è portato. Qui ci sono carte e testi; gli effetti sono in `world.ts`.
 */
import type { Rng } from '../domain/rng';
import type { ArenaHero, Effect, Move } from './kits';

type Boon = { name: string; icon: string; help: string; side: 'attack' | 'guard'; max: number };

export const BOONS = {
  power: { name: 'Mano pesante', icon: '✊︎', help: 'Tutta la squadra fa il 20% di danni in più.', side: 'attack', max: 2 },
  haste: { name: 'Ritmo serrato', icon: '⟳', help: 'Le mosse di tutti si ricaricano il 30% prima.', side: 'attack', max: 2 },
  charge: { name: 'Adrenalina', icon: '✸', help: 'La mossa finale si carica il 60% più in fretta.', side: 'attack', max: 1 },
  burn: { name: 'Braci', icon: '♨︎', help: 'Chi è colpito da una mossa brucia: metà del danno in più, un po’ alla volta.', side: 'attack', max: 1 },
  spark: { name: 'Scintilla', icon: '⚡︎', help: 'Ogni terzo attacco a segno lancia una scarica su tre nemici.', side: 'attack', max: 1 },
  giant: { name: 'Cacciatore di giganti', icon: '⚔︎', help: 'Più 40% di danni ai capisquadra e al boss.', side: 'attack', max: 1 },
  entrance: { name: 'Ingresso esplosivo', icon: '✹', help: 'Chi entra in campo travolge i nemici vicini, al massimo ogni 4 secondi.', side: 'attack', max: 1 },
  momentum: { name: 'Slancio', icon: '»', help: 'Ogni nemico sconfitto toglie un secondo e mezzo alle ricariche e carica un po’ la finale.', side: 'attack', max: 1 },
  vital: { name: 'Tempra', icon: '♥︎', help: 'Tutti hanno il 25% di vita in più, da subito.', side: 'guard', max: 2 },
  leech: { name: 'Colpi vitali', icon: '✚', help: 'Gli attacchi semplici ridanno come vita un quinto del danno.', side: 'guard', max: 1 },
  bench: { name: 'Panchina d’oro', icon: '☕︎', help: 'Chi aspetta fuori recupera vita cinque volte più in fretta.', side: 'guard', max: 1 },
  shelter: { name: 'Cambio riparato', icon: '⬢', help: 'Chi entra in campo ha uno scudo per 2 secondi e mezzo, al massimo ogni 4.', side: 'guard', max: 1 },
  swift: { name: 'Passo svelto', icon: '➤', help: 'Tutti corrono il 20% più veloci: si schiva meglio.', side: 'guard', max: 1 },
  breath: { name: 'Ultimo respiro', icon: '☥', help: 'Una volta sola, chi sta per cadere resta in piedi e torna con tutta la vita.', side: 'guard', max: 1 },
  revive: { name: 'Rinforzi', icon: '⛑︎', help: 'Rimette in piedi chi è caduto, con più di metà della vita.', side: 'guard', max: 4 },
} satisfies Record<string, Boon>;
export type BoonId = keyof typeof BOONS;

/** Un potenziamento della squadra, oppure la mossa di un eroe da migliorare (3 = la finale). */
export type Card = { id: BoonId } | { id: 'move'; slot: number; move: 0 | 1 | 2 | 3 };

/** Quanto crescono i numeri di una mossa migliorata. */
const GROWTH: Partial<Record<string, number>> = { damage: 1.6, radius: 1.25, length: 1.25, width: 1.25, range: 1.2, distance: 1.2, stun: 1.3, share: 1.4 };
/** Mosse in cui `time` è quanto dura l'effetto e non quanto ci mette la mossa. */
const LASTING: ReadonlySet<Effect['type']> = new Set(['shield', 'vanish', 'mark', 'charm', 'field', 'helpers', 'boost', 'slow']);
const COUNTS = new Set(['jumps', 'targets']);
export const PLUS_COOLDOWN = 0.7;
/** Con la mossa cresce anche l'eroe: da sola, su uno di cinque, valeva molto meno di una carta per tutta la squadra. */
export const TRAINED = { damage: 1.25, hp: 0.3, heal: 0.5 };

export function improve(move: Move): Move {
  const effect = Object.fromEntries(
    Object.entries(move.effect).map(([key, v]) => {
      if (typeof v !== 'number') return [key, v];
      if (key === 'time') return [key, LASTING.has(move.effect.type) ? v * 1.5 : v];
      return [key, COUNTS.has(key) ? v + 2 : v * (GROWTH[key] ?? 1)];
    }),
  ) as Effect;
  return { ...move, effect, cooldown: move.cooldown * PLUS_COOLDOWN };
}

function helpFor({ effect, cooldown }: Move): string {
  const gains = [
    'damage' in effect && 'fa il 60% di danni in più',
    'share' in effect && 'cura il 40% in più',
    LASTING.has(effect.type) && 'dura metà in più',
    ('jumps' in effect || 'targets' in effect) && 'colpisce due nemici in più',
    ('radius' in effect || 'length' in effect) && 'arriva più lontano',
    cooldown > 0 && 'si ricarica prima',
  ].filter((g): g is string => !!g);
  const text = gains.length > 1 ? `${gains.slice(0, -1).join(', ')} e ${gains.at(-1)}` : gains[0];
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

/** Testi della carta; `base` ricorda che cosa fa la mossa da migliorare. `kits` sono gli eroi della squadra, nell'ordine dei posti. */
export function describeCard(card: Card, kits: ArenaHero[]): { name: string; icon: string; help: string; base?: string } {
  if (card.id !== 'move') return BOONS[card.id];
  const { moves, finisher } = kits[card.slot];
  const move = [...moves, finisher][card.move];
  return { name: `${move.name} +`, icon: move.icon, help: `${helpFor(move)} L’eroe: +30% vita, +25% danni e recupera metà vita.`, base: move.help };
}

/** `out`: posto di chi non può scendere in campo, e quindi nemmeno essere rialzato. */
type Squad = { kits: ArenaHero[]; standing: boolean[]; out?: number | null; owned: Card[] };

/** Le tre carte da mostrare: una d'attacco, una di difesa, una per un eroe in piedi e una sua mossa. */
export function drawCards({ kits, standing, out, owned }: Squad, rng: Rng): Card[] {
  const pick = <T,>(list: T[]): T => list[Math.floor(rng.next() * list.length)];
  const ofSide = (side: Boon['side']): Card => {
    const ids = (Object.keys(BOONS) as BoonId[]).filter((id) => id !== 'revive' && BOONS[id].side === side && owned.filter((c) => c.id === id).length < BOONS[id].max);
    return { id: pick(ids) };
  };
  const plus = kits.flatMap((_, slot) =>
    standing[slot] ? ([0, 1, 2, 3] as const).filter((move) => !owned.some((c) => c.id === 'move' && c.slot === slot && c.move === move)).map((move) => ({ id: 'move' as const, slot, move })) : [],
  );
  // Con qualcuno a terra si può sempre scegliere di rialzarlo.
  return [ofSide('attack'), standing.some((up, slot) => !up && slot !== out) ? { id: 'revive' } : ofSide('guard'), pick(plus)];
}
