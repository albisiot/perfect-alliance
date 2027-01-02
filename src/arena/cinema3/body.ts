/**
 * Corpo umano di Cinema 3.0 (D-110): una sola superficie, presa da MakeHuman (CC0), che le deformazioni portano da una
 * bambina a un gigante. Qui si calcola la forma di un personaggio e le ossa che le corrispondono; le animazioni, fatte
 * di sole rotazioni, restano quelle del gioco.
 */
import * as THREE from 'three';
import type { Piece } from './glb';

/** Corporatura: le prime voci scelgono la base, `shape` corregge i particolari (nomi in `scripts/personaggi/corpo.py`). */
export type BodyParams = {
  /** 0 donna, 1 uomo; i valori di mezzo sono permessi. */
  sex: number;
  /** Muscoli e peso da 0 a 1 (0,5 è nella media); età da −1 (bambino) a 1 (anziano). */
  muscle: number;
  weight: number;
  age: number;
  /** Quanto si vedono i tratti di ogni origine: [africa, asia, europa]. */
  origin: [number, number, number];
  /** Slancio (0…1), proporzioni da statua (0…1), seno (−1…1). */
  tall: number;
  ideal: number;
  bust: number;
  shape: Record<string, number>;
  /** Statura in metri della figura, prima della scala dell'arena. */
  height: number;
};

export type Body = {
  /** Punti nella posa di modellazione, in metri, con i piedi a terra. */
  points: Float32Array;
  normals: Float32Array;
  /** Di quanto ogni punto si è spostato dal corpo neutro, prima della scala; `soft` è la versione per i vestiti larghi. */
  delta: Float32Array;
  soft: Float32Array;
  scale: number;
  ground: number;
  joints: Record<string, THREE.Vector3>;
};

type Target = { at: number; count: number; joints: number };

export class BodyLibrary {
  readonly neutral: Float32Array;
  readonly origin: Float32Array;
  /** Per ogni punto: metri lungo il braccio dalla spalla, quanto è incavato, quanto è del braccio, quanta luce riceve. */
  readonly fields: Float32Array;
  readonly count: number;
  /** Punti della sola pelle: gli altri sono denti e ciglia. */
  readonly skin: number;
  readonly mirror: Uint16Array;
  readonly base: Uint16Array;
  readonly uv: Float32Array;
  readonly lods: Uint32Array[];
  readonly bones: string[];
  readonly skinIndex: Uint8Array;
  readonly skinWeight: Uint8Array;
  readonly marks: string[];
  readonly teeth: [number, number];
  readonly eyeRadius: number;
  readonly names: string[];
  /** Giunture e direzioni del corpo neutro. */
  readonly rest: Record<string, THREE.Vector3> = {};
  readonly neutralNormals: Float32Array;
  private readonly targets = new Map<string, Target>();
  private readonly moves: Int16Array;
  private readonly unit: number;
  private readonly index: Uint16Array;
  private readonly marksAt: Float32Array;
  private readonly start: Uint32Array;
  private readonly near: Uint16Array;
  private readonly triangles: Uint32Array;

  constructor(piece: Piece) {
    const { pelle, punti, bersagli, giunte } = piece.parts;
    const x = piece.extras as { scala: number; ossa: string[]; segni: string[]; bersagli: [string, string, number, number][]; corpo: number; denti: [number, number]; raggioOcchio: number };
    this.neutral = punti.attrs.POSITION.data as Float32Array;
    this.origin = punti.attrs._ORIGINE.data as Float32Array;
    this.fields = punti.attrs._CAMPI.data as Float32Array;
    this.count = punti.attrs.POSITION.count;
    this.skin = x.corpo;
    this.teeth = x.denti;
    this.mirror = punti.attrs._SPECCHIO.data as Uint16Array;
    this.skinIndex = punti.attrs.JOINTS_0.data as Uint8Array;
    this.skinWeight = punti.attrs.WEIGHTS_0.data as Uint8Array;
    this.base = pelle.attrs._BASE.data as Uint16Array;
    this.uv = pelle.attrs.TEXCOORD_0.data as Float32Array;
    this.lods = pelle.lods;
    this.bones = x.ossa;
    this.marks = x.segni;
    this.eyeRadius = x.raggioOcchio;
    this.moves = bersagli.attrs.POSITION.data as Int16Array;
    this.unit = x.scala / 32767;
    this.index = bersagli.attrs._I.data as Uint16Array;
    this.marksAt = giunte.attrs.POSITION.data as Float32Array;
    this.names = x.bersagli.map(([n]) => n);
    x.bersagli.forEach(([name, , at, count], i) => this.targets.set(name, { at, count, joints: (i + 2) * x.segni.length }));
    // Triangoli sui punti veri (senza i tagli della trama) e vicini di ogni punto.
    const full = pelle.lods[0];
    this.triangles = Uint32Array.from(full, (i) => this.base[i]);
    this.neutralNormals = normalsOf(this.neutral, this.triangles);
    this.marks.forEach((m, i) => { this.rest[m] = new THREE.Vector3().fromArray(this.marksAt, (this.marks.length + i) * 3); });
    const edges = new Set<number>();
    for (let t = 0; t < full.length; t += 3) for (let k = 0; k < 3; k++) {
      const [a, b] = [this.triangles[t + k], this.triangles[t + ((k + 1) % 3)]];
      edges.add(a * 65536 + b).add(b * 65536 + a);
    }
    const list = Float64Array.from(edges).sort();
    this.start = new Uint32Array(this.count + 1);
    this.near = new Uint16Array(list.length);
    list.forEach((e, i) => { this.start[Math.floor(e / 65536) + 1]++; this.near[i] = e % 65536; });
    for (let i = 0; i < this.count; i++) this.start[i + 1] += this.start[i];
  }

  has(name: string) {
    return this.targets.has(name);
  }

  /** Pesi delle deformazioni per una corporatura. */
  weights(b: BodyParams): Map<string, number> {
    const w = new Map<string, number>();
    const add = (name: string, k: number) => { if (k) w.set(name, (w.get(name) ?? 0) + k); };
    for (const [g, part] of [['m', b.sex], ['f', 1 - b.sex]] as const) {
      if (!part) continue;
      const grid = (v: number) => { const t = Math.min(1, Math.max(0, v)) * 2; const i = Math.min(1, Math.floor(t)); return [[i, 1 - (t - i)], [i + 1, t - i]] as const; };
      for (const [i, wi] of grid(b.muscle)) for (const [j, wj] of grid(b.weight)) add(`${g}${i}${j}`, part * wi * wj);
      add(b.age < 0 ? `${g}-bambino` : `${g}-vecchio`, part * Math.abs(b.age));
      const sum = b.origin[0] + b.origin[1] + b.origin[2] || 1;
      (['africa', 'asia', 'europa'] as const).forEach((o, i) => add(`${g}-${o}`, (part * b.origin[i]) / sum));
      add(`${g}-alto`, part * b.tall);
      add(`${g}-ideale`, part * b.ideal);
      if (g === 'f') { add(b.bust > 0 ? 'f-seno-piu' : 'f-seno-meno', part * Math.abs(b.bust)); add('f-sodo', part * 0.5); }
    }
    for (const [name, v] of Object.entries(b.shape)) if (v && name !== 'pancione') add((v > 0 ? '+' : '-') + name, Math.abs(v));
    return w;
  }

  /** Aggiunge a `out` lo spostamento di un bersaglio, anche sul lato riflesso. */
  addTarget(out: Float32Array, name: string, k: number) {
    const t = this.targets.get(name);
    if (!t) return;
    const u = k * this.unit;
    for (let i = t.at; i < t.at + t.count; i++) {
      const [x, y, z] = [this.moves[i * 3] * u, this.moves[i * 3 + 1] * u, this.moves[i * 3 + 2] * u];
      const a = this.index[i] * 3;
      out[a] += x; out[a + 1] += y; out[a + 2] += z;
      const b = this.mirror[this.index[i]] * 3;
      if (b !== a) { out[b] -= x; out[b + 1] += y; out[b + 2] += z; }
    }
  }

  /** Una pancia più grande di quella che i bersagli del corpo sanno fare: gonfia il busto in avanti e sui fianchi. */
  belly(points: Float32Array, k: number) {
    for (let i = 0; i < this.count; i++) {
      const [x, y, z] = [this.neutral[i * 3], this.neutral[i * 3 + 1], this.neutral[i * 3 + 2]];
      if (Math.abs(x) > 0.215 || y < 0.8 || y > 1.45) continue;
      const r = Math.hypot(x, z) || 1;
      const ahead = z / r, rise = Math.exp(-(((y - 1.1) / (y > 1.1 ? 0.145 : 0.13)) ** 2));
      const d = k * 0.1 * rise * (0.55 + 0.45 * ahead) * Math.min(1, r / 0.06);
      points[i * 3] += (x / r) * d; points[i * 3 + 2] += ahead * d;
    }
  }

  make(b: BodyParams): Body {
    const weights = this.weights(b);
    const points = this.origin.slice();
    const n = this.marks.length;
    const marks = this.marksAt.slice(0, n * 3);
    for (const [name, k] of weights) {
      this.addTarget(points, name, k);
      const t = this.targets.get(name);
      if (t) for (let i = 0; i < n * 3; i++) marks[i] += this.marksAt[t.joints * 3 + i] * k;
    }
    if (b.shape.pancione) this.belly(points, b.shape.pancione);
    const delta = new Float32Array(points.length);
    for (let i = 0; i < points.length; i++) delta[i] = points[i] - this.neutral[i];
    const soft = this.smooth(delta, 14);
    let [low, top] = [Infinity, -Infinity];
    for (let i = 1; i < this.skin * 3; i += 3) { low = Math.min(low, points[i]); top = Math.max(top, points[i]); }
    const scale = b.height / (top - low);
    const ground = -low * scale;
    for (let i = 0; i < points.length; i++) points[i] = points[i] * scale + (i % 3 === 1 ? ground : 0);
    const joints: Record<string, THREE.Vector3> = {};
    this.marks.forEach((m, i) => { joints[m] = new THREE.Vector3(marks[i * 3] * scale, marks[i * 3 + 1] * scale + ground, marks[i * 3 + 2] * scale); });
    return { points, normals: this.normals(points), delta, soft, scale, ground, joints };
  }

  /** Spostamenti di un'espressione, già nella scala del personaggio. */
  expression(parts: Record<string, number>, scale: number): Float32Array {
    const d = new Float32Array(this.count * 3);
    for (const [name, k] of Object.entries(parts)) this.addTarget(d, name, k * scale);
    return d;
  }

  normals(points: Float32Array): Float32Array {
    return normalsOf(points, this.triangles);
  }

  /** Allarga una zona ai punti vicini, sempre più debole: 1 dentro, poi due terzi, un terzo, niente. */
  spread(inside: Uint8Array, rings: number): Float32Array {
    const w = Float32Array.from(inside, (x) => (x ? 1 : 0));
    for (let r = 1; r < rings; r++) {
      const now = w.slice();
      for (let i = 0; i < this.count; i++) if (!now[i]) for (let k = this.start[i]; k < this.start[i + 1]; k++) if (now[this.near[k]]) { w[i] = 1 - r / rings; break; }
    }
    return w;
  }

  private smooth(x: Float32Array, rounds: number): Float32Array {
    let [a, b] = [x.slice(), new Float32Array(x.length)];
    for (let r = 0; r < rounds; r++) {
      for (let i = 0; i < this.count; i++) {
        const s = this.start[i], e = this.start[i + 1];
        let u = 0, v = 0, w = 0;
        for (let k = s; k < e; k++) { const q = this.near[k] * 3; u += a[q]; v += a[q + 1]; w += a[q + 2]; }
        const m = 0.6 / Math.max(1, e - s);
        b[i * 3] = a[i * 3] * 0.4 + u * m; b[i * 3 + 1] = a[i * 3 + 1] * 0.4 + v * m; b[i * 3 + 2] = a[i * 3 + 2] * 0.4 + w * m;
      }
      [a, b] = [b, a];
    }
    return a;
  }
}

/** Direzioni della superficie in ogni punto, con le facce più grandi che contano di più. */
export function normalsOf(p: Float32Array, tri: ArrayLike<number>): Float32Array {
  const n = new Float32Array(p.length);
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}
