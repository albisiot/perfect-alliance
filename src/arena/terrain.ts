/**
 * Pavimenti, muri e strade delle arene (D-095, D-096), senza grafica: tiene i personaggi dove si può camminare, dice se fra due
 * punti c'è un muro e trova la strada fra porte e ponti. Le strade si calcolano la prima volta che servono, poi restano.
 */
import { TALL, type ArenaMap, type Box, type Floor } from './maps';
import type { Vec } from './world';

/** Lato di una casella della mappa dei percorsi e passo con cui si controlla una linea dritta. */
const CELL = 0.8;
const SAMPLE = 0.35;
/** Le linee dritte si controllano su una griglia più fitta, che si riempie via via. */
const FINE = 0.2;
/** A questa distanza dalla meta si va dritti: chi si vuole raggiungere può stare contro un muro. */
const NEAR = 2.2;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Spazio che serve a un nemico normale e al boss per passare. */
const ROOM = { small: 0.62, big: 1 };

/** Di quanto si può sporgere: chi striscia lungo il bordo non deve saltare dall'altra parte di un ostacolo. */
const SLACK = 0.06;

/** Si calcola migliaia di volte al secondo: così è molto più svelta di `Math.hypot`. */
function dist(a: Vec, b: Vec) {
  const x = a.x - b.x;
  const z = a.z - b.z;
  return Math.sqrt(x * x + z * z);
}

/** Da punto dell'arena a punto visto dal rettangolo, e viceversa. */
function toBox(b: Box, p: Vec): Vec {
  const [x, z] = [p.x - b.x, p.z - b.z];
  if (!b.turn) return { x, z };
  const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
  return { x: x * c - z * s, z: x * s + z * c };
}
function fromBox(b: Box, v: Vec): Vec {
  if (!b.turn) return { x: b.x + v.x, z: b.z + v.z };
  const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
  return { x: b.x + v.x * c + v.z * s, z: b.z - v.x * s + v.z * c };
}

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

/** Il punto più vicino a `p` in cui un corpo di raggio `r` sta tutto su questo pezzo di pavimento. */
function nearestOn(f: Floor, p: Vec, r: number): Vec {
  if ('r' in f) {
    const d = dist(f, p);
    const max = f.r - r;
    return d <= max ? p : { x: f.x + ((p.x - f.x) / d) * max, z: f.z + ((p.z - f.z) / d) * max };
  }
  const v = toBox(f, p);
  const [w, d] = [f.w / 2 - r, f.d / 2 - r];
  return Math.abs(v.x) <= w && Math.abs(v.z) <= d ? p : fromBox(f, { x: clamp(v.x, w), z: clamp(v.z, d) });
}

const onFloor = (map: ArenaMap, p: Vec, r = 0) => map.floors.some((f) => nearestOn(f, p, r) === p);
/** Il punto del rettangolo più vicino a `p`; è `p` stesso, visto dal rettangolo, se sta dentro. */
const touch = (w: Box, v: Vec): Vec => ({ x: clamp(v.x, w.w / 2), z: clamp(v.z, w.d / 2) });
const inWall = (w: Box, p: Vec, r: number) => {
  // Quasi tutti i muri sono lontani: si scartano subito.
  const reach = (w.w + w.d) / 2 + r;
  if (Math.abs(p.x - w.x) > reach || Math.abs(p.z - w.z) > reach) return false;
  const v = toBox(w, p);
  const gap = dist(touch(w, v), v);
  return gap < r || gap === 0;
};
/** Qui un corpo di raggio `r` ci sta? */
export const free = (map: ArenaMap, p: Vec, r: number) => onFloor(map, p, r) && !map.blocks.some((b) => dist(b, p) < b.r + r) && !map.walls.some((b) => inWall(b, p, r));

/** Sposta `p` quanto basta perché un corpo di raggio `r` stia sul pavimento e fuori dagli ostacoli. */
export function settle(map: ArenaMap, p: Vec, r: number, round: (Vec & { r: number })[] = map.blocks) {
  for (let i = 0; i < 4; i++) {
    let still = true;
    for (const b of round) {
      const d = dist(b, p);
      const min = b.r + r;
      if (d >= min || d === 0) continue;
      // Esce dritto, o girando intorno all'ostacolo di quanto basta per non finire nel vuoto.
      const out = Math.atan2(p.x - b.x, p.z - b.z);
      const way = (a: number): Vec => ({ x: b.x + Math.sin(a) * min, z: b.z + Math.cos(a) * min });
      let to = way(out);
      for (let k = 1; k < 42 && !onFloor(map, to, r - SLACK); k++) to = way(out + Math.ceil(k / 2) * (k % 2 ? 0.15 : -0.15));
      Object.assign(p, to);
      still = false;
    }
    for (const b of map.walls) {
      if (!inWall(b, p, r - 1e-6)) continue;
      // Si scosta dal punto che tocca, così agli spigoli scivola via; se è dentro, esce dal lato più vicino.
      // In tutti i casi purché non finisca nel vuoto.
      const v = toBox(b, p);
      const [w, d] = [b.w / 2 + r, b.d / 2 + r];
      const near = touch(b, v);
      const gap = dist(near, v);
      const sides = [{ x: w, z: v.z }, { x: -w, z: v.z }, { x: v.x, z: d }, { x: v.x, z: -d }].sort((m, n) => dist(m, v) - dist(n, v));
      if (gap > 0) sides.unshift({ x: near.x + ((v.x - near.x) / gap) * r, z: near.z + ((v.z - near.z) / gap) * r });
      const ways = sides.map((q) => fromBox(b, q));
      Object.assign(p, ways.find((q) => onFloor(map, q, r - SLACK)) ?? ways[0]);
      still = false;
    }
    let best = Infinity;
    let to = p;
    for (const f of map.floors) {
      const q = nearestOn(f, p, r);
      const d = q === p ? 0 : dist(q, p);
      if (d < best) [best, to] = [d, q];
      if (best === 0) break;
    }
    if (best > 1e-6) {
      p.x = to.x;
      p.z = to.z;
      still = false;
    }
    if (still) return;
  }
  // Incastrato fra un ostacolo e il vuoto (può capitare a chi si teletrasporta): riparte dal posto libero più vicino.
  if (!free(map, p, r - SLACK)) Object.assign(p, pathsOf(map).closest(p));
}

/** Chi vola: di quanto può uscire dai bordi e quanto sono alti gli ostacoli sopra cui passa. */
export const SKY = { out: 4, over: 2 };
const skies = new WeakMap<ArenaMap, ArenaMap>();
/** L'arena com'è per chi vola: il vuoto è aperto e contano solo gli ostacoli alti. Al chiuso i muri restano muri. */
export function skyOf(map: ArenaMap): ArenaMap {
  let sky = skies.get(map);
  if (!sky) {
    const wide = (f: Floor): Floor => ('r' in f ? { ...f, r: f.r + SKY.out } : { ...f, w: f.w + SKY.out * 2, d: f.d + SKY.out * 2 });
    const tall = (o: { h: number }) => o.h > SKY.over;
    skies.set(map, (sky = { ...map, floors: map.closed ? map.floors : map.floors.map(wide), blocks: map.blocks.filter(tall), walls: map.walls.filter(tall) }));
  }
  return sky;
}
/** Sotto questo punto c'è il vuoto? */
export const overVoid = (map: ArenaMap, p: Vec) => !onFloor(map, p);
/** Quanto è alto ciò che c'è sotto a chi ci vola sopra. */
export function under(map: ArenaMap, p: Vec, r: number): number {
  let h = 0;
  for (const b of map.blocks) if (b.h <= SKY.over && dist(b, p) < b.r + r) h = Math.max(h, b.h);
  for (const b of map.walls) if (b.h <= SKY.over && inWall(b, p, r)) h = Math.max(h, b.h);
  return h;
}

/** Fra i due punti non c'è un muro: un colpo a distanza ci passa. Sopra il vuoto si può sparare. */
export function sight(map: ArenaMap, a: Vec, b: Vec): boolean {
  const steps = Math.ceil(dist(a, b) / SAMPLE);
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    const p = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
    if ((map.closed && !onFloor(map, p)) || map.walls.some((w) => w.h >= TALL && inWall(w, p, 0))) return false;
  }
  return true;
}

/** Strade di un'arena per chi ha bisogno di un certo spazio: una griglia di caselle in cui ci sta. */
export class Paths {
  readonly cells: Vec[] = [];
  private readonly next: number[][] = [];
  private readonly far = new Map<number, Float32Array>();
  private readonly hops = new Map<number, Int16Array>();
  private readonly home: Int32Array;
  private readonly x0: number;
  private readonly z0: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly map: ArenaMap;
  private readonly room: number;
  /** 0 non si sa ancora, 1 libero, 2 occupato. */
  private readonly fine: Uint8Array;
  private readonly wide: number;

  constructor(map: ArenaMap, room: number) {
    this.map = map;
    this.room = room;
    const reach = map.floors.map((f) => ('r' in f ? f.r : Math.hypot(f.w, f.d) / 2));
    const edge = (axis: 'x' | 'z', side: 1 | -1) => Math.max(...map.floors.map((f, i) => side * f[axis] + reach[i]));
    [this.x0, this.z0] = [-edge('x', -1), -edge('z', -1)];
    this.cols = Math.ceil((edge('x', 1) - this.x0) / CELL) + 1;
    this.rows = Math.ceil((edge('z', 1) - this.z0) / CELL) + 1;
    this.wide = Math.ceil((this.cols * CELL) / FINE) + 1;
    this.fine = new Uint8Array(this.wide * (Math.ceil((this.rows * CELL) / FINE) + 1));
    const total = this.cols * this.rows;
    const near = (i: number, dx: number, dz: number) => {
      const [x, z] = [(i % this.cols) + dx, Math.floor(i / this.cols) + dz];
      return x < 0 || z < 0 || x >= this.cols || z >= this.rows ? -1 : z * this.cols + x;
    };
    const spot = (i: number): Vec => ({ x: this.x0 + (i % this.cols) * CELL, z: this.z0 + Math.floor(i / this.cols) * CELL });
    // Si allarga dalla partenza: un angolo in cui non si arriva non conta.
    this.home = new Int32Array(total).fill(-1);
    const first = Array.from({ length: total }, (_, i) => i).reduce((a, b) => (dist(spot(b), map.start) < dist(spot(a), map.start) ? b : a));
    const queue = [first];
    this.home[first] = this.cells.push(spot(first)) - 1;
    for (let k = 0; k < queue.length; k++) {
      for (const [dx, dz] of SIDES) {
        const n = near(queue[k], dx, dz);
        if (n < 0 || this.home[n] >= 0 || !free(map, spot(n), room)) continue;
        this.home[n] = this.cells.push(spot(n)) - 1;
        queue.push(n);
      }
    }
    const cell = (i: number, dx: number, dz: number) => {
      const n = near(i, dx, dz);
      return n < 0 ? -1 : this.home[n];
    };
    for (const i of [...queue]) {
      const list: number[] = [];
      for (const [dx, dz] of SIDES) if (cell(i, dx, dz) >= 0) list.push(cell(i, dx, dz));
      // Di traverso solo se sono libere anche le due caselle accanto: non si tagliano gli spigoli.
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (cell(i, dx, dz) >= 0 && cell(i, dx, 0) >= 0 && cell(i, 0, dz) >= 0) list.push(cell(i, dx, dz));
      this.next.push(list);
    }
    // Chi sta stretto contro un muro o sul bordo conta come nella casella libera più vicina.
    for (let k = 0; k < queue.length; k++) {
      for (const [dx, dz] of SIDES) {
        const n = near(queue[k], dx, dz);
        if (n < 0 || this.home[n] >= 0) continue;
        this.home[n] = this.home[queue[k]];
        queue.push(n);
      }
    }
  }

  private at(p: Vec): number {
    const x = Math.max(0, Math.min(this.cols - 1, Math.round((p.x - this.x0) / CELL)));
    const z = Math.max(0, Math.min(this.rows - 1, Math.round((p.z - this.z0) / CELL)));
    return this.home[z * this.cols + x];
  }

  /** Il posto libero più vicino. */
  closest(p: Vec): Vec {
    return this.cells[this.at(p)];
  }

  /** Metri di strada da ogni casella fino a `to`. */
  private field(to: number): Float32Array {
    let far = this.far.get(to);
    if (far) return far;
    far = new Float32Array(this.cells.length).fill(Infinity);
    far[to] = 0;
    let wave = [to];
    while (wave.length) {
      const after: number[] = [];
      for (const i of wave) {
        for (const n of this.next[i]) {
          const d = far[i] + dist(this.cells[i], this.cells[n]);
          if (d >= far[n] - 1e-4) continue;
          far[n] = d;
          after.push(n);
        }
      }
      wave = after;
    }
    this.far.set(to, far);
    return far;
  }

  /** La casella accanto più vicina alla meta. */
  private down(far: Float32Array, at: number): number {
    return this.next[at].reduce((a, n) => (far[n] < far[a] ? n : a), at);
  }

  /** Un corpo che sta in `from` arriva a `to` andando dritto? Alla partenza e all'arrivo si può stare contro un muro. */
  private clear(from: Vec, to: Vec): boolean {
    const d = dist(from, to);
    if (d <= NEAR) return true;
    const along = (m: number): Vec => ({ x: from.x + ((to.x - from.x) * m) / d, z: from.z + ((to.z - from.z) * m) / d });
    return this.open(along(0.5), along(d - NEAR + 0.5));
  }

  /** La strada dritta fra due punti è libera? */
  private open(a: Vec, b: Vec): boolean {
    const steps = Math.ceil(dist(a, b) / SAMPLE);
    for (let i = 1; i < steps; i++) {
      const x = Math.round((a.x + ((b.x - a.x) * i) / steps - this.x0) / FINE);
      const z = Math.round((a.z + ((b.z - a.z) * i) / steps - this.z0) / FINE);
      const at = z * this.wide + x;
      if (!this.fine[at]) this.fine[at] = free(this.map, { x: this.x0 + x * FINE, z: this.z0 + z * FINE }, this.room - 0.04) ? 1 : 2;
      if (this.fine[at] === 2) return false;
    }
    return true;
  }

  /** La casella più lontana, lungo la strada da `from` a `to`, che si raggiunge andando dritti. */
  private hop(from: number, to: number): number {
    let hops = this.hops.get(to);
    if (!hops) this.hops.set(to, (hops = new Int16Array(this.cells.length).fill(-1)));
    if (hops[from] >= 0) return hops[from];
    let best = to;
    if (from !== to && !this.open(this.cells[from], this.cells[to])) {
      const far = this.field(to);
      best = from;
      for (let at = from; at !== to; ) {
        const step = this.down(far, at);
        if (step === at || (best !== from && !this.open(this.cells[from], this.cells[step]))) break;
        best = at = step;
      }
    }
    return (hops[from] = best);
  }

  /** Verso dove andare adesso per arrivare a `to`: dritti se si può, altrimenti la prossima svolta. */
  toward(from: Vec, to: Vec): Vec {
    const goal = this.at(to);
    const here = this.at(from);
    const spot = (cell: number) => (cell === goal ? to : this.cells[cell]);
    const next = this.hop(here, goal);
    if (here === goal || this.clear(from, spot(next))) return spot(next);
    // La svolta vale dal centro della casella: da un suo angolo si può urtare uno stipite. Allora si va dove si vede da qui,
    // sempre lungo la strada, così non si torna mai indietro.
    const far = this.field(goal);
    let best = this.down(far, here);
    for (let at = best; at !== next; ) {
      at = this.down(far, at);
      if (at === goal || !this.clear(from, this.cells[at])) break;
      best = at;
    }
    return spot(best);
  }

  /** Si arriva a `to` camminando dritti? */
  direct(from: Vec, to: Vec): boolean {
    const goal = this.at(to);
    return this.hop(this.at(from), goal) === goal;
  }

  /** Metri di strada da dove sale la lava, o dalla partenza dell'arena: sempre misurati allo stesso modo, crescono poco alla volta. */
  depth(p: Vec): number {
    return this.field(this.at(this.map.source ?? this.map.start))[this.at(p)];
  }

  /** Metri di strada fra due punti, girando intorno a muri e vuoti. */
  length(from: Vec, to: Vec): number {
    return this.direct(from, to) ? dist(from, to) : this.field(this.at(to))[this.at(from)];
  }
}

const known = new WeakMap<ArenaMap, Partial<Record<keyof typeof ROOM, Paths>>>();
/** Le strade di un'arena, `big` per chi ha la stazza del boss. */
export function pathsOf(map: ArenaMap, size: keyof typeof ROOM = 'small'): Paths {
  const paths = known.get(map) ?? {};
  known.set(map, paths);
  return (paths[size] ??= new Paths(map, ROOM[size]));
}
