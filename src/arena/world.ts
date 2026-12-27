/**
 * Regole del combattimento nell'arena (D-091), senza grafica: `step` fa avanzare il mondo di un passo fisso e mette in
 * `world.events` ciò che la scena deve mostrare. Il caso usa il generatore del gioco: stesso seed e stessi comandi,
 * stesso combattimento. Non tocca partite, record e salvataggi.
 *
 * Piano x–z, in metri; `facing` è l'angolo dello sguardo (0 = verso +z), come la rotazione y in Three.js.
 */
import type { Stats } from '../domain/types';
import { streamFor, type Rng } from '../domain/rng';
import { BACKSTAB, BASICS, bodyFromStats, MEND, TAG, type ArenaHero, type DamageKind, type Move, type Strike } from './kits';

export type Vec = { x: number; z: number };

export const STEP = 1 / 60;
export const ARENA_RADIUS = 16;
export const PILLARS: (Vec & { r: number })[] = [
  { x: 7.5, z: 7.5, r: 1 },
  { x: -7.5, z: 7.5, r: 1 },
  { x: 7.5, z: -7.5, r: 1 },
  { x: -7.5, z: -7.5, r: 1 },
];
/** Sgherri per ondata; dopo l'ultima arriva il boss con la sua scorta. */
export const WAVES = [6, 8, 10, 12];
const BOSS_ESCORT = 3;
const PAUSE_BETWEEN_WAVES = 2.6;
const GRUNT = { hp: 88, speed: 4, damage: 25, reach: 2.1, radius: 0.45 };
const BOSS = { hp: 3700, speed: 4.3, smash: 78, swing: 46, charge: 62, radius: 0.95, powerResistance: 0.75 };
/** Punti di carica della finale per ogni punto di danno fatto o subito. */
const CHARGE = { dealt: 0.42, taken: 0.5 };
const SWAP_COOLDOWN = 1;

export type Input = { move: Vec; attack: boolean; cast: 0 | 1 | 2 | 3 | null; swap: number | null };
export const NO_INPUT: Input = { move: { x: 0, z: 0 }, attack: false, cast: null, swap: null };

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
};

export type Fighter = {
  id: number;
  kind: 'hero' | 'grunt' | 'boss';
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
  /** Eroe potenziato: danni e velocità in più. */
  boost: { bonus: number; left: number } | null;
  /** Nemico che combatte per la squadra. */
  charm: { left: number } | null;
  // Eroi
  combo: number;
  comboLeft: number;
  cooldowns: [number, number, number];
  charge: number;
  // Nemici
  wait: number;
  side: 1 | -1;
};

export type Zone = { owner: number; shape: 'circle' | 'line'; pos: Vec; facing: number; radius: number; length: number; time: number; total: number };

/** Zona lasciata a terra da una mossa: colpisce i nemici che ci stanno dentro. */
export type Field = { id: number; pos: Vec; radius: number; left: number; total: number; next: number; damage: number; slow: number; kind: DamageKind; color?: number };
/** Aiutanti chiamati da una mossa: seguono chi è in campo. */
export type Helpers = { left: number; next: number; every: number; radius: number; damage: number; kind: DamageKind; color?: number };

export type ArenaEvent =
  | { type: 'hit'; target: number; pos: Vec; amount: number; heavy: boolean; onHero: boolean; blocked: boolean }
  | { type: 'chain'; points: Vec[]; color?: number }
  | { type: 'nova'; pos: Vec; radius: number; big: boolean; color?: number }
  | { type: 'line'; look: 'rocks' | 'spikes' | 'beam'; pos: Vec; facing: number; length: number; width: number; color?: number }
  | { type: 'bolt'; pos: Vec; color?: number }
  /** Colpo a distanza dell'attacco base o di un aiutante. */
  | { type: 'shot'; from: Vec; to: Vec; color?: number }
  | { type: 'pull'; pos: Vec; radius: number; color?: number }
  | { type: 'drain'; pos: Vec; from: Vec[]; color?: number }
  | { type: 'warp'; from: Vec; to: Vec; radius: number; color?: number }
  | { type: 'boost' | 'slow' | 'charm'; pos: Vec; radius: number; color?: number }
  | { type: 'slash' | 'dash'; from: Vec; to: Vec; color?: number }
  | { type: 'smash'; pos: Vec; radius: number }
  | { type: 'heal' | 'shield' | 'vanish' | 'swap' | 'spawn' | 'ko'; target: number; pos: Vec; color?: number }
  | { type: 'mark'; pos: Vec; radius: number }
  | { type: 'wave'; index: number; boss: boolean }
  | { type: 'end'; won: boolean };

export type World = {
  phase: 'pause' | 'fight' | 'won' | 'lost';
  time: number;
  wave: number;
  /** Secondi prima della prossima ondata. */
  pauseLeft: number;
  heroes: Fighter[];
  enemies: Fighter[];
  zones: Zone[];
  fields: Field[];
  helpers: Helpers | null;
  active: number;
  swapWait: number;
  kos: number;
  events: ArenaEvent[];
  team: { kit: ArenaHero; stats: Stats }[];
  bossCalled: boolean;
  buffer: { cast: 0 | 1 | 2 | 3; left: number } | null;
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

function fighter(w: Pick<World, 'nextId'>, kind: Fighter['kind'], pos: Vec, hp: number, speed: number, radius: number, slot = -1): Fighter {
  return {
    id: w.nextId++, kind, slot, pos: { ...pos }, push: { x: 0, z: 0 }, facing: angleTo(pos, { x: 0, z: 0 }), radius, hp, maxHp: hp, speed, moving: false,
    action: null, hurt: 0, stun: 0, down: 0, dead: false, deadFor: 0, safe: 0, shield: null, regen: null, vanish: null, mark: null, slow: null, boost: null, charm: null,
    combo: 0, comboLeft: 0, cooldowns: [0, 0, 0], charge: 0, wait: 0, side: 1,
  };
}

export function createWorld(team: { kit: ArenaHero; stats: Stats }[], seed: string, start = 0): World {
  const w: World = {
    phase: 'pause', time: 0, wave: 0, pauseLeft: 1.6, heroes: [], enemies: [], zones: [], fields: [], helpers: null, active: start, swapWait: 0, kos: 0, events: [], team,
    bossCalled: false, buffer: null, swapWish: null, nextId: 1, rng: streamFor(seed, 'arena'),
  };
  w.heroes = team.map(({ kit, stats }, i) => {
    const b = bodyFromStats(stats);
    const f = fighter(w, 'hero', { x: 0, z: 0 }, Math.round(b.maxHp * kit.fit), b.speed, kit.radius, i);
    f.facing = Math.PI;
    return f;
  });
  return w;
}

type Timed = { left: number } | null;
const tick = <T extends Timed>(e: T, dt: number): T | null => (e && (e.left -= dt) > 0 ? e : null);

export const activeHero = (w: World) => w.heroes[w.active];
export const boss = (w: World) => w.enemies.find((e) => e.kind === 'boss');
const alive = (w: World) => w.enemies.filter((e) => !e.dead);
/** Nemici in piedi che non sono passati dalla parte della squadra; se lo sono tutti, tutti. */
const foes = (w: World) => {
  const list = alive(w);
  const hostile = list.filter((e) => !e.charm);
  return hostile.length ? hostile : list;
};
const within = (w: World, p: Vec, radius: number) => alive(w).filter((e) => dist(p, e.pos) - e.radius <= radius);
const busy = (f: Fighter) => f.dead || f.hurt > 0 || f.stun > 0 || f.down > 0;
/** Quanto picchia in più il boss con la vita che gli manca. */
export const rage = (f: Fighter) => 1 - f.hp / f.maxHp;

function nearest(from: Vec, list: Fighter[], range: number): Fighter | undefined {
  let best: Fighter | undefined;
  let d = range;
  for (const f of list) {
    const gap = dist(from, f.pos) - f.radius;
    if (gap < d) [best, d] = [f, gap];
  }
  return best;
}

let actionKey = 0;
function act(f: Fighter, a: Partial<Action> & Pick<Action, 'clip' | 'rate' | 'duration' | 'hits' | 'onHit'>): Action {
  return (f.action = { key: ++actionKey, time: 0, next: 0, armored: false, ...a });
}

// --- Danni -----------------------------------------------------------------------------------------------------------

type Blow = { amount: number; kind: DamageKind; from: Vec; knock?: number; stagger?: number; stun?: number; down?: number; heavy?: boolean };

function hurt(w: World, target: Fighter, b: Blow) {
  if (target.dead || target.safe > 0) return;
  const onHero = target.kind === 'hero';
  let amount = b.amount * (target.mark?.bonus ?? 1);
  if (target.kind === 'boss' && b.kind === 'power') amount *= BOSS.powerResistance;
  const blocked = !!target.shield;
  if (target.shield) amount *= target.shield.factor;
  amount = Math.max(1, Math.round(amount));
  target.hp = Math.max(0, target.hp - amount);
  w.events.push({ type: 'hit', target: target.id, pos: { ...target.pos }, amount, heavy: !!b.heavy, onHero, blocked });

  const hero = activeHero(w);
  if (!hero.action?.finisher) hero.charge = Math.min(100, hero.charge + amount * (onHero ? CHARGE.taken : CHARGE.dealt));

  if (target.hp === 0) {
    target.dead = true;
    target.action = null;
    target.vanish = target.regen = target.shield = target.boost = target.charm = null;
    w.zones = w.zones.filter((z) => z.owner !== target.id);
    w.events.push({ type: 'ko', target: target.id, pos: { ...target.pos } });
    if (!onHero) w.kos++;
  }
  // Il boss non si sposta e non barcolla; l'eroe solo con i colpi pesanti e se non è protetto.
  const firm = target.kind === 'boss' || blocked || target.action?.armored;
  if (b.knock && !firm) {
    const a = angleTo(b.from, target.pos);
    target.push = { x: Math.sin(a) * b.knock, z: Math.cos(a) * b.knock };
  }
  if (target.dead) return;
  const stun = target.kind === 'boss' ? (b.stun ?? 0) * 0.4 : (b.stun ?? 0);
  if (stun > 0 && !blocked) {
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

function cancel(w: World, f: Fighter) {
  f.action = null;
  w.zones = w.zones.filter((z) => z.owner !== f.id);
}

// --- Eroi ------------------------------------------------------------------------------------------------------------

function heroDamage(w: World, hero: Fighter, base: number, kind: DamageKind, strength?: number): number {
  const { kit, stats } = w.team[hero.slot];
  return base * (strength ?? bodyFromStats(stats)[kind]) * kit.fit * (hero.boost?.bonus ?? 1);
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
  const target = nearest(hero.pos, foes(w), s.ranged ? s.reach : 4.5) ?? nearest(hero.pos, alive(w), 4.5);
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
      const shot = s.ranged && (target && !target.dead ? target : nearest(hero.pos, foes(w), s.reach));
      if (s.ranged) {
        const d = dirOf(hero.facing);
        w.events.push({ type: 'shot', from: { ...hero.pos }, to: shot ? { ...shot.pos } : { x: hero.pos.x + d.x * s.reach, z: hero.pos.z + d.z * s.reach } });
      }
      const struck = s.ranged ? (shot ? [shot] : []) : alive(w).filter((e) => dist(hero.pos, e.pos) - e.radius <= s.reach && angleGap(hero.facing, angleTo(hero.pos, e.pos)) <= (s.arc * Math.PI) / 360);
      if (!struck.length) return;
      const bonus = reveal(hero);
      for (const e of struck) {
        const behind = kit.role === 'specialist' && angleGap(e.facing, hero.facing) < Math.PI / 3;
        const amount = heroDamage(w, hero, s.damage, kit.basicKind) * bonus * (behind ? BACKSTAB : 1);
        hurt(w, e, { amount, kind: kit.basicKind, from: hero.pos, knock: s.knock, stagger: s.stagger, heavy: index === strikes.length - 1 || behind || bonus > 1 });
        if (kit.role === 'strategist' && index === strikes.length - 1 && !e.dead) e.mark = { ...TAG, left: TAG.time, bonus: Math.max(TAG.bonus, e.mark?.bonus ?? 1) };
        if (kit.role === 'support') {
          const worst = w.heroes.filter((h) => !h.dead).reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));
          mend(worst, amount * MEND);
        }
      }
    },
  });
  hero.combo = index + 1;
  hero.comboLeft = s.duration + 0.5;
}

/** Usa una mossa (0–2) o la finale (3), se è pronta. */
function cast(w: World, hero: Fighter, index: 0 | 1 | 2 | 3): boolean {
  const kit = w.team[hero.slot].kit;
  const move: Move = index === 3 ? kit.finisher : kit.moves[index];
  if (index === 3 ? hero.charge < 100 : hero.cooldowns[index] > 0) return false;
  if (index === 3) {
    hero.charge = 0;
    hero.safe = Math.max(hero.safe, move.duration);
  } else hero.cooldowns[index] = move.cooldown;

  const e = move.effect;
  const damage = (n: number) => heroDamage(w, hero, n, move.kind, move.strength);
  const { color } = move;
  const hits = e.type === 'flurry' ? Array.from({ length: e.strikes }, (_, i) => move.at + i * e.every) : e.type === 'dash' ? [] : [move.at];
  const target = nearest(hero.pos, foes(w), 'range' in e ? e.range : 'length' in e ? e.length : 8);
  if (target && (e.type === 'chain' || e.type === 'line' || e.type === 'field' || e.type === 'warp' || (e.type === 'dash' && e.seek))) hero.facing = angleTo(hero.pos, target.pos);

  const run = (i: number) => {
    switch (e.type) {
      case 'chain': {
        const points = [{ ...hero.pos }];
        const left = alive(w);
        let from = hero.pos;
        for (let n = 0; n <= e.jumps; n++) {
          const next = nearest(from, left, n === 0 ? e.range : 5.5);
          if (!next) break;
          left.splice(left.indexOf(next), 1);
          points.push({ ...next.pos });
          hurt(w, next, { amount: damage(e.damage) * 0.88 ** n, kind: move.kind, from, stagger: 0.4, knock: 1.5 });
          from = next.pos;
        }
        // Senza nemici a portata il fulmine parte lo stesso, davanti a sé.
        if (points.length === 1) points.push({ x: hero.pos.x + dirOf(hero.facing).x * 6, z: hero.pos.z + dirOf(hero.facing).z * 6 });
        w.events.push({ type: 'chain', points, color });
        break;
      }
      case 'nova':
        w.events.push({ type: 'nova', pos: { ...hero.pos }, radius: e.radius, big: index === 3, color });
        for (const f of within(w, hero.pos, e.radius)) hurt(w, f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, knock: e.knock, stun: e.stun, heavy: index === 3 });
        break;
      case 'line': {
        const d = dirOf(hero.facing);
        w.events.push({ type: 'line', look: e.look, pos: { ...hero.pos }, facing: hero.facing, length: e.length, width: e.width, color });
        for (const f of alive(w)) {
          const v = { x: f.pos.x - hero.pos.x, z: f.pos.z - hero.pos.z };
          const along = v.x * d.x + v.z * d.z;
          const across = Math.abs(v.x * d.z - v.z * d.x);
          if (along > -0.5 && along < e.length + f.radius && across < e.width / 2 + f.radius) hurt(w, f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, knock: 4, down: e.down, stagger: 0.4, heavy: true });
        }
        break;
      }
      case 'shield':
        hero.shield = { factor: e.factor, left: e.time };
        w.events.push({ type: 'shield', target: hero.id, pos: { ...hero.pos } });
        break;
      case 'regen':
        for (const h of e.team ? w.heroes : [hero]) if (!h.dead) h.regen = { perSecond: (h.maxHp * e.share) / e.time, left: e.time };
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
        const f = target && !target.dead ? target : nearest(hero.pos, foes(w), e.range);
        const d = dirOf(f ? angleTo(hero.pos, f.pos) : hero.facing);
        const far = f ? dist(hero.pos, f.pos) + f.radius + hero.radius + 0.3 : 6;
        hero.pos = { x: from.x + d.x * far, z: from.z + d.z * far };
        keepInside(hero);
        if (f) hero.facing = angleTo(hero.pos, f.pos);
        w.events.push({ type: 'warp', from, to: { ...hero.pos }, radius: e.radius, color });
        const bonus = reveal(hero);
        for (const o of within(w, hero.pos, e.radius)) hurt(w, o, { amount: damage(e.damage) * bonus, kind: move.kind, from: hero.pos, knock: 4, stun: e.stun, heavy: true });
        break;
      }
      case 'pull':
        w.events.push({ type: 'pull', pos: { ...hero.pos }, radius: e.radius, color });
        for (const f of within(w, hero.pos, e.radius)) {
          const gap = Math.max(0, dist(hero.pos, f.pos) - f.radius - hero.radius - 0.8);
          hurt(w, f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, stun: e.stun });
          // La spinta si smorza da sola: 7 volte la distanza la copre tutta.
          const a = angleTo(f.pos, hero.pos);
          if (f.kind !== 'boss') f.push = { x: Math.sin(a) * gap * 7, z: Math.cos(a) * gap * 7 };
        }
        break;
      case 'charm':
        w.events.push({ type: 'charm', pos: { ...hero.pos }, radius: e.range, color });
        for (const f of foes(w).filter((o) => dist(hero.pos, o.pos) <= e.range).sort((a, b) => dist(hero.pos, a.pos) - dist(hero.pos, b.pos)).slice(0, e.targets)) {
          // Il boss non cambia parte: resta solo confuso per un attimo.
          if (f.kind === 'boss') hurt(w, f, { amount: damage(20), kind: move.kind, from: hero.pos, stun: 3 });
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
        for (const f of near) hurt(w, f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, stagger: 0.4 });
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
        for (const f of within(w, hero.pos, e.radius)) hurt(w, f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, knock: 9, stun: e.stun, heavy: true });
        for (const h of w.heroes) {
          // Chi era a terra torna fra quelli che aspettano, con meno vita.
          if (h.dead) Object.assign(h, { dead: false, deadFor: 0, hp: Math.round(h.maxHp * e.share * 0.7) });
          else mend(h, h.maxHp * e.share);
        }
        break;
      case 'flurry': {
        const near = within(w, hero.pos, e.radius);
        if (!near.length) return;
        const f = near[i % near.length];
        if (e.style === 'bolts') w.events.push({ type: 'bolt', pos: { ...f.pos }, color });
        else {
          const from = { ...hero.pos };
          const a = w.rng.next() * Math.PI * 2;
          hero.pos = { x: f.pos.x + Math.sin(a) * (f.radius + 1.1), z: f.pos.z + Math.cos(a) * (f.radius + 1.1) };
          hero.facing = angleTo(hero.pos, f.pos);
          keepInside(hero);
          w.events.push({ type: 'slash', from, to: { ...f.pos }, color });
        }
        hurt(w, f, { amount: damage(e.damage), kind: move.kind, from: hero.pos, stagger: 0.5, knock: 2, heavy: true });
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
  next.facing = now.facing;
  next.push = { x: 0, z: 0 };
  next.action = null;
  next.hurt = next.stun = next.down = 0;
  next.safe = 0.7;
  now.action = null;
  now.vanish = null;
  // Il potenziamento passa a chi entra: conviene darlo e poi cambiare.
  if (now.boost) [next.boost, now.boost] = [now.boost, null];
  w.active = slot;
  w.swapWait = SWAP_COOLDOWN;
  w.events.push({ type: 'swap', target: next.id, pos: { ...next.pos } });
  return true;
}

function stepHero(w: World, input: Input, dt: number) {
  const hero = activeHero(w);
  w.swapWait = Math.max(0, w.swapWait - dt);
  for (const h of w.heroes) {
    h.cooldowns = h.cooldowns.map((c) => Math.max(0, c - dt)) as Fighter['cooldowns'];
    // Chi aspetta fuori recupera piano.
    if (h !== hero && !h.dead) mend(h, (h.maxHp * 0.003 + (h.regen?.perSecond ?? 0)) * dt);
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

  // Un tocco dato un attimo prima che finisca l'azione in corso vale lo stesso.
  if (input.cast !== null) w.buffer = { cast: input.cast, left: 0.3 };
  h.moving = false;
  if (busy(h)) return;
  if (w.buffer) {
    const interrupts = !h.action || h.action.basic;
    if (interrupts && cast(w, h, w.buffer.cast)) w.buffer = null;
    else if ((w.buffer.left -= dt) <= 0) w.buffer = null;
  }
  if (!h.action && input.attack) basicAttack(w, h);

  const power = Math.min(1, Math.hypot(input.move.x, input.move.z));
  if (!h.action && power > 0.15) {
    const wanted = Math.atan2(input.move.x, input.move.z);
    h.facing = turn(h.facing, wanted, 14 * dt);
    const speed = h.speed * power * (h.vanish || h.boost ? 1.2 : 1);
    h.pos.x += Math.sin(wanted) * speed * dt;
    h.pos.z += Math.cos(wanted) * speed * dt;
    h.moving = true;
  }
}

// --- Nemici ----------------------------------------------------------------------------------------------------------

function strikeHero(w: World, from: Fighter, amount: number, inside: (hero: Fighter) => boolean, blow: Partial<Blow>) {
  const hero = activeHero(w);
  if (inside(hero)) hurt(w, hero, { amount, kind: 'physical', from: from.pos, ...blow });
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
  f.facing = turn(f.facing, angleTo(f.pos, target.pos), 10 * dt);
  if (dist(f.pos, target.pos) - target.radius > GRUNT.reach - 0.5) walk(w, f, target.pos, f.speed * 1.2, dt);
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
  const hero = activeHero(w);
  f.wait = Math.max(0, f.wait - dt);
  if (hero.vanish || hero.dead) return;
  const gap = dist(f.pos, hero.pos) - hero.radius;
  f.facing = turn(f.facing, angleTo(f.pos, hero.pos), 8 * dt);
  // Attaccano in tre alla volta (quattro dalla terza ondata): gli altri girano intorno.
  const attacking = w.enemies.filter((e) => e.kind === 'grunt' && e.action && !e.charm).length;
  // Quanti attaccano insieme: due nella prima ondata, che serve a imparare, fino a quattro.
  const allowed = Math.min(4, w.wave + 2);
  if (f.wait === 0 && gap < GRUNT.reach - 0.3 && attacking < allowed) {
    f.wait = 1.2 + w.rng.next() * 1;
    f.side = w.rng.next() < 0.5 ? 1 : -1;
    act(f, {
      clip: 'Sword_Attack', rate: 0.85, duration: 1.05, hits: [0.6],
      onHit: () => strikeHero(w, f, GRUNT.damage, inFront(f, GRUNT.reach, Math.PI * 0.7), { knock: 2, stagger: 0.2 }),
    });
  } else if (gap > (f.wait === 0 && attacking < allowed ? GRUNT.reach - 0.5 : 3)) walk(w, f, hero.pos, f.speed, dt, 0.15 * f.side);
  else if (f.wait > 0) walk(w, f, hero.pos, f.speed * 0.45, dt, 3 * f.side);
}

function stepBoss(w: World, f: Fighter, dt: number) {
  const hero = activeHero(w);
  const angry = 1 + 0.6 * rage(f);
  f.wait = Math.max(0, f.wait - dt);
  if (!w.bossCalled && f.hp < f.maxHp / 2) {
    w.bossCalled = true;
    spawnGrunts(w, 3);
  }
  if (hero.vanish || hero.dead) return;
  const gap = dist(f.pos, hero.pos) - hero.radius;
  f.facing = turn(f.facing, angleTo(f.pos, hero.pos), 5 * dt);
  if (f.wait > 0) {
    if (gap > 2.5) walk(w, f, hero.pos, f.speed * 0.8, dt);
    return;
  }
  const roll = w.rng.next();
  const pause = () => (f.wait = (1.1 + w.rng.next() * 0.7) / (1 + 0.35 * rage(f)));
  if (gap > 4.5 && gap < 12 && roll < 0.03) {
    // Carica: la striscia a terra mostra dove passerà.
    pause();
    const length = Math.min(12, gap + 3.5);
    f.facing = angleTo(f.pos, hero.pos);
    w.zones.push({ owner: f.id, shape: 'line', pos: { ...f.pos }, facing: f.facing, radius: f.radius + 0.35, length, time: 0, total: 0.85 });
    const a: Action = act(f, {
      clip: 'Sword_Block', rate: 0.6, duration: 1.5, hits: [0.85], armored: true,
      onHit: () => {
        a.clip = 'Sprint_Loop';
        a.rate = 1.3;
        a.key = ++actionKey;
        a.dash = { dir: dirOf(f.facing), speed: length / 0.55, left: 0.55, damage: BOSS.charge * angry, stun: 0, kind: 'physical', touched: new Set() };
      },
    });
  } else if (gap < 2.2 && roll < 0.5) {
    pause();
    act(f, {
      clip: 'Melee_Hook', rate: 0.55, duration: 0.95, hits: [0.55], armored: true,
      onHit: () => strikeHero(w, f, BOSS.swing * angry, inFront(f, 3.1, Math.PI), { knock: 7, stagger: 0.3, heavy: true }),
    });
  } else if (gap < 3.4) {
    pause();
    const d = dirOf(f.facing);
    const centre = { x: f.pos.x + d.x * 2.2, z: f.pos.z + d.z * 2.2 };
    const radius = 3.3;
    w.zones.push({ owner: f.id, shape: 'circle', pos: centre, facing: 0, radius, length: 0, time: 0, total: 1 });
    act(f, {
      clip: 'OverhandThrow', rate: 0.44, duration: 1.7, hits: [1], armored: true,
      onHit: () => {
        w.events.push({ type: 'smash', pos: centre, radius });
        strikeHero(w, f, BOSS.smash * angry, (h) => dist(centre, h.pos) - h.radius * 0.5 <= radius, { knock: 9, stagger: 0.5, heavy: true });
      },
    });
  } else walk(w, f, hero.pos, f.speed * (1 + 0.2 * rage(f)), dt);
}

function spawnGrunts(w: World, count: number) {
  const hero = activeHero(w);
  const away = angleTo(hero.pos, { x: 0, z: 0 });
  for (let i = 0; i < count; i++) {
    // Lontano dall'eroe: sul bordo, in un arco davanti a lui.
    const a = away + (i / count - 0.5) * Math.PI * 1.3 + (w.rng.next() - 0.5) * 0.3;
    const f = fighter(w, 'grunt', { x: Math.sin(a) * (ARENA_RADIUS - 1.5), z: Math.cos(a) * (ARENA_RADIUS - 1.5) }, GRUNT.hp, GRUNT.speed * (0.9 + w.rng.next() * 0.25), GRUNT.radius);
    f.wait = 0.4 + w.rng.next();
    f.side = i % 2 ? 1 : -1;
    w.enemies.push(f);
    w.events.push({ type: 'spawn', target: f.id, pos: { ...f.pos } });
  }
}

function startWave(w: World) {
  const isBoss = w.wave === WAVES.length;
  w.phase = 'fight';
  w.enemies = w.enemies.filter((e) => !e.dead);
  if (isBoss) {
    const away = angleTo(activeHero(w).pos, { x: 0, z: 0 });
    const f = fighter(w, 'boss', { x: Math.sin(away) * 12, z: Math.cos(away) * 12 }, BOSS.hp, BOSS.speed, BOSS.radius);
    f.wait = 1.2;
    w.enemies.push(f);
    w.events.push({ type: 'spawn', target: f.id, pos: { ...f.pos } });
  }
  spawnGrunts(w, isBoss ? BOSS_ESCORT : WAVES[w.wave]);
  w.events.push({ type: 'wave', index: w.wave, boss: isBoss });
}

function end(w: World, won: boolean) {
  w.phase = won ? 'won' : 'lost';
  w.zones = [];
  w.events.push({ type: 'end', won });
}

// --- Passo -----------------------------------------------------------------------------------------------------------

function keepInside(f: Fighter) {
  for (const p of PILLARS) {
    const d = dist(f.pos, p);
    const min = p.r + f.radius;
    if (d < min && d > 0) {
      f.pos.x = p.x + ((f.pos.x - p.x) / d) * min;
      f.pos.z = p.z + ((f.pos.z - p.z) / d) * min;
    }
  }
  const r = Math.hypot(f.pos.x, f.pos.z);
  const max = ARENA_RADIUS - f.radius;
  if (r > max) {
    f.pos.x *= max / r;
    f.pos.z *= max / r;
  }
}

/** Tempi, spinte e azione in corso, uguali per tutti. */
function stepBody(w: World, f: Fighter, dt: number, realDt: number) {
  if (f.dead) f.deadFor += realDt;
  f.hurt = Math.max(0, f.hurt - dt);
  f.stun = Math.max(0, f.stun - dt);
  f.down = Math.max(0, f.down - dt);
  f.safe = Math.max(0, f.safe - realDt);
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
        hurt(w, o, { amount: d.damage, kind: d.kind, from: f.pos, knock: f.kind === 'boss' ? 10 : 3, stun: d.stun, stagger: 0.4, heavy: true });
      }
      if (d.left <= 0) a.dash = undefined;
    }
    if (f.action === a && a.time >= a.duration) f.action = null;
  }
  keepInside(f);
}

/** Zone a terra e aiutanti: colpiscono da soli, chiunque sia in campo. */
function stepLasting(w: World, dt: number) {
  for (const f of w.fields) {
    f.left -= dt;
    if ((f.next -= dt) > 0) continue;
    f.next += 0.5;
    for (const e of within(w, f.pos, f.radius)) {
      hurt(w, e, { amount: f.damage, kind: f.kind, from: f.pos });
      e.slow = { factor: Math.min(f.slow, e.slow?.factor ?? 1), left: Math.max(0.7, e.slow?.left ?? 0) };
    }
  }
  w.fields = w.fields.filter((f) => f.left > 0);
  const h = w.helpers;
  if (!h) return;
  if ((h.next -= dt) <= 0) {
    h.next += h.every;
    const from = activeHero(w).pos;
    const near = foes(w).filter((e) => dist(from, e.pos) - e.radius <= h.radius);
    if (near.length) {
      const e = near[Math.floor(w.rng.next() * near.length)];
      w.events.push({ type: 'shot', from: { ...from }, to: { ...e.pos }, color: h.color });
      hurt(w, e, { amount: h.damage, kind: h.kind, from, knock: 1.5, stagger: 0.25 });
    }
  }
  if ((h.left -= dt) <= 0) w.helpers = null;
}

export const ended = (w: World): boolean => w.phase === 'won' || w.phase === 'lost';

export function step(w: World, input: Input, dt = STEP) {
  if (ended(w)) {
    for (const f of [...w.heroes, ...w.enemies]) if (f.dead) f.deadFor += dt;
    return;
  }
  w.time += dt;
  stepHero(w, input, dt);
  if (ended(w)) return;
  stepBody(w, activeHero(w), dt, dt);

  for (const f of w.enemies) {
    const own = dt * (f.slow?.factor ?? 1);
    f.moving = false;
    if (!busy(f) && !f.action) (f.kind === 'boss' ? stepBoss : stepGrunt)(w, f, own);
    stepBody(w, f, own, dt);
    for (const z of w.zones) if (z.owner === f.id) z.time += own;
  }
  w.zones = w.zones.filter((z) => z.time < z.total);
  stepLasting(w, dt);
  w.enemies = w.enemies.filter((f) => f.deadFor < 3);

  // L'eroe non passa attraverso i nemici in piedi (tranne durante gli scatti).
  const hero = activeHero(w);
  if (!hero.action?.dash) {
    for (const f of alive(w)) {
      const d = dist(hero.pos, f.pos);
      const min = hero.radius + f.radius;
      if (d >= min || d === 0 || f.down > 0) continue;
      const who = f.kind === 'boss' ? hero : f;
      const sign = who === hero ? 1 : -1;
      who.pos.x += ((hero.pos.x - f.pos.x) / d) * (min - d) * sign;
      who.pos.z += ((hero.pos.z - f.pos.z) / d) * (min - d) * sign;
      keepInside(who);
    }
  }

  if (w.phase === 'fight' && alive(w).length === 0 && !hero.dead) {
    if (w.wave === WAVES.length) return end(w, true);
    w.wave++;
    w.phase = 'pause';
    w.pauseLeft = PAUSE_BETWEEN_WAVES;
    // Fra un'ondata e l'altra chi è in piedi recupera un po' di vita.
    for (const h of w.heroes) if (!h.dead) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.1);
  } else if (w.phase === 'pause' && (w.pauseLeft -= dt) <= 0) startWave(w);
}
