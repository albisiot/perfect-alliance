/**
 * Pezzi con cui si compone l'aspetto 3D di ogni eroe (D-092). Un aspetto è una riga di `looks.ts`: parole separate da
 * spazi, `parola:colore,colore`, con i colori in tre cifre esadecimali. Prima si leggono pelle, abito e corpo, poi si
 * aggiungono gli altri pezzi nell'ordine in cui sono scritti.
 *
 * Coordinate nella posa a T, in metri: testa intorno a (0, 1,72, 0), spalle a x = ±0,2, mani a x = ±0,8 e y = 1,42,
 * sguardo verso +z, sinistra dell'eroe a x positiva. La telecamera è lontana e alta: contano sagoma e colori.
 */
import * as THREE from 'three';
import { ball, box, Costume, face, noise, PART, rock, type Bodies, type Colors, type Mood } from './costume';
import { surfaceOf } from './surfaces';

type V3 = [number, number, number];
type Sides = readonly (readonly ['l' | 'r', 1 | -1])[];
export const SIDES: Sides = [['l', 1], ['r', -1]];
const PI = Math.PI;

export const cyl = (top: number, bottom: number, h: number, n = 8) => new THREE.CylinderGeometry(top, bottom, h, n);
export const cone = (r: number, h: number, n = 6) => new THREE.ConeGeometry(r, h, n);
export const ring = (r: number, t: number, n = 20) => new THREE.TorusGeometry(r, t, 5, n);
export const octa = () => new THREE.OctahedronGeometry(1, 0);
/** Lastra sottile con il contorno dato, nel piano x–y. */
export const plate = (points: [number, number][], depth = 0.014) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });

export const colorOf = (hex: string): number => {
  if (!/^[0-9a-f]{3}$/.test(hex)) throw new Error(`Colore non valido: ${hex}`);
  return parseInt([...hex].map((d) => d + d).join(''), 16);
};
const shade = (color: number, k: number) => new THREE.Color(color).multiplyScalar(k).getHex(THREE.SRGBColorSpace);

/** Ciò che un pezzo sa dell'eroe mentre lo si costruisce. */
class Look {
  sex: 'm' | 'f' | 'x' = 'm';
  size = 1;
  skin = 0xe8b698;
  brow = 0x2a1a14;
  iris = 0x4a3020;
  eyeGlow = 0;
  skip = new Set<number>();
  half?: { color: number; glow: number };
  glow = 0;
  alpha = 1;
  head = true;
  fx = 0;
  legs = true;
  mood: Mood = 'calm';
  colors: Colors;
  constructor(readonly c: Costume) {
    this.colors = this.paint(0x555566, 0x333344);
  }
  /** Colori del corpo: `a` sopra, `b` sotto, pelle su testa, collo e mani. */
  paint(a: number, b: number, more: Partial<Colors> = {}): Colors {
    return { head: this.skin, neck: this.skin, chest: a, upperArm: a, forearm: a, hand: this.skin, hips: b, thigh: b, shin: b, foot: shade(b, 0.55), joints: shade(a, 0.7), jointGlow: 0, ...more };
  }
  head1(geo: THREE.BufferGeometry, color: number, at: V3, size: V3 = [1, 1, 1], turn: V3 = [0, 0, 0], glow = 0, vary = 0) {
    this.c.piece(geo, 'Head', color, { at, size, turn, glow, vary });
    return this;
  }
  /** Pezzo tenuto nella mano destra, disposto lungo z (in avanti). */
  held(geo: THREE.BufferGeometry, color: number, z: number, glow = 0, turn: V3 = [PI / 2, 0, 0], y = 1.415, x = -0.8) {
    this.c.piece(geo, x < 0 ? 'hand_r' : 'hand_l', color, { at: [x, y, z], turn, glow });
    return this;
  }
}

// --- Abiti -----------------------------------------------------------------------------------------------------------

/** Gonna o falda di cappotto: segue le cosce, aperta davanti di `gap` radianti. */
function skirt(c: Costume, color: number, hem: number, wide: number, gap = 0, glow = 0, top = 1.02) {
  const geo = new THREE.CylinderGeometry(0.15, wide, top - hem, 18, 5, true, gap / 2, PI * 2 - gap);
  c.piece(geo, 'pelvis', color, {
    at: [0, (top + hem) / 2, -0.005], size: [1, 1, 0.86], glow,
    bend: (x, y) => {
      const t = Math.min(1, Math.max(0, (top - y) / 0.5)) * 0.8;
      const side = Math.max(-1, Math.min(1, x / 0.14));
      return [['pelvis', 1 - t], ['thigh_l', t * (0.5 + side / 2)], ['thigh_r', t * (0.5 - side / 2)]];
    },
  });
}
const collar = (c: Costume, color: number, h = 0.1, r = 0.105) => c.piece(new THREE.CylinderGeometry(r, 0.09, h, 14, 1, true, 0.7, PI * 2 - 1.4), 'spine_03', color, { at: [0, 1.53, -0.005] });
const belt = (c: Costume, color: number, glow = 0) => c.piece(ring(0.137, 0.018, 24), 'pelvis', color, { at: [0, 0.985, -0.005], turn: [PI / 2, 0, 0], size: [1, 0.8, 1], glow });
const front = (c: Costume, color: number, w: number, y0: number, y1: number, x = 0, glow = 0) => c.piece(box(w, y1 - y0, 0.02), 'spine_03', color, { at: [x, (y0 + y1) / 2, 0.118], turn: [-0.12, 0, 0], glow });

const OUTFITS: Record<string, (l: Look, a: number, b: number, t: number | undefined) => () => void> = {
  suit(l, a, b, t) {
    l.colors = l.paint(a, a, { neck: a, upperArm: b, hand: b, shin: b, foot: b, joints: t ?? b, jointGlow: t ? 0.35 : 0 });
    return () => belt(l.c, t ?? b, t ? 0.4 : 0);
  },
  jacket(l, a, b, t) {
    l.colors = l.paint(a, b);
    return () => {
      collar(l.c, shade(a, 0.8), 0.07);
      l.c.piece(ring(0.148, 0.026, 20), 'spine_01', shade(a, 0.8), { at: [0, 1.06, 0], turn: [PI / 2, 0, 0], size: [1, 0.78, 1.3] });
      front(l.c, t ?? shade(a, 0.6), 0.025, 1.1, 1.46);
    };
  },
  coat(l, a, b, t) {
    l.colors = l.paint(a, b);
    return () => {
      collar(l.c, a, 0.12, 0.12);
      skirt(l.c, a, 0.42, 0.29, 0.9);
      front(l.c, t ?? shade(a, 0.55), 0.03, 1.02, 1.46);
      belt(l.c, t ?? shade(a, 0.55));
    };
  },
  robe(l, a, b) {
    l.colors = l.paint(a, a);
    return () => {
      skirt(l.c, a, 0.1, 0.34);
      belt(l.c, b);
      l.c.piece(box(0.06, 0.62, 0.02), 'pelvis', b, { at: [0, 0.66, 0.2], turn: [-0.18, 0, 0] });
      for (const [s, x] of SIDES) l.c.piece(new THREE.CylinderGeometry(0.05, 0.115, 0.3, 10, 1, true), `lowerarm_${s}`, a, { at: [x * 0.6, 1.42, -0.06], turn: [0, 0, x * (PI / 2)] });
      front(l.c, b, 0.04, 1.02, 1.5);
    };
  },
  dress(l, a, b) {
    l.colors = l.paint(a, a, { upperArm: a, forearm: l.skin });
    return () => {
      skirt(l.c, a, 0.16, 0.27);
      belt(l.c, b);
    };
  },
  armor(l, a, b, t) {
    l.colors = l.paint(b, b, { neck: b, hand: shade(a, 0.7), foot: a, joints: t ?? shade(b, 0.8), jointGlow: t ? 0.6 : 0 });
    return () => {
      l.c.piece(ball(1, 1), 'spine_03', a, { at: [0, 1.35, 0.03], size: [0.19, 0.17, 0.125], vary: 0.1 });
      l.c.piece(box(0.15, 0.1, 0.13), 'spine_01', a, { at: [0, 1.1, 0.03], vary: 0.1 });
      for (const [s, x] of SIDES) {
        l.c.piece(ball(1, 1), `clavicle_${s}`, a, { at: [x * 0.23, 1.5, -0.05], size: [0.125, 0.09, 0.12], vary: 0.12 });
        l.c.piece(cyl(0.07, 0.056, 0.2), `lowerarm_${s}`, a, { at: [x * 0.6, 1.435, -0.065], turn: [0, 0, x * (PI / 2)], vary: 0.1 });
        l.c.piece(cyl(0.085, 0.07, 0.26), `calf_${s}`, a, { at: [x * 0.105, 0.33, 0], vary: 0.1 });
        l.c.piece(box(0.12, 0.17, 0.05), `thigh_${s}`, a, { at: [x * 0.12, 0.83, 0.08], vary: 0.1 });
      }
      if (t) l.c.piece(octa(), 'spine_03', t, { at: [0, 1.38, 0.155], size: [0.035, 0.05, 0.02], glow: 1.3 });
      collar(l.c, a, 0.08, 0.12);
    };
  },
  vest(l, a, b, t) {
    l.colors = l.paint(a, b, { upperArm: l.skin, forearm: l.skin, joints: l.skin });
    return () => {
      belt(l.c, t ?? shade(b, 0.6));
      if (t) front(l.c, t, 0.04, 1.05, 1.44);
    };
  },
  /** Panciotto sopra la camicia: il terzo colore è quello delle maniche. */
  gilet(l, a, b, t) {
    const shirt = t ?? 0xeeeeee;
    l.colors = l.paint(a, b, { upperArm: shirt, forearm: shirt, joints: shirt });
    return () => {
      collar(l.c, shirt, 0.06);
      front(l.c, shirt, 0.07, 1.36, 1.5);
      front(l.c, shade(a, 0.6), 0.02, 1.05, 1.36);
      belt(l.c, shade(a, 0.7));
    };
  },
  overall(l, a, b) {
    l.colors = l.paint(b, a);
    return () => {
      l.c.piece(box(0.24, 0.24, 0.05), 'spine_03', a, { at: [0, 1.24, 0.108], turn: [-0.08, 0, 0] });
      for (const x of [-0.09, 0.09]) l.c.piece(box(0.045, 0.3, 0.03), 'spine_03', a, { at: [x, 1.42, 0.1], turn: [-0.3, 0, 0] });
      belt(l.c, a);
    };
  },
  fancy(l, a, b, t) {
    l.colors = l.paint(a, a);
    return () => {
      l.c.piece(plate([[-0.065, 0], [0.065, 0], [0, -0.26]]), 'spine_03', b, { at: [0, 1.5, 0.098], turn: [-0.14, 0, 0] });
      l.c.piece(plate([[-0.018, 0], [0.018, 0], [0.026, -0.17], [0, -0.21], [-0.026, -0.17]]), 'spine_03', t ?? b, { at: [0, 1.48, 0.115], turn: [-0.14, 0, 0] });
      l.c.piece(ring(0.15, 0.024, 20), 'pelvis', a, { at: [0, 0.96, 0], turn: [PI / 2, 0, 0], size: [1, 0.82, 1.6] });
      collar(l.c, a, 0.07);
    };
  },
  bare(l, a) {
    l.colors = l.paint(l.skin, a, { joints: l.skin });
    return () => void belt(l.c, shade(a, 0.6));
  },
  /** Pelle ovunque: creature e corpi di energia. */
  nude(l, a) {
    l.colors = l.paint(a, a, { head: a, neck: a, hand: a, foot: a, joints: a });
    return () => {};
  },
};

// --- Sparpaglia ------------------------------------------------------------------------------------------------------

/** Punti intorno al corpo: osso, centro e quanto sporgere. */
const SPOTS: [string, V3, number][] = [
  ['spine_03', [0, 1.38, 0], 0.19], ['spine_02', [0, 1.18, 0], 0.15], ['pelvis', [0, 0.96, 0], 0.16], ['clavicle_l', [0.2, 1.49, -0.03], 0.1], ['clavicle_r', [-0.2, 1.49, -0.03], 0.1],
  ['upperarm_l', [0.36, 1.45, -0.05], 0.07], ['upperarm_r', [-0.36, 1.45, -0.05], 0.07], ['lowerarm_l', [0.6, 1.44, -0.06], 0.07], ['lowerarm_r', [-0.6, 1.44, -0.06], 0.07],
  ['thigh_l', [0.11, 0.75, 0], 0.09], ['thigh_r', [-0.11, 0.75, 0], 0.09], ['calf_l', [0.11, 0.35, 0], 0.08], ['calf_r', [-0.11, 0.35, 0], 0.08], ['Head', [0, 1.74, -0.01], 0.1],
];
/** Mette `n` pezzi sulla superficie del corpo; `where` limita le parti (indici di SPOTS). */
function scatter(n: number, seed: number, where: number[], put: (bone: string, at: V3, k: number, out: V3) => void) {
  for (let i = 0; i < n; i++) {
    const [bone, p, r] = SPOTS[where[i % where.length]];
    const a = noise(seed + i * 3.1) * PI * 2;
    const y = noise(seed + i * 7.7) * 1.7 - 0.7;
    const f = Math.sqrt(Math.max(0, 1 - y * y));
    const out: V3 = [Math.sin(a) * f, y, Math.cos(a) * f];
    put(bone, [p[0] + out[0] * r, p[1] + out[1] * r, p[2] + out[2] * r * 0.85], noise(seed + i * 1.3), out);
  }
}
/** Rotazione che porta la punta di un cono (asse y) nella direzione data. */
const aim = (x: number, y: number, z: number): V3 => {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z).normalize()));
  return [e.x, e.y, e.z];
};
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const TOP = [3, 4, 0, 5, 6, 3, 4];

// --- Teste non umane -------------------------------------------------------------------------------------------------

const eyes = (l: Look, color: number, x: number, y: number, z: number, r = 0.022, glow = 1.2) => {
  for (const s of [-1, 1]) l.head1(ball(1, 1), color, [s * x, y, z], [r, r, r * 0.6], [0, 0, 0], glow);
};
const ears = (l: Look, color: number, kind: string, k = 1) => {
  for (const s of [-1, 1]) {
    if (kind === 'round') l.head1(ball(1, 1), color, [s * 0.095, 1.83, -0.01], [0.045, 0.045, 0.02]);
    else if (kind === 'long') l.head1(cone(0.03, 0.2, 5), color, [s * 0.15, 1.75, -0.01], [1, 1, 0.5], [0, 0, -s * 1.25]);
    else if (kind === 'elf') l.head1(cone(0.024, 0.11, 5), color, [s * 0.125, 1.745, -0.012], [1, 1, 0.5], [-0.2, 0, -s * 0.8]);
    else if (kind === 'fin') l.head1(plate([[0, -0.05], [0.13, -0.07], [0.1, 0.02], [0.14, 0.1], [0, 0.07]]), color, [s * 0.085, 1.71, -0.01], [s * k, k, 1], [0, s * 0.5, 0], 0.25);
    else l.head1(cone(0.045, 0.13, 4), color, [s * 0.07, 1.86, -0.01], [1, 1, 0.5], [0, 0, -s * 0.25]);
  }
};
const snout = (l: Look, color: number, tip: number, len: number, y = 1.68, w = 0.06) => l.head1(ball(1, 1), color, [0, y, 0.09 + len / 2], [w, w * 0.8, len]).head1(ball(1, 1), tip, [0, y + 0.02, 0.09 + len * 1.45], [0.022, 0.018, 0.018]);

/** a = colore principale, b = secondo colore, e = occhi o luce. */
const HEADS: Record<string, (l: Look, a: number, b: number, e: number) => void> = {
  wolf(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.74, 0], [0.13, 0.13, 0.13], [0, 0, 0], 0, 0.12); snout(l, b, 0x111111, 0.12); ears(l, a, 'point'); eyes(l, e, 0.05, 1.76, 0.115); },
  bear(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0], [0.17, 0.155, 0.15], [0, 0, 0], 0, 0.1); snout(l, b, 0x1a1210, 0.08, 1.7, 0.075); ears(l, a, 'round'); eyes(l, e, 0.055, 1.78, 0.135, 0.016, 0.3); },
  cat(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0], [0.145, 0.125, 0.125], [0, 0, 0], 0, 0.1); snout(l, b, 0xd98a9a, 0.04, 1.7, 0.05); ears(l, a, 'point'); eyes(l, e, 0.058, 1.765, 0.11, 0.032); },
  rat(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.73, 0], [0.11, 0.115, 0.13], [0, 0, 0], 0, 0.1); snout(l, a, b, 0.15, 1.68, 0.05); l.head1(ball(1, 1), b, [0.11, 1.84, -0.01], [0.075, 0.075, 0.02]).head1(ball(1, 1), b, [-0.11, 1.84, -0.01], [0.075, 0.075, 0.02]); eyes(l, e, 0.05, 1.755, 0.11); },
  owl(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0], [0.16, 0.16, 0.14], [0, 0, 0], 0, 0.12).head1(ball(1, 1), b, [0.05, 1.755, 0.09], [0.075, 0.1, 0.055]).head1(ball(1, 1), b, [-0.05, 1.755, 0.09], [0.075, 0.1, 0.055]).head1(cone(0.02, 0.07, 5), 0xe8c26a, [0, 1.71, 0.155], [1, 1, 1], [2.6, 0, 0]); eyes(l, e, 0.052, 1.77, 0.14, 0.028, 0.2); },
  bird(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.86, 0.03], [0.1, 0.1, 0.12]).head1(cyl(0.07, 0.12, 0.26), a, [0, 1.7, 0]).head1(cone(0.035, 0.18, 5), b, [0, 1.85, 0.2], [1, 1, 1], [1.75, 0, 0]); eyes(l, e, 0.065, 1.885, 0.09); },
  moth(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.74, 0], [0.125, 0.125, 0.115]); eyes(l, e, 0.062, 1.76, 0.085, 0.048, 0.35); for (const s of [-1, 1]) l.head1(plate([[0, 0], [0.05, 0.12], [0.03, 0.26], [-0.02, 0.12]]), b, [s * 0.04, 1.84, 0.02], [s, 1, 1], [0.1, 0, -s * 0.5]); },
  mantis(l, a, b, e) { l.head1(cone(0.14, 0.2, 5), a, [0, 1.74, 0.01], [1.2, 1, 0.7], [PI, 0, 0]); eyes(l, e, 0.13, 1.81, 0.035, 0.055, 0.7); for (const s of [-1, 1]) l.head1(cyl(0.005, 0.01, 0.34, 4), b, [s * 0.09, 1.96, -0.12], [1, 1, 1], [-0.8, 0, -s * 0.4]); },
  horse(l, a, b, e) { l.head1(cyl(0.085, 0.13, 0.32), a, [0, 1.69, -0.02], [1, 1, 1.2], [0.35, 0, 0], 0.15).head1(ball(1, 1), a, [0, 1.86, 0.1], [0.085, 0.09, 0.2], [0.5, 0, 0], 0.15); ears(l, a, 'point'); eyes(l, e, 0.07, 1.89, 0.09); for (let i = 0; i < 8; i++) l.head1(ball(1, 1), b, [(noise(i) - 0.5) * 0.08, 1.96 - i * 0.055, -0.06 - i * 0.02], [0.05, 0.07, 0.08], [0, 0, 0], 0.3); },
  hounds(l, a, b, e) { for (const [x, y, t] of [[0, 1.76, 0], [0.24, 1.7, 0.6], [-0.24, 1.7, -0.6]] as const) { l.c.piece(cyl(0.06, 0.09, 0.22), 'spine_03', a, { at: [x * 0.6, 1.56, 0], turn: [0, 0, -t * 0.9], glow: 0.1 }); const [sx, cz] = [Math.sin(t), Math.cos(t)]; const p = (o: number): V3 => [x + sx * o, y, cz * o]; l.head1(ball(1, 1), a, p(0), [0.11, 0.11, 0.12], [0, t, 0], 0.1).head1(ball(1, 1), a, p(0.15), [0.05, 0.045, 0.1], [0, t, 0], 0.1).head1(ball(1, 1), 0xff7a1a, [p(0.17)[0], y - 0.04, p(0.17)[2]], [0.035, 0.02, 0.07], [0, t, 0], 1.4); for (const s of [-1, 1]) l.head1(ball(1, 1), e, [p(0.1)[0] + cz * s * 0.045, y + 0.035, p(0.1)[2] - sx * s * 0.045], [0.018, 0.018, 0.018], [0, 0, 0], 1.6).head1(cone(0.03, 0.09, 4), b, [x + cz * s * 0.06, y + 0.12, -sx * s * 0.06]); } },
  dragon(l, a, b, e) { l.head1(rock(3), a, [0, 1.76, 0.02], [0.15, 0.12, 0.17], [0, 0, 0], 0, 0.15).head1(rock(5), b, [0, 1.71, 0.21], [0.085, 0.06, 0.16], [0, 0, 0], 0, 0.15); eyes(l, e, 0.09, 1.8, 0.13); for (const s of [-1, 1]) l.head1(cone(0.035, 0.24, 5), b, [s * 0.09, 1.88, -0.12], [1, 1, 1], [-1, 0, -s * 0.3], 0, 0.15); },
  gargoyle(l, a, b, e) { l.head1(rock(2), a, [0, 1.73, 0.05], [0.14, 0.12, 0.14], [0, 0, 0], 0, 0.14).head1(rock(4), b, [0, 1.67, 0.17], [0.09, 0.06, 0.08], [0, 0, 0], 0, 0.14); ears(l, a, 'point'); eyes(l, e, 0.06, 1.77, 0.16); for (const s of [-1, 1]) l.head1(cone(0.014, 0.05, 4), 0xe8e2d0, [s * 0.045, 1.71, 0.23]); },
  snail(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.7, 0.03], [0.11, 0.1, 0.13], [0, 0, 0], 0.25); for (const s of [-1, 1]) l.head1(cyl(0.012, 0.02, 0.2, 5), a, [s * 0.06, 1.86, 0.06], [1, 1, 1], [0.2, 0, -s * 0.25], 0.25).head1(ball(1, 1), e, [s * 0.085, 1.97, 0.08], [0.032, 0.032, 0.032], [0, 0, 0], 1); for (let i = 0; i < 26; i++) { const t = i * 0.42; const r = 0.04 + i * 0.0125; l.c.piece(ball(1, 1), 'spine_03', i % 3 ? b : e, { at: [Math.sin(t) * r, 1.42 + Math.cos(t) * r, -0.24 - 0.004 * (26 - i)], size: [0.05 + i * 0.002, 0.05 + i * 0.002, 0.06], glow: 0.9 }); } },
  octopus(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0.005], [0.105, 0.14, 0.115]); eyes(l, e, 0.045, 1.745, 0.1, 0.022, 0.6); l.head1(box(0.04, 0.007, 0.012), 0x7a3a36, [0, 1.668, 0.112]); for (let i = 0; i < 10; i++) { const t = PI * (0.24 + i * 0.169); const curl = i % 2 ? 1 : -1; for (let k = 0; k < 6; k++) { const r = 0.085 + k * 0.03 - (k > 3 ? (k - 3) * 0.02 : 0); l.head1(ball(1, 1), k % 2 ? b : a, [Math.sin(t) * r * 1.15, 1.83 - k * 0.042 + (k > 2 ? (k - 2) * 0.045 * (curl > 0 ? 1.5 : 0.3) : 0), Math.cos(t) * r - 0.02], [0.044 - k * 0.0045, 0.044 - k * 0.0045, 0.044 - k * 0.0045]); } } for (let i = 0; i < 5; i++) l.head1(ball(1, 1), i % 2 ? b : a, [(i - 2) * 0.045, 1.865 - Math.abs(i - 2) * 0.014, 0.02], [0.04, 0.04, 0.05]); },
  eel(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0.03], [0.1, 0.12, 0.16], [0, 0, 0], 0, 0.12).head1(box(0.13, 0.03, 0.1), 0x3a1018, [0, 1.68, 0.14]); for (let i = 0; i < 6; i++) l.head1(cone(0.01, 0.04, 4), 0xfff6e0, [(i - 2.5) * 0.022, 1.695, 0.185], [1, 1, 1], [PI, 0, 0]); eyes(l, e, 0.07, 1.79, 0.13, 0.026); l.head1(plate([[-0.18, 0], [0, 0.13], [0.16, 0]]), b, [0, 1.84, -0.03], [1, 1, 1], [0, -PI / 2, 0]); },
  narwhal(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.76, 0.01], [0.15, 0.14, 0.15], [0, 0, 0], 0, 0.14).head1(box(0.2, 0.03, 0.05), shade(a, 0.8), [0, 1.805, 0.12]).head1(box(0.09, 0.012, 0.02), shade(a, 0.45), [0.02, 1.69, 0.135]).head1(cone(0.03, 0.56, 7), b, [-0.26, 1.79, 0.29], [1, 1, 1], aim(-0.72, 0.12, 0.68)); eyes(l, e, 0.075, 1.775, 0.125, 0.018, 0.2); },
  angler(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.74, 0.02], [0.17, 0.13, 0.15], [0, 0, 0], 0, 0.12).head1(box(0.24, 0.03, 0.12), 0x2a0a14, [0, 1.67, 0.11]); for (let i = 0; i < 8; i++) l.head1(cone(0.009, 0.075, 4), 0xeaf6ff, [(i - 3.5) * 0.03, 1.69, 0.175]); eyes(l, e, 0.09, 1.79, 0.125, 0.022, 0.8); l.head1(cyl(0.008, 0.012, 0.26, 5), a, [0, 1.96, 0.12], [1, 1, 1], [0.8, 0, 0]).head1(ball(1, 1), b, [0, 2.04, 0.23], [0.05, 0.05, 0.05], [0, 0, 0], 2); ears(l, a, 'fin'); },
  fish(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.76, 0], [0.16, 0.14, 0.14]); eyes(l, e, 0.085, 1.78, 0.11, 0.03, 0.4); ears(l, b, 'fin'); for (const s of [-1, 1]) l.head1(cone(0.014, 0.22, 5), b, [s * 0.05, 1.58, 0.13], [1, 1, 1], [PI - 0.2, 0, s * 0.25]); },
  frog(l, a, b, e) { l.head1(cyl(0.045, 0.06, 0.2), a, [0, 1.62, 0]).head1(ball(1, 1), a, [0, 1.8, 0.03], [0.17, 0.1, 0.14], [0, 0, 0], 0, 0.1); for (const [x, y, r] of [[0.1, 1.88, 0.045], [0.045, 1.92, 0.028]] as const) for (const s of [-1, 1]) l.head1(ball(1, 1), b, [s * x, y, 0.06], [r, r, r]).head1(ball(1, 1), e, [s * x, y, 0.06 + r * 0.75], [r * 0.6, r * 0.6, r * 0.4], [0, 0, 0], 0.6); },
  skull(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.82, -0.06], [0.11, 0.17, 0.15]).head1(ball(1, 1), a, [0, 1.71, 0.03], [0.09, 0.1, 0.09]); eyes(l, e, 0.048, 1.745, 0.105, 0.028, 0.8); for (let i = 0; i < 4; i++) l.head1(ball(1, 0), b, [0, 1.97 - i * 0.02, 0.02 - i * 0.06], [0.02, 0.03, 0.035]); },
  walrus(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.76, 0.01], [0.16, 0.14, 0.15], [0, 0, 0], 0, 0.14).head1(ball(1, 1), a, [0, 1.71, 0.13], [0.1, 0.055, 0.06]); for (const s of [-1, 1]) l.head1(cone(0.022, 0.16, 5), b, [s * 0.055, 1.62, 0.17], [1, 1, 1], [PI - 0.15, 0, 0]); eyes(l, e, 0.065, 1.785, 0.135, 0.016, 0.8); },
  bowl(l, a, b, e) { l.head1(ball(1, 2), a, [0, 1.76, 0.01], [0.13, 0.15, 0.13]); eyes(l, e, 0.055, 1.77, 0.12, 0.022, 1.4); l.head1(plate([[-0.03, 0], [0.03, 0], [0, -0.05]]), b, [0, 1.71, 0.13]); },
  plate3(l, a, b, e) { l.head1(cyl(0.095, 0.075, 0.24, 6), a, [0, 1.74, 0.02], [1, 1, 0.8]); for (const [x, y] of [[-0.035, 1.75], [0.035, 1.75], [0, 1.81]] as const) l.head1(ball(1, 1), e, [x, y, 0.095], [0.02, 0.02, 0.012], [0, 0, 0], 1.6); PARTS.veil(l, b, b, b, []); },
  constellation(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0.01], [0.1, 0.15, 0.12]); for (let i = 0; i < 9; i++) l.head1(ball(1, 0), e, [(noise(i) - 0.5) * 0.12, 1.75 + (noise(i + 9) - 0.5) * 0.17, 0.125 - Math.abs(noise(i) - 0.5) * 0.05], [0.011, 0.011, 0.008], [0, 0, 0], 2); l.head1(cyl(0.05, 0.07, 0.12), b, [0, 1.58, 0]); },
  miner(l, a, b, e) { l.head1(cyl(0.12, 0.13, 0.17, 8), a, [0, 1.74, 0.01], [1, 1, 1], [0, 0, 0.08], 0, 0.2).head1(ball(1, 1), b, [0, 1.84, 0], [0.14, 0.07, 0.15], [0, 0, 0], 0, 0.2).head1(cyl(0.055, 0.055, 0.05, 10), e, [0.03, 1.76, 0.14], [1, 1, 1], [PI / 2, 0, 0], 1.6); },
  fusebox(l, a, b, e) { l.head1(box(0.28, 0.3, 0.18), a, [0, 1.78, 0], [1, 1, 1], [0, 0, 0.05], 0, 0.06).head1(box(0.28, 0.3, 0.015), a, [0.2, 1.8, 0.14], [1, 1, 1], [0, -1, 0]); eyes(l, e, 0.065, 1.83, 0.1, 0.04, 1.2); for (let i = 0; i < 5; i++) l.head1(box(0.026, 0.05, 0.03), b, [(i - 2) * 0.042, 1.71, 0.1]); },
  radio(l, a, b, e) { l.head1(box(0.38, 0.25, 0.18), a, [0, 1.78, 0], [1, 1, 1], [0, 0, 0], 0, 0.06).head1(cyl(0.075, 0.075, 0.03, 12), b, [0, 1.73, 0.095], [1.3, 1, 0.7], [PI / 2, 0, 0]); for (const [x, h] of [[-0.09, 0.11], [0.09, 0.08]] as const) l.head1(cyl(0.028, 0.028, h, 8), e, [x, 1.83, 0.1], [1, 1, 1], [0, 0, 0], 1.3); for (const s of [-1, 1]) l.head1(cyl(0.005, 0.005, 0.28, 4), 0xc8ccd6, [s * 0.13, 2.02, 0], [1, 1, 1], [0, 0, -s * 0.4]); },
  signal(l, a, _b, _e) { l.head1(box(0.17, 0.44, 0.15), a, [0, 1.86, 0]); for (const [y, k, g] of [[2, 0xff2a2a, 2], [1.86, 0x8a5a10, 0.4], [1.72, 0x1d6a34, 0.3]] as const) l.head1(cyl(0.055, 0.055, 0.03, 12), k, [0, y, 0.08], [1, 1, 1], [PI / 2, 0, 0], g).head1(new THREE.CylinderGeometry(0.068, 0.068, 0.09, 12, 1, true, PI / 2, PI), a, [0, y, 0.11], [1, 1, 1], [PI / 2, 0, 0]); },
  safe(l, a, b, e) { l.head1(box(0.5, 0.2, 0.34), a, [0, 1.72, 0], [1, 1, 1], [0, 0, 0], 0, 0.08); for (const x of [-0.12, 0.12]) l.head1(cyl(0.065, 0.065, 0.03, 12), b, [x, 1.74, 0.18], [1, 1, 1], [PI / 2, 0, 0]).head1(cyl(0.022, 0.022, 0.03, 8), 0x1a1a22, [x + 0.01, 1.74, 0.2], [1, 1, 1], [PI / 2, 0, 0]); l.c.piece(cyl(0.25, 0.25, 0.05, 20), 'spine_02', e, { at: [0, 1.2, 0.29], turn: [PI / 2, 0, 0], glow: 1.1 }); l.c.piece(ring(0.26, 0.03, 24), 'spine_02', b, { at: [0, 1.2, 0.3] }); l.c.piece(cyl(0.25, 0.25, 0.07, 20), 'spine_02', a, { at: [0.34, 1.2, 0.46], turn: [PI / 2, 0, 1.15], vary: 0.06 }); },
  loco(l, a, b, e) { l.head1(cyl(0.17, 0.17, 0.26, 14), a, [0, 1.76, 0.03], [1, 1, 1], [PI / 2, 0, 0]).head1(ring(0.165, 0.02), b, [0, 1.76, 0.16]).head1(cyl(0.05, 0.035, 0.15), a, [0, 1.98, 0.05]); eyes(l, e, 0.07, 1.81, 0.165, 0.036, 1.8); for (let i = 0; i < 6; i++) l.head1(box(0.012, 0.08, 0.02), b, [(i - 2.5) * 0.034, 1.68, 0.17]); for (let i = 0; i < 4; i++) l.head1(ball(1, 1), 0x3a3440, [(noise(i) - 0.5) * 0.06, 2.1 + i * 0.07, 0.02 - i * 0.06], [0.04 + i * 0.014, 0.04 + i * 0.014, 0.04 + i * 0.014]); },
  tunnel(l, a, b, e) { l.head1(ring(0.17, 0.06, 14), a, [0, 1.74, 0.02], [1, 1, 1.6], [0, 0, 0], 0, 0.2).head1(cyl(0.15, 0.15, 0.04, 14), 0x05030a, [0, 1.74, 0], [1, 1, 1], [PI / 2, 0, 0]); eyes(l, e, 0.05, 1.75, 0.03, 0.022, 2); for (let i = 0; i < 7; i++) l.head1(box(0.07, 0.05, 0.12), b, [Math.sin((i - 3) * 0.45) * 0.23, 1.74 + Math.cos((i - 3) * 0.45) * 0.23, 0.02], [1, 1, 1], [0, 0, -(i - 3) * 0.45]); },
  speakers(l, a, b, e) { for (let i = 0; i < 22; i++) { const t = i * 2.4; const y = 1 - (i / 21) * 1.7; const f = Math.sqrt(Math.max(0, 1 - y * y)); const p: V3 = [Math.sin(t) * f * 0.12, 1.77 + y * 0.14, Math.cos(t) * f * 0.12]; l.head1(ball(1, 1), i % 3 ? a : b, p, [0.045, 0.045, 0.045]); } l.head1(cyl(0.06, 0.035, 0.05, 12), b, [0, 1.71, 0.13], [1, 1, 1], [PI / 2, 0, 0]); for (const s of [-1, 1]) l.head1(box(0.06, 0.016, 0.02), e, [s * 0.05, 1.8, 0.145], [1, 1, 1], [0, 0, 0], 2); },
  trap(l, a, b, e) { for (const s of [1, -1]) { l.head1(plate([[-0.15, 0], [0.15, 0], [0.12, 0.28], [-0.12, 0.28]], 0.04), a, [0, 1.72, 0], [1, 1, 1], [PI / 2 - s * 0.45, 0, 0], 0, 0.15); for (let i = 0; i < 6; i++) l.head1(cone(0.022, 0.08, 4), b, [(i - 2.5) * 0.05, 1.72 + s * 0.09, 0.24], [1, 1, 1], [s > 0 ? PI : 0, 0, 0], 0, 0.1); } eyes(l, e, 0.13, 1.76, 0.03, 0.03, 1.8); },
  hull(l, a, b, e) { l.head1(plate([[-0.2, 0.24], [0.2, 0.24], [0.12, -0.05], [0, -0.16], [-0.12, -0.05]], 0.24), a, [0, 1.8, -0.1], [1, 1, 1], [0, 0, 0], 0, 0.2).head1(cone(0.16, 0.34, 4), a, [0, 1.82, 0.2], [1.1, 1, 0.8], [0.5, PI / 4, 0], 0, 0.2); eyes(l, e, 0.12, 1.88, 0.17, 0.036, 1.6); l.head1(cyl(0.012, 0.018, 0.36, 5), b, [0.03, 2.2, -0.02], [1, 1, 1], [0, 0, -0.2]).head1(ring(0.06, 0.016, 12), 0x3a3440, [0, 1.6, 0.25]).head1(box(0.02, 0.16, 0.02), 0x3a3440, [0, 1.63, 0.25]); },
  jelly(l, a, b, e) { l.head1(new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI / 2), a, [0, 1.8, -0.02], [0.23, 0.2, 0.2], [-0.12, 0, 0], 0.4).head1(ball(1, 1), b, [0, 1.735, 0.005], [0.095, 0.13, 0.105]); eyes(l, e, 0.042, 1.735, 0.1, 0.02, 1.8); for (let i = 0; i < 12; i++) { const t = PI * (0.3 + (i / 11) * 1.4); for (let k = 0; k < 5; k++) l.c.piece(ball(1, 0), k < 2 ? 'Head' : 'spine_03', i % 2 ? b : a, { at: [Math.sin(t + k * 0.1) * (0.18 + k * 0.012), 1.76 - k * 0.12, Math.cos(t + k * 0.1) * (0.17 + k * 0.012) - 0.02], size: [0.022, 0.066, 0.022], glow: 0.4 }); } },
  jewel(l, a, b, e) { l.head1(octa(), a, [0, 1.84, 0.01], [0.16, 0.22, 0.13], [0, 0, 0], 0.45); eyes(l, e, 0.045, 1.86, 0.1, 0.018, 2); for (let i = 0; i < 5; i++) { const t = (i / 5) * PI * 2 + 0.3; l.head1(cone(0.02, 0.2, 5), b, [Math.sin(t) * 0.11, 1.73, Math.cos(t) * 0.1], [1, 1, 1], [Math.cos(t) * 0.25, 0, -Math.sin(t) * 0.25]); } crown(l, b, 2.05, 0.09); },
  arc(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0.01], [0.1, 0.15, 0.115], [0, 0, 0], 0.1); eyes(l, e, 0.04, 1.765, 0.105, 0.018, 2.2); l.head1(new THREE.TorusGeometry(0.26, 0.028, 5, 16, PI / 2), b, [0, 1.8, -0.02], [1, 1, 1], [0, 0, PI / 4], 0.3).head1(box(0.02, 0.34, 0.02), b, [0.06, 1.94, 0.02], [1, 1, 1], [0, 0, -0.45], 0.3); },
  harp(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.76, 0], [0.09, 0.13, 0.08], [0, 0, 0], 0.15).head1(new THREE.TorusGeometry(0.24, 0.026, 6, 18, PI * 1.05), b, [0, 1.76, 0.02], [1, 1.2, 1], [0, 0, 0], 0.4); for (const s of [-1, 1]) l.head1(cyl(0.02, 0.028, 0.3), b, [s * 0.24, 1.62, 0.02], [1, 1, 1], [0, 0, 0], 0.4).head1(box(0.03, 0.008, 0.02), e, [s * 0.035, 1.77, 0.08], [1, 1, 1], [0, 0, 0], 2); for (let i = 0; i < 7; i++) l.head1(box(0.006, 0.36, 0.006), e, [(i - 3) * 0.055, 1.74, 0.09], [1, 1, 1], [0, 0, 0], 1.3); },
  bell(l, a, b, e) { l.head1(cyl(0.12, 0.22, 0.36, 14), a, [0, 1.78, 0], [1, 1, 1], [0, 0, 0], 0, 0.05).head1(ball(1, 1), a, [0, 1.95, 0], [0.12, 0.08, 0.12]); for (const y of [1.63, 1.9]) l.head1(ring(y < 1.7 ? 0.21 : 0.14, 0.018), b, [0, y, 0], [1, 1, 1], [PI / 2, 0, 0]); for (let i = 0; i < 5; i++) { const t = (i - 2) * 0.32; l.head1(ball(1, 1), e, [Math.sin(t) * 0.185, 1.78, Math.cos(t) * 0.185], [0.022 + 0.012 * (i % 2 ? 0 : 1), 0.022 + 0.012 * (i % 2 ? 0 : 1), 0.02], [0, 0, 0], 1.6); } for (let i = 0; i < 7; i++) l.head1(box(0.018, 0.3, 0.008), b, [(i - 3) * 0.07, 2.08 - Math.abs(i - 3) * 0.02, -0.12], [1, 1, 1], [-0.3, 0, -(i - 3) * 0.28]); },
  paper(l, a, b, e) { for (let i = 0; i < 6; i++) l.head1(box(0.22, 0.26, 0.012), i % 2 ? a : shade(a, 0.88), [(noise(i) - 0.5) * 0.04, 1.78, -0.05 + i * 0.025], [1, 1, 1], [0, 0, (noise(i + 5) - 0.5) * 0.3]); l.head1(cone(0.05, 0.16, 4), a, [0, 1.75, 0.16], [1, 1, 1], [PI / 2, 0, 0]); eyes(l, b, 0.06, 1.81, 0.095, 0.03, 0); eyes(l, e, 0.06, 1.815, 0.112, 0.008, 2); for (let i = 0; i < 9; i++) l.head1(cone(0.025, 0.13, 5), b, [(noise(i * 3) - 0.5) * 0.2, 1.95, (noise(i * 5) - 0.5) * 0.1], [1, 1, 1], [noise(i) - 0.5, 0, (noise(i * 7) - 0.5) * 1.6]); },
  /** Piramide di vetro con un solo occhio. */
  prism(l, a, b, e) { l.head1(new THREE.ConeGeometry(0.25, 0.4, 3), a, [0, 1.8, 0], [1, 1, 0.8], [0, 0, 0], 0.3).head1(new THREE.ConeGeometry(0.15, 0.24, 3), b, [0, 1.77, 0.045], [1, 1, 0.8], [0, 0, 0], 0.5).head1(octa(), e, [0, 1.77, 0.15], [0.014, 0.05, 0.02], [0, 0, 0], 2.5); },
  /** Blocco squadrato con la fronte sporgente: teste di pietra e di ferro. */
  block(l, a, b, e) { l.head1(box(0.27, 0.22, 0.22), a, [0, 1.73, 0.02], [1, 1, 1], [0, 0, 0], 0, 0.14).head1(box(0.3, 0.06, 0.1), b, [0, 1.8, 0.11], [1, 1, 1], [0, 0, 0], 0, 0.14).head1(box(0.18, 0.05, 0.06), b, [0, 1.65, 0.12], [1, 1, 1], [0, 0, 0], 0, 0.14); eyes(l, e, 0.065, 1.745, 0.135, 0.026, 1.6); },
  balloon(l, a, b, e) { for (let i = 0; i < 8; i++) l.head1(new THREE.SphereGeometry(1, 3, 12, (i / 8) * PI * 2, PI / 4), i % 2 ? a : b, [0, 2, 0], [0.32, 0.36, 0.32], [0, 0, 0], 0.35); eyes(l, e, 0.1, 2, 0.29, 0.04, 1.4); l.head1(box(0.1, 0.014, 0.02), 0x8a2a1a, [0, 1.89, 0.3]); for (const [x, z] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]] as const) l.head1(cyl(0.007, 0.007, 0.26, 4), 0xd9a441, [x, 1.62, z]); l.c.piece(new THREE.CylinderGeometry(0.2, 0.16, 0.16, 12, 1, true), 'spine_03', 0xa8743a, { at: [0, 1.5, 0] }); },
  tent(l, a, b, e) { for (let i = 0; i < 10; i++) l.head1(new THREE.ConeGeometry(0.3, 0.42, 3, 1, false, (i / 10) * PI * 2, PI / 5), i % 2 ? a : b, [0, 1.9, 0]); l.head1(cyl(0.006, 0.006, 0.2, 4), 0xc8a050, [0, 2.18, 0]).head1(plate([[0, 0], [0.13, 0.04], [0, 0.08]]), a, [0, 2.2, 0]); eyes(l, e, 0.08, 1.8, 0.22, 0.032, 1.6); },
  room(l, a, b, e) { l.head1(box(0.44, 0.34, 0.2), a, [0, 1.8, 0], [1, 1, 1], [0, 0, 0], 0, 0.08).head1(box(0.38, 0.14, 0.03), b, [0, 1.72, 0.11]).head1(cyl(0.05, 0.05, 0.03, 12), 0xe8dcc0, [0, 1.93, 0.11], [1, 1, 1], [PI / 2, 0, 0]); eyes(l, e, 0.13, 1.85, 0.12, 0.045, 1.2); for (let i = 0; i < 6; i++) l.head1(cone(0.02, 0.16, 4), 0x4a8a3a, [0.24, 2.02, 0], [1, 1, 1], [(noise(i) - 0.5) * 1.6, 0, (noise(i + 3) - 0.5) * 1.6]); },
  cairn(l, a, b, e) { let y = 1.55; for (const [i, r] of [0.17, 0.15, 0.13, 0.11, 0.08].entries()) { l.head1(rock(i + 2), i % 2 ? a : b, [(noise(i) - 0.5) * 0.1, y, (noise(i + 4) - 0.5) * 0.06], [r * 1.15, r * 0.7, r], [0, i, 0.1], 0, 0.1); y += r * 1.05; } l.head1(ball(1, 1), e, [-0.05, 1.66, 0.14], [0.03, 0.03, 0.02], [0, 0, 0], 1.6).head1(ball(1, 1), e, [0.06, 1.63, 0.14], [0.042, 0.042, 0.02], [0, 0, 0], 1.6); },
  drip(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.79, 0], [0.13, 0.15, 0.13]).head1(cone(0.12, 0.34, 9), b, [0, 1.6, 0.05], [1, 1, 0.8], [PI, 0, 0]); eyes(l, e, 0.052, 1.8, 0.115, 0.026, 1.4); for (let i = 0; i < 9; i++) l.head1(cone(0.02, 0.12 + noise(i) * 0.1, 5), i % 2 ? a : b, [Math.sin(i - 4) * 0.12, 1.66, 0.05 + Math.cos(i - 4) * 0.06], [1, 1, 1], [PI, 0, 0]); },
  twig(l, a, b, e) { for (let i = 0; i < 40; i++) { const t = i * 2.4; const y = 1 - (i / 39) * 2; const f = Math.sqrt(1 - y * y); l.head1(octa(), i % 4 ? a : b, [Math.sin(t) * f * 0.17, 1.8 + y * 0.17, Math.cos(t) * f * 0.17], [0.03, 0.075, 0.018], [y, t, noise(i) * 3], i % 4 ? 0 : 0.4); } l.head1(ball(1, 1), shade(a, 0.45), [0, 1.8, 0], [0.14, 0.14, 0.14]); eyes(l, e, 0.06, 1.82, 0.175, 0.036, 1); },
  weed(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.8, 0], [0.13, 0.15, 0.13]); for (let i = 0; i < 26; i++) { const t = noise(i) * PI * 2; if (Math.cos(t) > 0.75) continue; l.head1(cone(0.028, 0.3 + noise(i + 7) * 0.2, 4), i % 3 ? a : b, [Math.sin(t) * 0.13, 1.72, Math.cos(t) * 0.12], [1, 1, 0.5], [PI + Math.cos(t) * 0.25, 0, Math.sin(t) * 0.25]); } eyes(l, e, 0.05, 1.79, 0.13, 0.024, 1.6); },
  grass(l, a, b, e) { l.head1(cone(0.11, 0.26, 6), a, [0, 1.72, 0.02], [1, 1, 0.8], [PI, 0, 0], 0, 0.2); for (let i = 0; i < 26; i++) { const t = noise(i) * PI * 2; l.head1(cone(0.016, 0.3 + noise(i + 5) * 0.16, 3), i % 3 ? a : b, [Math.sin(t) * 0.08, 1.95, Math.cos(t) * 0.07 - 0.02], [1, 1, 1], [Math.cos(t) * 0.6 - 0.1, 0, -Math.sin(t) * 0.6]); } eyes(l, e, 0.042, 1.77, 0.1, 0.02, 1.8); },
  mushroom(l, a, b, e) { l.head1(ball(1, 1), b, [0, 1.71, 0.01], [0.095, 0.115, 0.1]); for (const [x, y, z, r] of [[0, 1.84, -0.02, 0.19], [0.11, 1.78, -0.07, 0.11], [-0.12, 1.79, -0.05, 0.1]] as const) l.head1(new THREE.SphereGeometry(1, 12, 6, 0, PI * 2, 0, PI / 2), a, [x, y, z], [r, r * 0.6, r]); eyes(l, e, 0.04, 1.725, 0.095, 0.02, 1.2); },
  thistle(l, a, b, e) { l.head1(ball(1, 1), b, [0, 1.74, 0], [0.115, 0.115, 0.11]); eyes(l, e, 0.05, 1.745, 0.095, 0.03, 0.3); ears(l, b, 'long'); for (let i = 0; i < 24; i++) { const t = noise(i) * PI * 2; const k = noise(i + 9) * 0.8; l.head1(cone(0.014, 0.17, 4), a, [Math.sin(t) * 0.07 * k, 1.89, Math.cos(t) * 0.07 * k], [1, 1, 1], [Math.cos(t) * k, 0, -Math.sin(t) * k], 0.25); } },
  tree(l, a, b, e) { l.head1(cyl(0.1, 0.13, 0.34, 7), a, [0, 1.74, 0.01], [1, 1, 1], [0, 0, 0], 0, 0.16); eyes(l, e, 0.045, 1.76, 0.105, 0.022, 1.2); for (let i = 0; i < 26; i++) { const t = i * 2.4; const r = 0.1 + noise(i) * 0.24; l.head1(rock(i), i % 3 ? b : shade(b, 1.3), [Math.sin(t) * r, 1.98 + noise(i + 3) * 0.24, Math.cos(t) * r - 0.03], [0.1, 0.08, 0.1], [0, 0, 0], 0, 0.25); } },
  flame(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.74, 0], [0.105, 0.13, 0.11], [0, 0, 0], 0.7); eyes(l, e, 0.042, 1.755, 0.1, 0.022, 2.5); for (let i = 0; i < 14; i++) { const t = i * 2.4; const up = 0.98 - i * 0.045; tuft(l, i % 2 ? a : b, scalp(t, up), [Math.sin(t) * 0.5 + 0.4, 1, Math.cos(t) * 0.4 - 0.35], 0.05, 0.16 + noise(i) * 0.14); } },
  spark(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.74, 0], [0.1, 0.125, 0.105], [0, 0, 0], 1.2); eyes(l, e, 0.04, 1.75, 0.095, 0.02, 0.6); for (let i = 0; i < 11; i++) { const t = (i - 5) * 0.26; l.head1(box(0.014, 0.26, 0.014), i % 2 ? a : b, [Math.sin(t) * 0.15, 1.8 + Math.cos(t) * 0.17, -0.03], [1, 1, 1], [0, 0, -t + (i % 2 ? 0.2 : -0.2)], 1.8); } },
  static(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0], [0.115, 0.145, 0.12], [0, 0, 0], 0.2, 0.7); for (let i = 0; i < 9; i++) l.head1(box(0.24, 0.012, 0.2), i % 2 ? b : a, [(noise(i) - 0.5) * 0.05, 1.63 + i * 0.03, 0], [1, 1, 1], [0, 0, 0], 0.4); l.head1(cyl(0.05, 0.05, 0.03, 12), 0x1a1a22, [0, 1.69, 0.115], [1, 1, 1], [PI / 2, 0, 0]); eyes(l, e, 0.045, 1.78, 0.115, 0.02, 2.4); },
  shadow(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0], [0.11, 0.14, 0.115], [0, 0, 0], 0.15); eyes(l, e, 0.045, 1.765, 0.1, 0.028, 2.2); for (let i = 0; i < 8; i++) l.head1(cone(0.035, 0.16, 5), b, [(noise(i) - 0.5) * 0.16, 1.88, -0.05 - noise(i + 4) * 0.05], [1, 1, 1], [-0.6, 0, (noise(i + 2) - 0.5) * 1.2], 0.1); },
  water(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.75, 0], [0.12, 0.14, 0.125], [0, 0, 0], 0.35); eyes(l, e, 0.048, 1.765, 0.11, 0.022, 1.6); for (let i = 0; i < 12; i++) l.head1(ball(1, 1), b, [(noise(i) - 0.5) * 0.18, 1.62 - noise(i + 2) * 0.1, 0.07 + noise(i + 5) * 0.05], [0.035, 0.04, 0.035], [0, 0, 0], 0.3); },
  glass(l, a, b, e) { l.head1(ball(1, 1), a, [0, 1.76, 0], [0.1, 0.15, 0.115], [0, 0, 0], 0.25).head1(ball(1, 0), b, [0.03, 1.84, 0.04], [0.05, 0.06, 0.06], [0, 0, 0], 0.7); eyes(l, e, 0.042, 1.765, 0.105, 0.018, 2); },
};

// --- Copricapi e accessori ---------------------------------------------------------------------------------------------

function crown(l: Look, color: number, y = 1.84, r = 0.105, glow = 0) {
  l.head1(new THREE.CylinderGeometry(r, r * 0.95, 0.05, 12, 1, true), color, [0, y, -0.01], [1, 1, 1], [0, 0, 0], glow);
  for (let i = 0; i < 7; i++) l.head1(cone(0.02, 0.08, 4), color, [Math.sin((i / 7) * PI * 2) * r, y + 0.055, Math.cos((i / 7) * PI * 2) * r - 0.01], [1, 1, 1], [0, 0, 0], glow);
}
const cap = (l: Look, color: number, k = 1) => l.head1(ball(1, 2), color, [0, 1.755, -0.014], [0.103 * k, 0.094 * k, 0.116 * k]);
/** Punto sul cuoio capelluto: `t` gira intorno alla testa (0 = fronte), `up` va da 0 (tempie) a 1 (cima). */
const scalp = (t: number, up: number, k = 1): V3 => {
  const f = Math.sqrt(Math.max(0, 1 - up * up));
  return [Math.sin(t) * f * 0.103 * k, 1.755 + up * 0.094 * k, Math.cos(t) * f * 0.116 * k - 0.014];
};
/** Ciocca a punta che nasce in `p` e va verso `d`. */
const tuft = (l: Look, color: number, p: V3, d: V3, r: number, h: number) => {
  const k = (h * 0.32) / Math.hypot(...d);
  l.head1(cone(r, h, 5), color, [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], [1, 1, 0.75], aim(...d));
};
const lock = (l: Look, color: number, at: V3, size: V3, bone = 'hair', glow = 0) => l.c.piece(ball(1, 1), bone, color, { at, size, glow });

type Part = (l: Look, a: number, b: number, t: number, words: string[]) => void;
/** Il secondo e il terzo colore, se mancano, ripetono il primo. */
const PARTS: Record<string, Part> = {
  // Capelli
  buzz: (l, a) => void cap(l, a, 0.97),
  short: (l, a, b) => { cap(l, a, 1.03); for (let i = 0; i < 20; i++) { const t = i * 2.4; const up = 0.98 - i * 0.033; if (Math.cos(t) > 0.3 && up < 0.62) continue; tuft(l, i % 4 ? a : b, scalp(t, up), [Math.sin(t) * 0.6 + 0.45, 0.5, Math.cos(t) * 0.7 + 0.1], 0.038, 0.075); } },
  slick: (l, a, b) => { cap(l, a, 1.04); for (let i = 0; i < 5; i++) l.head1(ball(1, 1), a, [(i - 2) * 0.034, 1.828 - Math.abs(i - 2) * 0.012, 0.005], [0.026, 0.026, 0.105], [0.12, 0, 0]); l.head1(ball(1, 1), a, [0, 1.71, -0.09], [0.08, 0.07, 0.045]); for (const s of [-1, 1]) l.head1(ball(1, 1), b, [s * 0.094, 1.73, 0.01], [0.018, 0.045, 0.055]); },
  swept: (l, a, b) => { cap(l, a, 1.05); for (let i = 0; i < 20; i++) { const x = (i % 5) / 2 - 1; const z = Math.floor(i / 5); tuft(l, i % 4 ? a : b, [x * 0.075 - 0.02, 1.825 - Math.abs(x) * 0.022 - z * 0.012, 0.068 - z * 0.05], [1, 0.52 - z * 0.12 - x * 0.12, 0.05 - z * 0.42], 0.046, 0.115); } },
  long: (l, a, b) => { cap(l, a, 1.06); lock(l, a, [0, 1.6, -0.1], [0.12, 0.24, 0.05]); for (const s of [-1, 1]) lock(l, b, [s * 0.1, 1.6, -0.03], [0.035, 0.18, 0.05]); },
  bob: (l, a, b) => { cap(l, a, 1.07); l.head1(ball(1, 1), a, [0, 1.7, -0.07], [0.115, 0.115, 0.07]); for (const s of [-1, 1]) l.head1(ball(1, 1), s > 0 ? b : a, [s * 0.1, 1.69, 0], [0.035, 0.1, 0.07]); },
  fringe: (l, a) => void l.head1(ball(1, 1), a, [0.01, 1.775, 0.088], [0.085, 0.032, 0.035]),
  bun: (l, a, b) => { cap(l, a, 1.04); l.head1(ball(1, 1), b, [0.05, 1.848, -0.1], [0.056, 0.054, 0.054]); for (const s of [-1, 1]) l.head1(ball(1, 1), a, [s * 0.097, 1.715, 0.035], [0.014, 0.06, 0.022]); },
  topknot: (l, a, b) => { cap(l, a, 1.02); l.head1(cyl(0.022, 0.03, 0.05), a, [0, 1.86, -0.03]).head1(ball(1, 1), b, [0, 1.915, -0.035], [0.048, 0.055, 0.048]); },
  tails: (l, a, b) => { cap(l, a, 1.04); for (const s of [-1, 1]) l.head1(ball(1, 1), b, [s * 0.12, 1.83, -0.04], [0.07, 0.07, 0.065]); },
  pony: (l, a, b) => { cap(l, a, 1.05); l.head1(ball(1, 1), a, [-0.02, 1.815, 0.06], [0.075, 0.03, 0.05], [0.3, 0, 0.2]); for (const [i, [x, y, z]] of ([[0.02, 1.83, -0.12], [0.06, 1.835, -0.16], [0.1, 1.79, -0.17], [0.125, 1.72, -0.16], [0.135, 1.64, -0.14], [0.13, 1.56, -0.12]] as V3[]).entries()) lock(l, i % 3 ? a : b, [x, y, z], [0.044 - Math.abs(i - 2) * 0.006, 0.055, 0.04]); },
  braid: (l, a, b) => { cap(l, a, 1.05); l.head1(ball(1, 1), a, [0.075, 1.69, -0.06], [0.05, 0.075, 0.06]); for (let i = 0; i < 9; i++) l.head1(ball(1, 1), i % 2 ? b : a, [0.105 + Math.sin(i * 0.4) * 0.022, 1.665 - i * 0.048, -0.04 + Math.min(i, 4) * 0.043], [0.036 - i * 0.0015, 0.034, 0.034], [0, 0, i % 2 ? 0.4 : -0.4]); },
  braids: (l, a, b) => { cap(l, a, 1.05); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) l.head1(ball(1, 1), i % 2 ? b : a, [s * (0.105 + i * 0.006), 1.7 - i * 0.055, 0.03], [0.032, 0.036, 0.03]); },
  curls: (l, a, b) => { cap(l, a, 1.02); for (let i = 0; i < 46; i++) { const t = i * 2.4; const up = 1 - i * 0.034; if (Math.cos(t) > 0.3 && up < 0.5) continue; const s = 0.029 + noise(i + 120) * 0.018; l.head1(ball(1, 1), i % 3 ? a : b, scalp(t, up, 1.08 + noise(i) * 0.1), [s, s, s]); } },
  /** Ricci di due colori, uno per lato. */
  curls2: (l, a, b, t, words) => { PARTS.curls(l, a, a, t, words); for (let i = 0; i < 40; i++) { const k = i * 2.4; const up = 1 - i * 0.036; if (Math.sin(k) < 0.05 || (Math.cos(k) > 0.3 && up < 0.5)) continue; l.head1(ball(1, 1), b, scalp(k, up, 1.2), [0.036, 0.036, 0.036]); } },
  flattop: (l, a) => { cap(l, a, 1); l.head1(cyl(0.106, 0.1, 0.085, 12), a, [0, 1.85, -0.015], [1, 1, 1.1], [0.05, 0, 0]); },
  /** Capelli su un lato solo: metà cera e metà uomo. */
  sidehair: (l, a) => { l.head1(ball(1, 1), a, [0.045, 1.775, -0.02], [0.068, 0.085, 0.112]); for (let i = 0; i < 5; i++) tuft(l, a, [0.05 + i * 0.01, 1.835 - i * 0.018, 0.05 - i * 0.03], [0.6, 0.35, 0.2 - i * 0.15], 0.034, 0.08); },
  /** Spilloni che attraversano la crocchia. */
  pins: (l, a) => { for (const s of [-1, 1]) l.head1(cyl(0.006, 0.006, 0.24, 5), a, [0.05, 1.86, -0.1], [1, 1, 1], [0, 0, s * 1.05]).head1(ball(1, 1), a, [0.05 + s * 0.1, 1.918, -0.1], [0.014, 0.014, 0.014]); },
  afro: (l, a, b) => { l.head1(ball(1, 2), a, [0, 1.795, -0.055], [0.165, 0.165, 0.15]); for (let i = 0; i < 22; i++) { const t = i * 2.4; const up = 1 - i * 0.075; if (Math.cos(t) > 0.45 && up < 0.4) continue; const f = Math.sqrt(1 - up * up); l.head1(ball(1, 1), i % 2 ? a : b, [Math.sin(t) * f * 0.15, 1.795 + up * 0.15, Math.cos(t) * f * 0.135 - 0.055], [0.045, 0.045, 0.045]); } },
  mohawk: (l, a, b) => { cap(l, shade(a, 0.55), 0.975); for (let i = 0; i < 18; i++) { const x = (i % 3) - 1; const z = Math.floor(i / 3); tuft(l, i % 4 ? a : b, [x * 0.036 - 0.012, 1.838 - Math.abs(x) * 0.01 - Math.abs(z - 2) * 0.007, 0.078 - z * 0.034], [0.95, 0.75 - x * 0.15, 0.2 - z * 0.16], 0.042, 0.12 - z * 0.005); } },
  locs: (l, a, b) => { cap(l, a, 1.04); for (let i = 0; i < 15; i++) { const t = (i / 15) * PI * 1.45 + PI * 0.28; lock(l, i % 4 ? a : b, [Math.sin(t) * 0.115, 1.63, Math.cos(t) * 0.1 - 0.02], [0.02, 0.13, 0.02], i % 2 ? 'hair' : 'Head'); } },
  wild: (l, a, b) => { cap(l, a, 1.06); for (let i = 0; i < 34; i++) { const t = i * 2.4; const up = 1 - i * 0.04; if (Math.cos(t) > 0.3 && up < 0.6) continue; const f = Math.sqrt(1 - up * up); const [s, z, n] = [Math.sin(t), Math.cos(t), 0.3 + noise(i) * 0.3]; tuft(l, i % 4 ? a : b, scalp(t, up, 1.04), [s * (up + f * n) + (noise(i + 9) - 0.5) * 0.5, up * n - f, z * (up + f * n)], 0.042, 0.12 + noise(i + 20) * 0.05); } },
  spikes: (l, a, b) => { cap(l, a, 1.02); for (let i = 0; i < 14; i++) { const t = i * 2.4; const k = 0.3 + noise(i) * 0.6; l.head1(cone(0.028, 0.13, 5), i % 3 ? a : b, [Math.sin(t) * 0.09 * k, 1.87 - k * 0.03, Math.cos(t) * 0.09 * k - 0.01], [1, 1, 1], [Math.cos(t) * k, 0, -Math.sin(t) * k]); } },
  tonsure: (l, a) => { for (let i = 0; i < 11; i++) { const t = PI * (0.42 + i * 0.116); l.head1(ball(1, 1), a, [Math.sin(t) * 0.093, 1.725 + (i % 2) * 0.012, Math.cos(t) * 0.1 - 0.01], [0.03, 0.045, 0.034]); } },
  blown: (l, a, b) => { cap(l, a, 1.06); for (const s of [-1, 1]) l.head1(ball(1, 1), a, [s * 0.098, 1.7, -0.02], [0.022, 0.08, 0.05]); for (let i = 0; i < 18; i++) { const row = i % 3; const k = Math.floor(i / 3); lock(l, i % 4 ? a : b, [0.05 + k * 0.05, 1.78 - row * 0.06 - k * k * 0.004 + Math.sin(k * 1.3 + row) * 0.012, -0.08 - k * 0.012], [0.06, 0.032 - k * 0.003, 0.04 - k * 0.004]); } },
  streak: (l, a) => { for (let i = 0; i < 6; i++) l.head1(ball(1, 1), a, scalp(0.62, 1 - i * 0.17, 1.07), [0.02, 0.022, 0.022]); },
  // Barba
  beard: (l, a) => void l.head1(ball(1, 1), a, [0, 1.63, 0.075], [0.065, 0.055, 0.042]),
  longbeard: (l, a, b) => { l.head1(ball(1, 1), a, [0, 1.625, 0.078], [0.066, 0.06, 0.044]).head1(ball(1, 1), a, [0, 1.565, 0.098], [0.058, 0.075, 0.042]).head1(ball(1, 1), b, [0, 1.49, 0.112], [0.042, 0.08, 0.036]); for (const s of [-1, 1]) l.head1(ball(1, 1), a, [s * 0.05, 1.585, 0.085], [0.03, 0.065, 0.034]); },
  stache: (l, a) => { for (const s of [-1, 1]) l.head1(ball(1, 1), a, [s * 0.026, 1.66, 0.118], [0.036, 0.013, 0.014], [0, 0, -s * 0.3]); },
  goat: (l, a) => void l.head1(cone(0.025, 0.09, 5), a, [0, 1.6, 0.1], [1, 1, 0.7], [PI, 0, 0]),
  // Viso
  eyes: (l, a) => eyes(l, a, 0.036, 1.708, 0.118, 0.02, 1.5),
  eye: (l, a) => void l.head1(ball(1, 1), a, [0.036, 1.708, 0.122], [0.022, 0.022, 0.014], [0, 0, 0], 1.6),
  third: (l, a) => void l.head1(ball(1, 1), a, [0, 1.765, 0.112], [0.013, 0.026, 0.012], [0, 0, 0], 1.8),
  eyes4: (l, a) => { for (const [x, y] of [[0.028, 1.75], [0.06, 1.765]] as const) for (const s of [-1, 1]) l.head1(ball(1, 1), a, [s * x, y, 0.108], [0.013, 0.013, 0.01], [0, 0, 0], 0.5); },
  glasses: (l, a) => { for (const s of [-1, 1]) l.head1(ring(0.025, 0.005, 12), a, [s * 0.036, 1.706, 0.132]); l.head1(box(0.03, 0.006, 0.008), a, [0, 1.71, 0.134]); },
  goggles: (l, a, b) => { l.head1(ring(0.108, 0.012), b, [0, 1.785, -0.008], [1, 1.1, 1], [PI / 2 - 0.2, 0, 0]); for (const s of [-1, 1]) l.head1(cyl(0.03, 0.03, 0.03, 10), a, [s * 0.036, 1.79, 0.108], [1, 1, 1], [PI / 2 - 0.3, 0, 0], 0.2); },
  visor: (l, a) => void l.head1(new THREE.CylinderGeometry(0.116, 0.116, 0.036, 16, 1, true, -1.15, 2.3), a, [0, 1.71, 0.014], [1, 1, 1], [0, 0, 0], 1),
  lens: (l, a) => void l.head1(cyl(0.024, 0.02, 0.07, 10), 0x9aa6b8, [0.036, 1.708, 0.145], [1, 1, 1], [PI / 2, 0, 0]).head1(ball(1, 1), a, [0.036, 1.708, 0.182], [0.02, 0.02, 0.008], [0, 0, 0], 1.6),
  mask: (l, a, b) => { l.head1(ball(1, 2), a, [0, 1.7, 0.035], [0.088, 0.112, 0.094]).head1(box(0.006, 0.13, 0.01), b, [0.03, 1.72, 0.125], [1, 1, 1], [0, 0, 0.5], 0.4); },
  paint: (l, a, b) => { l.head1(ball(1, 2), a, [0, 1.7, 0.03], [0.086, 0.108, 0.092]); for (const s of [-1, 1]) l.head1(box(0.008, 0.08, 0.01), b, [s * 0.036, 1.71, 0.124]); },
  veil: (l, a, b) => { l.head1(new THREE.SphereGeometry(1, 16, 10, PI * 0.8, PI * 1.4), a, [0, 1.75, -0.012], [0.128, 0.135, 0.145]).head1(new THREE.CylinderGeometry(0.122, 0.185, 0.27, 16, 1, true, 0.85, PI * 2 - 1.7), a, [0, 1.62, -0.03]).head1(new THREE.TorusGeometry(0.112, 0.011, 5, 18, PI), b, [0, 1.75, 0.062], [1, 1.12, 1], [-0.1, 0, 0], b === a ? 0 : 0.4); },
  /** Pelle umana che affiora su un volto di metallo. */
  patch: (l, a) => void l.head1(ball(1, 1), a, [0.078, 1.745, 0.045], [0.056, 0.1, 0.078]),
  chin: (l, a) => void l.head1(new THREE.CylinderGeometry(0.11, 0.1, 0.09, 14, 1, true, -1.2, 2.4), a, [0, 1.65, 0.022], [1, 1, 1], [0, 0, 0], 0.2),
  // Testa coperta
  hood: (l, a) => { l.head1(new THREE.SphereGeometry(1, 16, 10, PI * 0.8, PI * 1.4), a, [0, 1.735, -0.012], [0.13, 0.155, 0.15]).head1(cone(0.085, 0.13, 8), a, [0, 1.81, -0.12], [1, 1, 1], [-2.1, 0, 0]).head1(new THREE.TorusGeometry(0.108, 0.02, 6, 18, PI * 1.1), a, [0, 1.735, 0.062], [1, 1.22, 1], [-0.1, 0, -PI * 0.05]); l.c.piece(ring(0.12, 0.045, 16), 'spine_03', a, { at: [0, 1.53, -0.02], turn: [PI / 2, 0, 0] }); },
  hooddown: (l, a) => void l.c.piece(ball(1, 1), 'spine_03', a, { at: [0, 1.53, -0.11], size: [0.13, 0.07, 0.08] }),
  tophat: (l, a, b) => { l.head1(cyl(0.17, 0.17, 0.014, 18), a, [0, 1.82, -0.01]).head1(cyl(0.112, 0.1, 0.2, 14), a, [0, 1.92, -0.01]).head1(cyl(0.108, 0.108, 0.035, 14), b, [0, 1.845, -0.01]); },
  hat: (l, a, b) => { l.head1(cyl(0.19, 0.2, 0.014, 18), a, [0, 1.81, -0.01], [1, 1, 1], [0.08, 0, 0]).head1(cyl(0.085, 0.108, 0.1, 14), a, [0, 1.86, -0.01]).head1(cyl(0.11, 0.112, 0.025, 14), b, [0, 1.825, -0.01]); },
  cap: (l, a, b) => { l.head1(ball(1, 1), a, [0, 1.805, -0.015], [0.115, 0.062, 0.12]).head1(ball(1, 1), b, [0, 1.79, 0.1], [0.085, 0.012, 0.065]); },
  peak: (l, a, b) => { l.head1(cyl(0.135, 0.11, 0.07, 14), a, [0, 1.835, -0.01], [1, 1, 1], [0.1, 0, 0]).head1(ball(1, 1), b, [0, 1.795, 0.1], [0.085, 0.012, 0.055]); },
  hard: (l, a, b) => { l.head1(ball(1, 2), a, [0, 1.8, -0.01], [0.12, 0.085, 0.13]).head1(cyl(0.14, 0.145, 0.014, 16), a, [0, 1.79, 0]); if (b !== a) l.head1(cyl(0.03, 0.03, 0.035, 10), b, [0, 1.835, 0.115], [1, 1, 1], [PI / 2 - 0.3, 0, 0], 1.8); },
  lamp: (l, a) => void l.head1(cyl(0.03, 0.03, 0.03, 10), a, [0, 1.79, 0.105], [1, 1, 1], [PI / 2 - 0.2, 0, 0], 1.8).head1(ring(0.108, 0.01), 0x222230, [0, 1.785, -0.008], [1, 1.1, 1], [PI / 2, 0, 0]),
  beanie: (l, a) => void l.head1(ball(1, 2), a, [0, 1.795, -0.014], [0.115, 0.095, 0.122]).head1(ring(0.108, 0.018), a, [0, 1.765, -0.012], [1, 1.1, 1], [PI / 2 - 0.12, 0, 0]),
  helmet: (l, a, b) => { l.head1(ball(1, 2), a, [0, 1.775, -0.012], [0.12, 0.115, 0.128]).head1(box(0.026, 0.06, 0.02), b, [0, 1.745, 0.115]); for (const s of [-1, 1]) l.head1(box(0.02, 0.12, 0.07), a, [s * 0.1, 1.68, 0.02]); },
  // Solo l'ossatura della cupola: una sfera piena coprirebbe il volto.
  dome: (l, a) => { l.head1(ring(0.235, 0.008, 32), a, [0, 1.77, -0.02], [1, 1.05, 1], [0, 0, 0], 1).head1(ring(0.2, 0.008, 28), a, [0, 1.6, -0.02], [1, 1, 1], [PI / 2, 0, 0], 1).head1(new THREE.TorusGeometry(0.235, 0.008, 5, 16, PI / 2), a, [0, 1.77, -0.02], [1, 1.05, 1], [0, PI / 2, 0], 1); },
  crown: (l, a, b) => crown(l, a, 1.845, 0.105, b === a ? 0.2 : 1),
  headset: (l, a, b) => { l.head1(new THREE.TorusGeometry(0.115, 0.012, 5, 16, PI), a, [0, 1.735, -0.01]); for (const s of [-1, 1]) l.head1(cyl(0.035, 0.035, 0.03, 10), b, [s * 0.112, 1.715, -0.005], [1, 1, 1], [0, 0, PI / 2]); l.head1(cyl(0.006, 0.006, 0.11, 4), a, [0.08, 1.665, 0.08], [1, 1, 1], [1.1, 0.6, 0]); },
  phones: (l, a) => void l.c.piece(new THREE.TorusGeometry(0.105, 0.024, 6, 16, PI * 1.5), 'spine_03', a, { at: [0, 1.555, 0], turn: [PI / 2, 0, PI * 0.75] }),
  halo: (l, a) => void l.head1(ring(0.2, 0.012, 28), a, [0, 1.76, -0.13], [1, 1, 1], [0, 0, 0], 1.6),
  halos: (l, a, b) => { for (const [r, c, x] of [[0.34, a, 0.12], [0.42, b, -0.1]] as const) l.c.piece(ring(r, 0.011, 28), 'orbit', c, { at: [0, 1.36, 0], turn: [PI / 2 + x, 0, 0], glow: 1.4 }); },
  band: (l, a) => void l.head1(ring(0.108, 0.016), a, [0, 1.775, -0.01], [1, 1.08, 1], [PI / 2 - 0.12, 0, 0]),
  feather: (l, a) => void l.head1(ball(1, 1), a, [0.1, 1.82, -0.05], [0.014, 0.09, 0.03], [-0.5, 0, -0.3]),
  implant: (l, a) => { l.head1(box(0.012, 0.07, 0.07), 0x9aa6b8, [0.1, 1.72, 0.01]).head1(box(0.014, 0.014, 0.05), a, [0.105, 1.72, 0.01], [1, 1, 1], [0, 0, 0], 1.6); },
  curlers: (l, a) => { for (let i = 0; i < 7; i++) l.head1(cyl(0.024, 0.024, 0.075, 8), a, [((i % 3) - 1) * 0.072, 1.852 - Math.abs((i % 3) - 1) * 0.022 - (i === 6 ? 0.02 : 0), 0.05 - Math.floor(i / 3) * 0.055], [1, 1, 1], [0, 0, PI / 2]); },
  // Addosso
  scarf: (l, a, b) => { l.c.piece(ring(0.1, 0.038, 16), 'spine_03', a, { at: [0, 1.55, 0.005], turn: [PI / 2, 0, 0] }); l.c.piece(box(0.07, 0.5, 0.02), 'cape', b, { at: [0.09, 1.32, -0.15], turn: [0.12, 0, 0.1] }); },
  /** Guscio e antenne di gambero sul lato destro del volto. */
  prawn: (l, a, b) => { for (let i = 0; i < 6; i++) l.head1(ball(1, 1), i % 2 ? a : b, [-0.066 - (i % 2) * 0.004, 1.835 - i * 0.034, 0.02 - i * 0.012], [0.062, 0.032, 0.095]); for (const t of [0.35, 0.8]) l.head1(cyl(0.004, 0.009, 0.42, 4), a, [-0.13 - t * 0.06, 1.95, 0.08], [1, 1, 1], [0.5, 0, t]); },
  /** Collare luminoso. */
  collar: (l, a) => void l.c.piece(ring(0.112, 0.026, 18), 'spine_03', a, { at: [0, 1.535, 0.005], turn: [PI / 2 + 0.1, 0, 0], glow: 0.8 }),
  /** Respingenti di vagone sulle spalle. */
  buffers: (l, a, b) => { for (const [s, x] of SIDES) { l.c.piece(cyl(0.05, 0.05, 0.2, 10), `clavicle_${s}`, b, { at: [x * 0.3, 1.72, 0.02], turn: [PI / 2, 0, 0], vary: 0.1 }); l.c.piece(cyl(0.13, 0.13, 0.045, 14), `clavicle_${s}`, a, { at: [x * 0.3, 1.72, 0.13], turn: [PI / 2, 0, 0], vary: 0.1 }); l.c.piece(ring(0.08, 0.014, 14), `clavicle_${s}`, b, { at: [x * 0.3, 1.72, 0.155] }); } },
  /** Righe di un segnale disturbato lungo tutto il corpo. */
  scanlines: (l, a) => { for (let i = 0; i < 11; i++) { const y = 0.94 + i * 0.055; l.c.piece(ring(0.135 + Math.sin(i * 0.32) * 0.05, 0.008, 18), y < 1.05 ? 'pelvis' : y < 1.22 ? 'spine_02' : 'spine_03', a, { at: [(noise(i) - 0.5) * 0.03, y, 0], turn: [PI / 2, 0, 0], size: [1, 0.8, 1], glow: 0.5 }); } for (const [s, x] of SIDES) { for (let i = 0; i < 7; i++) l.c.piece(ring(0.062 - i * 0.002, 0.007, 12), i < 3 ? `upperarm_${s}` : `lowerarm_${s}`, a, { at: [x * (0.3 + i * 0.065), 1.445, -0.055], turn: [0, PI / 2, 0], glow: 0.5 }); for (let i = 0; i < 9; i++) l.c.piece(ring(0.1 - i * 0.005, 0.007, 14), i < 4 ? `thigh_${s}` : `calf_${s}`, a, { at: [x * 0.105, 0.84 - i * 0.075, 0], turn: [PI / 2, 0, 0], glow: 0.5 }); } },
  cape: (l, a, b) => { const g = new THREE.BoxGeometry(0.5, 1.02, 0.016, 4, 6, 1); const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const down = 0.5 - p.getY(i) / 1.02; p.setX(i, p.getX(i) * (0.85 + down * 0.45)); p.setZ(i, p.getZ(i) - down * 0.12 - Math.cos(p.getX(i) * 5) * 0.05 + 0.05); } g.computeVertexNormals(); l.c.piece(g, 'cape', a, { at: [0, 1.0, -0.13], bend: (_x, y) => { const t = Math.min(1, Math.max(0, (1.5 - y) / 0.6)); return [['spine_03', 1 - t], ['cape', t]]; } }); if (b !== a) l.c.piece(box(0.62, 0.05, 0.022), 'cape', b, { at: [0, 0.52, -0.25] }); },
  pads: (l, a, b) => { for (const [s, x] of SIDES) { l.c.piece(ball(1, 1), `clavicle_${s}`, a, { at: [x * 0.225, 1.5, -0.045], size: [0.115, 0.075, 0.11], vary: 0.08 }); if (b !== a) l.c.piece(ring(0.085, 0.012, 14), `clavicle_${s}`, b, { at: [x * 0.27, 1.49, -0.045], turn: [0, PI / 2, 0], glow: 0.3 }); } },
  fur: (l, a) => { for (let i = 0; i < 16; i++) { const t = (i / 16) * PI * 2; l.c.piece(rock(i), 'spine_03', a, { at: [Math.sin(t) * 0.15, 1.52 - Math.cos(t) * 0.02, Math.cos(t) * 0.1 - 0.02], size: [0.06, 0.05, 0.06], vary: 0.1 }); } },
  strap: (l, a, b) => { l.c.piece(ring(0.2, 0.02, 20), 'spine_03', a, { at: [0, 1.29, 0], turn: [0.15, PI / 2, -0.75], size: [0.72, 1.12, 1] }); if (b !== a) for (let i = 0; i < 5; i++) l.c.piece(cyl(0.014, 0.014, 0.06, 6), 'spine_03', b, { at: [-0.1 + i * 0.05, 1.2 + i * 0.05, 0.142], turn: [0, 0, 0.8], glow: 0.6 }); },
  bag: (l, a) => { PARTS.strap(l, shade(a, 0.7), shade(a, 0.7), 0, []); l.c.piece(box(0.09, 0.2, 0.22), 'pelvis', a, { at: [0.2, 0.96, -0.02] }); },
  apron: (l, a) => { l.c.piece(box(0.25, 0.3, 0.02), 'spine_03', a, { at: [0, 1.22, 0.125], turn: [-0.08, 0, 0] }); l.c.piece(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 10, 1, true, -1, 2), 'pelvis', a, { at: [0, 0.76, 0.005], bend: (_x, y) => { const t = Math.min(1, Math.max(0, (1 - y) / 0.5)) * 0.5; return [['pelvis', 1 - t], ['thigh_l', t / 2], ['thigh_r', t / 2]]; } }); },
  stripe: (l, a) => { l.c.piece(ring(0.155, 0.014, 20), 'spine_02', a, { at: [0, 1.17, 0.005], turn: [PI / 2, 0, 0], size: [1, 0.76, 1.6], glow: 0.35 }); for (const [s, x] of SIDES) { l.c.piece(ring(0.062, 0.012, 12), `upperarm_${s}`, a, { at: [x * 0.38, 1.45, -0.055], turn: [0, PI / 2, 0], glow: 0.35 }); l.c.piece(ring(0.075, 0.012, 12), `calf_${s}`, a, { at: [x * 0.105, 0.4, -0.01], turn: [PI / 2, 0, 0], glow: 0.35 }); } },
  gloves: (l, a) => { for (const [s, x] of SIDES) { l.c.piece(cyl(0.055, 0.045, 0.1), `lowerarm_${s}`, a, { at: [x * 0.68, 1.43, -0.06], turn: [0, 0, x * (PI / 2)] }); l.c.piece(ball(1, 1), `hand_${s}`, a, { at: [x * 0.8, 1.425, -0.04], size: [0.075, 0.045, 0.06] }); } },
  pack: (l, a) => void l.c.piece(box(0.28, 0.36, 0.17), 'spine_03', a, { at: [0, 1.3, -0.2], vary: 0.1 }),
  jet: (l, a, b) => { for (const s of [-1, 1]) { l.c.piece(cyl(0.05, 0.06, 0.34), 'spine_03', a, { at: [s * 0.09, 1.36, -0.19] }); l.c.piece(cone(0.045, 0.16, 7), 'spine_03', b, { at: [s * 0.09, 1.11, -0.19], turn: [PI, 0, 0], glow: 1.8 }); } },
  chain: (l, a) => { for (let i = 0; i < 9; i++) l.c.piece(ring(0.03, 0.011, 8), 'spine_03', a, { at: [-0.15 + i * 0.038, 1.45 - Math.sin((i / 8) * PI) * 0.17, 0.125], turn: [0, i % 2 ? 1 : 0.2, 0.8] }); },
  beads: (l, a) => { for (let i = 0; i < 13; i++) { const t = (i / 12 - 0.5) * 2.4; l.c.piece(ball(1, 1), 'spine_03', a, { at: [Math.sin(t) * 0.12, 1.53 - Math.cos(t) * 0.13, 0.11], size: [0.018, 0.018, 0.018], glow: 0.2 }); } },
  keys: (l, a) => { l.c.piece(ring(0.07, 0.01, 14), 'pelvis', a, { at: [0.17, 0.9, 0.08] }); for (let i = 0; i < 4; i++) l.c.piece(box(0.016, 0.1, 0.012), 'pelvis', a, { at: [0.12 + i * 0.03, 0.8, 0.085], turn: [0, 0, (i - 1.5) * 0.2] }); },
  sash: (l, a) => void l.c.piece(ring(0.2, 0.032, 20), 'spine_03', a, { at: [0, 1.29, 0], turn: [0.15, PI / 2, 0.75], size: [0.72, 1.12, 1] }),
  tattoo: (l, a) => { for (const [s, x] of SIDES) for (const k of [0.32, 0.45, 0.58]) l.c.piece(ring(0.052 - k * 0.012, 0.009, 10), k < 0.5 ? `upperarm_${s}` : `lowerarm_${s}`, a, { at: [x * k, 1.447, -0.055], turn: [0, PI / 2 + 0.5, 0] }); },
  capemantle: (l, a) => void l.c.piece(cyl(0.12, 0.3, 0.26, 14), 'spine_03', a, { at: [0, 1.43, -0.02], size: [1, 1, 0.75], vary: 0.06 }),
  // In mano
  sword: (l, a, b) => { l.held(cyl(0.014, 0.014, 0.2), 0x2a2030, -0.04).held(box(0.16, 0.03, 0.03), 0x8fa3b8, 0.07, 0, [0, 0, PI / 2]).held(box(0.012, 0.055, 0.86), a, 0.51, b === a ? 0.15 : 1.5, [0, 0, 0]); },
  saber: (l, a) => void l.held(cyl(0.014, 0.014, 0.18), 0x3a2a1a, -0.04).held(new THREE.TorusGeometry(0.7, 0.026, 4, 12, 1.1), a, 0.12, 0.2, [0, PI / 2, 0], 0.72),
  staff: (l, a, b) => { l.held(cyl(0.017, 0.02, 1.5), a, 0.12); if (b !== a) l.held(ball(1, 1).scale(0.075, 0.075, 0.075), b, 0.92, 1.3); },
  cane: (l, a, b) => void l.held(cyl(0.014, 0.014, 0.85), a, 0.34).held(ball(1, 1).scale(0.035, 0.035, 0.035), b, -0.1, 0.5),
  hammer: (l, a, b) => void l.held(cyl(0.02, 0.022, 0.7), a, 0.22).held(box(0.12, 0.24, 0.12), b, 0.58, 0, [0, 0, 0]),
  wrench: (l, a) => void l.held(cyl(0.024, 0.024, 0.8), a, 0.28).held(new THREE.TorusGeometry(0.075, 0.03, 5, 10, 4.6), a, 0.74, 0, [0, PI / 2, 0]),
  pick: (l, a, b) => void l.held(cyl(0.022, 0.024, 0.85), a, 0.28).held(cone(0.045, 0.34, 5), b, 0.68, 0, [0, 0, 0], 1.55).held(cone(0.045, 0.34, 5), b, 0.68, 0, [PI, 0, 0], 1.28),
  scythe: (l, a, b) => void l.held(cyl(0.018, 0.02, 1.5), a, 0.2).held(new THREE.TorusGeometry(0.42, 0.04, 3, 12, 1.7), b, 0.52, 1.2, [0, PI / 2, 0], 1.4),
  shovel: (l, a, b) => void l.held(cyl(0.018, 0.018, 1.2), a, 0.2).held(box(0.05, 0.19, 0.26), b, 0.88, 0, [0, 0, 0]),
  pole: (l, a, b) => void l.held(cyl(0.014, 0.016, 1.8), a, 0.2).held(cone(0.045, 0.13, 6), b, 1.15, 1.8),
  gun: (l, a) => void l.held(box(0.035, 0.07, 0.24), a, 0.12, 0, [0, 0, 0]).held(box(0.03, 0.12, 0.05), a, 0.02, 0, [0.2, 0, 0], 1.37),
  rifle: (l, a, b) => void l.held(box(0.04, 0.08, 0.5), a, 0.14, 0, [0, 0, 0]).held(cyl(0.016, 0.016, 0.7), a, 0.7).held(cyl(0.024, 0.024, 0.2), b, 0.22, 0.6, [PI / 2, 0, 0], 1.49),
  xbow: (l, a, b) => void l.held(box(0.05, 0.06, 0.6), a, 0.2, 0, [0, 0, 0]).held(new THREE.TorusGeometry(0.27, 0.017, 4, 12, 2), b, 0.28, 0, [PI / 2, 0, PI / 2 - 1]),
  lantern: (l, a, b) => void l.held(cyl(0.05, 0.06, 0.03), a, 0.1, 0, [0, 0, 0], 1.35).held(cyl(0.05, 0.05, 0.13), b, 0.1, 1.8, [0, 0, 0], 1.27).held(cyl(0.06, 0.05, 0.03), a, 0.1, 0, [0, 0, 0], 1.19),
  bass: (l, a) => { l.c.piece(ball(1, 1), 'spine_03', a, { at: [0.12, 1.1, 0.17], size: [0.16, 0.12, 0.035], turn: [0, 0, 0.5] }); l.c.piece(box(0.6, 0.035, 0.025), 'spine_03', 0x2a2030, { at: [-0.2, 1.27, 0.17], turn: [0, 0, -0.5] }); },
  mega: (l, a) => void l.held(new THREE.CylinderGeometry(0.03, 0.12, 0.32, 12, 1, true), a, 0.22, 0.2, [-PI / 2, 0, 0]),
  book: (l, a, b) => { l.held(box(0.2, 0.05, 0.26), a, 0.05, 0, [0, 0, 0], 1.36, 0.8).held(box(0.17, 0.055, 0.23), b, 0.055, 0.3, [0, 0, 0], 1.365, 0.8); },
  /** Ventaglio aperto nella mano sinistra. */
  fan: (l, a) => { for (let i = 0; i < 8; i++) { const t = -1 + i * 0.28; l.held(box(0.016, 0.3, 0.01), a, 0.03 + Math.sin(t) * 0.14, 0, [t, 0, 0], 1.45 + Math.cos(t) * 0.14, 0.82); } },
  case: (l, a, b) => { l.held(box(0.09, 0.26, 0.38), a, 0, 0, [0, 0, 0], 1.25, 0.8); if (b !== a) l.held(box(0.05, 0.03, 0.34), b, 0, 1.8, [0, 0, 0], 1.39, 0.8); },
  girder: (l, a) => { for (const y of [-0.05, 0.05]) l.c.piece(box(0.12, 0.02, 1.3), 'clavicle_r', a, { at: [-0.22, 1.63 + y, 0] }); l.c.piece(box(0.02, 0.1, 1.3), 'clavicle_r', a, { at: [-0.22, 1.63, 0] }); },
  slab: (l, a) => void l.c.piece(rock(4), 'clavicle_r', a, { at: [-0.26, 1.72, -0.02], size: [0.34, 0.12, 0.3], turn: [0, 0.4, 0.15], vary: 0.18 }),
  shield: (l, a, b) => { l.c.piece(cyl(0.26, 0.26, 0.03, 6), 'lowerarm_l', a, { at: [0.62, 1.42, 0.12], turn: [PI / 2, 0, 0], glow: 0.7 }); if (b !== a) l.c.piece(cyl(0.12, 0.12, 0.04, 6), 'lowerarm_l', b, { at: [0.62, 1.42, 0.125], turn: [PI / 2, 0, 0], glow: 1.2 }); },
  orb: (l, a) => void l.held(ball(1, 1).scale(0.08, 0.08, 0.08), a, 0.05, 1.4, [0, 0, 0], 1.55, 0.82),
  orbs: (l, a, b) => { l.held(ball(1, 1).scale(0.075, 0.075, 0.075), a, 0.02, 1.4, [0, 0, 0], 1.43, 0.86).held(ball(1, 1).scale(0.075, 0.075, 0.075), b, 0.02, 1.4, [0, 0, 0], 1.43, -0.86); },
  claws: (l, a) => { for (const [s, x] of SIDES) for (let i = 0; i < 4; i++) l.c.piece(cone(0.014, 0.13, 4), `hand_${s}`, a, { at: [x * 0.93, 1.415, -0.08 + i * 0.035], turn: [0, 0, -x * (PI / 2)], glow: 0.15 }); },
  fists: (l, a) => { for (const [s, x] of SIDES) l.c.piece(rock(3), `hand_${s}`, a, { at: [x * 0.82, 1.42, -0.04], size: [0.13, 0.11, 0.13], vary: 0.15 }); },
  drill: (l, a, b) => { l.c.piece(cyl(0.09, 0.075, 0.26), 'lowerarm_r', a, { at: [-0.62, 1.43, -0.06], turn: [0, 0, PI / 2], vary: 0.15 }); l.c.piece(cone(0.085, 0.34, 7), 'hand_r', b, { at: [-0.92, 1.42, -0.05], turn: [0, 0, PI / 2], vary: 0.25 }); },
  cup: (l, a, b) => void l.held(cyl(0.05, 0.038, 0.09, 10), a, 0.05, 0, [0, 0, 0], 1.47, 0.8).held(ball(1, 0).scale(0.03, 0.06, 0.03), b, 0.05, 0.6, [0, 0, 0], 1.58, 0.8),
  net: (l, a) => void l.c.piece(ring(0.21, 0.03, 14), 'spine_03', a, { at: [0, 1.32, 0], turn: [0.15, PI / 2, -0.75], size: [0.75, 1.1, 1], vary: 0.3 }),
  anvil: (l, a) => void l.held(box(0.05, 0.05, 0.4), a, 0.16, 0, [0, 0, 0]),
  // Corpi non umani
  horns: (l, a) => { for (let i = 0; i < 5; i++) l.head1(cone(0.022, 0.12, 5), a, [0, 1.85 - i * 0.022, 0.05 - i * 0.042], [1, 1, 1], [-0.7 - i * 0.2, 0, 0]); for (const s of [-1, 1]) l.head1(cone(0.028, 0.18, 5), a, [s * 0.08, 1.84, -0.03], [1, 1, 1], [-0.95, 0, -s * 0.35]); },
  hornlets: (l, a) => { for (const s of [-1, 1]) l.head1(cone(0.022, 0.12, 5), a, [s * 0.065, 1.85, 0.04], [1, 1, 1], [0.1, 0, -s * 0.35]); },
  antlers: (l, a) => { for (const s of [-1, 1]) { l.head1(cyl(0.012, 0.018, 0.26, 5), a, [s * 0.1, 1.92, -0.01], [1, 1, 1], [0, 0, -s * 0.5]).head1(cyl(0.008, 0.012, 0.15, 5), a, [s * 0.1, 1.99, 0.03], [1, 1, 1], [0.4, 0, s * 0.3]).head1(cyl(0.008, 0.012, 0.14, 5), a, [s * 0.19, 2.03, 0], [1, 1, 1], [0, 0, -s * 0.1]); } },
  ears: (l, a, _b, _t, words) => ears(l, a, words[0] ?? 'point', 0.72),
  antennae: (l, a, b) => { for (const s of [-1, 1]) l.head1(cyl(0.006, 0.01, 0.24, 4), a, [s * 0.075, 1.93, 0.04], [1, 1, 1], [0.35, 0, -s * 0.45]).head1(ball(1, 1), b, [s * 0.13, 2.04, 0.08], [0.028, 0.028, 0.028], [0, 0, 0], 1); },
  crest: (l, a, b) => { for (let i = 0; i < 7; i++) l.head1(plate([[-0.028, 0], [0.028, 0], [0.04, 0.2], [0, 0.25], [-0.04, 0.2]]), i % 2 ? a : b, [(i - 3) * 0.022, 1.8, -0.04], [1, 1, 1], [-0.25, 0, -(i - 3) * 0.3], 0.45); },
  fins: (l, a, b) => { for (let i = 0; i < 4; i++) l.head1(plate([[-0.07, 0], [0.06, 0], [-0.05, 0.14]]), i % 2 ? a : b, [0, 1.83 - i * 0.03, 0.06 - i * 0.06], [1, 1, 1], [0, PI / 2, 0], 0.35); },
  tentacles: (l, a, b) => { for (const [i, x] of [-0.2, -0.1, 0.1, 0.2].entries()) for (let k = 0; k < 5; k++) l.c.piece(ball(1, 1), 'tail', k % 2 ? b : a, { at: [x * (1 + k * 0.3), 1.05 - k * 0.13 + Math.sin(i + k) * 0.03, -0.14 - k * 0.05], size: [0.055 - k * 0.008, 0.08, 0.055 - k * 0.008] }); },
  thorns: (l, a) => scatter(22, 3, ALL, (bone, at, k, o) => l.c.piece(cone(0.016, 0.09 + k * 0.05, 4), bone, a, { at, turn: [o[2] * 1.4, 0, -o[0] * 1.4] })),
  scales: (l, a) => scatter(28, 9, ALL, (bone, at) => l.c.piece(ball(1, 0), bone, a, { at, size: [0.034, 0.026, 0.02] })),
  spots: (l, a) => scatter(24, 5, [...ALL, 13], (bone, at) => l.c.piece(ball(1, 0), bone, a, { at, size: [0.02, 0.02, 0.02], glow: 1.4 })),
  arms4: (l, a, b) => { for (const [s, x] of SIDES) { void s; l.c.piece(cyl(0.04, 0.045, 0.34), 'spine_02', a, { at: [x * 0.24, 1.12, 0.05], turn: [0.3, 0, x * 0.75] }); l.c.piece(cyl(0.03, 0.04, 0.32), 'spine_02', a, { at: [x * 0.26, 1.0, 0.22], turn: [1.4, 0, -x * 0.45] }); l.c.piece(ball(1, 1), 'spine_02', b, { at: [x * 0.19, 1.02, 0.38], size: [0.045, 0.045, 0.045] }); } },
  wings: (l, a, b, t, words) => {
    const kind = words[0] ?? 'feather';
    for (const [s, x] of SIDES) {
      const bone = `wing_${s}`;
      const put = (g: THREE.BufferGeometry, c: number, at: V3, turn: V3 = [0, 0, 0], glow = 0, size: V3 = [1, 1, 1]) => l.c.piece(g, bone, c, { at: [x * at[0], at[1], at[2]], turn: [turn[0], x * turn[1], x * turn[2]], glow, size: [x * size[0], size[1], size[2]] });
      if (kind === 'feather') for (let i = 0; i < 9; i++) put(plate([[-0.045, 0], [0.045, 0], [0.05, -0.42 - i * 0.03], [0, -0.5 - i * 0.03], [-0.04, -0.4 - i * 0.03]]), i > 5 ? b : a, [0.1 + i * 0.075, 1.52 + Math.sin(i * 0.35) * 0.14, -0.17], [0, 0.15, 0.1 + i * 0.09]);
      else if (kind === 'insect') for (const [y, r] of [[1.62, 0.5], [1.34, -0.25]] as const) put(ball(1, 1), a, [0.4, y, -0.18], [0, 0, r], 0.55, [0.36, 0.085, 0.008]);
      else if (kind === 'moth') { put(ball(1, 1), a, [0.33, 1.52, -0.16], [0, 0.2, 0.35], 0, [0.32, 0.25, 0.012]); put(ball(1, 1), b, [0.26, 1.13, -0.16], [0, 0.2, -0.3], 0, [0.22, 0.22, 0.012]); put(ball(1, 1), t, [0.38, 1.54, -0.15], [0, 0.2, 0], 0.5, [0.075, 0.075, 0.014]); }
      else if (kind === 'sail') { put(plate([[0, 0.5], [0.72, 0.28], [0.52, -0.5], [0, -0.25]]), a, [0.06, 1.4, -0.17], [0, 0.25, 0], 0.7); put(box(0.02, 0.8, 0.02), b, [0.06, 1.52, -0.16], [0, 0, 0], 0.6); }
      else if (kind === 'glider') { put(plate([[0, 0.16], [1, 0.02], [0.95, -0.06], [0, -0.42]]), a, [0.05, 1.5, -0.2], [0.35, 0.1, 0]); put(box(0.98, 0.025, 0.025), b, [0.54, 1.58, -0.17], [0, 0.1, -0.13]); }
      else if (kind === 'stone') for (let i = 0; i < 4; i++) put(rock(i + 2), i % 2 ? a : b, [0.14 + i * 0.14, 1.56 - i * 0.09, -0.18], [0, 0, 0.7], 0, [0.13, 0.17 + i * 0.02, 0.04]);
      else if (kind === 'ribs') for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.22 + i * 0.07, 0.022, 4, 10, PI), a, [0.05, 1.35, -0.1 + i * 0.02], [0, 0.4, -PI / 2], 0.5);
    }
  },
  tail: (l, a, b, _t, words) => { const n = words[0] === 'bushy' ? 6 : 8; for (let i = 0; i < n; i++) { const r = words[0] === 'bushy' ? 0.05 + Math.sin((i / n) * PI) * 0.055 : 0.055 - i * 0.005; l.c.piece(ball(1, 1), 'tail', i === n - 1 ? b : a, { at: [0, 0.92 - i * 0.055, -0.15 - i * 0.075], size: [r, r, 0.07] }); } },
  vines: (l, a, b) => { for (const [s, x] of SIDES) for (let i = 0; i < 9; i++) l.c.piece(ball(1, 1), i < 4 ? `upperarm_${s}` : `lowerarm_${s}`, i % 3 ? a : b, { at: [x * (0.28 + i * 0.052), 1.445 + Math.sin(i * 1.3) * 0.065, -0.055 + Math.cos(i * 1.3) * 0.065], size: [0.035, 0.028, 0.028] }); for (let i = 0; i < 10; i++) l.c.piece(cone(0.024, 0.13, 4), 'spine_03', i % 2 ? a : b, { at: [Math.sin(i * 0.7 - 3) * 0.2, 1.55, -0.08 + Math.cos(i) * 0.03], turn: [-0.5, 0, (5 - i) * 0.18] }); },
  leaves: (l, a, b) => scatter(34, 17, [...ALL, 3, 4], (bone, at, k, o) => l.c.piece(octa(), bone, k > 0.6 ? b : a, { at, size: [0.05, 0.075, 0.014], turn: [o[2], o[0] * 2, k * 3] })),
  flowers: (l, a, b) => { for (let i = 0; i < 9; i++) { const t = i * 0.7 - 2.6; l.head1(ball(1, 0), i % 2 ? a : b, [Math.sin(t) * 0.105, 1.82 + Math.cos(i * 2) * 0.02, Math.cos(t) * 0.09 - 0.02], [0.026, 0.026, 0.026], [0, 0, 0], 0.3); } },
  moss: (l, a) => scatter(12, 41, TOP, (bone, at) => l.c.piece(rock(2), bone, a, { at: [at[0], at[1] + 0.03, at[2]], size: [0.07, 0.03, 0.07], vary: 0.2 })),
  mushrooms: (l, a, b) => scatter(9, 21, [3, 4, 0, 13, 3], (bone, at, k) => { l.c.piece(cyl(0.012, 0.014, 0.06, 5), bone, b, { at: [at[0], at[1] + 0.03, at[2]] }); l.c.piece(new THREE.SphereGeometry(1, 8, 4, 0, PI * 2, 0, PI / 2), bone, a, { at: [at[0], at[1] + 0.05, at[2]], size: [0.035 + k * 0.025, 0.035, 0.035 + k * 0.025], glow: 0.6 }); }),
  /** Corpo di cielo stellato: stelle e linee dorate sul corpo scuro. */
  stars: (l, a) => { scatter(30, 31, ALL, (bone, at) => l.c.piece(octa(), bone, 0xffffff, { at, size: [0.016, 0.016, 0.016], glow: 2 })); for (const [bone, at, w, r] of [['spine_03', [0.06, 1.4, 0.13], 0.2, 0.7], ['spine_03', [-0.06, 1.34, 0.13], 0.18, -0.5], ['spine_02', [0.02, 1.18, 0.12], 0.16, 0.9], ['upperarm_l', [0.38, 1.49, -0.05], 0.2, 0.1], ['upperarm_r', [-0.38, 1.49, -0.05], 0.2, -0.1], ['thigh_l', [0.12, 0.75, 0.09], 0.24, 1.4], ['thigh_r', [-0.12, 0.75, 0.09], 0.24, 1.7]] as [string, V3, number, number][]) l.c.piece(box(w, 0.012, 0.014), bone, a, { at, turn: [0, 0, r], glow: 1.4 }); },
  cracks: (l, a) => { for (const [bone, at, w, r] of [['spine_03', [0.05, 1.42, 0.13], 0.16, 0.9], ['spine_03', [0, 1.33, 0.132], 0.13, -0.6], ['spine_02', [0.03, 1.2, 0.12], 0.14, 1.2], ['Head', [0.05, 1.755, 0.108], 0.06, 1.1], ['Head', [0.055, 1.68, 0.105], 0.05, 0.4], ['upperarm_l', [0.36, 1.5, -0.05], 0.16, 0.3], ['upperarm_r', [-0.36, 1.5, -0.05], 0.16, -0.3], ['lowerarm_l', [0.6, 1.485, -0.06], 0.16, -0.2], ['lowerarm_r', [-0.6, 1.485, -0.06], 0.16, 0.2], ['thigh_l', [0.12, 0.78, 0.095], 0.2, 1.2], ['thigh_r', [-0.12, 0.76, 0.095], 0.2, 1.8]] as [string, V3, number, number][]) l.c.piece(box(w, 0.016, 0.014), bone, a, { at, turn: [0, 0, r], glow: 1.7 }); },
  runes: (l, a) => { for (const [x, y, r] of [[0, 1.42, 0], [-0.04, 1.34, 0.8], [0.04, 1.34, -0.8], [0, 1.26, 0]] as const) l.c.piece(box(0.07, 0.014, 0.014), 'spine_03', a, { at: [x, y, 0.158], turn: [0, 0, r], glow: 1.8 }); for (const [s, x] of SIDES) l.c.piece(ring(0.06, 0.009, 10), `lowerarm_${s}`, a, { at: [x * 0.58, 1.44, -0.06], turn: [0, PI / 2, 0], glow: 1.6 }); },
  mist: (l, a, b) => { for (let i = 0; i < 16; i++) { const t = i * 2.4; const y = noise(i + 3); const r = 0.3 - y * 0.12 + noise(i) * 0.08; l.c.piece(ball(1, 1), 'orbit', i % 3 ? a : b, { at: [Math.sin(t) * r, 0.05 + y * 0.42, Math.cos(t) * r], size: [0.12 - y * 0.05, 0.05 - y * 0.02, 0.1 - y * 0.04], glow: 0.3, soft: true }); } },
  smoke: (l, a, b) => { for (let i = 0; i < 18; i++) { const t = (i / 18) * PI * 2; const s = 0.045 + noise(i + 4) * 0.035; l.c.piece(ball(1, 1), 'spine_03', i % 2 ? a : b, { at: [Math.sin(t) * 0.23, 1.4 + noise(i) * 0.2, Math.cos(t) * 0.06 - 0.2], size: [s * 1.2, s, s], glow: 0.12, soft: true }); } },
  flames: (l, a, b) => { cap(l, a, 1.04); l.head1(ball(1, 1), b, [0.01, 1.87, -0.03], [0.085, 0.07, 0.09], [0, 0, 0], 0.5); for (let i = 0; i < 20; i++) { const t = i * 2.4; const up = 0.98 - i * 0.04; if (Math.cos(t) > 0.3 && up < 0.6) continue; const h = 0.07 + noise(i + 3) ** 2 * 0.24; tuft(l, i % 3 ? a : b, scalp(t, up), [Math.sin(t) * 0.55 + 0.55, 1, Math.cos(t) * 0.3 - 0.5], 0.04 + h * 0.06, h); } },
  ice: (l, a, b) => scatter(16, 7, TOP, (bone, at, k, o) => l.c.piece(cone(0.045, 0.17 + k * 0.12, 5), bone, k > 0.5 ? a : b, { at: [at[0], at[1] + 0.05, at[2]], turn: [o[2] * 0.8, 0, -o[0] * 0.9], glow: 0.35 })),
  crystals: (l, a, b) => scatter(14, 13, TOP, (bone, at, k, o) => l.c.piece(octa(), bone, k > 0.5 ? a : b, { at: [at[0], at[1] + 0.05, at[2]], size: [0.04, 0.12 + k * 0.07, 0.04], turn: [o[2] * 0.7, 0, -o[0] * 0.8], glow: 0.5 })),
  stones: (l, a, b) => scatter(20, 23, [...TOP, 7, 8, 7, 8], (bone, at, k) => l.c.piece(rock(k * 9), bone, k > 0.5 ? a : b, { at, size: [0.085, 0.07, 0.08], vary: 0.16 })),
  plates: (l, a, b) => scatter(18, 29, [3, 4, 0, 5, 6, 7, 8, 9, 10], (bone, at, k, o) => l.c.piece(box(0.13, 0.1, 0.04), bone, k > 0.5 ? a : b, { at, turn: [-o[1], Math.atan2(o[0], o[2]), k - 0.5], vary: 0.15 })),
  coral: (l, a, b) => scatter(16, 19, [3, 4, 3, 4, 7, 8, 13], (bone, at, k, o) => l.c.piece(cone(0.02, 0.2, 5), bone, k > 0.5 ? a : b, { at: [at[0], at[1] + 0.05, at[2]], turn: [o[2] * 0.7, 0, -o[0]], glow: 0.15 })),
  feathers: (l, a, b) => scatter(44, 37, ALL, (bone, at, k) => l.c.piece(ball(1, 0), bone, k > 0.6 ? b : a, { at, size: [0.055, 0.08, 0.03] })),
  // Ciuffi rivolti in basso, come pelo folto.
  fluff: (l, a, b) => scatter(84, 43, ALL, (bone, at, k, o) => l.c.piece(cone(0.05, 0.15 + k * 0.06, 4), bone, k > 0.7 ? b : a, { at, turn: aim(o[0], o[1] - 1.1, o[2]) })),
  drips: (l, a) => scatter(18, 47, [7, 8, 3, 4, 2, 0], (bone, at, k) => l.c.piece(cone(0.024, 0.14 + k * 0.1, 5), bone, a, { at: [at[0], at[1] - 0.06, at[2]], turn: [PI, 0, 0], glow: 0.2 })),
  bolts: (l, a) => scatter(26, 53, ALL, (bone, at) => l.c.piece(ball(1, 0), bone, a, { at, size: [0.018, 0.018, 0.018] })),
  cables: (l, a) => { for (let i = 0; i < 6; i++) l.c.piece(new THREE.TorusGeometry(0.1 + i * 0.012, 0.014, 5, 10, PI), 'spine_03', i % 2 ? a : shade(a, 0.6), { at: [(i - 2.5) * 0.03, 1.5, -0.09], turn: [0.4, i * 0.6, 0] }); },
  armr: (l, a, b) => { l.c.piece(ball(1, 1), 'clavicle_r', a, { at: [-0.24, 1.5, -0.05], size: [0.12, 0.1, 0.11], vary: 0.1, glow: 0.12 }); l.c.piece(cyl(0.075, 0.07, 0.24), 'upperarm_r', a, { at: [-0.38, 1.45, -0.055], turn: [0, 0, PI / 2], vary: 0.1, glow: 0.12 }); l.c.piece(cyl(0.07, 0.06, 0.24), 'lowerarm_r', b, { at: [-0.61, 1.44, -0.06], turn: [0, 0, PI / 2], vary: 0.1, glow: 0.12 }); l.c.piece(ball(1, 1), 'hand_r', a, { at: [-0.82, 1.425, -0.04], size: [0.09, 0.06, 0.08], glow: 0.12 }); },
  sleeves: (l, a) => { for (const [s, x] of SIDES) { l.c.piece(cyl(0.062, 0.055, 0.28), `lowerarm_${s}`, a, { at: [x * 0.6, 1.44, -0.06], turn: [0, 0, PI / 2], glow: 0.4 }); l.c.piece(ball(1, 1), `hand_${s}`, a, { at: [x * 0.81, 1.425, -0.04], size: [0.08, 0.05, 0.07], glow: 0.4 }); } },
  medusa: (l, a, b) => { for (let i = 0; i < 16; i++) l.c.piece(ball(1, 0), 'pelvis', i % 2 ? a : b, { at: [Math.sin(i * 0.8) * 0.2, 0.72 - (i % 4) * 0.14, Math.cos(i * 0.8) * 0.18], size: [0.03, 0.1, 0.03], glow: 0.5 }); },
  /** Doppio o sosia: sagoma trasparente alle spalle. */
  double: (l, a, _b, _t, words) => { for (const s of words[0] === 'two' ? [-1, 1] : [1]) { const put = (g: THREE.BufferGeometry, k: number, y: number, size: V3, glow: number) => l.c.piece(g, 'cape', shade(a, k), { at: [s * 0.36, y, -0.26], size, glow }); put(ball(1, 1), 1, 1.66, [0.08, 0.105, 0.085], 0.3); put(cyl(0.032, 0.04, 0.1), 0.95, 1.54, [1, 1, 1], 0.25); put(ball(1, 1), 0.88, 1.43, [0.165, 0.075, 0.08], 0.22); put(cyl(0.13, 0.085, 0.3, 10), 0.8, 1.28, [1, 1, 0.6], 0.18); put(cone(0.1, 0.5, 8).rotateX(PI), 0.65, 0.92, [1, 1, 0.6], 0.12); } },
  /** Pezzi che girano intorno all'eroe. */
  orbit: (l, a, b, _t, words) => {
    const shape = words[0] ?? 'stars';
    const [n, make, size, glow] = (
      {
        rocks: [8, () => rock(3), [0.075, 0.065, 0.07], 0], papers: [8, () => box(0.13, 0.17, 0.006), [1, 1, 1], 0.15], shards: [7, () => octa(), [0.06, 0.13, 0.02], 0.5], bolts: [10, () => cyl(0.022, 0.022, 0.05, 6), [1, 1, 1], 0],
        drones: [9, () => octa(), [0.045, 0.025, 0.045], 0.5], embers: [12, () => octa(), [0.028, 0.045, 0.028], 1.6], snow: [14, () => octa(), [0.028, 0.028, 0.028], 0.9], bubbles: [9, () => ball(1, 1), [0.05, 0.05, 0.05], 0.5],
        stars: [10, () => octa(), [0.032, 0.05, 0.032], 1.8], cubes: [9, () => box(0.07, 0.07, 0.07), [1, 1, 1], 0.2], water: [16, () => ball(1, 1), [0.055, 0.04, 0.07], 0.5], wind: [14, () => ball(1, 0), [0.12, 0.012, 0.02], 0.7],
        bees: [18, () => ball(1, 0), [0.03, 0.02, 0.02], 0.1], ghosts: [4, () => ball(1, 1), [0.09, 0.12, 0.08], 0.8], clubs: [6, () => cone(0.04, 0.2, 6), [1, 1, 1], 0], sand: [20, () => octa(), [0.03, 0.02, 0.03], 0.5], leaves: [10, () => octa(), [0.05, 0.07, 0.012], 0.1], fire: [4, () => cone(0.07, 0.18, 6), [1, 1, 1], 1.4],
      } as Record<string, [number, () => THREE.BufferGeometry, V3, number]>
    )[shape] ?? [];
    if (!n || !make || !size) throw new Error(`Orbita sconosciuta: ${shape}`);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * PI * 2;
      const r = 0.46 + noise(i) * 0.14;
      l.c.piece(make(), 'orbit', i % 2 ? a : b, { at: [Math.sin(t) * r, 0.88 + noise(i + 7) * 0.62, Math.cos(t) * r], size, turn: [noise(i + 1) * 3, t, shape === 'wind' ? 0 : noise(i + 2) * 3], glow });
    }
  },
};

// --- Corpi interi ------------------------------------------------------------------------------------------------------

const BODIES: Record<string, (l: Look, a: number, b: number, t: number) => void> = {
  /** Fatto solo di massi. */
  golem(l, a, b, t) {
    let seed = 30;
    const block = (bone: string, at: V3, size: V3) => l.c.piece(rock(++seed), bone, [a, b, a, t][seed % 4], { at, size, vary: 0.15 });
    block('spine_03', [0, 1.4, -0.01], [0.34, 0.24, 0.24]); block('spine_02', [0, 1.16, 0.01], [0.24, 0.16, 0.18]); block('pelvis', [0, 0.96, -0.02], [0.23, 0.14, 0.18]);
    for (const [s, x] of SIDES) { block(`clavicle_${s}`, [x * 0.3, 1.52, -0.04], [0.19, 0.17, 0.19]); block(`upperarm_${s}`, [x * 0.42, 1.44, -0.06], [0.14, 0.12, 0.13]); block(`lowerarm_${s}`, [x * 0.6, 1.44, -0.07], [0.18, 0.15, 0.16]); block(`hand_${s}`, [x * 0.83, 1.43, -0.05], [0.15, 0.13, 0.15]); block(`thigh_${s}`, [x * 0.13, 0.74, 0], [0.13, 0.21, 0.14]); block(`calf_${s}`, [x * 0.12, 0.33, 0], [0.13, 0.22, 0.14]); block(`foot_${s}`, [x * 0.12, 0.07, 0.05], [0.13, 0.08, 0.2]); }
  },
  /** Macchina di piastre squadrate con giunture scure. */
  robot(l, a, b, t) {
    const part = (g: THREE.BufferGeometry, bone: string, color: number, at: V3, turn: V3 = [0, 0, 0]) => l.c.piece(g, bone, color, { at, turn, vary: 0.12 });
    part(box(0.46, 0.34, 0.3), 'spine_03', a, [0, 1.38, 0]); part(box(0.3, 0.12, 0.05), 'spine_03', b, [0, 1.38, 0.16]); part(cyl(0.1, 0.12, 0.16), 'spine_02', b, [0, 1.15, 0]); part(box(0.32, 0.16, 0.24), 'pelvis', a, [0, 0.98, 0]);
    l.c.piece(ball(1, 1), 'spine_03', t, { at: [0, 1.38, 0.19], size: [0.045, 0.045, 0.02], glow: 1.6 }); part(cyl(0.05, 0.06, 0.1), 'neck_01', b, [0, 1.58, 0]);
    for (const [s, x] of SIDES) {
      part(box(0.2, 0.18, 0.24), `clavicle_${s}`, b, [x * 0.31, 1.5, -0.03]); part(cyl(0.05, 0.05, 0.2), `upperarm_${s}`, a, [x * 0.43, 1.45, -0.055], [0, 0, PI / 2]); part(box(0.26, 0.14, 0.15), `lowerarm_${s}`, a, [x * 0.62, 1.44, -0.065]); part(box(0.14, 0.13, 0.14), `hand_${s}`, b, [x * 0.83, 1.43, -0.045]);
      part(cyl(0.065, 0.06, 0.34), `thigh_${s}`, b, [x * 0.12, 0.74, 0]); part(box(0.16, 0.36, 0.18), `calf_${s}`, a, [x * 0.12, 0.34, 0]); part(box(0.17, 0.1, 0.3), `foot_${s}`, b, [x * 0.12, 0.06, 0.05]);
    }
  },
  /** Corpo grande e tondo con arti corti: oggetti vivi e creature di stoffa. */
  blob(l, a, b, t) {
    for (let i = 0; i < 10; i++) l.c.piece(new THREE.SphereGeometry(1, 3, 10, (i / 10) * PI * 2, PI / 5), 'spine_02', i % 2 ? a : b, { at: [0, 1.18, 0], size: [0.36, 0.42, 0.3] });
    for (const [s, x] of SIDES) { l.c.piece(cyl(0.05, 0.065, 0.3), `upperarm_${s}`, t, { at: [x * 0.4, 1.45, -0.05], turn: [0, 0, PI / 2] }); l.c.piece(cyl(0.05, 0.05, 0.26), `lowerarm_${s}`, t, { at: [x * 0.62, 1.44, -0.06], turn: [0, 0, PI / 2] }); l.c.piece(ball(1, 1), `hand_${s}`, a, { at: [x * 0.82, 1.43, -0.05], size: [0.11, 0.1, 0.11] }); l.c.piece(cyl(0.085, 0.07, 0.4), `thigh_${s}`, t, { at: [x * 0.13, 0.72, 0] }); l.c.piece(cyl(0.07, 0.085, 0.4), `calf_${s}`, t, { at: [x * 0.13, 0.32, 0] }); l.c.piece(ball(1, 1), `foot_${s}`, a, { at: [x * 0.13, 0.07, 0.05], size: [0.11, 0.07, 0.17] }); }
  },
  /** Rami e tronco: corpo di legno con giunture spesse. */
  trunk(l, a, b, t) {
    const log = (bone: string, r1: number, r2: number, h: number, at: V3, turn: V3 = [0, 0, 0]) => l.c.piece(cyl(r1, r2, h, 7), bone, at[0] > 0 ? a : b, { at, turn, vary: 0.2 });
    log('spine_03', 0.22, 0.16, 0.36, [0, 1.38, 0]); log('spine_02', 0.16, 0.15, 0.2, [0.001, 1.14, 0]); log('pelvis', 0.15, 0.2, 0.18, [0, 0.96, 0]);
    for (const [s, x] of SIDES) { log(`upperarm_${s}`, 0.075, 0.085, 0.32, [x * 0.37, 1.45, -0.05], [0, 0, PI / 2]); log(`lowerarm_${s}`, 0.06, 0.09, 0.3, [x * 0.62, 1.44, -0.06], [0, 0, -x * (PI / 2)]); for (let i = 0; i < 4; i++) l.c.piece(cone(0.022, 0.2, 5), `hand_${s}`, t, { at: [x * 0.88, 1.42, -0.09 + i * 0.035], turn: [(i - 1.5) * 0.25, 0, -x * (PI / 2)] }); log(`thigh_${s}`, 0.1, 0.08, 0.42, [x * 0.12, 0.72, 0]); log(`calf_${s}`, 0.08, 0.11, 0.44, [x * 0.12, 0.3, 0]); for (let i = 0; i < 4; i++) l.c.piece(cone(0.035, 0.24, 5), `foot_${s}`, t, { at: [x * 0.12 + (i - 1.5) * 0.05, 0.05, 0.1], turn: [PI / 2, 0, -(i - 1.5) * 0.35] }); }
  },
  /** Nuvola di pezzetti: sciami e creature senza superficie. */
  swarm(l, a, b, t) {
    for (let i = 0; i < 380; i++) {
      const [bone, p, r] = SPOTS[i % SPOTS.length];
      const [u, v, w] = [noise(i) - 0.5, noise(i + 300) - 0.5, noise(i + 600) - 0.5];
      const k = bone === 'Head' ? 2.2 : 2.9;
      l.c.piece(octa(), bone, [a, b, a, b, t][i % 5], { at: [p[0] + u * r * k, p[1] + v * r * (bone.startsWith('thigh') || bone.startsWith('calf') ? 5 : k), p[2] + w * r * k], size: [0.05, 0.026, 0.034], turn: [u * 6, v * 6, w * 6] });
    }
  },
};

/** Parte bassa di spettri ed esseri di fumo: una scia al posto delle gambe. */
function wisp(l: Look, a: number, b: number) {
  for (let i = 0; i < 8; i++) l.c.piece(ball(1, 1), i < 3 ? 'pelvis' : 'tail', i % 2 ? b : a, { at: [Math.sin(i * 0.9) * 0.05 * i * 0.4, 0.95 - i * 0.1, -0.01 - i * i * 0.008], size: [0.19 - i * 0.019, 0.12, 0.16 - i * 0.016], glow: 0.25 + l.glow });
}

// --- Dalla riga alla superficie ----------------------------------------------------------------------------------------

export type LookInfo = { scale: number; rim: number; alpha: number; blade: boolean };

/** Parole che non aggiungono pezzi ma cambiano il corpo; le legge `dress` prima di tutto il resto. */
const SETTINGS = new Set(['m', 'f', 'x', 's', 'iris', 'half', 'glow', 'alpha', 'nohead', 'wisp', 'fx', 'smile', 'grim']);
const WEAPONS = new Set(['sword', 'saber', 'staff', 'hammer', 'wrench', 'pick', 'scythe', 'shovel', 'pole']);

type Token = { word: string; args: string[] };
export const tokensOf = (line: string): Token[] => line.trim().split(/\s+/).map((t) => ({ word: t.split(':')[0], args: t.split(':')[1]?.split(',') ?? [] }));

/** Parola sconosciuta o colore scritto male: messaggio d'errore, altrimenti null. Usato dal test sul catalogo. */
export function lookError(line: string): string | null {
  for (const { word, args } of tokensOf(line)) {
    const known = SETTINGS.has(word) || word in OUTFITS || word in PARTS || word in BODIES || word === 'head';
    if (!known) return `parola sconosciuta «${word}»`;
    if (word === 'head' && !(args[0] in HEADS)) return `testa sconosciuta «${args[0]}»`;
    const plain = ['m', 'f', 'x', 'glow', 'alpha'].includes(word) ? [] : word === 'head' ? args.slice(1) : ['orbit', 'wings', 'tail', 'ears', 'double'].includes(word) ? args.filter((a, i) => i > 0 || /^[0-9a-f]{3}$/.test(a)) : args;
    const bad = plain.find((a) => !/^[0-9a-f]{3}$/.test(a));
    if (bad) return `colore non valido «${bad}» in «${word}»`;
  }
  return null;
}

export function lookInfo(line: string): LookInfo {
  const tokens = tokensOf(line);
  const get = (w: string) => tokens.find((t) => t.word === w)?.args[0];
  const size = Number(tokens[0].args[0] ?? 1);
  return { scale: 1.06 * size, rim: colorOf(get('fx') ?? 'a8f'), alpha: Number(get('alpha') ?? 1), blade: tokens.some((t) => WEAPONS.has(t.word)) };
}

/** Costruisce sulla superficie `c` l'eroe descritto da `line`. */
export function dress(c: Costume, bodies: Bodies, line: string) {
  const l = new Look(c);
  const tokens = tokensOf(line);
  const colors = (args: string[]) => args.filter((a) => /^[0-9a-f]{3}$/.test(a)).map(colorOf);
  const [first, ...rest] = tokens;
  l.sex = first.word as Look['sex'];
  l.size = Number(first.args[0] ?? 1);
  let hands: (() => void)[] = [];
  // Primo giro: pelle e corpo, che servono agli altri pezzi.
  for (const { word, args } of rest) {
    const [a, b] = colors(args);
    if (word === 's') l.skin = a;
    else if (word === 'iris') l.iris = a;
    else if (word === 'glow') l.glow = Number(args[0]);
    else if (word === 'half') l.half = { color: a, glow: b === undefined ? 0 : 0.8 };
    else if (word === 'head' || word === 'nohead') l.head = false;
    else if (word === 'wisp') l.legs = false;
    else if (word === 'smile' || word === 'grim') l.mood = word;
    if (['short', 'long', 'bob', 'curls', 'bun', 'buzz', 'slick', 'pony', 'braid', 'braids', 'locs', 'wild', 'spikes', 'topknot', 'tails', 'blown', 'tonsure', 'mohawk', 'swept', 'afro'].includes(word)) l.brow = shade(a, 0.75);
  }
  l.colors = l.paint(0x4a4a5a, 0x33333f);
  for (const { word, args } of rest) {
    if (!(word in OUTFITS)) continue;
    const [a, b, t] = colors(args);
    const more = OUTFITS[word](l, a, b ?? shade(a, 0.7), t);
    c.made = surfaceOf(word);
    const { made } = c;
    hands.push(() => { c.made = made; more(); });
  }
  const whole = rest.find((t) => t.word in BODIES);
  if (l.sex !== 'x') {
    if (!l.head) l.skip.add(PART.head);
    if (!l.legs) for (const p of [PART.thigh, PART.shin, PART.foot]) l.skip.add(p);
    // Nude sono le parti rimaste del colore della pelle.
    const bare = (Object.keys(PART) as (keyof typeof PART)[]).filter((k) => l.colors[k] === l.skin);
    c.body(bodies[l.sex], l.colors, { skip: l.skip, half: l.half, glow: l.glow, bare });
    if (l.head) face(c, l.sex, l.brow, l.iris, 0, l.mood);
  }
  if (whole) {
    const [a, b, t] = colors(whole.args);
    c.made = surfaceOf(whole.word);
    BODIES[whole.word](l, a, b ?? a, t ?? b ?? a);
    hands = [];
  }
  for (const h of hands) h();
  for (const { word, args } of rest) {
    const list = colors(args);
    c.made = surfaceOf(word, args[0]);
    const [a, b, t] = [list[0], list[1] ?? list[0], list[2] ?? list[1] ?? list[0]];
    if (word === 'wisp') wisp(l, a, b);
    else if (word === 'head') HEADS[args[0]](l, a, b, t);
    else if (word in PARTS) PARTS[word](l, a, b, t, args.filter((x) => !/^[0-9a-f]{3}$/.test(x)));
  }
  c.of('plain');
}
