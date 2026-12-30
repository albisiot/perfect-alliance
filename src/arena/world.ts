/**
 * Regole del combattimento nell'arena (D-091, D-093…D-096, D-101, D-105), senza grafica: `step` fa avanzare il mondo di un passo fisso e mette in
 * `world.events` ciò che la scena deve mostrare. Il caso usa il generatore del gioco: stesso seed e stessi comandi,
 * stesso combattimento. Non tocca partite, record e salvataggi.
 *
 * Piano x–z, in metri; `facing` è l'angolo dello sguardo (0 = verso +z), come la rotazione y in Three.js.
 */
import type { TwistId } from '../application/field';
import type { Stats } from '../domain/types';
import { streamFor, type Rng } from '../domain/rng';
import { ELECTRIC } from './moves';
import { drawCards, improve, TRAINED, type BoonId, type Card } from './boons';
import type { Blast, Foe, Special } from './foes';
import type { ArenaMap } from './maps';
import { GATE_RADIUS, MISSIONS, POST_RADIUS, type MissionId } from './missions';
import { overVoid, pathsOf, settle, sight, skyOf } from './terrain';
import { crewOf, type Specialist, type Trade } from './troops';
import { BACKSTAB, BASICS, bodyFromStats, MEND, TAG, type ArenaHero, type DamageKind, type Move, type Strike } from './kits';

export type Vec = { x: number; z: number };

export const STEP = 1 / 60;
/** Parti di vita sotto le quali il boss chiama rinforzi. */
const BOSS_CALLS = [0.65, 0.3];
/** Secondi fra l'ultimo nemico caduto e la scelta del potenziamento, e fra la scelta e l'ondata dopo. */
const PAUSE = { choice: 1, wave: 1.8 };
/** Le carte non si prendono subito: chi sta ancora premendo i tasti ne sceglierebbe una per sbaglio. */
export const CARD_DELAY = 0.45;
const GRUNT = { hp: 92, speed: 4.2, damage: 28, reach: 2.1, radius: 0.45 };
/** Quanto crescono vita e danni degli sgherri a ogni ondata. */
const HARDER = { hp: 0.18, damage: 0.32 };
/** Mestieri (D-105): vita e passo rispetto agli altri, quanti insieme al massimo e quanti in ogni ondata. */
const CREW: Record<Specialist, { hp: number; speed: number; most: number }> = {
  shooter: { hp: 0.7, speed: 1, most: 3 },
  guard: { hp: 0.7, speed: 0.9, most: 2 },
  bomber: { hp: 0.6, speed: 1.3, most: 3 },
  healer: { hp: 0.8, speed: 0.95, most: 1 },
  leaper: { hp: 0.8, speed: 1.05, most: 2 },
};
const CREW_SHARE = [0.34, 0.4, 0.44, 0.44];
/** Colpo in linea: da quanto lontano, entro quanto arretra, quanto è largo e quanto resta annunciato. */
const SHOT = { range: 10, near: 4, width: 0.4, at: 0.9, damage: 0.85, every: 2.8 };
/** Scudo: quanto passa da davanti e per quanto un colpo pesante lo tiene abbassato. */
const GUARD = { arc: Math.PI * 0.75, through: 0.45, open: 3, turn: 3.2 };
/** Miccia: a che distanza la accende, quanto è grande lo scoppio e quanto fa all'eroe e agli altri nemici. */
const BOMB = { light: 1.9, radius: 2.7, at: 1.05, damage: 1.9, friends: 90 };
/** Cura: a che distanza, quanta vita, ogni quanto, e quanto si tiene lontano dall'eroe. */
const CURE = { range: 9, share: 0.3, boss: 0.02, at: 0.7, every: 3.6, away: 5.5 };
/** Salto: da dove parte, quanto è grande l'atterraggio e quanto resta annunciato. */
const LEAP = { from: 3, to: 9, radius: 1.8, start: 0.35, at: 1.05, damage: 0.7, every: 4.4 };
/** Imprevisti (D-105): i testi sono in `src/application/field.ts`. */
const TWIST = {
  swarm: { count: 2, hp: 0.6, damage: 0.75 },
  /** Chi scende in campo in quattro regge di più. */
  locked: 1.3,
  fury: { speed: 1.18, hp: 0.66, wait: 0.85 },
  glass: 1.5,
  meteors: { every: 4.2, radius: 2.3, at: 1.35, damage: 46, foes: 130 },
  adrenaline: { charge: 2, hp: 1.3 },
};
/** Secondi per finire quando si corre contro il tempo. */
const LIMIT: Record<Goal['kind'] | 'duel', number> = { duel: 140, boss: 190, deliver: 220, protect: 215 };
/** Le zone rosse che non sono di nessuno: cadono dal cielo. */
const SKY_OWNER = 0;
const CHIEF = { hp: 360, speed: 3.9, damage: 50, radius: 0.6, reach: 2.4 };
/** Ciò che i boss hanno in comune; vita, danni e attacco speciale di ognuno sono in `foes.ts`. */
const BOSS = { radius: 0.95, height: 3.4, swingReach: 3.1 };
/** Attacchi speciali: secondi prima del primo, da quanto lontano parte, e per quanto chi ne è stato stordito non subisce altro. */
const SPECIAL = { first: 3.5, range: 13, mercy: 0.8, crowd: 9 };
/** Chi ha un potere che il superboss teme gli fa più male. */
export const EDGE = 1.3;
/** Punti di carica della finale per ogni punto di danno fatto o subito. */
const CHARGE = { dealt: 0.42, taken: 0.5 };
/** Con un cristallo in mano si va appena più piano; caduto, si può riprendere dopo un attimo. */
const CARRY = { speed: 0.85, reach: 1.3, wait: 1 };
/** Chi va protetto: quanta vita recupera fra una tappa e l'altra, per quanto un colpo lo ferma e a che distanza un nemico gli impedisce di lavorare. */
const WARD = { hp: 1700, speed: 3.6, radius: 0.42, rest: 0.35, flinch: 0.5, calm: 3 };
/** Scossa con cui chi va protetto si difende: ogni quanti secondi, a che distanza scatta, chi prende e per quanto lo stordisce. */
const ZAP = { every: 10, near: 2.6, radius: 4, stun: 1.5 };
/** Quanti nemici vanno da chi va protetto, e per quanti secondi chi viene colpito se la prende invece con l'eroe. */
const HUNT = { share: 0.6, lured: 5 };
/** Varchi da cui arrivano i nemici: mai addosso, di preferenza a `ideal` metri di strada; `mix` li fa variare. */
const DOORS = { near: 7, ideal: 13, mix: 6, open: 3 };
/** Nemici in scena, compreso chi è appena caduto: oltre, i rinforzi aspettano. */
export const CROWD = 14;
const SWAP_COOLDOWN = 1;
/**
 * Chi vola sul vuoto non si raggiunge a piedi: da `range` metri gli tirano addosso, dov'è in quel momento. `leave` e `at`
 * sono gli istanti in cui il colpo parte e arriva: la zona rossa lascia il tempo di spostarsi.
 */
const HURL = { range: 12, leave: 0.45, grunt: { radius: 1.3, at: 0.95 }, chief: { radius: 2, at: 1.15 }, boss: { radius: 2.8, at: 1.2 } };
/** Una mossa premuta mentre non si può vale ancora per `left` secondi da quando si può, e in tutto per `life`. */
const QUEUE = { left: 0.35, life: 1.2 };
/** Dopo il colpo basta muoversi per tornare liberi: resta giusto il tempo di vederlo. */
const FOLLOW_THROUGH = 0.07;
/** Numeri dei potenziamenti; i testi sono in `boons.ts`. */
const BOON = {
  power: 1.2, haste: 0.7, charge: 1.6, vital: 0.25, giant: 1.4, leech: 0.2, bench: 5, swift: 1.2, momentum: { cooldown: 1.5, charge: 8 }, revive: 0.6,
  burn: { share: 0.5, time: 3 }, spark: { every: 3, targets: 3, damage: 14 }, entrance: { radius: 4.6, damage: 42, knock: 7, stun: 0.6 }, shelter: { factor: 0.4, time: 2.5 }, breath: 1,
  /** Secondi fra due effetti dati dal cambio: senza, converrebbe cambiare di continuo. */
  swapEvery: 4,
};

export type Input = {
  move: Vec;
  attack: boolean;
  cast: 0 | 1 | 2 | 3 | null;
  swap: number | null;
  /** Carta scelta fra un'ondata e l'altra. */
  pick: number | null;
};
export const NO_INPUT: Input = { move: { x: 0, z: 0 }, attack: false, cast: null, swap: null, pick: null };

type Action = {
  /** Cambia a ogni azione: la scena capisce così quando far ripartire l'animazione. */
  key: number;
  clip: string;
  rate: number;
  time: number;
  duration: number;
  hits: number[];
  next: number;
  onHit: (index: number) => void;
  /** Non si interrompe quando chi la fa viene colpito. */
  armored: boolean;
  basic?: boolean;
  /** Mossa finale: i suoi danni non ricaricano la finale stessa. */
  finisher?: boolean;
  dash?: { dir: Vec; speed: number; left: number; damage: number; stun: number; kind: DamageKind; touched: Set<number> };
  /** Salto del boss, sopra il vuoto: da dove, a dove, dopo quanti secondi stacca e per quanti resta in aria. */
  leap?: { from: Vec; to: Vec; start: number; time: number };
};

export type Fighter = {
  id: number;
  kind: 'hero' | 'grunt' | 'chief' | 'boss' | 'ward';
  /** Posto in squadra, solo per gli eroi. */
  slot: number;
  pos: Vec;
  push: Vec;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  moving: boolean;
  action: Action | null;
  hurt: number;
  stun: number;
  down: number;
  dead: boolean;
  deadFor: number;
  safe: number;
  shield: { factor: number; left: number } | null;
  regen: { perSecond: number; left: number } | null;
  vanish: { bonus: number; left: number } | null;
  mark: { bonus: number; left: number } | null;
  slow: { factor: number; left: number } | null;
  /** Brucia: danno al secondo. */
  burn: { perSecond: number; left: number; next: number } | null;
  /** Eroe potenziato: danni e velocità in più. */
  boost: { bonus: number; left: number } | null;
  /** Nemico che combatte per la squadra. */
  charm: { left: number } | null;
  // Eroi
  combo: number;
  comboLeft: number;
  cooldowns: [number, number, number];
  charge: number;
  /** Secondi prima del prossimo attacco, quando quello di prima è stato interrotto muovendosi. */
  rest: number;
  // Nemici
  wait: number;
  side: 1 | -1;
  /** È venuto per chi va protetto; `lured`: secondi per cui se la prende invece con l'eroe che l'ha colpito. */
  hunts: boolean;
  lured: number;
  /** Come combatte uno sgherro; `open`: secondi per cui il suo scudo resta abbassato. */
  trade: Trade;
  open: number;
};

/** Avviso a terra: cerchio, striscia, mezzo cerchio davanti a chi colpisce o anello con il centro sicuro. */
export type Zone = {
  id: number; owner: number; shape: 'circle' | 'line' | 'arc' | 'ring'; pos: Vec; facing: number; radius: number; length: number;
  /** Negativo finché non compare. */
  time: number;
  total: number;
  /** Zona di un attacco speciale: quando è piena colpisce da sola. */
  blast?: Blast;
};

/** Zona lasciata a terra da una mossa: colpisce i nemici che ci stanno dentro. Se è di un boss (`foe`) colpisce chi è in campo. */
export type Field = { foe?: true; id: number; pos: Vec; radius: number; left: number; total: number; next: number; damage: number; slow: number; kind: DamageKind; color?: number };
/** Aiutanti chiamati da una mossa: seguono chi è in campo. */
export type Helpers = { left: number; next: number; every: number; radius: number; damage: number; kind: DamageKind; color?: number };

/** Ciò che serve per superare una tappa, secondo la missione. */
export type Goal =
  | { kind: 'boss' }
  /** `wait`: secondi prima di poter riprendere un cristallo caduto. */
  | { kind: 'deliver'; items: Item[]; wait: number }
  /** `work`: secondi di riparazione fatti in questa tappa; `zap`: secondi prima della prossima scossa. */
  | { kind: 'protect'; ward: Fighter; work: number; zap: number };
export type Item = { pos: Vec; state: 'ground' | 'carried' | 'done' };

export type ArenaEvent =
  | { type: 'hit'; target: number; pos: Vec; amount: number; heavy: boolean; onHero: boolean; blocked: boolean }
  | { type: 'chain'; points: Vec[]; color?: number }
  | { type: 'nova'; pos: Vec; radius: number; big: boolean; color?: number }
  | { type: 'line'; look: 'rocks' | 'spikes' | 'beam'; pos: Vec; facing: number; length: number; width: number; color?: number }
  | { type: 'bolt'; pos: Vec; color?: number }
  /** Colpo a distanza dell'attacco base o di un aiutante. */
  | { type: 'shot'; from: Vec; to: Vec; color?: number; foe?: true }
  /** Un nemico ne cura un altro; uno scudo si abbassa. */
  | { type: 'cure'; from: Vec; to: Vec }
  | { type: 'open'; pos: Vec }
  | { type: 'pull'; pos: Vec; radius: number; color?: number }
  | { type: 'drain'; pos: Vec; from: Vec[]; color?: number }
  | { type: 'warp'; from: Vec; to: Vec; radius: number; color?: number }
  | { type: 'boost' | 'slow' | 'charm'; pos: Vec; radius: number; color?: number }
  | { type: 'slash' | 'dash'; from: Vec; to: Vec; color?: number }
  | { type: 'smash'; pos: Vec; radius: number }
  /** Attacco speciale di un superboss: dal cielo mentre la zona si riempie, e il colpo. */
  | { type: 'fall'; to: Vec; time: number; color: number }
  | { type: 'blast'; shape: Zone['shape']; pos: Vec; facing: number; radius: number; length: number; color: number }
  /** Che cosa succede a chi è stato preso. */
  | { type: 'curse'; pos: Vec; text: string }
  /** Tirato verso chi vola sul vuoto: ci mette `time` secondi. */
  | { type: 'hurl'; from: Vec; to: Vec; time: number; big: boolean }
  | { type: 'splash'; pos: Vec; radius: number }
  /** Potenziamento preso. */
  | { type: 'boon'; pos: Vec }
  | { type: 'heal' | 'shield' | 'vanish' | 'swap' | 'spawn' | 'ko'; target: number; pos: Vec; color?: number }
  | { type: 'mark'; pos: Vec; radius: number }
  | { type: 'wave'; index: number; boss: boolean }
  | { type: 'pickup' | 'drop' | 'deliver'; pos: Vec }
  /** Tappa finita: un'onda di luce spazza via i nemici rimasti. */
  | { type: 'clear'; pos: Vec }
  /** Chi va protetto si difende con una scossa. */
  | { type: 'zap'; pos: Vec; radius: number }
  | { type: 'end'; won: boolean };

/** `edge`: ha un potere che il superboss teme. */
export type Teammate = { kit: ArenaHero; stats: Stats; edge?: boolean };

export type World = {
  mission: MissionId;
  map: ArenaMap;
  goal: Goal;
  /** Secondi prima dei prossimi rinforzi. */
  more: number;
  /** `choice`: tutto fermo finché non si sceglie una carta. */
  phase: 'pause' | 'fight' | 'choice' | 'won' | 'lost';
  time: number;
  wave: number;
  /** Secondi prima della scelta (se `cardsDue`) o della prossima ondata. */
  pauseLeft: number;
  cardsDue: boolean;
  /** Carte offerte e da quanto; potenziamenti già presi. */
  offer: Card[];
  offeredFor: number;
  boons: Card[];
  /** Attacchi a segno verso la prossima scarica, attesa per gli effetti dati dal cambio, ultimo respiro già usato. */
  sparks: number;
  swapBoonWait: number;
  breathUsed: boolean;
  heroes: Fighter[];
  enemies: Fighter[];
  zones: Zone[];
  fields: Field[];
  helpers: Helpers | null;
  active: number;
  swapWait: number;
  kos: number;
  events: ArenaEvent[];
  team: Teammate[];
  foe: Foe;
  /** Mestieri che si incontrano qui e quelli già visti; quello appena arrivato, finché si dice come batterlo. */
  crew: readonly Specialist[];
  met: Specialist[];
  notice: { trade: Specialist; left: number } | null;
  /** Imprevisto della missione. `left`: secondi rimasti contro il tempo; `late`: è finito; `locked`: posto di chi non può scendere in campo. */
  twist: TwistId | null;
  left: number | null;
  late: boolean;
  locked: number | null;
  /** Sgherri che aspettano di entrare perché in scena non c'è posto, e secondi prima della prossima meteora. */
  pending: number;
  meteor: number;
  /** Quante volte il boss ha chiamato rinforzi. */
  bossCalls: number;
  /** Secondi prima del prossimo attacco speciale, e per quanti ancora si dice come schivarlo. */
  special: number;
  telling: number;
  /** Mossa premuta quando non si poteva. */
  buffer: { cast: 0 | 1 | 2 | 3; left: number; life: number } | null;
  /** Cambio chiesto quando non si poteva: vale ancora per un attimo. */
  swapWish: { slot: number; left: number } | null;
  nextId: number;
  rng: Rng;
};

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
const dirOf = (facing: number): Vec => ({ x: Math.sin(facing), z: Math.cos(facing) });
const angleTo = (from: Vec, to: Vec) => Math.atan2(to.x - from.x, to.z - from.z);
const angleGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const turn = (from: number, to: number, max: number) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-max, Math.min(max, d));
};

function fighter(w: Pick<World, 'nextId'>, kind: Fighter['kind'], pos: Vec, hp: number, speed: number, radius: number, slot = -1, look: Vec = { x: 0, z: 0 }): Fighter {
  return {
    id: w.nextId++, kind, slot, pos: { ...pos }, push: { x: 0, z: 0 }, facing: angleTo(pos, look), radius, hp, maxHp: hp, speed, moving: false,
    action: null, hurt: 0, stun: 0, down: 0, dead: false, deadFor: 0, safe: 0, shield: null, regen: null, vanish: null, mark: null, slow: null, burn: null, boost: null, charm: null,
    combo: 0, comboLeft: 0, cooldowns: [0, 0, 0], charge: 0, rest: 0, wait: 0, side: 1, hunts: false, lured: 0, trade: 'plain', open: 0,
  };
}

/** Chi resta fuori quando l'imprevisto è «Fuori uno». */
export const lockedSlot = (seed: string, size: number) => streamFor(seed, 'fuori').int(size);

/** `crew`: solo per le prove, i mestieri da incontrare al posto di quelli della missione. */
export type Extras = { twist?: TwistId | null; crew?: readonly Specialist[] };

export function createWorld(team: Teammate[], seed: string, start = 0, mission: MissionId = 'boss', { twist = null, crew = crewOf(mission, seed) }: Extras = {}): World {
  const { map, foe } = MISSIONS[mission];
  const w: World = {
    mission, map, foe, special: SPECIAL.first, telling: 0, goal: { kind: 'boss' }, more: 0,
    phase: 'pause', time: 0, wave: 0, pauseLeft: 1.6, cardsDue: false, offer: [], offeredFor: 0, boons: [], sparks: 0, swapBoonWait: 0, breathUsed: false, heroes: [], enemies: [], zones: [], fields: [], helpers: null, active: start, swapWait: 0, kos: 0, events: [],
    // Copia: i potenziamenti migliorano le mosse solo per questo combattimento.
    team: team.map((t) => ({ ...t })),
    crew, met: [], notice: null, twist, left: null, late: false, locked: null, pending: 0, meteor: TWIST.meteors.every, bossCalls: 0, buffer: null, swapWish: null, nextId: 1, rng: streamFor(seed, 'arena'),
  };
  w.heroes = team.map(({ kit, stats }, i) => {
    const b = bodyFromStats(stats);
    const f = fighter(w, 'hero', map.start, Math.round(b.maxHp * kit.fit), b.speed, kit.radius, i);
    f.facing = Math.PI;
    return f;
  });
  if (map.gate) w.goal = { kind: 'deliver', items: [], wait: 0 };
  if (map.ward) w.goal = { kind: 'protect', ward: fighter(w, 'ward', map.ward, WARD.hp, WARD.speed, WARD.radius), work: 0, zap: 0 };
  if (twist === 'hurry') w.left = LIMIT[MISSIONS[mission].duel ? 'duel' : w.goal.kind];
  // Il primo potenziamento prima ancora di cominciare.
  if (twist === 'supplies') w.cardsDue = true;
  if (twist === 'locked') {
    w.locked = lockedSlot(seed, team.length);
    for (const h of w.heroes) h.hp = h.maxHp = Math.round(h.maxHp * TWIST.locked);
    // Per tutto il resto è come se fosse già caduto, ma niente lo rialza.
    Object.assign(w.heroes[w.locked], { dead: true, hp: 0, deadFor: 9 });
    if (start === w.locked) w.active = (start + 1) % team.length;
  }
  return w;
}

// --- Potenziamenti ---------------------------------------------------------------------------------------------------

const boonCount = (w: World, id: BoonId) => w.boons.filter((b) => b.id === id).length;
const has = (w: World, id: BoonId) => w.boons.some((b) => b.id === id);

/** Secondi di ricarica di una mossa, con i potenziamenti presi. */
export const cooldownOf = (w: World, slot: number, move: 0 | 1 | 2) => w.team[slot].kit.moves[move].cooldown * BOON.haste ** boonCount(w, 'haste');

function takeCard(w: World, card: Card) {
  w.boons.push(card);
  if (card.id === 'move') {
    const t = w.team[card.slot];
    const { moves, finisher } = t.kit;
    t.kit = card.move === 3 ? { ...t.kit, finisher: improve(finisher) } : { ...t.kit, moves: moves.map((m, i) => (i === card.move ? improve(m) : m)) as ArenaHero['moves'] };
    const h = w.heroes[card.slot];
    h.maxHp = Math.round(h.maxHp * (1 + TRAINED.hp));
    h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * TRAINED.heal));
  } else if (card.id === 'vital') {
    for (const h of w.heroes) {
      const more = Math.round(h.maxHp * BOON.vital);
      h.maxHp += more;
      if (!h.dead) h.hp += more;
    }
  } else if (card.id === 'swift') for (const h of w.heroes) h.speed *= BOON.swift;
  else if (card.id === 'revive') for (const h of w.heroes) if (h.dead && h.slot !== w.locked) Object.assign(h, { dead: false, deadFor: 0, hp: Math.round(h.maxHp * BOON.revive) });
  w.events.push({ type: 'boon', pos: { ...activeHero(w).pos } });
  w.offer = [];
  w.phase = 'pause';
  w.pauseLeft = PAUSE.wave;
}

function offerCards(w: World) {
  w.cardsDue = false;
  w.phase = 'choice';
  w.offeredFor = 0;
  w.offer = drawCards({ kits: w.team.map((t) => t.kit), standing: w.heroes.map((h) => !h.dead), out: w.locked, owned: w.boons }, w.rng);
  const hero = activeHero(w);
  hero.action = null;
  hero.moving = false;
  w.buffer = w.swapWish = null;
}

type Timed = { left: number } | null;
const tick = <T extends Timed>(e: T, dt: number): T | null => (e && (e.left -= dt) > 0 ? e : null);

export const activeHero = (w: World) => w.heroes[w.active];
/** Chi va protetto, se la missione è quella. */
export const wardOf = (w: World): Fighter | undefined => (w.goal.kind === 'protect' ? w.goal.ward : undefined);
/** Il cristallo in mano a chi è in campo. */
export const carried = (w: World): Item | undefined => (w.goal.kind === 'deliver' ? w.goal.items.find((i) => i.state === 'carried') : undefined);
/** Tutti quelli in scena o in panchina. */
export const everyone = (w: World): Fighter[] => [...w.heroes, ...(wardOf(w) ? [wardOf(w)!] : []), ...w.enemies];
/** Chi può essere curato: la squadra e chi va protetto. */
const friends = (w: World) => [...w.heroes, ...(wardOf(w) ? [wardOf(w)!] : [])].filter((f) => !f.dead);
export const boss = (w: World) => w.enemies.find((e) => e.kind === 'boss');
const alive = (w: World) => w.enemies.filter((e) => !e.dead);
/** Nemici in piedi che non sono passati dalla parte della squadra; se lo sono tutti, tutti. */
const foes = (w: World) => {
  const list = alive(w);
  const hostile = list.filter((e) => !e.charm);
  return hostile.length ? hostile : list;
};
/** L'eroe è dentro la zona, che sta per colpire. */
export function inZone(z: Zone, p: Vec, margin = 0): boolean {
  if (z.time < 0) return false;
  const gap = dist(z.pos, p);
  if (z.shape === 'circle') return gap <= z.radius + margin;
  if (z.shape === 'ring') return gap <= z.radius + margin && gap >= (z.blast?.hole ?? 0) - margin;
  if (z.shape === 'arc') return gap <= z.radius + margin && angleGap(z.facing, angleTo(z.pos, p)) <= Math.PI / 2;
  const d = dirOf(z.facing);
  const v = { x: p.x - z.pos.x, z: p.z - z.pos.z };
  const along = v.x * d.x + v.z * d.z;
  return along > -margin && along < z.length + margin && Math.abs(v.x * d.z - v.z * d.x) < z.radius + margin;
}
const within = (w: World, p: Vec, radius: number) => alive(w).filter((e) => dist(p, e.pos) - e.radius <= radius);
const busy = (f: Fighter) => f.dead || f.hurt > 0 || f.stun > 0 || f.down > 0;
/** Quanto picchia in più il boss con la vita che gli manca. */
export const rage = (f: Fighter) => 1 - f.hp / f.maxHp;

function nearest(from: Vec, list: Fighter[], range: number, fits: (f: Fighter) => boolean = () => true): Fighter | undefined {
  let best: Fighter | undefined;
  let d = range;
  for (const f of list) {
    const gap = dist(from, f.pos) - f.radius;
    if (gap < d && fits(f)) [best, d] = [f, gap];
  }
  return best;
}
/** Da `from` lo si vede: i colpi a distanza non passano i muri. Le mosse ad area invece sì. */
const seenFrom = (w: World, from: Vec) => (f: Fighter) => sight(w.map, from, f.pos);
/** Da `from` ci si arriva dritti a piedi. */
const nextTo = (w: World, from: Vec) => (f: Fighter) => pathsOf(w.map).direct(from, f.pos);

const flies = (w: World, f: Fighter) => f.kind === 'hero' && !!w.team[f.slot].kit.flies;
/** Sta volando sul vuoto: a piedi non ci si arriva. */
export const adrift = (w: World, f: Fighter) => flies(w, f) && overVoid(w.map, f.pos);

/** Quanto è alto da terra chi sta saltando. */
export function heightOf(f: Fighter): number {
  const l = f.action?.leap;
  return l ? Math.sin(Math.PI * Math.max(0, Math.min(1, (f.action!.time - l.start) / l.time))) * BOSS.height : 0;
}

let actionKey = 0;
function act(f: Fighter, a: Partial<Action> & Pick<Action, 'clip' | 'rate' | 'duration' | 'hits' | 'onHit'>): Action {
  return (f.action = { key: ++actionKey, time: 0, next: 0, armored: false, ...a });
}

// --- Danni -----------------------------------------------------------------------------------------------------------

type Blow = { amount: number; kind: DamageKind; from: Vec; knock?: number; stagger?: number; stun?: number; down?: number; heavy?: boolean; burns?: boolean };

function hurt(w: World, target: Fighter, b: Blow) {
  if (target.dead || target.safe > 0) return;
  const onHero = target.kind === 'hero';
  const friend = onHero || target.kind === 'ward';
  let amount = b.amount * (target.mark?.bonus ?? 1) * (w.twist === 'glass' ? TWIST.glass : 1);
  // I colpi sono di chi è in campo: conta se il superboss teme uno dei suoi poteri.
  if (target.kind === 'boss') amount *= w.foe.takes[b.kind] * (w.team[w.active].edge ? EDGE : 1);
  if ((target.kind === 'boss' || target.kind === 'chief') && has(w, 'giant')) amount *= BOON.giant;
  const guarded = target.trade === 'guard' && target.open === 0 && !target.charm && !busy(target) && dist(b.from, target.pos) > 0.05 && angleGap(target.facing, angleTo(target.pos, b.from)) < GUARD.arc / 2;
  if (guarded) amount *= GUARD.through;
  const blocked = !!target.shield || guarded;
  if (target.shield) amount *= target.shield.factor;
  amount = Math.max(1, Math.round(amount));
  if (onHero && amount >= target.hp && has(w, 'breath') && !w.breathUsed) {
    w.breathUsed = true;
    target.hp = Math.round(target.maxHp * BOON.breath) + amount;
    target.safe = 1.2;
    w.events.push({ type: 'boon', pos: { ...target.pos } });
  }
  target.hp = Math.max(0, target.hp - amount);
  if (b.burns && has(w, 'burn')) {
    const perSecond = (b.amount * BOON.burn.share) / BOON.burn.time;
    // Le mosse a raffica si sommano: il fuoco riparte e cresce.
    target.burn = { perSecond: perSecond + (target.burn?.perSecond ?? 0) * ((target.burn?.left ?? 0) / BOON.burn.time), left: BOON.burn.time, next: target.burn?.next ?? 0.5 };
  }
  w.events.push({ type: 'hit', target: target.id, pos: { ...target.pos }, amount, heavy: !!b.heavy, onHero: friend, blocked });

  const hero = activeHero(w);
  if (!hero.action?.finisher && target.kind !== 'ward') hero.charge = Math.min(100, hero.charge + amount * (onHero ? CHARGE.taken : CHARGE.dealt) * (has(w, 'charge') ? BOON.charge : 1) * (w.twist === 'adrenaline' ? TWIST.adrenaline.charge : 1));

  if (target.hp === 0) fall(w, target);
  if (onHero && (target.dead || (b.heavy && !blocked))) drop(w);
  if (!friend) target.lured = HUNT.lured;
  if (target.kind === 'ward') {
    // Colpito, smette per un attimo di lavorare; non si sposta.
    target.hurt = target.dead ? 0 : WARD.flinch;
    return;
  }
  if (guarded && b.heavy && !target.dead) {
    // Un colpo pesante gli abbassa lo scudo: per un po' è come gli altri.
    target.open = GUARD.open;
    target.hurt = Math.max(target.hurt, 0.5);
    cancel(w, target);
    w.events.push({ type: 'open', pos: { ...target.pos } });
  }
  // Il boss non si sposta e non barcolla; l'eroe solo con i colpi pesanti e se non è protetto.
  const firm = target.kind === 'boss' || blocked || target.action?.armored;
  if (b.knock && !firm) {
    const a = angleTo(b.from, target.pos);
    target.push = { x: Math.sin(a) * b.knock, z: Math.cos(a) * b.knock };
  }
  if (target.dead) return;
  const stun = target.kind === 'boss' ? (b.stun ?? 0) * 0.4 : (b.stun ?? 0);
  // In salto non si ferma: cadrebbe nel vuoto.
  if (stun > 0 && !blocked && !target.action?.leap) {
    target.stun = Math.max(target.stun, stun);
    cancel(w, target);
  }
  if (firm) return;
  if (b.down) {
    target.down = b.down;
    cancel(w, target);
  } else if (b.stagger && (!onHero || b.heavy)) {
    target.hurt = Math.max(target.hurt, b.stagger);
    cancel(w, target);
  }
}

/** Cade: spariscono i suoi avvisi a terra e, se è un nemico, conta fra gli sconfitti. */
function fall(w: World, f: Fighter) {
  f.dead = true;
  f.action = null;
  f.vanish = f.regen = f.shield = f.boost = f.charm = f.burn = null;
  w.zones = w.zones.filter((z) => z.owner !== f.id);
  w.events.push({ type: 'ko', target: f.id, pos: { ...f.pos } });
  if (f.kind === 'hero' || f.kind === 'ward') return;
  w.kos++;
  if (!has(w, 'momentum')) return;
  const hero = activeHero(w);
  hero.charge = Math.min(100, hero.charge + BOON.momentum.charge);
  for (const h of w.heroes) h.cooldowns = h.cooldowns.map((c) => Math.max(0, c - BOON.momentum.cooldown)) as Fighter['cooldowns'];
}

function cancel(w: World, f: Fighter) {
  f.action = null;
  w.zones = w.zones.filter((z) => z.owner !== f.id);
}

// --- Eroi ------------------------------------------------------------------------------------------------------------

function heroDamage(w: World, hero: Fighter, base: number, kind: DamageKind, strength?: number): number {
  const { kit, stats } = w.team[hero.slot];
  return base * (strength ?? bodyFromStats(stats)[kind]) * kit.fit * (hero.boost?.bonus ?? 1) * BOON.power ** boonCount(w, 'power') * TRAINED.damage ** w.boons.filter((c) => c.id === 'move' && c.slot === hero.slot).length;
}

/** Recupero immediato, senza superare la vita massima. */
const mend = (f: Fighter, amount: number) => (f.hp = Math.min(f.maxHp, f.hp + amount));

/** Il primo colpo da invisibile vale di più e fa tornare visibili. */
function reveal(hero: Fighter): number {
  const bonus = hero.vanish?.bonus ?? 1;
  hero.vanish = null;
  return bonus;
}

function basicAttack(w: World, hero: Fighter) {
  const kit = w.team[hero.slot].kit;
  const strikes: readonly Strike[] = BASICS[kit.role];
  const index = hero.comboLeft > 0 ? hero.combo % strikes.length : 0;
  const s = strikes[index];
  // Si gira da sola verso il nemico più vicino e, se serve, fa un passo avanti.
  const fits = (s.ranged || flies(w, hero) ? seenFrom : nextTo)(w, hero.pos);
  const target = nearest(hero.pos, foes(w), s.ranged ? s.reach : 4.5, fits) ?? nearest(hero.pos, alive(w), 4.5, fits);
  if (target) {
    hero.facing = angleTo(hero.pos, target.pos);
  }
  if (target && !s.ranged) {
    const gap = dist(hero.pos, target.pos) - target.radius - s.reach * 0.6;
    if (gap > 0) {
      const d = dirOf(hero.facing);
      const speed = Math.min(14, (gap / s.at) * 1.6);
      hero.push = { x: d.x * speed, z: d.z * speed };
    }
  }
  act(hero, {
    clip: s.clip, rate: s.rate, duration: s.duration, hits: [s.at], armored: kit.role === 'tank', basic: true,
    onHit: () => {
      const shot = s.ranged && (target && !target.dead ? target : nearest(hero.pos, foes(w), s.reach, seenFrom(w, hero.pos)));
      if (s.ranged) {
        const d = dirOf(hero.facing);
        w.events.push({ type: 'shot', from: { ...hero.pos }, to: shot ? { ...shot.pos } : { x: hero.pos.x + d.x * s.reach, z: hero.pos.z + d.z * s.reach } });
      }
      const struck = s.ranged ? (shot ? [shot] : []) : alive(w).filter((e) => dist(hero.pos, e.pos) - e.radius <= s.reach && angleGap(hero.facing, angleTo(hero.pos, e.pos)) <= (s.arc * Math.PI) / 360 && sight(w.map, hero.pos, e.pos));
      if (!struck.length) return;
      const bonus = reveal(hero);
      for (const e of struck) {
        const behind = kit.role === 'specialist' && angleGap(e.facing, hero.facing) < Math.PI / 3;
        const amount = heroDamage(w, hero, s.damage, kit.basicKind) * bonus * (behind ? BACKSTAB : 1);
        hurt(w, e, { amount, kind: kit.basicKind, from: hero.pos, knock: s.knock, stagger: s.stagger, heavy: index === strikes.length - 1 || behind || bonus > 1 });
        if (kit.role === 'strategist' && index === strikes.length - 1 && !e.dead) e.mark = { ...TAG, left: TAG.time, bonus: Math.max(TAG.bonus, e.mark?.bonus ?? 1) };
        if (kit.role === 'support') {
          const worst = friends(w).reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));
          mend(worst, amount * MEND);
        }
        if (has(w, 'leech')) mend(hero, amount * BOON.leech);
      }
      if (has(w, 'spark') && ++w.sparks % BOON.spark.every === 0) spark(w, hero, kit.basicKind);
    },
  });
  hero.combo = index + 1;
  hero.comboLeft = s.duration + 0.5;
}

/** Potenziamento «Scintilla»: dall'eroe ai nemici più vicini, uno dopo l'altro. */
function spark(w: World, hero: Fighter, kind: DamageKind) {
  const { targets, damage } = BOON.spark;
  const near = foes(w).filter((e) => dist(hero.pos, e.pos) < 9 && sight(w.map, hero.pos, e.pos)).sort((a, b) => dist(hero.pos, a.pos) - dist(hero.pos, b.pos)).slice(0, targets);
  if (!near.length) return;
  w.events.push({ type: 'chain', points: [{ ...hero.pos }, ...near.map((e) => ({ ...e.pos }))], color: ELECTRIC });
  for (const e of near) hurt(w, e, { amount: heroDamage(w, hero, damage, kind), kind, from: hero.pos, stagger: 0.25 });
}

/** Usa una mossa (0–2) o la finale (3), se è pronta. */
function cast(w: World, hero: Fighter, index: 0 | 1 | 2 | 3): boolean {
  const kit = w.team[hero.slot].kit;
  const move: Move = index === 3 ? kit.finisher : kit.moves[index];
  if (index === 3 ? hero.charge < 100 : hero.cooldowns[index] > 0) return false;
  if (index === 3) {
    hero.charge = 0;
    hero.safe = Math.max(hero.safe, move.duration);
  } else hero.cooldowns[index] = cooldownOf(w, hero.slot, index);

  const e = move.effect;
  const damage = (n: number) => heroDamage(w, hero, n, move.kind, move.strength);
  const { color } = move;
  const strike = (target: Fighter, blow: Blow) => hurt(w, target, { ...blow, burns: true });
  const hits = e.type === 'flurry' ? Array.from({ length: e.strikes }, (_, i) => move.at + i * e.every) : e.type === 'dash' ? [] : [move.at];
  const target = nearest(hero.pos, foes(w), 'range' in e ? e.range : 'length' in e ? e.length : 8, (e.type === 'dash' && !flies(w, hero) ? nextTo : seenFrom)(w, hero.pos));
  if (target && (e.type === 'chain' || e.type === 'line' || e.type === 'field' || e.type === 'warp' || (e.type === 'dash' && e.seek))) hero.facing = angleTo(hero.pos, target.pos);

  const run = (i: number) => {
    switch (e.type) {
      case 'chain': {
        const points = [{ ...hero.pos }];
        const left = alive(w);
        let from = hero.pos;
        for (let n = 0; n <= e.jumps; n++) {
          const next = nearest(from, left, n === 0 ? e.range : 5.5, seenFrom(w, from));
          if (!next) break;
          left.splice(left.indexOf(next), 1);
          points.push({ ...next.pos });
          strike(next, { amount: damage(e.damage) * 0.88 ** n, kind: move.kind, from, stagger: 0.4, knock: 1.5 });
          from = next.pos;
        }
        // Senza nemici a portata il fulmine parte lo stesso, davanti a sé.
        if (points.length === 1) points.push({ x: hero.pos.x + dirOf(hero.facing).x * 6, z: hero.pos.z + dirOf(hero.facing).z * 6 });
        w.events.push({ type: 'chain', points, color });
        break;
      }
      case 'nova':
        w.events.push({ type: 'nova', pos: { ...hero.pos }, radius: e.radius, big: index === 3, color });
        for (const f of within(w, hero.pos, e.radius)) strike(f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, knock: e.knock, stun: e.stun, heavy: index === 3 });
        break;
      case 'line': {
        const d = dirOf(hero.facing);
        w.events.push({ type: 'line', look: e.look, pos: { ...hero.pos }, facing: hero.facing, length: e.length, width: e.width, color });
        for (const f of alive(w)) {
          const v = { x: f.pos.x - hero.pos.x, z: f.pos.z - hero.pos.z };
          const along = v.x * d.x + v.z * d.z;
          const across = Math.abs(v.x * d.z - v.z * d.x);
          if (along > -0.5 && along < e.length + f.radius && across < e.width / 2 + f.radius && sight(w.map, hero.pos, f.pos)) strike(f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, knock: 4, down: e.down, stagger: 0.4, heavy: true });
        }
        break;
      }
      case 'shield':
        hero.shield = { factor: e.factor, left: e.time };
        w.events.push({ type: 'shield', target: hero.id, pos: { ...hero.pos } });
        break;
      case 'regen':
        for (const h of e.team ? friends(w) : [hero]) h.regen = { perSecond: (h.maxHp * e.share) / e.time, left: e.time };
        w.events.push({ type: 'heal', target: hero.id, pos: { ...hero.pos }, color });
        break;
      case 'vanish':
        hero.vanish = { bonus: e.bonus, left: e.time };
        w.events.push({ type: 'vanish', target: hero.id, pos: { ...hero.pos } });
        break;
      case 'mark':
        w.events.push({ type: 'mark', pos: { ...hero.pos }, radius: e.radius });
        for (const f of within(w, hero.pos, e.radius)) f.mark = { bonus: e.bonus, left: e.time };
        break;
      case 'warp': {
        const from = { ...hero.pos };
        const f = target && !target.dead ? target : nearest(hero.pos, foes(w), e.range, seenFrom(w, hero.pos));
        const d = dirOf(f ? angleTo(hero.pos, f.pos) : hero.facing);
        const far = f ? dist(hero.pos, f.pos) + f.radius + hero.radius + 0.3 : 6;
        hero.pos = { x: from.x + d.x * far, z: from.z + d.z * far };
        keepInside(w, hero);
        if (f) hero.facing = angleTo(hero.pos, f.pos);
        w.events.push({ type: 'warp', from, to: { ...hero.pos }, radius: e.radius, color });
        const bonus = reveal(hero);
        for (const o of within(w, hero.pos, e.radius)) strike(o, { amount: damage(e.damage) * bonus, kind: move.kind, from: hero.pos, knock: 4, stun: e.stun, heavy: true });
        break;
      }
      case 'pull':
        w.events.push({ type: 'pull', pos: { ...hero.pos }, radius: e.radius, color });
        for (const f of within(w, hero.pos, e.radius)) {
          const gap = Math.max(0, dist(hero.pos, f.pos) - f.radius - hero.radius - 0.8);
          strike(f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, stun: e.stun });
          // La spinta si smorza da sola: 7 volte la distanza la copre tutta.
          const a = angleTo(f.pos, hero.pos);
          if (f.kind !== 'boss') f.push = { x: Math.sin(a) * gap * 7, z: Math.cos(a) * gap * 7 };
        }
        break;
      case 'charm':
        w.events.push({ type: 'charm', pos: { ...hero.pos }, radius: e.range, color });
        for (const f of foes(w).filter((o) => dist(hero.pos, o.pos) <= e.range).sort((a, b) => dist(hero.pos, a.pos) - dist(hero.pos, b.pos)).slice(0, e.targets)) {
          // Il boss non cambia parte: resta solo confuso per un attimo.
          if (f.kind === 'boss') strike(f, { amount: damage(20), kind: move.kind, from: hero.pos, stun: 3 });
          else {
            f.charm = { left: e.time };
            cancel(w, f);
          }
        }
        break;
      case 'field': {
        const d = dirOf(hero.facing);
        const pos = target ? { ...target.pos } : { x: hero.pos.x + d.x * 4, z: hero.pos.z + d.z * 4 };
        w.fields.push({ id: w.nextId++, pos, radius: e.radius, left: e.time, total: e.time, next: 0, damage: damage(e.damage), slow: e.slow, kind: move.kind, color });
        break;
      }
      case 'helpers':
        w.helpers = { left: e.time, next: 0.3, every: e.every, radius: e.radius, damage: damage(e.damage), kind: move.kind, color };
        w.events.push({ type: 'boost', pos: { ...hero.pos }, radius: 2.4, color });
        break;
      case 'drain': {
        const near = within(w, hero.pos, e.radius);
        w.events.push({ type: 'drain', pos: { ...hero.pos }, from: near.map((f) => ({ ...f.pos })), color });
        for (const f of near) strike(f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, stagger: 0.4 });
        // Con tanti nemici intorno non deve diventare una guarigione completa.
        mend(hero, Math.min(near.length, 5) * damage(e.damage) * e.heal);
        break;
      }
      case 'boost':
        hero.boost = { bonus: e.bonus, left: e.time };
        w.events.push({ type: 'boost', pos: { ...hero.pos }, radius: 2.2, color });
        break;
      case 'slow':
        w.events.push({ type: 'slow', pos: { ...hero.pos }, radius: 12, color });
        for (const f of alive(w)) f.slow = { factor: f.kind === 'boss' ? Math.min(1, e.factor * 2) : e.factor, left: e.time };
        break;
      case 'rescue':
        w.events.push({ type: 'nova', pos: { ...hero.pos }, radius: e.radius, big: true, color });
        for (const f of within(w, hero.pos, e.radius)) strike(f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, knock: 9, stun: e.stun, heavy: true });
        for (const h of w.heroes) {
          // Chi era a terra torna fra quelli che aspettano, con meno vita.
          if (h.slot === w.locked) continue;
          if (h.dead) Object.assign(h, { dead: false, deadFor: 0, hp: Math.round(h.maxHp * e.share * 0.7) });
          else mend(h, h.maxHp * e.share);
        }
        if (wardOf(w)) mend(wardOf(w)!, wardOf(w)!.maxHp * e.share);
        break;
      case 'flurry': {
        const near = within(w, hero.pos, e.radius).filter(seenFrom(w, hero.pos));
        if (!near.length) return;
        const f = near[i % near.length];
        if (e.style === 'bolts') w.events.push({ type: 'bolt', pos: { ...f.pos }, color });
        else {
          const from = { ...hero.pos };
          const a = w.rng.next() * Math.PI * 2;
          hero.pos = { x: f.pos.x + Math.sin(a) * (f.radius + 1.1), z: f.pos.z + Math.cos(a) * (f.radius + 1.1) };
          hero.facing = angleTo(hero.pos, f.pos);
          keepInside(w, hero);
          w.events.push({ type: 'slash', from, to: { ...f.pos }, color });
        }
        strike(f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, stagger: 0.5, knock: 2, heavy: true });
        break;
      }
      case 'dash':
        break;
    }
  };

  const action = act(hero, { clip: move.clip, rate: move.rate, duration: move.duration, hits, onHit: run, armored: true, finisher: index === 3 });
  if (e.type === 'dash') {
    const seen = e.seek && target;
    // Verso il nemico si ferma appena dopo averlo superato; altrimenti va dove guarda.
    const length = seen ? Math.min(e.distance, dist(hero.pos, target.pos) + target.radius + 0.9) : e.distance;
    action.dash = { dir: dirOf(hero.facing), speed: length / e.time, left: e.time, damage: damage(e.damage) * reveal(hero), stun: e.stun, kind: move.kind, touched: new Set() };
    hero.safe = Math.max(hero.safe, e.time + 0.1);
    const d = dirOf(hero.facing);
    w.events.push({ type: 'dash', from: { ...hero.pos }, to: { x: hero.pos.x + d.x * length, z: hero.pos.z + d.z * length }, color });
    if (e.slow) for (const f of alive(w)) f.slow = { factor: e.slow.factor, left: e.slow.time };
  }
  return true;
}

function swapTo(w: World, slot: number): boolean {
  const next = w.heroes[slot];
  const now = activeHero(w);
  if (!next || slot === w.active || next.dead) return false;
  next.pos = { ...now.pos };
  // Al posto di chi volava sul vuoto o sopra un ostacolo, chi non vola entra dal pavimento più vicino.
  if (flies(w, now) && !flies(w, next)) keepInside(w, next);
  next.facing = now.facing;
  next.push = { x: 0, z: 0 };
  next.action = null;
  next.hurt = next.stun = next.down = 0;
  next.safe = 0.7;
  now.action = null;
  now.vanish = null;
  // Il potenziamento passa a chi entra: conviene darlo e poi cambiare.
  if (now.boost) [next.boost, now.boost] = [now.boost, null];
  next.rest = 0;
  w.active = slot;
  w.swapWait = SWAP_COOLDOWN;
  w.events.push({ type: 'swap', target: next.id, pos: { ...next.pos } });
  if (w.swapBoonWait === 0 && (has(w, 'shelter') || has(w, 'entrance'))) {
    w.swapBoonWait = BOON.swapEvery;
    if (has(w, 'shelter')) {
      next.shield = { factor: BOON.shelter.factor, left: BOON.shelter.time };
      w.events.push({ type: 'shield', target: next.id, pos: { ...next.pos } });
    }
    if (has(w, 'entrance')) {
      const { radius, damage, knock, stun } = BOON.entrance;
      const { basicKind: kind } = w.team[slot].kit;
      w.events.push({ type: 'nova', pos: { ...next.pos }, radius, big: false });
      for (const f of within(w, next.pos, radius)) hurt(w, f, { amount: heroDamage(w, next, damage, kind), kind, from: next.pos, knock, stun, heavy: true });
    }
  }
  return true;
}

/** Si sta andando verso il nemico `id`? */
function headingTo(w: World, h: Fighter, id: number, move: Vec): boolean {
  const foe = w.enemies.find((e) => e.id === id);
  if (!foe) return false;
  const d = dirOf(angleTo(h.pos, foe.pos));
  return move.x * d.x + move.z * d.z > 0.5 * Math.hypot(move.x, move.z);
}

function stepHero(w: World, input: Input, dt: number) {
  const hero = activeHero(w);
  w.swapWait = Math.max(0, w.swapWait - dt);
  w.swapBoonWait = Math.max(0, w.swapBoonWait - dt);
  for (const h of w.heroes) {
    h.cooldowns = h.cooldowns.map((c) => Math.max(0, c - dt)) as Fighter['cooldowns'];
    // Chi aspetta fuori recupera piano.
    if (h !== hero && !h.dead) mend(h, (h.maxHp * 0.003 * (has(w, 'bench') ? BOON.bench : 1) + (h.regen?.perSecond ?? 0)) * dt);
    if (h !== hero) h.regen = tick(h.regen, dt);
  }
  if (w.swapWish && (w.swapWish.left -= dt) <= 0) w.swapWish = null;
  // Dopo un KO la scelta di chi entra vale fino al cambio.
  if (input.swap !== null) w.swapWish = { slot: input.swap, left: hero.dead ? 2 : 0.8 };
  if (hero.dead) {
    if (hero.deadFor < 1.3) return;
    const wish = w.swapWish?.slot ?? -1;
    w.swapWish = null;
    const next = w.heroes[wish] && !w.heroes[wish].dead ? wish : w.heroes.findIndex((h) => !h.dead);
    if (next >= 0) swapTo(w, next);
    else end(w, false);
    return;
  }
  if (w.swapWish && w.swapWait === 0 && !hero.stun && !hero.down) {
    swapTo(w, w.swapWish.slot);
    w.swapWish = null;
  }
  const h = activeHero(w);
  h.comboLeft = Math.max(0, h.comboLeft - dt);
  if (h.regen) mend(h, h.regen.perSecond * dt);

  h.rest = Math.max(0, h.rest - dt);

  if (input.cast !== null) w.buffer = { cast: input.cast, ...QUEUE };
  if (w.buffer && (w.buffer.life -= dt) <= 0) w.buffer = null;
  h.moving = false;
  if (busy(h)) return;

  const power = Math.min(1, Math.hypot(input.move.x, input.move.z));
  const moving = power > 0.15;
  // Dentro una zona rossa, chi non va verso il nemico vuole uscirne: muoversi conta più dell'attacco tenuto premuto.
  const fleeing = moving && w.zones.some((z) => inZone(z, h.pos, h.radius * 0.5) && !headingTo(w, h, z.owner, input.move));
  const doing = h.action;
  // Il colpo è partito: il resto del gesto non blocca più l'eroe.
  const struck = !!doing && !doing.dash && doing.next >= doing.hits.length && doing.time >= (doing.hits.at(-1) ?? 0) + FOLLOW_THROUGH;
  if (w.buffer) {
    if ((!doing || doing.basic || struck) && cast(w, h, w.buffer.cast)) w.buffer = null;
    else if ((!doing || doing.basic || struck) && (w.buffer.left -= dt) <= 0) w.buffer = null;
  }
  if (doing && h.action === doing && moving) {
    if (struck && (!doing.basic || !input.attack || fleeing)) {
      // Il prossimo attacco non arriva prima del previsto: muoversi non deve far picchiare più in fretta.
      if (doing.basic) h.rest = doing.duration - doing.time;
      h.action = null;
    } else if (doing.basic && !struck && fleeing) h.action = null;
  }
  if (!h.action && input.attack && h.rest === 0 && !fleeing) basicAttack(w, h);

  if (!h.action && moving) {
    const wanted = Math.atan2(input.move.x, input.move.z);
    h.facing = turn(h.facing, wanted, 14 * dt);
    const speed = h.speed * power * (h.vanish || h.boost ? 1.2 : 1) * (carried(w) ? CARRY.speed : 1) * (h.slow?.factor ?? 1);
    h.pos.x += Math.sin(wanted) * speed * dt;
    h.pos.z += Math.cos(wanted) * speed * dt;
    h.moving = true;
  }
}

// --- Nemici ----------------------------------------------------------------------------------------------------------

/** Colpo di un nemico: prende chi è in campo e chi va protetto, se ci stanno dentro. */
function strikeFriends(w: World, from: Fighter, amount: number, inside: (f: Fighter) => boolean, blow: Partial<Blow>) {
  for (const f of [activeHero(w), wardOf(w)]) if (f && inside(f) && sight(w.map, from.pos, f.pos)) hurt(w, f, { amount, kind: 'physical', from: from.pos, ...blow });
}

/** Chi insegue questo nemico: chi va protetto, se è venuto per lui e nessuno lo distrae, altrimenti l'eroe in campo. */
function preyOf(w: World, f: Fighter): Fighter | undefined {
  const hero = activeHero(w);
  const ward = wardOf(w);
  return ward && ((f.hunts && f.lured === 0) || hero.vanish || hero.dead) ? ward : hero.vanish || hero.dead ? undefined : hero;
}

const inFront = (f: Fighter, reach: number, arc: number) => (h: Fighter) => dist(f.pos, h.pos) - h.radius <= reach && angleGap(f.facing, angleTo(f.pos, h.pos)) <= arc / 2;

function walk(w: World, f: Fighter, towards: Vec, speed: number, dt: number, sidestep = 0) {
  const a = angleTo(f.pos, towards);
  let x = Math.sin(a) + Math.cos(a) * sidestep;
  let z = Math.cos(a) - Math.sin(a) * sidestep;
  for (const o of w.enemies) {
    const d = dist(f.pos, o.pos);
    if (o === f || o.dead || d > 1.8 || d === 0) continue;
    x += ((f.pos.x - o.pos.x) / d) * (1.8 - d);
    z += ((f.pos.z - o.pos.z) / d) * (1.8 - d);
  }
  const n = Math.hypot(x, z) || 1;
  f.pos.x += (x / n) * speed * dt;
  f.pos.z += (z / n) * speed * dt;
  f.moving = true;
}

/** Chi è passato dalla parte della squadra va addosso agli altri nemici. */
function stepCharmed(w: World, f: Fighter, dt: number) {
  f.wait = Math.max(0, f.wait - dt);
  const target = nearest(f.pos, foes(w), 40);
  if (!target) return;
  const to = pathsOf(w.map).toward(f.pos, target.pos);
  f.facing = turn(f.facing, angleTo(f.pos, to), 10 * dt);
  if (to !== target.pos || dist(f.pos, target.pos) - target.radius > GRUNT.reach - 0.5) walk(w, f, to, f.speed * 1.2, dt);
  else if (f.wait === 0) {
    f.wait = 0.4;
    act(f, {
      clip: 'Sword_Attack', rate: 1.3, duration: 0.7, hits: [0.4],
      onHit: () => target.dead || hurt(w, target, { amount: GRUNT.damage * 1.6, kind: 'physical', from: f.pos, knock: 3, stagger: 0.4 }),
    });
  }
}

function stepGrunt(w: World, f: Fighter, dt: number) {
  if (f.charm) return stepCharmed(w, f, dt);
  f.wait = Math.max(0, f.wait - dt);
  const prey = preyOf(w, f);
  if (!prey) return;
  const gap = dist(f.pos, prey.pos) - prey.radius;
  // Attaccano in pochi alla volta: gli altri girano intorno.
  const attacking = w.enemies.filter((e) => e.kind !== 'boss' && e.action && !e.charm).length;
  // Quanti attaccano insieme: due nella prima ondata, che serve a imparare, fino a cinque.
  const allowed = Math.min(5, w.wave + 2);
  const damage = GRUNT.damage * (1 + HARDER.damage * w.wave) * (w.twist === 'swarm' ? TWIST.swarm.damage : 1);
  const ready = f.wait === 0 && attacking < allowed;
  if (f.trade === 'shooter' && sight(w.map, f.pos, prey.pos) && gap < SHOT.range) return aim(w, f, prey, gap, ready, damage, dt);
  if (f.trade === 'healer' && tend(w, f, gap, dt)) return;
  // Dritto se può, altrimenti verso la prossima porta o il prossimo ponte.
  const to = pathsOf(w.map).toward(f.pos, prey.pos);
  if (gap > GRUNT.reach - 0.3 && gap < HURL.range && adrift(w, prey)) {
    f.facing = turn(f.facing, angleTo(f.pos, prey.pos), 8 * dt);
    if (f.wait === 0 && attacking < allowed) {
      f.wait = 1.2 + w.rng.next() * 1.2;
      hurl(w, f, prey, HURL.grunt, damage, { knock: 2, stagger: 0.2 });
    } else if (gap > 6) walk(w, f, to, f.speed, dt);
    return;
  }
  // Chi ha lo scudo si gira piano: gli si può passare alle spalle.
  f.facing = turn(f.facing, angleTo(f.pos, to), (f.trade === 'guard' ? GUARD.turn : 8) * dt);
  if (to !== prey.pos) return walk(w, f, to, f.speed, dt);
  if (f.trade === 'bomber') {
    if (gap < BOMB.light) light(w, f, damage);
    else walk(w, f, prey.pos, f.speed, dt, 0.1 * f.side);
    return;
  }
  if (f.trade === 'leaper' && ready && gap > LEAP.from && gap < LEAP.to) return leapOn(w, f, prey, damage);
  if (f.wait === 0 && gap < GRUNT.reach - 0.3 && attacking < allowed) {
    f.wait = 1 + w.rng.next() * 0.9;
    f.side = w.rng.next() < 0.5 ? 1 : -1;
    act(f, {
      clip: 'Sword_Attack', rate: 0.95, duration: 0.95, hits: [0.53],
      onHit: () => strikeFriends(w, f, damage, inFront(f, GRUNT.reach, Math.PI * 0.7), { knock: 2, stagger: 0.2 }),
    });
  } else if (gap > (f.wait === 0 && attacking < allowed ? GRUNT.reach - 0.5 : 3)) walk(w, f, prey.pos, f.speed, dt, 0.15 * f.side);
  else if (f.wait > 0) walk(w, f, prey.pos, f.speed * 0.45, dt, 3 * f.side);
}

/** Tiratore: si tiene a distanza e spara lungo una linea rossa, sempre dritta dov'era il bersaglio quando ha mirato. */
function aim(w: World, f: Fighter, prey: Fighter, gap: number, ready: boolean, damage: number, dt: number) {
  f.facing = turn(f.facing, angleTo(f.pos, prey.pos), 7 * dt);
  // Uno alla volta nella prima ondata, poi due.
  const aiming = w.enemies.filter((e) => e.trade === 'shooter' && e.action && !e.charm).length;
  if (ready && aiming < Math.min(2, w.wave + 1)) {
    f.wait = SHOT.every + w.rng.next() * 1.2;
    f.side = w.rng.next() < 0.5 ? 1 : -1;
    f.facing = angleTo(f.pos, prey.pos);
    const length = Math.min(SHOT.range + 2, gap + 2.5);
    const zone: Zone = { id: w.nextId++, owner: f.id, shape: 'line', pos: { ...f.pos }, facing: f.facing, radius: SHOT.width, length, time: 0, total: SHOT.at };
    w.zones.push(zone);
    act(f, {
      clip: 'Spell_Simple_Shoot', rate: 0.42, duration: SHOT.at + 0.35, hits: [SHOT.at],
      onHit: () => {
        const d = dirOf(zone.facing);
        w.events.push({ type: 'shot', from: zone.pos, to: { x: zone.pos.x + d.x * length, z: zone.pos.z + d.z * length }, color: 0xff5a3a, foe: true });
        strikeFriends(w, f, damage * SHOT.damage, (h) => inZone(zone, h.pos, h.radius * 0.5), { knock: 2.5, stagger: 0.2 });
      },
    });
  } else if (gap < SHOT.near) walk(w, f, { x: f.pos.x * 2 - prey.pos.x, z: f.pos.z * 2 - prey.pos.z }, f.speed * 0.8, dt, 0.4 * f.side);
  else walk(w, f, prey.pos, f.speed * 0.35, dt, 3 * f.side);
}

/** Guaritore: sta dietro agli altri e li cura. Rimasto solo combatte come gli altri, e allora non c'è niente di suo da fare. */
function tend(w: World, f: Fighter, gap: number, dt: number): boolean {
  const others = alive(w).filter((e) => e !== f && !e.charm && e.trade !== 'healer');
  if (!others.length) return false;
  const near = others.reduce((a, b) => (dist(f.pos, b.pos) < dist(f.pos, a.pos) ? b : a));
  const life = (e: Fighter) => e.hp / e.maxHp;
  const hurtOnes = others.filter((e) => life(e) < 0.95 && dist(f.pos, e.pos) < CURE.range && sight(w.map, f.pos, e.pos));
  if (f.wait === 0 && hurtOnes.length) {
    const target = hurtOnes.reduce((a, b) => (life(b) < life(a) ? b : a));
    f.wait = CURE.every;
    f.facing = angleTo(f.pos, target.pos);
    act(f, {
      clip: 'Spell_Simple_Enter', rate: 0.9, duration: 1.1, hits: [CURE.at],
      onHit: () => {
        if (target.dead) return;
        mend(target, target.maxHp * (target.kind === 'boss' ? CURE.boss : CURE.share));
        w.events.push({ type: 'cure', from: { ...f.pos }, to: { ...target.pos } });
      },
    });
    return true;
  }
  const hero = activeHero(w).pos;
  f.facing = turn(f.facing, angleTo(f.pos, near.pos), 6 * dt);
  if (gap < CURE.away) walk(w, f, { x: f.pos.x * 2 - hero.x, z: f.pos.z * 2 - hero.z }, f.speed, dt, 0.5 * f.side);
  else if (dist(f.pos, near.pos) > 4) walk(w, f, pathsOf(w.map).toward(f.pos, near.pos), f.speed, dt);
  return true;
}

/** Esplosivo: accesa la miccia non si muove più. Scoppia anche in faccia ai suoi; abbattuto prima, non scoppia. */
function light(w: World, f: Fighter, damage: number) {
  const { radius, at } = BOMB;
  w.zones.push({ id: w.nextId++, owner: f.id, shape: 'circle', pos: { ...f.pos }, facing: 0, radius, length: 0, time: 0, total: at });
  act(f, {
    clip: 'Chest_Open', rate: 1, duration: at + 0.1, hits: [at],
    onHit: () => {
      const pos = { ...f.pos };
      w.events.push({ type: 'smash', pos, radius });
      strikeFriends(w, f, damage * BOMB.damage, (h) => dist(pos, h.pos) - h.radius * 0.5 <= radius, { knock: 7, stagger: 0.35, heavy: true });
      for (const e of within(w, pos, radius)) if (e !== f) hurt(w, e, { amount: BOMB.friends, kind: 'physical', from: pos, knock: 6, stagger: 0.5, heavy: true });
      f.hp = 0;
      fall(w, f);
    },
  });
}

/** Saltatore: atterra dov'era il bersaglio, sul cerchio rosso. */
function leapOn(w: World, f: Fighter, prey: Fighter, damage: number) {
  f.wait = LEAP.every + w.rng.next() * 1.4;
  const to = { ...prey.pos };
  settle(w.map, to, f.radius);
  f.facing = angleTo(f.pos, to);
  slam(w, f, { centre: to, radius: LEAP.radius, at: LEAP.at, duration: LEAP.at + 0.55, rate: 0.42, damage: damage * LEAP.damage, knock: 4, stagger: 0.3 }).leap = { from: { ...f.pos }, to, start: LEAP.start, time: LEAP.at - LEAP.start };
}

/** Colpo a distanza contro chi vola sul vuoto. */
function hurl(w: World, f: Fighter, prey: Fighter, { radius, at }: { radius: number; at: number }, amount: number, blow: Partial<Blow>) {
  const to = { ...prey.pos };
  f.facing = angleTo(f.pos, to);
  w.zones.push({ id: w.nextId++, owner: f.id, shape: 'circle', pos: to, facing: 0, radius, length: 0, time: 0, total: at });
  act(f, {
    clip: 'OverhandThrow', rate: 1, duration: at + 0.25, hits: [HURL.leave, at], armored: f.kind !== 'grunt',
    onHit: (i) => {
      if (i === 0) w.events.push({ type: 'hurl', from: { ...f.pos }, to, time: at - HURL.leave, big: f.kind !== 'grunt' });
      else {
        w.events.push({ type: 'splash', pos: to, radius });
        strikeFriends(w, f, amount, (h) => dist(to, h.pos) - h.radius * 0.5 <= radius, blow);
      }
    },
  });
}

type Slam = { centre: Vec; radius: number; at: number; duration: number; rate: number; damage: number; knock: number; stagger: number };
const ahead = (f: Fighter, far: number): Vec => ({ x: f.pos.x + dirOf(f.facing).x * far, z: f.pos.z + dirOf(f.facing).z * far });

/** Zona rossa e colpo pesante: lo usano capisquadra, saltatori e boss. */
function slam(w: World, f: Fighter, { centre, ...o }: Slam): Action {
  w.zones.push({ id: w.nextId++, owner: f.id, shape: 'circle', pos: centre, facing: 0, radius: o.radius, length: 0, time: 0, total: o.at });
  return act(f, {
    clip: 'OverhandThrow', rate: o.rate, duration: o.duration, hits: [o.at], armored: true,
    onHit: () => {
      w.events.push({ type: 'smash', pos: centre, radius: o.radius });
      strikeFriends(w, f, o.damage, (h) => dist(centre, h.pos) - h.radius * 0.5 <= o.radius, { knock: o.knock, stagger: o.stagger, heavy: true });
    },
  });
}

/** Caposquadra: più grosso e più lento, colpisce solo a zona rossa. */
function stepChief(w: World, f: Fighter, dt: number) {
  if (f.charm) return stepCharmed(w, f, dt);
  f.wait = Math.max(0, f.wait - dt);
  const prey = preyOf(w, f);
  if (!prey) return;
  const gap = dist(f.pos, prey.pos) - prey.radius;
  const to = pathsOf(w.map).toward(f.pos, prey.pos);
  f.facing = turn(f.facing, angleTo(f.pos, to), 6 * dt);
  if (f.wait === 0 && gap >= CHIEF.reach && gap < HURL.range && adrift(w, prey)) {
    f.wait = 2 + w.rng.next() * 1.2;
    return hurl(w, f, prey, HURL.chief, CHIEF.damage, { knock: 6, stagger: 0.4, heavy: true });
  }
  if (to !== prey.pos) return walk(w, f, to, f.speed, dt);
  if (f.wait === 0 && gap < CHIEF.reach) {
    f.wait = 1.6 + w.rng.next() * 1.2;
    slam(w, f, { centre: ahead(f, 1.6), radius: 2.4, at: 0.95, duration: 1.7, rate: 0.46, damage: CHIEF.damage, knock: 7, stagger: 0.4 });
  } else if (gap > 1.8) walk(w, f, prey.pos, f.speed, dt, 0.2 * f.side);
}

function stepBoss(w: World, f: Fighter, dt: number) {
  const hero = activeHero(w);
  const angry = 1 + 0.6 * rage(f);
  f.wait = Math.max(0, f.wait - dt);
  if (w.bossCalls < BOSS_CALLS.length && f.hp < f.maxHp * BOSS_CALLS[w.bossCalls]) {
    w.bossCalls++;
    spawnGrunts(w, 3);
  }
  if (hero.vanish || hero.dead) return;
  const gap = dist(f.pos, hero.pos) - hero.radius;
  if (w.foe.special && (f.combo > 0 || (w.special === 0 && f.wait === 0 && gap < SPECIAL.range))) return special(w, f, w.foe.special);
  const paths = pathsOf(w.map, 'big');
  const to = paths.toward(f.pos, hero.pos);
  const direct = to === hero.pos;
  f.facing = turn(f.facing, angleTo(f.pos, direct || f.wait === 0 ? hero.pos : to), 5 * dt);
  if (f.wait > 0) {
    if (gap > 2.5 || !direct) walk(w, f, to, f.speed * 0.8, dt);
    return;
  }
  const pause = () => (f.wait = (0.9 + w.rng.next() * 0.6) / (1 + 0.35 * rage(f)));
  if (gap > 3.4 && gap < HURL.range && adrift(w, hero)) {
    pause();
    return hurl(w, f, hero, HURL.boss, w.foe.smash * angry, { knock: 8, stagger: 0.5, heavy: true });
  }
  const roll = w.rng.next();
  if (!direct) {
    // Dall'altra parte del vuoto non si sta al sicuro: salta e atterra dov'era l'eroe. Un ostacolo, invece, lo aggira.
    if (gap > 15 || paths.length(f.pos, hero.pos) < gap + 5) return walk(w, f, to, f.speed, dt);
    pause();
    const land = { ...hero.pos };
    settle(w.map, land, f.radius);
    f.facing = angleTo(f.pos, land);
    slam(w, f, { centre: land, radius: 3.3, at: 1.2, duration: 2, rate: 0.37, damage: w.foe.smash * angry, knock: 9, stagger: 0.5 }).leap = { from: { ...f.pos }, to: land, start: 0.4, time: 0.8 };
  } else if (gap > 4.5 && gap < 12 && roll < 0.03) {
    // Carica: la striscia a terra mostra dove passerà.
    pause();
    const length = Math.min(12, gap + 3.5);
    f.facing = angleTo(f.pos, hero.pos);
    w.zones.push({ id: w.nextId++, owner: f.id, shape: 'line', pos: { ...f.pos }, facing: f.facing, radius: f.radius + 0.35, length, time: 0, total: 0.85 });
    const a: Action = act(f, {
      clip: 'Sword_Block', rate: 0.6, duration: 1.5, hits: [0.85], armored: true,
      onHit: () => {
        a.clip = 'Sprint_Loop';
        a.rate = 1.3;
        a.key = ++actionKey;
        a.dash = { dir: dirOf(f.facing), speed: length / 0.55, left: 0.55, damage: w.foe.charge * angry, stun: 0, kind: 'physical', touched: new Set() };
      },
    });
  } else if (gap < 2.2 && roll < 0.5) {
    // Spazzata: si schiva uscendo dal mezzo cerchio o passandogli alle spalle.
    pause();
    w.zones.push({ id: w.nextId++, owner: f.id, shape: 'arc', pos: { ...f.pos }, facing: f.facing, radius: BOSS.swingReach, length: 0, time: 0, total: 0.7 });
    act(f, {
      clip: 'Melee_Hook', rate: 0.43, duration: 1.15, hits: [0.7], armored: true,
      onHit: () => strikeFriends(w, f, w.foe.swing * angry, inFront(f, BOSS.swingReach, Math.PI), { knock: 7, stagger: 0.3, heavy: true }),
    });
  } else if (gap < 3.4) {
    // Martellata: dopo, il boss resta scoperto per un secondo.
    pause();
    slam(w, f, { centre: ahead(f, 2.2), radius: 3.3, at: 1.05, duration: 1.85, rate: 0.42, damage: w.foe.smash * angry, knock: 9, stagger: 0.5 });
  } else walk(w, f, hero.pos, f.speed * (1 + 0.2 * rage(f)), dt);
}

/** Attacco speciale: il boss si ferma e compaiono le sue zone rosse, che poi colpiscono da sole. Stordirlo lo interrompe. */
function special(w: World, f: Fighter, s: Special) {
  const hero = activeHero(w);
  const angry = rage(f);
  if (f.combo > 0) f.combo--;
  else {
    w.special = s.every / (1 + 0.5 * angry);
    w.telling = 3.2;
    // Chi ricompare alle spalle, quando è infuriato lo fa più volte di fila.
    if (s.warp) f.combo = Math.round(angry * 2);
  }
  if (s.warp) {
    const from = { ...f.pos };
    f.pos = { x: hero.pos.x - dirOf(hero.facing).x * 2, z: hero.pos.z - dirOf(hero.facing).z * 2 };
    keepInside(w, f);
    w.events.push({ type: 'warp', from, to: { ...f.pos }, radius: 1.6, color: w.foe.color });
  }
  f.facing = angleTo(f.pos, hero.pos);
  if (s.pull && sight(w.map, f.pos, hero.pos)) {
    // La spinta si smorza da sola: 7 volte la distanza la copre tutta. Uno scudo la ferma.
    const far = Math.max(0, dist(f.pos, hero.pos) - 2.6) * 7;
    const a = angleTo(hero.pos, f.pos);
    if (!hero.shield && !hero.safe) hero.push = { x: Math.sin(a) * far, z: Math.cos(a) * far };
    w.events.push({ type: 'pull', pos: { ...f.pos }, radius: 7, color: w.foe.color });
  }
  for (const b of s.plan({ at: f.pos, to: hero.pos, facing: f.facing, rage: angry, rng: w.rng })) {
    const pos = { ...(b.follow ? hero.pos : (b.pos ?? f.pos)) };
    // Sul vuoto non c'è nessuno da colpire, tranne chi ci sta volando.
    if (b.pos && b.shape === 'circle' && overVoid(w.map, pos)) continue;
    w.zones.push({ id: w.nextId++, owner: f.id, shape: b.shape, pos, facing: b.facing ?? 0, radius: b.radius, length: b.length ?? 0, time: -(b.delay ?? 0) - 1e-6, total: b.total, blast: b });
  }
  f.wait = 0.5;
  act(f, { clip: 'Spell_Simple_Enter', rate: 0.8, duration: s.hold, hits: [], armored: true, onHit: () => {} });
}

/** Fa avanzare la zona di un attacco speciale: compare, si riempie, colpisce. */
function stepBlast(w: World, z: Zone, b: Blast, dt: number) {
  const hidden = z.time < 0;
  z.time += dt;
  if (z.time < 0) return;
  if (hidden) {
    if (b.follow) z.pos = { ...activeHero(w).pos };
    if (b.falls) w.events.push({ type: 'fall', to: { ...z.pos }, time: z.total, color: w.foe.color });
  }
  if (z.time < z.total) return;
  const owner = w.enemies.find((e) => e.id === z.owner);
  const angry = owner ? 1 + 0.35 * rage(owner) : 1;
  w.events.push({ type: 'blast', shape: z.shape, pos: { ...z.pos }, facing: z.facing, radius: z.radius, length: z.length, color: w.foe.color });
  const h = activeHero(w);
  if (inZone(z, h.pos, h.radius * 0.5) && sight(w.map, z.pos, h.pos) && !h.dead && h.safe === 0) {
    const free = !h.shield;
    hurt(w, h, { amount: b.damage * angry, kind: 'power', from: z.pos, knock: b.knock, stagger: 0.35, stun: b.stun, heavy: true });
    if (!h.dead && free) {
      // Stordito in mezzo ad altre zone rosse non deve prenderle tutte.
      if (b.stun) h.safe = b.stun + SPECIAL.mercy;
      if (b.slow) h.slow = { factor: 0.6, left: b.slow };
      if (b.hush) h.cooldowns = h.cooldowns.map((c) => Math.max(c, b.hush!)) as Fighter['cooldowns'];
      const text = b.stun ? 'Zzz' : b.slow ? 'Al rallentatore' : b.hush ? 'Mosse bloccate' : '';
      if (text) w.events.push({ type: 'curse', pos: { ...h.pos }, text });
    }
  }
  if (b.pool) {
    // A metà della striscia, dove ci si è appena spostati.
    const far = z.length * (0.35 + w.rng.next() * 0.5);
    const pos = { x: z.pos.x + dirOf(z.facing).x * far, z: z.pos.z + dirOf(z.facing).z * far };
    if (!overVoid(w.map, pos)) w.fields.push({ foe: true, id: w.nextId++, pos, radius: b.pool.radius, left: b.pool.time, total: b.pool.time, next: 0.5, damage: b.pool.damage, slow: 1, kind: 'power', color: w.foe.color });
  }
  if (b.hatch && w.enemies.length < SPECIAL.crowd) addFoe(w, z.pos, false, 0);
}

/** I varchi da cui arrivano i prossimi nemici: a qualche secondo di strada, e non sempre gli stessi. */
function doors(w: World): Vec[] {
  const hero = activeHero(w).pos;
  // Con qualcuno da proteggere conta la strada fino a lui.
  const goal = wardOf(w)?.pos ?? hero;
  const paths = pathsOf(w.map);
  const list = w.map.entries
    .map((at) => ({ at, near: Math.min(dist(at, hero), dist(at, goal)) < DOORS.near, score: Math.abs(paths.length(at, goal) - DOORS.ideal) + w.rng.next() * DOORS.mix }))
    .sort((a, b) => Number(a.near) - Number(b.near) || a.score - b.score);
  return list.slice(0, DOORS.open).map((d) => d.at);
}

/** I mestieri dei prossimi `count` sgherri: prima quello che si conosce, dalla seconda ondata anche l'altro. Il primo è sempre un picchiatore. */
function recruits(w: World, count: number): Trade[] {
  const list = Array<Trade>(count).fill('plain');
  const crew = w.crew.slice(0, w.wave + 1);
  const there = (t: Specialist) => alive(w).filter((e) => e.trade === t).length + list.filter((x) => x === t).length;
  const share = CREW_SHARE[Math.min(w.wave, CREW_SHARE.length - 1)];
  // Uno sì e uno no, così arrivano da varchi diversi.
  const places = list.map((_, i) => i).filter((i) => i % 2 === 1);
  for (const [i, at] of places.slice(0, Math.round(count * share)).entries()) {
    const free = crew.filter((t) => there(t) < CREW[t].most);
    if (!free.length) break;
    // A turno: anche nei rinforzi si vedono tutti e due.
    list[at] = free[(w.kos + i) % free.length];
  }
  return list;
}

function spawnGrunts(w: World, count: number, chiefs = 0) {
  const trades = recruits(w, count);
  count += chiefs;
  const from = doors(w);
  // I capisquadra arrivano in mezzo agli altri.
  const middle = Math.floor((count - chiefs) / 2);
  for (let i = 0; i < count; i++) {
    const chief = i >= middle && i < middle + chiefs;
    const door = from[i % from.length];
    const a = w.rng.next() * Math.PI * 2;
    const far = 0.3 + w.rng.next() * 1.4;
    addFoe(w, { x: door.x + Math.sin(a) * far, z: door.z + Math.cos(a) * far }, chief, i, chief ? 'plain' : trades.shift());
  }
}

/** Uno sgherro o un caposquadra in quel punto. */
function addFoe(w: World, at: Vec, chief: boolean, i: number, trade: Trade = 'plain') {
  const base = chief ? CHIEF : GRUNT;
  const { hp, speed } = trade === 'plain' ? { hp: 1, speed: 1 } : CREW[trade];
  const tough = (w.twist === 'swarm' && !chief ? TWIST.swarm.hp : 1) * (w.twist === 'fury' ? TWIST.fury.hp : 1) * (w.twist === 'adrenaline' ? TWIST.adrenaline.hp : 1);
  const o = { ...base, hp: base.hp * hp * tough, speed: base.speed * speed * (w.twist === 'fury' ? TWIST.fury.speed : 1) };
  const pos = { ...at };
  settle(w.map, pos, o.radius);
  const f = fighter(w, chief ? 'chief' : 'grunt', pos, o.hp, o.speed * (0.9 + w.rng.next() * 0.25), o.radius, -1, activeHero(w).pos);
  f.maxHp = f.hp = Math.round(f.hp * (1 + HARDER.hp * w.wave));
  f.wait = 0.4 + w.rng.next();
  f.side = i % 2 ? 1 : -1;
  f.trade = trade;
  if (trade !== 'plain' && !w.met.includes(trade)) {
    // La prima volta si dice come batterlo.
    w.met.push(trade);
    w.notice = { trade, left: 6 };
  }
  if (wardOf(w)) f.hunts = w.rng.next() < HUNT.share;
  w.enemies.push(f);
  w.events.push({ type: 'spawn', target: f.id, pos: { ...f.pos } });
}

function startWave(w: World) {
  const { waves, more } = MISSIONS[w.mission];
  const wave = waves[w.wave];
  w.phase = 'fight';
  w.enemies = w.enemies.filter((e) => !e.dead);
  if (wave.boss) {
    const hero = activeHero(w).pos;
    const off = (p: Vec) => Math.abs(dist(p, hero) - DOORS.ideal);
    const f = fighter(w, 'boss', w.map.entries.reduce((a, b) => (off(b) < off(a) ? b : a)), w.foe.hp, w.foe.speed, BOSS.radius, -1, hero);
    f.wait = 1.2;
    w.enemies.push(f);
    w.events.push({ type: 'spawn', target: f.id, pos: { ...f.pos } });
  }
  if (w.goal.kind === 'deliver') {
    const spots = [...w.map.spots!];
    w.goal.items = Array.from({ length: wave.items! }, () => ({ pos: { ...spots.splice(Math.floor(w.rng.next() * spots.length), 1)[0] }, state: 'ground' }));
  } else if (w.goal.kind === 'protect') w.goal.work = 0;
  const grunts = wave.grunts * (w.twist === 'swarm' ? TWIST.swarm.count : 1);
  const chiefs = wave.chiefs + (w.twist === 'chiefs' ? 1 : 0);
  // Chi non ci sta entra man mano che gli altri cadono.
  const now = Math.min(grunts, CROWD - w.enemies.length - chiefs);
  w.pending = grunts - now;
  spawnGrunts(w, now, chiefs);
  w.more = more?.every ?? 0;
  w.events.push({ type: 'wave', index: w.wave, boss: !!wave.boss });
}

// --- Obiettivi delle missioni ----------------------------------------------------------------------------------------

/** Lascia a terra il cristallo che si ha in mano. */
function drop(w: World) {
  const item = carried(w);
  if (!item || w.goal.kind !== 'deliver') return;
  item.state = 'ground';
  item.pos = { ...activeHero(w).pos };
  // Perso in volo, cade dove si può raccogliere.
  if (flies(w, activeHero(w))) settle(w.map, item.pos, 0.6);
  w.goal.wait = CARRY.wait;
  w.events.push({ type: 'drop', pos: { ...item.pos } });
}

/** Questo nemico sta andando da chi va protetto, non dall'eroe. */
export const hunting = (f: Fighter) => f.hunts && f.lured === 0 && !f.charm && !f.dead;

/** Con un nemico addosso chi va protetto smette di lavorare. */
export function threatened(w: World): boolean {
  const ward = wardOf(w);
  return !!ward && (ward.hurt > 0 || alive(w).some((e) => !e.charm && dist(e.pos, ward.pos) < WARD.calm));
}

function stepGoal(w: World, dt: number) {
  const { goal } = w;
  const hero = activeHero(w);
  if (goal.kind === 'deliver') {
    goal.wait = Math.max(0, goal.wait - dt);
    const item = carried(w);
    if (item) {
      item.pos = { ...hero.pos };
      if (dist(hero.pos, w.map.gate!) > GATE_RADIUS) return;
      item.state = 'done';
      w.events.push({ type: 'deliver', pos: { ...w.map.gate! } });
    } else if (goal.wait === 0 && !busy(hero)) {
      const near = goal.items.find((i) => i.state === 'ground' && dist(i.pos, hero.pos) < CARRY.reach);
      if (!near) return;
      near.state = 'carried';
      w.events.push({ type: 'pickup', pos: { ...near.pos } });
    }
  } else if (goal.kind === 'protect') {
    const { ward } = goal;
    goal.zap = Math.max(0, goal.zap - dt);
    if (w.phase === 'fight' && goal.zap === 0 && alive(w).some((e) => !e.charm && dist(e.pos, ward.pos) < ZAP.near)) {
      goal.zap = ZAP.every;
      for (const e of within(w, ward.pos, ZAP.radius)) {
        // Storditi e arrabbiati con l'eroe: è il momento di finirli.
        Object.assign(e, { stun: Math.max(e.stun, ZAP.stun), lured: HUNT.lured });
        cancel(w, e);
      }
      w.events.push({ type: 'zap', pos: { ...ward.pos }, radius: ZAP.radius });
    }
    const posts = w.map.posts!;
    const post = posts[Math.min(w.wave, posts.length - 1)];
    ward.moving = false;
    if (ward.regen) mend(ward, ward.regen.perSecond * dt);
    stepBody(w, ward, dt, dt);
    if (busy(ward)) return;
    const to = pathsOf(w.map).toward(ward.pos, post);
    ward.facing = turn(ward.facing, angleTo(ward.pos, to), 8 * dt);
    if (dist(ward.pos, post) > POST_RADIUS + ward.radius + 0.2) {
      // Non gira intorno ai nemici: altrimenti basterebbe circondarlo per fermarlo.
      const d = dirOf(angleTo(ward.pos, to));
      ward.pos.x += d.x * ward.speed * dt;
      ward.pos.z += d.z * ward.speed * dt;
      ward.moving = true;
    } else if (w.phase === 'fight' && !threatened(w)) goal.work += dt;
  }
}

/** La tappa è superata? */
function goalDone(w: World): boolean {
  const { goal } = w;
  if (goal.kind === 'deliver') return goal.items.every((i) => i.state === 'done');
  if (goal.kind === 'protect') return goal.work >= MISSIONS[w.mission].waves[w.wave].work!;
  // Caduto il superboss, i suoi non hanno più motivo di combattere.
  const leader = MISSIONS[w.mission].duel && boss(w);
  return leader ? leader.dead : alive(w).length === 0 && w.pending === 0;
}

/** Finché la tappa non è finita arrivano altri nemici, prima se il campo è vuoto. */
function reinforce(w: World, dt: number) {
  const { more } = MISSIONS[w.mission];
  if (w.pending && w.enemies.length <= CROWD - 3) {
    const count = Math.min(3, w.pending);
    w.pending -= count;
    spawnGrunts(w, count);
  }
  if (!more) return;
  w.more -= dt * (alive(w).length ? 1 : 2);
  if (w.more > 0 || w.enemies.length + more.count > CROWD) return;
  w.more = more.every;
  spawnGrunts(w, more.count);
}

/** Obiettivo raggiunto con dei nemici ancora in piedi: un'onda di luce li spazza via. */
function clearField(w: World) {
  w.pending = 0;
  if (!alive(w).length) return;
  for (const e of alive(w)) Object.assign(e, { dead: true, action: null, push: { x: 0, z: 0 } });
  w.zones = [];
  const { goal } = w;
  w.events.push({ type: 'clear', pos: { ...(goal.kind === 'protect' ? goal.ward.pos : (w.map.gate ?? activeHero(w).pos)) } });
}

/** Imprevisto «Pioggia di meteore»: una ogni pochi secondi dov'è l'eroe. Fa male a chiunque ci resti sotto, nemici compresi. */
function stepSky(w: World, dt: number) {
  const { every, radius, at, damage, foes: toFoes } = TWIST.meteors;
  if (w.phase === 'fight' && (w.meteor -= dt) <= 0) {
    w.meteor = every * (0.8 + w.rng.next() * 0.4);
    const pos = { ...activeHero(w).pos };
    w.zones.push({ id: w.nextId++, owner: SKY_OWNER, shape: 'circle', pos, facing: 0, radius, length: 0, time: 0, total: at });
    w.events.push({ type: 'fall', to: pos, time: at, color: SKY_COLOR });
  }
  for (const z of w.zones) {
    if (z.owner !== SKY_OWNER || (z.time += dt) < z.total) continue;
    w.events.push({ type: 'blast', shape: 'circle', pos: z.pos, facing: 0, radius, length: 0, color: SKY_COLOR });
    const h = activeHero(w);
    if (inZone(z, h.pos, h.radius * 0.5)) hurt(w, h, { amount: damage * (1 + HARDER.damage * w.wave * 0.5), kind: 'power', from: z.pos, knock: 5, stagger: 0.35, heavy: true });
    for (const e of within(w, z.pos, radius)) hurt(w, e, { amount: toFoes, kind: 'power', from: z.pos, knock: 5, stagger: 0.5, heavy: true });
  }
}
const SKY_COLOR = 0xffa040;

function end(w: World, won: boolean) {
  w.phase = won ? 'won' : 'lost';
  w.zones = [];
  w.events.push({ type: 'end', won });
}

// --- Passo -----------------------------------------------------------------------------------------------------------

const solids = new WeakMap<ArenaMap, (Vec & { r: number })[]>();
/** Dentro l'arena, fuori da muri, ostacoli e quadri; chi vola ha più spazio. */
function keepInside(w: World, f: Fighter) {
  const map = flies(w, f) ? skyOf(w.map) : w.map;
  let round = solids.get(map);
  if (!round) solids.set(map, (round = [...map.blocks, ...(map.posts ?? []).map((p) => ({ ...p, r: POST_RADIUS }))]));
  settle(map, f.pos, f.radius, round);
}

/** Tempi, spinte e azione in corso, uguali per tutti. */
function stepBody(w: World, f: Fighter, dt: number, realDt: number) {
  if (f.dead) f.deadFor += realDt;
  f.hurt = Math.max(0, f.hurt - dt);
  f.stun = Math.max(0, f.stun - dt);
  f.down = Math.max(0, f.down - dt);
  f.safe = Math.max(0, f.safe - realDt);
  f.lured = Math.max(0, f.lured - realDt);
  f.open = Math.max(0, f.open - realDt);
  f.shield = tick(f.shield, realDt);
  f.regen = tick(f.regen, realDt);
  f.vanish = tick(f.vanish, realDt);
  f.mark = tick(f.mark, realDt);
  f.slow = tick(f.slow, realDt);
  f.boost = tick(f.boost, realDt);
  f.charm = tick(f.charm, realDt);

  f.pos.x += f.push.x * realDt;
  f.pos.z += f.push.z * realDt;
  const brake = Math.exp(-7 * realDt);
  f.push = { x: f.push.x * brake, z: f.push.z * brake };

  const a = f.action;
  if (a) {
    a.time += dt;
    while (f.action === a && a.next < a.hits.length && a.time >= a.hits[a.next]) a.onHit(a.next++);
    if (a.dash && f.action === a) {
      const d = a.dash;
      const t = Math.min(dt, d.left);
      f.pos.x += d.dir.x * d.speed * t;
      f.pos.z += d.dir.z * d.speed * t;
      d.left -= dt;
      for (const o of f.kind === 'hero' ? alive(w) : [activeHero(w)]) {
        if (d.touched.has(o.id) || dist(f.pos, o.pos) > f.radius + o.radius + 0.7) continue;
        d.touched.add(o.id);
        hurt(w, o, { amount: d.damage, kind: d.kind, from: f.pos, knock: f.kind === 'boss' ? 10 : 3, stun: d.stun, stagger: 0.4, heavy: true, burns: f.kind === 'hero' });
      }
      if (d.left <= 0) a.dash = undefined;
    }
    const { leap } = a;
    if (leap && f.action === a) {
      const k = Math.max(0, Math.min(1, (a.time - leap.start) / leap.time));
      f.pos = { x: leap.from.x + (leap.to.x - leap.from.x) * k, z: leap.from.z + (leap.to.z - leap.from.z) * k };
      if (k < 1) return;
      a.leap = undefined;
    }
    if (f.action === a && a.time >= a.duration) f.action = null;
  }
  keepInside(w, f);
}

/** Zone a terra e aiutanti: colpiscono da soli, chiunque sia in campo. */
function stepLasting(w: World, dt: number) {
  for (const f of w.fields) {
    f.left -= dt;
    if ((f.next -= dt) > 0) continue;
    f.next += 0.5;
    const h = activeHero(w);
    if (f.foe) {
      if (dist(f.pos, h.pos) <= f.radius) hurt(w, h, { amount: f.damage, kind: f.kind, from: f.pos });
      continue;
    }
    for (const e of within(w, f.pos, f.radius)) {
      hurt(w, e, { amount: f.damage, kind: f.kind, from: f.pos });
      e.slow = { factor: Math.min(f.slow, e.slow?.factor ?? 1), left: Math.max(0.7, e.slow?.left ?? 0) };
    }
  }
  w.fields = w.fields.filter((f) => f.left > 0);
  for (const e of alive(w)) {
    const b = e.burn;
    if (!b) continue;
    b.left -= dt;
    if ((b.next -= dt) <= 0) {
      b.next += 0.5;
      hurt(w, e, { amount: b.perSecond * 0.5, kind: 'physical', from: e.pos });
    }
    if (b.left <= 0) e.burn = null;
  }
  const h = w.helpers;
  if (!h) return;
  if ((h.next -= dt) <= 0) {
    h.next += h.every;
    const from = activeHero(w).pos;
    const near = foes(w).filter((e) => dist(from, e.pos) - e.radius <= h.radius && sight(w.map, from, e.pos));
    if (near.length) {
      const e = near[Math.floor(w.rng.next() * near.length)];
      w.events.push({ type: 'shot', from: { ...from }, to: { ...e.pos }, color: h.color });
      hurt(w, e, { amount: h.damage, kind: h.kind, from, knock: 1.5, stagger: 0.25 });
    }
  }
  if ((h.left -= dt) <= 0) w.helpers = null;
}

const STEPS = { hero: () => {}, ward: () => {}, grunt: stepGrunt, chief: stepChief, boss: stepBoss };

export const ended = (w: World): boolean => w.phase === 'won' || w.phase === 'lost';

export function step(w: World, input: Input, dt = STEP) {
  if (ended(w)) {
    for (const f of [...w.heroes, ...w.enemies]) if (f.dead) f.deadFor += dt;
    return;
  }
  if (w.phase === 'choice') {
    // Tutto aspetta, tranne chi è caduto, che finisce di sparire.
    for (const f of w.enemies) f.deadFor += dt;
    w.enemies = w.enemies.filter((f) => f.deadFor < 3);
    w.offeredFor += dt;
    const card = input.pick === null || w.offeredFor < CARD_DELAY ? undefined : w.offer[input.pick];
    if (card) takeCard(w, card);
    return;
  }
  w.time += dt;
  if (boss(w)) w.special = Math.max(0, w.special - dt);
  w.telling = Math.max(0, w.telling - dt);
  w.notice = tick(w.notice, dt);
  stepHero(w, input, dt);
  if (ended(w)) return;
  stepBody(w, activeHero(w), dt, dt);
  stepGoal(w, dt);

  for (const f of w.enemies) {
    const own = dt * (f.slow?.factor ?? 1);
    if (w.twist === 'fury' && f.wait > 0) f.wait = Math.max(0, f.wait - own * (1 / TWIST.fury.wait - 1));
    f.moving = false;
    if (!busy(f) && !f.action) STEPS[f.kind](w, f, own);
    stepBody(w, f, own, dt);
    for (const z of w.zones) {
      if (z.owner !== f.id) continue;
      if (z.blast) stepBlast(w, z, z.blast, own);
      else z.time += own;
    }
  }
  if (w.twist === 'meteors') stepSky(w, dt);
  w.zones = w.zones.filter((z) => z.time < z.total);
  stepLasting(w, dt);
  // Fra un'ondata e l'altra il tempo non corre.
  if (w.left !== null && w.phase === 'fight' && (w.left = Math.max(0, w.left - dt)) === 0) {
    w.late = true;
    return end(w, false);
  }
  w.enemies = w.enemies.filter((f) => f.deadFor < 3);

  // L'eroe non passa attraverso i nemici in piedi (tranne durante gli scatti).
  const hero = activeHero(w);
  if (!hero.action?.dash) {
    for (const f of alive(w)) {
      const d = dist(hero.pos, f.pos);
      const min = hero.radius + f.radius;
      if (d >= min || d === 0 || f.down > 0 || f.action?.leap) continue;
      const who = f.kind === 'boss' ? hero : f;
      const sign = who === hero ? 1 : -1;
      who.pos.x += ((hero.pos.x - f.pos.x) / d) * (min - d) * sign;
      who.pos.z += ((hero.pos.z - f.pos.z) / d) * (min - d) * sign;
      keepInside(w, who);
    }
  }

  if (wardOf(w)?.dead) return end(w, false);
  if (w.phase === 'fight' && goalDone(w) && !hero.dead) {
    clearField(w);
    if (w.wave === MISSIONS[w.mission].waves.length - 1) return end(w, true);
    w.wave++;
    w.phase = 'pause';
    w.pauseLeft = PAUSE.choice;
    w.cardsDue = true;
    // Fra un'ondata e l'altra chi è in piedi recupera un po' di vita.
    for (const h of w.heroes) if (!h.dead) mend(h, h.maxHp * 0.05);
    if (wardOf(w)) mend(wardOf(w)!, WARD.hp * WARD.rest);
  } else if (w.phase === 'fight') reinforce(w, dt);
  else if (w.phase === 'pause' && (w.pauseLeft -= dt) <= 0) (w.cardsDue ? offerCards : startWave)(w);
}
