/**
 * Chi si affronta nell'arena (D-101): il campione del Cartello Cromo e i dieci superboss del catalogo. Solo dati: quanto
 * reggono e picchiano, chi li accompagna e il disegno del loro attacco speciale. Le regole sono in `world.ts`, l'aspetto
 * dei superboss e dei loro servitori in `foe-looks.ts`.
 *
 * Ogni attacco speciale è un disegno di zone rosse che si schiva in un modo solo suo: è ciò che rende diverso un
 * superboss dall'altro.
 */
import type { Rng } from '../domain/rng';
import type { Vec } from './world';

/** Una zona rossa di un attacco speciale e che cosa succede quando è piena. */
export type Blast = {
  shape: 'circle' | 'line' | 'arc' | 'ring';
  /** Centro o punto di partenza; se manca è il boss. `follow`: dov'è l'eroe quando la zona compare. */
  pos?: Vec;
  follow?: true;
  facing?: number;
  radius: number;
  /** Buco di un anello: lì dentro si è al sicuro. */
  hole?: number;
  length?: number;
  /** Secondi prima che compaia e secondi che ci mette a riempirsi. */
  delay?: number;
  total: number;
  damage: number;
  knock?: number;
  /** A chi viene preso: secondi di stordimento, di passo lento e di mosse bloccate. */
  stun?: number;
  slow?: number;
  hush?: number;
  /** Lascia a terra una pozza che fa male a chi ci resta. */
  pool?: { radius: number; time: number; damage: number };
  /** Ne nasce un servitore. */
  hatch?: true;
  /** Qualcosa cade dal cielo mentre si riempie. */
  falls?: true;
};

export type Special = {
  name: string;
  /** Come si schiva: compare sotto il nome del boss mentre lo fa. */
  tip: string;
  /** Secondi fra uno e l'altro (meno quando è infuriato) e secondi in cui il boss resta fermo a farlo. */
  every: number;
  hold: number;
  /** Trascina l'eroe verso di sé prima di colpire. */
  pull?: true;
  /** Compare alle spalle dell'eroe; infuriato, più volte di fila. */
  warp?: true;
  plan: (o: { at: Vec; to: Vec; facing: number; rage: number; rng: Rng }) => Blast[];
};

export type Foe = {
  /** Aspetto del boss, dei suoi servitori e dei loro capi. */
  figure: string;
  minion: string;
  chief: string;
  hp: number;
  speed: number;
  /** Danni di martellata, spazzata e carica. */
  smash: number;
  swing: number;
  charge: number;
  /** Quanto gli fanno i colpi fisici e quelli dei poteri. */
  takes: { physical: number; power: number };
  /** Colore dei suoi effetti. */
  color: number;
  special?: Special;
};

export const MARTELLO: Foe = {
  figure: 'boss', minion: 'sgherro', chief: 'caposquadra', hp: 3900, speed: 4.5, smash: 74, swing: 46, charge: 60, takes: { physical: 1, power: 0.75 }, color: 0xff7a1a,
};

const { PI } = Math;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const by = (p: Vec, a: number, far: number): Vec => ({ x: p.x + Math.sin(a) * far, z: p.z + Math.cos(a) * far });

type Stats = Partial<Pick<Foe, 'speed' | 'smash' | 'swing' | 'charge' | 'takes'>>;
const superboss = (figure: string, minion: string, color: number, hp: number, special: Special, more: Stats = {}): Foe => ({
  figure, minion, chief: `${minion}+`, color, hp, special, speed: 4.4, smash: 80, swing: 50, charge: 66, takes: { physical: 1, power: 0.9 }, ...more,
});

export const SUPERBOSSES = {
  'superboss-01': superboss('tiranno', 'automa', 0xff6a2a, 3300, {
    name: 'Croce di fuoco', tip: 'Resta negli spazi fra un raggio e l\'altro', every: 8.5, hold: 2.1,
    plan: ({ facing }) => range(8).map((i) => ({ shape: 'line', facing: facing + (i % 4) * (PI / 2) + (i > 3 ? PI / 4 : 0), radius: 0.85, length: 15, delay: i > 3 ? 0.75 : 0, total: 1.15, damage: 67, knock: 5 })),
  }),
  'superboss-02': superboss('regina-incubi', 'ombra', 0xd56bff, 3000, {
    name: 'Sonno nero', tip: 'Non fermarti: i cerchi nascono sotto i tuoi piedi', every: 8, hold: 1.3,
    plan: ({ rage }) => range(4 + Math.round(rage * 2)).map((i) => ({ shape: 'circle', follow: true, radius: 2.1, delay: i * 0.5, total: 0.95, damage: 48, stun: 1 })),
  }, { smash: 72, speed: 4.2 }),
  'superboss-03': superboss('sovrano', 'demone', 0xff3b1f, 3400, {
    name: 'Gola dell\'Abisso', tip: 'Ti trascina a sé: corri via prima che esploda', every: 9, hold: 1.9, pull: true,
    plan: () => [{ shape: 'circle', radius: 5.6, total: 1.6, damage: 91, knock: 9 }],
  }),
  'superboss-04': superboss('idra', 'rettile', 0x8be04a, 3150, {
    name: 'Tre morsi', tip: 'Passa fra un morso e l\'altro e non restare nelle pozze', every: 7.5, hold: 1.5,
    plan: ({ at, facing, rng }) => range(3).map((i) => {
      const a = facing + (i - 1) * 0.62;
      return { shape: 'line', facing: a, radius: 1.05, length: 9.5, total: 1.05, damage: 65, knock: 5, pool: { radius: 1.9, time: 6, damage: 18 }, pos: by(at, a, 0.6 + rng.next() * 0.2) };
    }),
  }),
  'superboss-05': superboss('eclissi', 'frammento', 0xffb340, 3100, {
    name: 'Pioggia di stelle', tip: 'Cerca lo spazio vuoto fra un cerchio e l\'altro', every: 8.5, hold: 1.4,
    plan: ({ to, rage, rng }) => range(7 + Math.round(rage * 4)).map((i) => ({
      shape: 'circle', ...(i % 3 ? { pos: by(to, rng.next() * PI * 2, 2.4 + rng.next() * 4.6) } : { follow: true }), radius: 2, delay: i * 0.24, total: 1.2, damage: 60, knock: 4, falls: true,
    })),
  }, { speed: 4.2 }),
  'superboss-06': superboss('matrona', 'larva', 0xc8f04a, 3000, {
    name: 'Covata', tip: 'Allontanati dalle uova, poi elimina chi ne esce', every: 10, hold: 1.2,
    plan: ({ at, to, facing }) => range(3).map((i) => ({ shape: 'circle', pos: i ? by(at, facing + (i === 1 ? 1.1 : -1.1), 3.4) : { ...to }, radius: 2.3, total: 1.3, damage: 53, knock: 5, hatch: true })),
  }, { speed: 4.7 }),
  'superboss-07': superboss('re-spettrale', 'spettro', 0x6fffd8, 3100, {
    name: 'Passo spettrale', tip: 'Ricompare alle tue spalle: muoviti subito', every: 7.5, hold: 0.95, warp: true,
    plan: () => [{ shape: 'circle', radius: 3.2, total: 0.8, damage: 62, knock: 6 }],
  }, { speed: 4.2 }),
  'superboss-08': superboss('colosso', 'maceria', 0xffa050, 3800, {
    name: 'Terremoto', tip: 'Prima colpisce vicino, poi lontano: esci e rientra', every: 8.5, hold: 2.1,
    plan: () => [{ shape: 'circle', radius: 4.2, total: 1.05, damage: 74, knock: 4 }, { shape: 'ring', hole: 4.2, radius: 10, delay: 0.75, total: 1.15, damage: 67, knock: 3 }],
  }, { speed: 3.9, smash: 92, swing: 60 }),
  'superboss-09': superboss('mente', 'servo', 0xff7ac8, 4100, {
    name: 'Onda mentale', tip: 'Corri verso il centro: lì non colpisce', every: 8.5, hold: 1.7,
    // Infuriata ne manda una seconda: bisogna restarle vicino.
    plan: ({ rage }) => range(rage > 0.5 ? 2 : 1).map((i) => ({ shape: 'ring', hole: 3.3, radius: 13, delay: i * 1.3, total: 1.5, damage: 62, hush: 3 })),
  }, { smash: 86, swing: 54, speed: 4.4 }),
  'superboss-10': superboss('tessitore', 'ingranaggio', 0x7ac4ff, 3400, {
    name: 'Lancette', tip: 'Gira insieme alle lancette: chi viene preso rallenta', every: 8.5, hold: 2.6,
    plan: ({ facing, rng }) => {
      const way = rng.next() < 0.5 ? 1 : -1;
      // Partono di lato: c'è il tempo di capire da che parte girano.
      return range(12).map((i) => ({ shape: 'line', facing: facing + way * (PI / 2.6 + Math.floor(i / 2) * (PI / 7)) + (i % 2) * PI, radius: 0.95, length: 13, delay: Math.floor(i / 2) * 0.27, total: 0.95, damage: 55, slow: 2.5 }));
    },
  }),
} satisfies Record<string, Foe>;
export type SuperbossId = keyof typeof SUPERBOSSES;
