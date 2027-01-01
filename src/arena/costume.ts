/**
 * Superfici dei personaggi dell'arena (D-091, D-092): corpo base colorato e pezzi del costume, uniti in un'unica
 * superficie. Qui ci sono gli attrezzi e i costumi scritti a mano; quelli degli altri eroi stanno in `parts.ts`.
 */
import * as THREE from 'three';
import { surface, type Kind, type Surface } from './surfaces';

export type Bodies = Record<'m' | 'f', THREE.BufferGeometry>;

/** Parti del corpo, nello stesso ordine di PARTS in scripts/arena-assets.ts. */
export const PART = { head: 0, neck: 1, chest: 2, hips: 3, upperArm: 4, forearm: 5, hand: 6, thigh: 7, shin: 8, foot: 9 } as const;
export type Colors = Record<keyof typeof PART, number> & { joints: number; jointGlow: number };

type PieceOptions = {
  glow?: number;
  bend?: (x: number, y: number, z: number) => [string, number][];
  at?: [number, number, number];
  turn?: [number, number, number];
  size?: [number, number, number];
  vary?: number;
  /** Senza contorno a inchiostro: nebbia e fumo. */
  soft?: boolean;
};

/** Mette insieme corpo e pezzi in un'unica superficie animata. */
export class Costume {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly out: number[] = [];
  private readonly col: number[] = [];
  private readonly glow: number[] = [];
  private readonly surf: number[] = [];
  /** Di che cosa sono fatti i pezzi aggiunti da qui in poi (D-107). */
  made: Surface = surface('plain');
  private readonly bone: number[] = [];
  private readonly wei: number[] = [];
  private readonly idx: number[] = [];
  constructor(private readonly bones: string[]) {}

  of(kind: Kind) {
    this.made = surface(kind);
    return this;
  }

  /**
   * Corpo base colorato per parti. `skip` toglie la testa o le gambe a chi le ha diverse, `half` dà un altro colore alla
   * metà destra (chi è mezzo umano e mezzo altro), `glow` accende tutta la pelle, `bare` sono le parti di pelle nuda.
   */
  body(geo: THREE.BufferGeometry, colors: Colors, { skip, half, glow = 0, bare = ['head'] }: { skip?: ReadonlySet<number>; half?: { color: number; glow: number }; glow?: number; bare?: (keyof typeof PART)[] } = {}) {
    const other = half && new THREE.Color(half.color);
    const at = (name: string) => geo.getAttribute(name);
    const [P, N, J, W, part] = [at('position'), at('normal'), at('skinIndex'), at('skinWeight'), at('_part')];
    const table = Object.entries(PART).reduce<THREE.Color[]>((t, [k, i]) => ((t[i] = new THREE.Color(colors[k as keyof typeof PART])), t), []);
    const joints = new THREE.Color(colors.joints);
    const skin = new Set<number>(bare.map((k) => PART[k]));
    for (let i = 0; i < P.count; i++) {
      const p = part.getX(i);
      // La testa ha anche lei giunture (collo): restano del colore della pelle.
      const joint = p >= 16 && p - 16 !== PART.head && p - 16 !== PART.neck;
      const c = joint ? joints : table[p % 16];
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      this.out.push(N.getX(i), N.getY(i), N.getZ(i));
      const changed = other && P.getX(i) < -0.012;
      const col = changed ? other : c;
      this.col.push(col.r, col.g, col.b);
      this.glow.push(changed ? half.glow : joint && colors.jointGlow ? colors.jointGlow : glow);
      this.surf.push(...(!joint && skin.has(p % 16) ? surface('skin') : this.made));
      this.bone.push(J.getX(i), J.getY(i), J.getZ(i), J.getW(i));
      this.wei.push(W.getX(i), W.getY(i), W.getZ(i), W.getW(i));
    }
    const index = geo.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (skip && [a, b, c].every((v) => skip.has(part.getX(v) % 16))) continue;
      this.idx.push(a, b, c);
    }
    return this;
  }

  /**
   * Pezzo attaccato a un osso. `vary` cambia un po' la luminosità di ogni faccia (rocce, metallo usurato); `bend` divide
   * ogni punto fra più ossa, così gonne e mantelli seguono le gambe.
   */
  piece(source: THREE.BufferGeometry, bone: string, color: number, { glow = 0, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], vary = 0, soft = false, bend }: PieceOptions = {}) {
    const geo = vary && source.index ? source.toNonIndexed() : source.clone();
    if (vary) geo.computeVertexNormals();
    geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)));
    const P = geo.getAttribute('position');
    const N = geo.getAttribute('normal');
    const start = this.pos.length / 3;
    const index = this.bone4(bone);
    const base = new THREE.Color(color);
    const c = new THREE.Color();
    const centre = new THREE.Vector3(...at);
    const o = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      if (!vary) c.copy(base);
      else if (i % 3 === 0) c.copy(base).multiplyScalar(1 + (noise(start + i) - 0.5) * 2 * vary);
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      o.fromBufferAttribute(P, i).sub(centre).normalize();
      this.out.push(...(soft ? [0, 0, 0] : [o.x, o.y, o.z]));
      this.col.push(c.r, c.g, c.b);
      this.glow.push(glow);
      this.surf.push(...this.made);
      const joints = bend?.(P.getX(i), P.getY(i), P.getZ(i));
      for (let k = 0; k < 4; k++) {
        this.bone.push(joints ? (joints[k] ? this.bone4(joints[k][0]) : 0) : k ? 0 : index);
        this.wei.push(joints ? (joints[k]?.[1] ?? 0) : k ? 0 : 1);
      }
    }
    // Un pezzo specchiato (misura negativa) ha i triangoli girati al contrario: vanno rimessi dritti o resta in ombra.
    const mirrored = size[0] * size[1] * size[2] < 0;
    const count = geo.index?.count ?? P.count;
    for (let i = 0; i < count; i++) {
      const k = mirrored ? i + [0, 1, -1][i % 3] : i;
      this.idx.push(start + (geo.index?.getX(k) ?? k));
    }
    geo.dispose();
    return this;
  }

  private bone4(name: string): number {
    const i = this.bones.indexOf(name);
    if (i < 0) throw new Error(`Osso sconosciuto: ${name}`);
    return i;
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aOut', new THREE.Float32BufferAttribute(this.out, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setAttribute('aSurf', new THREE.BufferAttribute(Uint8Array.from(this.surf, (v) => Math.round(v * 255)), 2, true));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.bone, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.wei, 4));
    g.setIndex(this.idx);
    return g;
  }
}

/** Numero fra 0 e 1 sempre uguale per lo stesso ingresso: le rocce hanno la stessa forma a ogni partita. */
export const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Masso irregolare di raggio circa 1. */
export function rock(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // Punti uguali si spostano allo stesso modo, così il masso resta chiuso.
    const k = Math.round(p.getX(i) * 50) * 7 + Math.round(p.getY(i) * 50) * 131 + Math.round(p.getZ(i) * 50) * 1009;
    const r = 0.82 + noise(k + seed * 17.3) * 0.34;
    p.setXYZ(i, p.getX(i) * r, p.getY(i) * r, p.getZ(i) * r);
  }
  return g;
}

export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
export const ball = (r = 1, detail = 2) => new THREE.IcosahedronGeometry(r, detail);

/** Quanto sporge il volto liscio dei due corpi, all'altezza degli occhi. */
export const FRONT = { m: 0.108, f: 0.123 };

/** Espressione: tranquilla, sorridente o accigliata, come nel ritratto. */
export type Mood = 'calm' | 'smile' | 'grim';

/** Occhi, sopracciglia e bocca sul volto liscio del corpo base. */
export function face(c: Costume, body: 'm' | 'f', brow: number, iris: number, glow = 0, mood: Mood = 'calm') {
  const z = FRONT[body];
  const tilt = { calm: 0, smile: -0.12, grim: 0.22 }[mood];
  for (const s of [-1, 1]) {
    c.of('glass').piece(ball(), 'Head', 0xf7f3ff, { at: [s * 0.036, 1.705, z - 0.002], turn: [0, s * 0.25, 0], size: [0.019, 0.012, 0.008] });
    c.piece(ball(), 'Head', iris, { at: [s * 0.034, 1.705, z + 0.005], size: [0.009, 0.011, 0.005], glow });
    c.of('hair').piece(box(0.038, 0.007, 0.014), 'Head', brow, { at: [s * 0.036, mood === 'grim' ? 1.727 : 1.737, z], turn: [0, s * 0.25, s * tilt] });
  }
  c.of('skin');
  if (mood !== 'smile') return c.piece(box(0.036, 0.007, 0.012), 'Head', 0x7a3a36, { at: [0, 1.642, z - 0.002] });
  // Arco con le punte in su.
  return c.piece(new THREE.TorusGeometry(0.03, 0.006, 5, 10, 1.9), 'Head', 0x7a3a36, { at: [0, 1.672, z + 0.001], turn: [0.12, 0, -Math.PI / 2 - 0.95] });
}

const SKIN_LIGHT = 0xe8b698;
const SKIN_DARK = 0x6b4030;

/** Sgherro del Cartello Cromo: tuta scura, maschera con la visiera accesa, sfollagente. */
function trooper(c: Costume, bodies: Bodies, visor: number) {
  c.of('leather').body(bodies.m, {
    head: 0x9aa0b4, neck: 0x2b2440, chest: 0x3d3358, hips: 0x2b2440, upperArm: 0x3d3358, forearm: 0x9aa0b4, hand: 0x201a30,
    thigh: 0x2b2440, shin: 0x9aa0b4, foot: 0x201a30, joints: 0x5b4a86, jointGlow: 0,
  }, { bare: [] });
  c.of('metal');
  c.piece(new THREE.CylinderGeometry(0.108, 0.108, 0.032, 16, 1, true, -1.15, 2.3), 'Head', visor, { at: [0, 1.71, 0.014], glow: 1.2 });
  c.piece(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), 'hand_r', 0x9aa0b4, { at: [-0.8, 1.415, 0.22], turn: [Math.PI / 2, 0, 0] });
  c.piece(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 8), 'hand_r', visor, { at: [-0.8, 1.415, 0.58], turn: [Math.PI / 2, 0, 0], glow: 0.5 });
}

/** Costumi scritti a mano: gli eroi del prototipo, gli sgherri e il boss. */
export const HAND_COSTUMES: Record<string, (c: Costume, bodies: Bodies) => void> = {
  // Tuta verde petrolio e bianca, bordi arancio, ricci rossi: come nel ritratto.
  'voltaria-overload': (c, bodies) => {
    c.of('leather').body(bodies.f, {
      head: SKIN_LIGHT, neck: 0x0f6170, chest: 0x0f6170, hips: 0x0c4d5a, upperArm: 0xf0f3f7, forearm: 0x0f6170, hand: 0xf0f3f7,
      thigh: 0x0c4d5a, shin: 0xf0f3f7, foot: 0xf0f3f7, joints: 0xff9a3c, jointGlow: 0.55,
    });
    face(c, 'f', 0x8c2f10, 0x2f8f5a, 0, 'smile');
    // Ricci: una nuvola di palline intorno alla testa, più lunghi in alto e dietro.
    c.of('hair');
    for (let i = 0; i < 46; i++) {
      const a1 = noise(i) * Math.PI * 2;
      const up = 0.15 + noise(i + 60) * 0.85;
      const r = 0.105 * Math.sqrt(1 - (up * 0.9) ** 2) + 0.012;
      const z = Math.cos(a1) * r;
      if (z > 0.055 && up < 0.62) continue;
      const s = 0.032 + noise(i + 120) * 0.022;
      c.piece(ball(1, 1), 'Head', i % 3 ? 0xd9501e : 0xb83a12, { at: [Math.sin(a1) * r, 1.725 + up * 0.105, z - 0.012], size: [s, s, s] });
    }
    // Cicatrici elettriche e cintura.
    c.piece(box(0.03, 0.005, 0.008), 'Head', 0xffd9a0, { at: [0.052, 1.67, 0.113], turn: [0, 0.6, 0.9], glow: 1 });
    c.piece(box(0.025, 0.005, 0.008), 'Head', 0xffd9a0, { at: [0.062, 1.655, 0.104], turn: [0, 0.7, -0.5], glow: 1 });
    c.piece(new THREE.TorusGeometry(0.135, 0.014, 6, 24), 'pelvis', 0xff9a3c, { at: [0, 0.985, -0.005], turn: [Math.PI / 2, 0, 0], size: [1, 0.78, 1], glow: 0.6 });
  },

  // Cranio rasato, occhio cibernetico, armatura nera con giunture magenta; la spada è al neon.
  'lama-neon': (c, bodies) => {
    c.of('leather').body(bodies.f, {
      head: SKIN_DARK, neck: 0x171522, chest: 0x1d1a2b, hips: 0x171522, upperArm: 0x262238, forearm: 0x171522, hand: 0x262238,
      thigh: 0x1d1a2b, shin: 0x262238, foot: 0x100e1a, joints: 0xff3ea5, jointGlow: 0.7,
    });
    face(c, 'f', 0x2a1712, 0x3a1f16);
    c.of('metal');
    c.piece(new THREE.CylinderGeometry(0.022, 0.026, 0.02, 12), 'Head', 0x8fa3b8, { at: [0.036, 1.705, 0.128], turn: [Math.PI / 2, 0, 0] });
    c.piece(ball(), 'Head', 0x2ee6ff, { at: [0.036, 1.705, 0.141], size: [0.014, 0.014, 0.008], glow: 1.6 });
    c.piece(box(0.006, 0.05, 0.05), 'Head', 0x2ee6ff, { at: [0.086, 1.69, 0.03], glow: 0.8 });
    // Colletto alto aperto davanti e spalline.
    c.piece(new THREE.CylinderGeometry(0.105, 0.09, 0.1, 14, 1, true, 0.7, Math.PI * 2 - 1.4), 'spine_03', 0x100e1a, { at: [0, 1.53, -0.005] });
    for (const s of ['l', 'r'] as const) {
      const x = s === 'l' ? 1 : -1;
      c.piece(ball(1, 1), `upperarm_${s}`, 0x100e1a, { at: [x * 0.21, 1.475, -0.06], size: [0.085, 0.05, 0.08] });
      c.piece(box(0.1, 0.012, 0.02), `upperarm_${s}`, 0xff3ea5, { at: [x * 0.21, 1.52, -0.03], glow: 1.2 });
    }
    sword(c);
  },

  // Solo roccia: nessun corpo sotto. Occhi e rune verdi, muschio sulle spalle e un filo d'acqua, come nel ritratto.
  'golem-di-fonte': (c) => {
    const stone = [0x7d7f86, 0x6c6e76, 0x8b8c92];
    c.of('stone');
    let seed = 1;
    const block = (bone: string, at: [number, number, number], size: [number, number, number], turn: [number, number, number] = [0, 0, 0]) =>
      c.piece(rock(++seed), bone, stone[seed % 3], { at, size, turn, vary: 0.16 });
    const moss = (bone: string, at: [number, number, number], size: [number, number, number]) => c.piece(rock(++seed), bone, 0x6f9a35, { at, size, vary: 0.2 });
    // Testa quadrata infossata fra le spalle, con la fronte sporgente.
    block('Head', [0, 1.69, 0.05], [0.15, 0.17, 0.15]);
    block('Head', [0, 1.755, 0.13], [0.15, 0.045, 0.08]);
    block('Head', [0, 1.59, 0.1], [0.12, 0.06, 0.1]);
    for (const x of [-0.06, 0.06]) c.piece(ball(1, 1), 'Head', 0x12d87a, { at: [x, 1.7, 0.178], size: [0.03, 0.019, 0.02], glow: 1 });
    c.piece(box(0.012, 0.06, 0.02), 'Head', 0x12d87a, { at: [0, 1.765, 0.205], turn: [0.1, 0, 0.3], glow: 1 });
    moss('Head', [0.02, 1.84, 0.02], [0.13, 0.05, 0.12]);
    // Torace enorme, vita e bacino.
    block('spine_03', [0, 1.4, -0.01], [0.36, 0.25, 0.25]);
    block('spine_03', [0.15, 1.36, 0.13], [0.17, 0.14, 0.12]);
    block('spine_03', [-0.15, 1.36, 0.13], [0.17, 0.14, 0.12]);
    block('spine_02', [0, 1.16, 0.01], [0.24, 0.15, 0.18]);
    block('pelvis', [0, 0.96, -0.02], [0.24, 0.14, 0.18]);
    c.piece(box(0.02, 0.15, 0.02), 'spine_03', 0x12d87a, { at: [0, 1.36, 0.245], glow: 1 });
    c.piece(box(0.09, 0.02, 0.02), 'spine_03', 0x12d87a, { at: [0.03, 1.4, 0.245], turn: [0, 0, 0.6], glow: 1 });
    // L'acqua che esce dalla crepa nella spalla.
    c.piece(box(0.04, 0.32, 0.02), 'spine_03', 0x9fe8ff, { at: [0.26, 1.38, 0.2], turn: [-0.15, 0, 0.12], glow: 0.7 });
    for (const [s, x] of [['l', 1], ['r', -1]] as const) {
      block(`clavicle_${s}`, [x * 0.3, 1.52, -0.04], [0.21, 0.19, 0.21]);
      moss(`clavicle_${s}`, [x * 0.29, 1.67, -0.03], [0.16, 0.06, 0.16]);
      block(`upperarm_${s}`, [x * 0.42, 1.44, -0.06], [0.14, 0.12, 0.13]);
      // Avambracci e pugni più grossi del resto.
      block(`lowerarm_${s}`, [x * 0.6, 1.44, -0.07], [0.19, 0.165, 0.17]);
      block(`hand_${s}`, [x * 0.83, 1.43, -0.05], [0.16, 0.14, 0.16]);
      block(`thigh_${s}`, [x * 0.13, 0.74, 0], [0.13, 0.21, 0.14]);
      block(`calf_${s}`, [x * 0.12, 0.33, 0], [0.13, 0.22, 0.14]);
      block(`foot_${s}`, [x * 0.12, 0.07, 0.05], [0.13, 0.08, 0.2]);
    }
    moss('lowerarm_l', [0.6, 1.59, -0.06], [0.1, 0.04, 0.1]);
  },

  // Bassa manovalanza del Cartello Cromo: tuta scura, casco cromato con visiera rossa e un tubo in mano.
  sgherro: (c, bodies) => trooper(c, bodies, 0xff3b4f),

  // Caposquadra: visiera ambra, spallacci, piastra sul petto e una mazza vera.
  caposquadra: (c, bodies) => {
    trooper(c, bodies, 0xffa52e);
    for (const side of [-1, 1]) {
      const bone = side < 0 ? 'upperarm_r' : 'upperarm_l';
      c.piece(ball(1, 1), bone, 0x9aa0b4, { at: [side * 0.2, 1.47, -0.03], size: [0.12, 0.095, 0.12] });
      c.piece(box(0.17, 0.025, 0.19), bone, 0xffa52e, { at: [side * 0.21, 1.42, -0.03], glow: 0.7 });
    }
    c.piece(box(0.27, 0.2, 0.05), 'spine_03', 0x9aa0b4, { at: [0, 1.36, 0.125], turn: [-0.12, 0, 0] });
    c.piece(box(0.16, 0.03, 0.055), 'spine_03', 0xffa52e, { at: [0, 1.37, 0.13], turn: [-0.12, 0, 0], glow: 0.8 });
    c.piece(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 6), 'hand_r', 0x6b7188, { at: [-0.8, 1.415, 0.6], turn: [Math.PI / 2, 0, 0] });
    c.piece(new THREE.CylinderGeometry(0.108, 0.108, 0.05, 6), 'hand_r', 0xffa52e, { at: [-0.8, 1.415, 0.6], turn: [Math.PI / 2, 0, 0], glow: 0.8 });
  },

  // Zik, il tecnico della stazione: alieno con la testa a bulbo, tre occhi, antenne e un secondo paio di braccia per gli attrezzi.
  zik: (c, bodies) => {
    const skin = 0x63d9a8, suit = 0xf08a24;
    c.of('cloth').body(bodies.m, {
      head: skin, neck: skin, chest: suit, hips: 0x3a4152, upperArm: suit, forearm: 0xf4efe2, hand: skin,
      thigh: suit, shin: 0x3a4152, foot: 0x232838, joints: 0xf4efe2, jointGlow: 0,
    }, { skip: new Set([PART.head]), bare: ['neck', 'hand'] });
    c.of('wet');
    c.piece(ball(1, 3), 'Head', skin, { at: [0, 1.8, -0.02], size: [0.2, 0.185, 0.2] });
    c.piece(ball(1, 2), 'Head', skin, { at: [0, 1.65, 0.03], size: [0.11, 0.09, 0.11] });
    for (const [x, y, r] of [[-0.09, 1.78, 0.05], [0.09, 1.78, 0.05], [0, 1.875, 0.042]]) {
      c.piece(ball(1, 2), 'Head', 0x10131f, { at: [x, y, 0.155], size: [r, r * 1.15, 0.03] });
      c.piece(ball(1, 1), 'Head', 0xffffff, { at: [x + 0.016, y + 0.02, 0.183], size: [0.013, 0.013, 0.008], glow: 1 });
    }
    for (const s of [-1, 1]) {
      c.piece(new THREE.CylinderGeometry(0.008, 0.013, 0.2, 6), 'Head', skin, { at: [s * 0.1, 2.03, -0.03], turn: [0, 0, -s * 0.4] });
      c.piece(ball(1, 1), 'Head', 0xffe14a, { at: [s * 0.14, 2.12, -0.03], size: [0.03, 0.03, 0.03], glow: 1.4 });
      // Braccia in più, con chiave inglese e torcia.
      c.piece(new THREE.CylinderGeometry(0.028, 0.034, 0.24, 7), 'spine_02', skin, { at: [s * 0.21, 1.18, 0.06], turn: [0.5, 0, s * 1.05] });
      c.piece(new THREE.CylinderGeometry(0.024, 0.028, 0.24, 7), 'spine_02', skin, { at: [s * 0.3, 1.15, 0.2], turn: [1.35, 0, 0] });
    }
    c.of('metal').piece(box(0.035, 0.03, 0.24), 'spine_02', 0xb9c4d2, { at: [0.3, 1.18, 0.38] });
    c.piece(new THREE.TorusGeometry(0.05, 0.018, 6, 10, Math.PI * 1.5), 'spine_02', 0xb9c4d2, { at: [0.3, 1.18, 0.53], turn: [Math.PI / 2, 0, 0] });
    c.piece(new THREE.CylinderGeometry(0.035, 0.022, 0.15, 8), 'spine_02', 0x3a4152, { at: [-0.3, 1.18, 0.36], turn: [Math.PI / 2, 0, 0] });
    c.piece(ball(1, 1), 'spine_02', 0x9fe8ff, { at: [-0.3, 1.18, 0.45], size: [0.035, 0.035, 0.02], glow: 1.6 });
    // Bande chiare e zaino degli attrezzi.
    c.of('cloth').piece(box(0.3, 0.035, 0.27), 'spine_03', 0xf4efe2, { at: [0, 1.3, 0], glow: 0.35 });
    c.piece(box(0.24, 0.32, 0.13), 'spine_03', 0x3a4152, { at: [0, 1.34, -0.17] });
    c.piece(box(0.16, 0.03, 0.02), 'spine_03', 0x7dffb0, { at: [0, 1.42, -0.24], glow: 1.2 });
  },

  // Martello: rasato, salopette da fonderia, spalla e braccio destro di ferro con la fornace accesa nelle fessure.
  martello: (c, bodies) => {
    c.of('leather').body(bodies.m, {
      head: 0xc98d70, neck: 0xc98d70, chest: 0xc98d70, hips: 0x4a3324, upperArm: 0xc98d70, forearm: 0xb87b60, hand: 0x3a3440,
      thigh: 0x4a3324, shin: 0x3b2a20, foot: 0x1c1820, joints: 0x8a5a45, jointGlow: 0,
    }, { bare: ['head', 'neck', 'chest', 'upperArm', 'forearm'] });
    face(c, 'm', 0x33241f, 0xff8a2a, 0.8, 'grim');
    c.of('hair').piece(ball(1, 2), 'Head', 0x2e2522, { at: [0, 1.755, -0.012], size: [0.099, 0.09, 0.112] });
    c.of('metal').piece(box(0.07, 0.07, 0.07), 'Head', 0x3a3440, { at: [-0.055, 1.635, 0.065], vary: 0.1 });
    c.piece(box(0.012, 0.05, 0.075), 'Head', 0xff7a1a, { at: [-0.093, 1.64, 0.06], glow: 1.6 });
    // Pettorina.
    c.of('leather').piece(box(0.27, 0.24, 0.05), 'spine_03', 0x4a3324, { at: [0, 1.29, 0.13], turn: [-0.08, 0, 0] });
    c.piece(box(0.05, 0.3, 0.03), 'spine_03', 0x4a3324, { at: [0.11, 1.4, 0.115], turn: [-0.3, 0, 0] });
    const iron = 0x4a4656;
    c.of('metal');
    c.piece(ball(1, 1), 'clavicle_r', iron, { at: [-0.24, 1.5, -0.05], size: [0.17, 0.14, 0.17], vary: 0.12 });
    c.piece(ball(1, 1), 'upperarm_r', iron, { at: [-0.35, 1.44, -0.065], size: [0.13, 0.1, 0.11], vary: 0.12 });
    c.piece(new THREE.CylinderGeometry(0.09, 0.075, 0.24, 8), 'lowerarm_r', iron, { at: [-0.6, 1.44, -0.07], turn: [0, 0, Math.PI / 2], vary: 0.12 });
    for (const [bone, x, r] of [['clavicle_r', -0.33, 0.125], ['lowerarm_r', -0.52, 0.09], ['lowerarm_r', -0.66, 0.085]] as const)
      c.piece(new THREE.TorusGeometry(r, 0.014, 5, 14), bone, 0xff7a1a, { at: [x, 1.45, -0.065], turn: [0, Math.PI / 2, 0], glow: 1.6 });
    // Il martello da fonderia.
    c.piece(new THREE.CylinderGeometry(0.022, 0.026, 0.95, 8), 'hand_r', 0x6b5138, { at: [-0.8, 1.41, 0.28], turn: [Math.PI / 2, 0, 0] });
    c.piece(box(0.2, 0.42, 0.2), 'hand_r', iron, { at: [-0.8, 1.41, 0.72], vary: 0.12 });
    for (const y of [-0.13, 0.13]) c.piece(box(0.215, 0.035, 0.215), 'hand_r', 0xff7a1a, { at: [-0.8, 1.41 + y, 0.72], glow: 1.6 });
  },
};

function sword(c: Costume) {
  const x = -0.8, y = 1.415;
  c.piece(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8), 'hand_r', 0x100e1a, { at: [x, y, -0.04], turn: [Math.PI / 2, 0, 0] });
  c.piece(box(0.03, 0.12, 0.02), 'hand_r', 0x8fa3b8, { at: [x, y, 0.07] });
  c.piece(box(0.012, 0.05, 0.86), 'hand_r', 0xff5cb4, { at: [x, y, 0.51], glow: 1.7 });
  c.piece(new THREE.ConeGeometry(0.03, 0.09, 4), 'hand_r', 0xff5cb4, { at: [x, y, 0.98], turn: [Math.PI / 2, 0, 0], size: [0.35, 1, 1], glow: 1.7 });
}

