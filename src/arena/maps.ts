/**
 * I sei campi (D-095, D-096, D-106): dove si cammina, che cosa sta in mezzo, da dove arrivano i nemici e dove sono le cose
 * da fare. Solo dati: le regole di muri e percorsi sono in `terrain.ts`, quelle degli obiettivi in `objectives.ts`, l'aspetto
 * in `scenery.ts` e `scenery-prime.ts`. Misure in metri, −z è lontano dalla telecamera.
 */
import type { Vec } from './world';

export type Disc = Vec & { r: number };
/** Rettangolo; `turn` è il giro intorno all'asse verticale, come in Three.js. */
export type Box = Vec & { w: number; d: number; turn?: number };
/** Pezzo di pavimento. Dove due pezzi si toccano devono sovrapporsi di un paio di metri: ci si passa col corpo intero. */
export type Floor = Disc | Box;
/** Ostacolo rotondo: ci si gira intorno, i colpi a distanza passano. `h` è l'altezza. */
export type Block = Disc & { look: 'rock' | 'tree' | 'column' | 'obelisk' | 'tank' | 'reactor' | 'table' | 'basalt' | 'ice' | 'carousel' | 'tent'; h: number };
/** Ostacolo squadrato: se è più alto di `TALL` ferma anche i colpi a distanza. */
export type Wall = Box & { look: 'ruin' | 'cabin' | 'vent' | 'crate' | 'planter' | 'console' | 'car' | 'truck' | 'booth'; h: number };
export const TALL = 1.7;
/** Piattaforma più in basso, fuori dal campo, dove i compagni combattono per finta: `y` è la quota del suo pavimento. */
export type Aside = Disc & { y: number };

export type ArenaMap = {
  floors: Floor[];
  /** Quanti dei `floors`, dalla fine, sono passaggi: ponti, corridoi, passerelle. */
  links: number;
  /** Intorno ai pavimenti ci sono muri, che fermano i colpi; altrimenti c'è il vuoto, sopra cui passano. */
  closed?: true;
  /** Fra due ostacoli, o fra un ostacolo e il bordo, o non ci si sta o ci passa anche chi è più grosso: niente strettoie. */
  blocks: Block[];
  walls: Wall[];
  start: Vec;
  /** Da dove arrivano i nemici. */
  entries: Vec[];
  /** Portale a cui portare i cristalli e posti in cui compaiono. */
  gate?: Vec;
  spots?: Vec[];
  /** Quadri da riparare, uno per tappa, e da dove parte chi li ripara. */
  posts?: Vec[];
  ward?: Vec;
  /** Zone da conquistare, macchine da distruggere e nascondigli dei bersagli: ogni tappa ne pesca qualcuno. */
  zones?: Vec[];
  machines?: Vec[];
  hideouts?: Vec[];
  /** Strada di chi si scorta: la partenza e una fermata per tappa. */
  route?: Vec[];
  /** Fuga: da dove sale la lava, un rifugio per tappa e, poco prima, la frana che sbarra la strada. */
  source?: Vec;
  shelters?: Vec[];
  slides?: Vec[];
  /** Dove combattono i compagni di chi è in campo: almeno uno per ognuno, sparsi intorno all'arena. */
  asides: Aside[];
};
/** Lo stesso posto anche dall'altro lato. */
const twice = (list: Aside[]): Aside[] => list.flatMap((a) => [a, { ...a, x: -a.x }]);

/** Ponte fra due isole: entra di un paio di metri in tutte e due. */
function bridge(a: Disc, b: Disc, w = 4): Box {
  const gap = Math.hypot(b.x - a.x, b.z - a.z);
  const [ux, uz] = [(b.x - a.x) / gap, (b.z - a.z) / gap];
  const [from, to] = [a.r - 2.3, gap - b.r + 2.3];
  return { x: a.x + (ux * (from + to)) / 2, z: a.z + (uz * (from + to)) / 2, w, d: to - from, turn: Math.atan2(ux, uz) };
}

// --- Rift: cinque isole, il tempio in rovina con il portale sulla più lontana ------------------------------------------

const SOUTH: Disc = { x: 0, z: 14, r: 7.5 };
const ISLET: Disc = { x: 0, z: -1, r: 4.2 };
const WEST: Disc = { x: -16, z: -2, r: 6.5 };
const EAST: Disc = { x: 16, z: -2, r: 6.5 };
const TEMPLE: Disc = { x: 0, z: -17, r: 8 };

export const RIFT: ArenaMap = {
  floors: [SOUTH, ISLET, WEST, EAST, TEMPLE, bridge(SOUTH, ISLET), bridge(ISLET, TEMPLE), bridge(SOUTH, WEST), bridge(SOUTH, EAST), bridge(WEST, TEMPLE), bridge(EAST, TEMPLE)],
  links: 6,
  start: { x: 0, z: 14 },
  gate: { x: 0, z: -20 },
  spots: [
    { x: -20.4, z: 0.5 }, { x: -16.5, z: 2.9 }, { x: -15.6, z: -6.6 }, { x: 20.6, z: -2 }, { x: 16.2, z: 3 }, { x: 15.4, z: -6.7 }, { x: 5.6, z: 14 }, { x: -3.5, z: 19 }, { x: -2.7, z: -1 },
  ],
  blocks: [
    { x: -6, z: 15.9, r: 1.1, h: 1.7, look: 'rock' }, { x: 4.95, z: 18.05, r: 0.9, h: 1.4, look: 'rock' }, { x: 0, z: -1, r: 0.75, h: 3, look: 'obelisk' }, { x: -18.8, z: -3.6, r: 0.8, h: 4.2, look: 'tree' },
    { x: 18.8, z: -5, r: 0.55, h: 2.6, look: 'column' }, { x: 18.9, z: 0.8, r: 0.55, h: 1.5, look: 'column' },
    // Le colonne del tempio: intere davanti, spezzate dietro.
    { x: -2.9, z: -10.4, r: 0.6, h: 3, look: 'column' }, { x: 2.9, z: -10.4, r: 0.6, h: 3, look: 'column' }, { x: -6.9, z: -18.5, r: 0.6, h: 2.2, look: 'column' }, { x: 6.9, z: -18.5, r: 0.6, h: 3, look: 'column' },
    { x: -4.7, z: -22.9, r: 0.6, h: 3.2, look: 'column' }, { x: 4.7, z: -22.9, r: 0.6, h: 1.8, look: 'column' },
  ],
  walls: [
    { x: -6.1, z: -20.8, w: 3, d: 0.8, turn: 1.02, h: 1.9, look: 'ruin' }, { x: 6.1, z: -20.8, w: 3, d: 0.8, turn: -1.02, h: 1.5, look: 'ruin' },
    { x: 16, z: -1.8, w: 3.4, d: 0.8, turn: 0.5, h: 1.2, look: 'ruin' },
  ],
  hideouts: [{ x: -20.4, z: 0.5 }, { x: -15.6, z: -6.4 }, { x: 20.6, z: -2 }, { x: 16.2, z: 3 }, { x: 0, z: -20.5 }, { x: -3.5, z: 19 }],
  entries: [{ x: -4.5, z: 18.6 }, { x: 5.8, z: 16 }, { x: 2.8, z: -1 }, { x: -20.8, z: -4 }, { x: -13.8, z: -0.6 }, { x: 20.6, z: -5 }, { x: 13.4, z: 0.6 }, { x: -3.2, z: -15.4 }, { x: 3.2, z: -15.4 }],
  asides: twice([{ x: 7, z: -0.6, y: -3, r: 2.4 }, { x: 5.2, z: -7.4, y: -3.4, r: 2.2 }, { x: 10.4, z: 10.6, y: -2.8, r: 2.5 }, { x: 17, z: -12.6, y: -3.2, r: 2.6 }, { x: 11.6, z: -19.4, y: -3, r: 2.5 }]),
};

// --- Astral: sala centrale, quattro stanze e i corridoi che le uniscono --------------------------------------------------

export const ASTRAL: ArenaMap = {
  closed: true,
  floors: [
    { x: 0, z: 0, w: 14, d: 12 }, { x: -17.5, z: 0, w: 11, d: 12 }, { x: 0, z: -15.5, w: 13, d: 10 }, { x: 17.5, z: 0, w: 11, d: 12 }, { x: 0, z: 15.5, w: 13, d: 10 },
    { x: -9.5, z: 0, w: 9, d: 4 }, { x: 9.5, z: 0, w: 9, d: 4 }, { x: 0, z: -8.25, w: 4, d: 8.5 }, { x: 0, z: 8.25, w: 4, d: 8.5 },
    // I due corridoi ad angolo: dal reattore alla plancia e dalla serra alla stiva.
    { x: -17.5, z: -10.75, w: 4, d: 13.5 }, { x: -12, z: -15.5, w: 15, d: 4 }, { x: 17.5, z: 10.75, w: 4, d: 13.5 }, { x: 12, z: 15.5, w: 15, d: 4 },
  ],
  links: 8,
  start: { x: 1.5, z: 3 },
  ward: { x: -2.4, z: 2.4 },
  machines: [{ x: -21.2, z: -4.6 }, { x: 3.2, z: -18.8 }, { x: 21.2, z: -4.6 }, { x: -4.4, z: 12.4 }, { x: 3.4, z: 16.6 }],
  posts: [{ x: -21.7, z: -5.1 }, { x: 3.2, z: -19.2 }, { x: 21.7, z: -5.1 }, { x: -4.4, z: 11.9 }],
  blocks: [{ x: 0, z: -0.6, r: 1.3, h: 0.9, look: 'table' }, { x: -17.6, z: 1.4, r: 1.5, h: 2.4, look: 'reactor' }],
  walls: [
    { x: -2.4, z: -16.4, w: 3.4, d: 1, h: 1, look: 'console' }, { x: -6, z: -12.2, w: 1, d: 2.2, h: 1, look: 'console' },
    { x: 14.4, z: 2.9, w: 1.3, d: 3, h: 0.8, look: 'planter' }, { x: 17.4, z: -1.6, w: 3.4, d: 1.3, h: 0.8, look: 'planter' }, { x: 22.35, z: 2.2, w: 1.3, d: 3, h: 0.8, look: 'planter' },
    { x: -5.5, z: 18, w: 2, d: 1.7, h: 1.4, look: 'crate' }, { x: 0.4, z: 19, w: 1.7, d: 1.7, h: 1.4, look: 'crate' }, { x: 5.5, z: 11.3, w: 2, d: 1.6, h: 1.4, look: 'crate' },
  ],
  entries: [
    { x: 5.6, z: -4.6 }, { x: 5.6, z: 4.6 }, { x: -5.6, z: -4.6 }, { x: -21.4, z: 4.4 }, { x: -13.4, z: 4.6 }, { x: 5, z: -12 }, { x: -5.2, z: -19 }, { x: 13.4, z: -4.6 }, { x: 21.8, z: 4.9 }, { x: 5, z: 18.8 }, { x: -5.4, z: 15 },
    { x: -17.5, z: -15.5 }, { x: 17.5, z: 15.5 },
  ],
  asides: [
    ...twice([{ x: 11, z: -10, y: -2, r: 2.5 }, { x: 11, z: 9.2, y: -2, r: 2.5 }, { x: 26.6, z: -4, y: -2.4, r: 2.5 }]),
    { x: -10, z: -22, y: -2.4, r: 2.5 }, { x: 10.6, z: -19, y: -2.4, r: 2.5 }, { x: -10.8, z: 16.6, y: -2.4, r: 2.5 },
  ],
};

// --- Eclipse: due tetti con il vuoto in mezzo e due passerelle -----------------------------------------------------------

export const ECLIPSE: ArenaMap = {
  floors: [{ x: 0, z: 0, w: 20, d: 18 }, { x: 24.5, z: -2, w: 18, d: 20 }, { x: 12.75, z: -5, w: 9.5, d: 3.6 }, { x: 12.75, z: 4.6, w: 9.5, d: 3.6 }],
  links: 2,
  start: { x: 0, z: 0 },
  blocks: [{ x: -6.2, z: 5.6, r: 1.3, h: 2.8, look: 'tank' }, { x: 28.6, z: 3.8, r: 1.4, h: 2.8, look: 'tank' }],
  walls: [
    { x: -8, z: -7.4, w: 4, d: 3.2, h: 2.5, look: 'cabin' }, { x: 4.6, z: -8.25, w: 2.4, d: 1.5, h: 0.9, look: 'vent' }, { x: 4, z: 8.25, w: 2.2, d: 1.5, h: 0.9, look: 'vent' },
    { x: 28.4, z: -7, w: 4.4, d: 3.4, h: 2.5, look: 'cabin' }, { x: 19.4, z: -11.25, w: 2.4, d: 1.5, h: 0.9, look: 'vent' }, { x: 20.4, z: 0, w: 1.5, d: 2.4, h: 0.9, look: 'vent' },
  ],
  entries: [{ x: -8.8, z: 0 }, { x: -8, z: -4.6 }, { x: 0, z: -8 }, { x: -1.5, z: 8 }, { x: 8.8, z: 0 }, { x: 17, z: -1 }, { x: 24, z: -11 }, { x: 24.5, z: 6.8 }, { x: 32.4, z: 0 }, { x: 28.4, z: -4 }],
  asides: [
    { x: 12.75, z: -1.6, y: -3, r: 2.2 }, { x: 12.75, z: -12.6, y: -2.4, r: 2.2 }, { x: 12.75, z: 9.6, y: -3, r: 2.2 }, { x: -14.2, z: -4.4, y: -3.2, r: 2.6 }, { x: -14.2, z: 4, y: -3.4, r: 2.6 }, { x: -5.4, z: -14.8, y: -1.8, r: 2.6 },
    { x: 37.4, z: -7, y: -3.2, r: 2.6 }, { x: 37.4, z: 1.6, y: -3.4, r: 2.6 }, { x: 29.6, z: -17.8, y: -1.8, r: 2.6 },
  ],
};

// --- Vulcano: un sentiero di roccia a zigzag sopra la lava ----------------------------------------------------------------

/** Le rocce, dalla partenza alla cima: dalla prima all'ultima c'è una strada sola. */
const PATH: Disc[] = [
  { x: -12, z: 24, r: 6 }, { x: 1, z: 22.5, r: 5.2 }, { x: 13.5, z: 20, r: 5.8 }, { x: 17, z: 7.5, r: 5.2 }, { x: 4.5, z: 3, r: 6.2 },
  { x: -8.5, z: 1.5, r: 5.2 }, { x: -17, z: -8.5, r: 5.8 }, { x: -7.5, z: -17.5, r: 5.2 }, { x: 5.5, z: -20, r: 5.2 }, { x: 18, z: -17, r: 6.2 },
];
/** A metà del passaggio fra due rocce, dove è più stretto. */
function middle(a: Disc, b: Disc): Vec {
  const gap = Math.hypot(b.x - a.x, b.z - a.z);
  const k = (a.r + (gap - a.r - b.r) / 2) / gap;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

export const VOLCANO: ArenaMap = {
  floors: [...PATH, ...PATH.slice(1).map((b, i) => bridge(PATH[i], b, 4.6))],
  links: PATH.length - 1,
  start: { x: -12, z: 24 },
  source: { x: -17.2, z: 22.4 },
  shelters: [{ x: 14.4, z: 18.8 }, { x: 3.6, z: 2.6 }, { x: -17.4, z: -9.4 }, { x: 18.6, z: -16.8 }],
  slides: [middle(PATH[1], PATH[2]), middle(PATH[3], PATH[4]), middle(PATH[5], PATH[6]), middle(PATH[8], PATH[9])],
  blocks: [
    { x: -17.6, z: 25, r: 1, h: 1.6, look: 'rock' }, { x: 1, z: 22.5, r: 1, h: 2.6, look: 'basalt' }, { x: 17.9, z: 16.8, r: 1, h: 1.7, look: 'rock' }, { x: 17.6, z: 7.2, r: 1.1, h: 2.8, look: 'basalt' },
    { x: 6.6, z: 7.6, r: 0.9, h: 1.4, look: 'rock' }, { x: 0.9, z: -1.6, r: 0.9, h: 1.6, look: 'rock' }, { x: -9, z: 0.8, r: 0.9, h: 2.4, look: 'basalt' }, { x: -20.9, z: -12.2, r: 1.1, h: 1.7, look: 'rock' },
    { x: -7, z: -18, r: 1, h: 2.8, look: 'basalt' }, { x: 8.6, z: -23.3, r: 0.9, h: 1.5, look: 'rock' }, { x: 22.8, z: -19.6, r: 1.1, h: 1.8, look: 'rock' },
  ],
  // L'osservatorio da cui si scappa.
  walls: [{ x: -13.5, z: 18.8, w: 3.4, d: 2.4, h: 2.3, look: 'cabin' }],
  entries: [
    { x: -15.2, z: 27.4 }, { x: -9.6, z: 28.6 }, { x: 0, z: 26.8 }, { x: 2.6, z: 18.4 }, { x: 17.6, z: 22.6 }, { x: 11.6, z: 24.6 }, { x: 21, z: 8.8 }, { x: 13.6, z: 9.9 }, { x: 8.3, z: -0.7 }, { x: 1.2, z: 7.2 },
    { x: -7, z: 5.6 }, { x: -10.6, z: -2.3 }, { x: -21.6, z: -7 }, { x: -17.6, z: -13.4 }, { x: -8.8, z: -21.6 }, { x: -5.6, z: -13.6 }, { x: 4, z: -24.1 }, { x: 7.4, z: -16 }, { x: 22.6, z: -14.6 }, { x: 13.6, z: -14.4 },
  ],
  asides: [
    { x: -4.5, z: 13, y: -3, r: 2.5 }, { x: 8.5, z: 12.5, y: -3.2, r: 2.4 }, { x: -16, z: 10.5, y: -3, r: 2.6 }, { x: 24.5, z: 15, y: -3.2, r: 2.5 }, { x: 10.5, z: -6, y: -3, r: 2.5 }, { x: -2.5, z: -7.5, y: -3.2, r: 2.5 },
    { x: 23.5, z: -5.5, y: -3, r: 2.6 }, { x: -18.5, z: -20, y: -3, r: 2.5 }, { x: -23.5, z: 1.5, y: -3.2, r: 2.5 }, { x: 11.5, z: -27.5, y: -3, r: 2.4 }, { x: 8.5, z: 28.6, y: -3, r: 2.3 }, { x: -3, z: 30.6, y: -3.2, r: 2.4 },
  ],
};

// --- Ponte ghiacciato: ottantotto metri di strada, più stretta in mezzo, con le piazzole di sosta ----------------------------

export const BRIDGE: ArenaMap = {
  floors: [
    { x: -28, z: 0, w: 32, d: 11 }, { x: 0, z: 0, w: 31, d: 8.4 }, { x: 28, z: 0, w: 32, d: 11 },
    { x: -22, z: -7, w: 9, d: 7 }, { x: 0, z: -5.9, w: 10, d: 7.4 }, { x: 20, z: 7, w: 9, d: 7 },
  ],
  links: 3,
  start: { x: -33, z: 2.4 },
  route: [{ x: -38, z: 0 }, { x: -19.5, z: 0 }, { x: 0, z: 0 }, { x: 19.5, z: 0 }, { x: 38, z: 0 }],
  blocks: [{ x: -38.6, z: 4.9, r: 1.1, h: 1.9, look: 'ice' }, { x: -9.4, z: -4.6, r: 0.9, h: 1.5, look: 'ice' }, { x: 11, z: 4.9, r: 1, h: 1.8, look: 'ice' }, { x: 37.4, z: -4.9, r: 1.1, h: 2.1, look: 'ice' }],
  // Le auto abbandonate stanno contro i parapetti: in mezzo deve passare lo scuolabus, e di fianco ci si deve stare.
  walls: [
    { x: -33, z: -4.4, w: 4.2, d: 2, h: 1.3, look: 'car' }, { x: -16.4, z: 4.3, w: 6, d: 2.2, h: 2.4, look: 'truck' }, { x: -22, z: -9.4, w: 4.2, d: 2, h: 1.3, look: 'car' },
    { x: 17, z: -4.4, w: 4.2, d: 2, h: 1.3, look: 'car' }, { x: 20, z: 9.4, w: 4.2, d: 2, h: 1.3, look: 'car' }, { x: 33.5, z: 4.3, w: 6, d: 2.2, h: 2.4, look: 'truck' },
  ],
  entries: [
    { x: -42, z: 3.6 }, { x: -42, z: -3.6 }, { x: -29, z: 4.6 }, { x: -28.4, z: -4.6 }, { x: -25.4, z: -7.6 }, { x: -11.4, z: 3.3 }, { x: -3.6, z: 3.4 }, { x: 3.8, z: -8.6 }, { x: -3.8, z: -8.6 }, { x: 6.4, z: -2.9 },
    { x: 23.4, z: 7.6 }, { x: 25.6, z: -4.6 }, { x: 28, z: 4.6 }, { x: 41.6, z: 3.6 }, { x: 41.6, z: -3.6 },
  ],
  asides: [
    { x: -36, z: -11, y: -3, r: 2.5 }, { x: -12.4, z: -11.4, y: -3.2, r: 2.5 }, { x: 12, z: -10.6, y: -3, r: 2.4 }, { x: 24.6, z: -11.4, y: -3.2, r: 2.5 }, { x: 37, z: -11, y: -3, r: 2.5 },
    { x: -34, z: 10.6, y: -3.2, r: 2.4 }, { x: -22, z: 10.4, y: -3, r: 2.4 }, { x: -8, z: 9.6, y: -3.2, r: 2.4 }, { x: 5, z: 9.8, y: -3, r: 2.4 }, { x: 33, z: 10.8, y: -3.2, r: 2.5 },
  ],
};

// --- Luna park sul molo: una piazza grande con la giostra in mezzo e tre moli rotondi -----------------------------------------

const PLAZA: Disc = { x: 0, z: 0, r: 14 };
const PIERS: Disc[] = [{ x: -15.5, z: -13.5, r: 5.2 }, { x: 15.5, z: -13.5, r: 5.2 }, { x: 0, z: 21.5, r: 5.5 }];

export const PARK: ArenaMap = {
  floors: [PLAZA, ...PIERS, ...PIERS.map((p) => bridge(PLAZA, p, 5))],
  links: 3,
  start: { x: 0, z: 9 },
  zones: [{ x: -15.2, z: -13 }, { x: 15.2, z: -13 }, { x: 0, z: 21.8 }, { x: 0, z: 6.6 }, { x: -10.2, z: 0.2 }, { x: 10.2, z: 0.2 }],
  blocks: [{ x: 0, z: -1, r: 3.1, h: 3.4, look: 'carousel' }, { x: -8, z: 5.6, r: 1.8, h: 2.8, look: 'tent' }, { x: 8, z: 5.6, r: 1.8, h: 2.8, look: 'tent' }],
  walls: [
    { x: 0, z: -9.6, w: 3.6, d: 1.6, h: 2.2, look: 'booth' }, { x: -9.4, z: -5.2, w: 3, d: 1.5, turn: 1.06, h: 2.2, look: 'booth' }, { x: 9.4, z: -5.2, w: 3, d: 1.5, turn: -1.06, h: 2.2, look: 'booth' },
    { x: -17.8, z: -17.1, w: 3, d: 1.5, turn: 0.57, h: 2.2, look: 'booth' }, { x: 17.8, z: -17.1, w: 3, d: 1.5, turn: -0.57, h: 2.2, look: 'booth' },
  ],
  entries: [
    { x: -12.8, z: 2.4 }, { x: 12.8, z: 2.4 }, { x: -6.4, z: 11 }, { x: 6.4, z: 11 }, { x: -4.4, z: -12.2 }, { x: 4.4, z: -12.2 }, { x: -19.6, z: -14.2 }, { x: 19.6, z: -14.2 }, { x: -3.6, z: 24.4 }, { x: 3.6, z: 24.4 },
  ],
  asides: [
    { x: 0, z: -18.8, y: -2.8, r: 2.5 },
    ...twice([{ x: 7.4, z: -20, y: -3, r: 2.4 }, { x: 18.8, z: -3.4, y: -2.8, r: 2.5 }, { x: 18, z: 7.8, y: -3, r: 2.5 }, { x: 12, z: 16.4, y: -2.8, r: 2.5 }, { x: 9.6, z: 25, y: -3, r: 2.4 }]),
  ],
};
