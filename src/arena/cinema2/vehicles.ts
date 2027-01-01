/** Automobili e camion fermi (D-108): carrozzerie curve, vetri, ruote con il battistrada, fari che possono restare accesi. */
import * as THREE from 'three';
import { chance } from '../scene-kit';
import type { Signs } from './glow';
import { cyl, lathe, loft, pipe, plate, rod, slab, taper, type P3 } from './shapes';
import type { Workshop } from './workshop';

const { PI, sin, cos } = Math;
const DARK = 0x14161a;
type Section = [x: number, w: number, y0: number, y1: number, p?: number];

/** Ruota con l'asse lungo z: `side` dice da che parte sta il cerchio. */
export function wheel(w: Workshop, at: P3, r: number, wide: number, side: number, { rim = 0xc8ccd2, dual = false } = {}) {
  w.within({ at, turn: side > 0 ? 0 : PI }, () => {
    const d = wide / 2;
    w.add(lathe([[r * 0.5, -d], [r * 0.9, -d], [r, -d * 0.7], [r, d * 0.7], [r * 0.9, d], [r * 0.64, d * 0.94]], 26).rotateX(PI / 2), 'gomma');
    for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; w.add(slab(r * 0.11, r * 0.05, wide * 0.94, 0.004), 'gomma', { at: [cos(a) * r, sin(a) * r, 0], tilt: [0, 0, a + PI / 2], tiny: true }); }
    w.add(lathe([[0.001, d * (dual ? 0.1 : 0.5)], [r * 0.22, d * (dual ? 0.12 : 0.56)], [r * 0.3, d * 0.3], [r * 0.56, d * 0.42], [r * 0.64, d * 0.92], [r * 0.66, d * 0.5]], 24).rotateX(PI / 2), 'acciaio', { tint: rim, metal: 0.35 });
    for (let i = 0; i < 5; i++) { const a = i * 1.257; w.add(slab(r * 0.34, r * 0.13, 0.03, 0.01), 'acciaio', { at: [cos(a) * r * 0.42, sin(a) * r * 0.42, d * 0.62], tilt: [0, 0, a], tint: rim, metal: 0.35, tiny: true }); }
  });
}

/** Passaruota: bordo ad arco e vano scuro dietro la ruota. */
function arch(w: Workshop, x: number, y: number, z: number, r: number, side: number, tint: number) {
  const bow = (k: number, n = 14): [number, number][] => Array.from({ length: n }, (_, i): [number, number] => [cos((i / (n - 1)) * PI) * k, sin((i / (n - 1)) * PI) * k]);
  w.add(cyl(r * 1.16, r * 1.16, 0.05, 24).rotateX(PI / 2), 'gomma', { at: [x, y, z * side], tint: 0x08090b });
  w.add(plate([...bow(r * 1.24), ...bow(r * 1.13).reverse()], 0.05, 0.012), 'verniciato', { at: [x, y, (z + 0.02) * side], tint });
}

export type CarLook = {
  tint: number;
  style?: 'berlina' | 'furgoncino' | 'pickup';
  /** Fari e fanali accesi. */
  lit?: boolean;
  /** Sportello lasciato aperto, sul lato `+z`. */
  open?: boolean;
  /** Tetto di taxi, o lampeggianti: `signs` deve avere il disegno `lampeggiante`. */
  top?: 'taxi' | 'polizia';
};
const BODY: Record<NonNullable<CarLook['style']>, { body: Section[]; glass: Section[]; roof: Section[]; posts: [number, number, number, number, number, number][] }> = {
  // `posts`: montanti, dal basso (x, y, mezza larghezza) all'alto.
  berlina: {
    body: [[-2.1, 0.66, 0.44, 0.76], [-2.05, 0.82, 0.34, 0.85], [-1.8, 0.9, 0.27, 0.91], [-1.2, 0.93, 0.23, 0.92], [0, 0.94, 0.21, 0.88], [0.95, 0.93, 0.23, 0.87], [1.5, 0.9, 0.26, 0.82], [1.9, 0.83, 0.32, 0.73], [2.08, 0.68, 0.4, 0.64]],
    glass: [[-1.75, 0.58, 0.8, 0.9, 5], [-1.35, 0.72, 0.8, 1.13, 5], [-0.95, 0.74, 0.8, 1.26, 5], [-0.2, 0.75, 0.8, 1.28, 5], [0.28, 0.73, 0.8, 1.23, 5], [0.65, 0.7, 0.8, 1.04, 5], [1.05, 0.6, 0.78, 0.87, 5]],
    roof: [[-1.12, 0.6, 1.2, 1.245], [-0.95, 0.67, 1.21, 1.285], [-0.2, 0.69, 1.22, 1.3], [0.22, 0.66, 1.2, 1.26], [0.34, 0.58, 1.19, 1.215]],
    posts: [[1.0, 0.86, 0.72, 0.3, 1.22, 0.65], [-0.3, 0.86, 0.78, -0.34, 1.25, 0.69], [-1.72, 0.9, 0.68, -1.08, 1.22, 0.64]],
  },
  furgoncino: {
    body: [[-2.1, 0.78, 0.42, 0.86], [-2.05, 0.88, 0.34, 0.92], [-1.6, 0.93, 0.27, 0.95], [0, 0.95, 0.23, 0.92], [1.0, 0.94, 0.25, 0.9], [1.6, 0.91, 0.28, 0.86], [1.95, 0.84, 0.34, 0.78], [2.1, 0.7, 0.42, 0.68]],
    glass: [[-2.02, 0.74, 0.84, 0.98, 6], [-1.9, 0.78, 0.84, 1.24, 6], [-0.5, 0.79, 0.84, 1.26, 6], [0.36, 0.77, 0.82, 1.23, 6], [0.72, 0.73, 0.82, 1.06, 6], [1.12, 0.64, 0.8, 0.9, 6]],
    roof: [[-1.98, 0.68, 1.19, 1.25], [-1.8, 0.73, 1.2, 1.29], [-0.4, 0.74, 1.21, 1.3], [0.3, 0.71, 1.19, 1.26], [0.42, 0.62, 1.18, 1.21]],
    posts: [[1.06, 0.88, 0.75, 0.38, 1.22, 0.7], [-0.25, 0.9, 0.81, -0.28, 1.25, 0.74], [-1.1, 0.92, 0.82, -1.1, 1.25, 0.74], [-2.0, 0.92, 0.8, -1.92, 1.22, 0.72]],
  },
  pickup: {
    body: [[0.1, 0.9, 0.3, 0.9, 5], [0.12, 0.94, 0.27, 0.94, 5], [1.2, 0.94, 0.27, 0.94, 5], [1.75, 0.92, 0.3, 0.9, 5], [2.0, 0.86, 0.36, 0.83, 5], [2.1, 0.74, 0.42, 0.74, 5]],
    glass: [[-0.62, 0.74, 0.84, 1.18, 6], [-0.5, 0.78, 0.84, 1.26, 6], [0.3, 0.77, 0.84, 1.24, 6], [0.66, 0.73, 0.84, 1.08, 6], [0.95, 0.66, 0.82, 0.94, 6]],
    roof: [[-0.66, 0.7, 1.2, 1.27], [-0.5, 0.73, 1.21, 1.3], [0.24, 0.71, 1.2, 1.27], [0.38, 0.62, 1.18, 1.22]],
    posts: [[0.92, 0.92, 0.76, 0.34, 1.22, 0.7], [-0.58, 0.9, 0.8, -0.58, 1.26, 0.74]],
  },
};

/** Automobile lunga 4,2 metri, con il muso verso +x, costruita intorno a (0, 0, 0). */
export function car(w: Workshop, signs: Signs | null, look: CarLook) {
  const { tint, style = 'berlina', lit = false } = look;
  const shape = BODY[style];
  const coat = { tint, rough: 0.55 };
  const r = style === 'berlina' ? 0.31 : 0.35;
  const [front, rear] = [1.32, -1.3];
  w.add(loft(shape.body, 28), 'verniciato', coat);
  if (style === 'pickup') {
    // Cassone: fondo, tre sponde, longheroni.
    w.box('lamiera', [2.1, 0.3, 1.6], [-0.95, 0.46, 0], { tint: DARK });
    w.box('verniciato', [0.72, 0.64, 1.86], [-0.28, 0.6, 0], { ...coat, bevel: 0.05 });
    for (const s of [-1, 1]) w.box('verniciato', [1.5, 0.5, 0.1], [-1.36, 0.68, s * 0.88], { ...coat, bevel: 0.03 });
    w.box('verniciato', [0.09, 0.48, 1.8], [-2.07, 0.68, 0], { ...coat, bevel: 0.03 });
    w.box('mandorlata', [1.4, 0.03, 1.66], [-1.36, 0.62, 0]);
    w.add(loft([[-2, 0.5, 0.6, 0.7], [-1.8, 0.78, 0.6, 0.92], [-1.1, 0.8, 0.6, 0.98], [-0.8, 0.7, 0.6, 0.86], [-0.68, 0.5, 0.6, 0.7]], 18), 'neve');
  }
  w.add(loft(shape.glass, 24), 'vetro', { tint: 0x22303c });
  w.add(loft(shape.roof, 20), 'verniciato', coat);
  for (const s of [-1, 1]) {
    for (const [x0, y0, z0, x1, y1, z1] of shape.posts) w.add(taper([[x0, y0, s * z0], [(x0 + x1) / 2, (y0 + y1) / 2 + 0.03, s * ((z0 + z1) / 2 + 0.02)], [x1, y1, s * z1]], () => 0.034, 6, 6), 'verniciato', coat);
    for (const x of [front, rear]) { arch(w, x, r + 0.03, 0.9, r, s, tint); wheel(w, [x, r, s * 0.84], r, 0.22, s); }
    // Sottoporta, fessure degli sportelli, maniglie, specchietto.
    w.box('gomma', [1.7, 0.09, 0.06], [0, 0.25, s * 0.9]);
    if (style !== 'pickup' || s) for (const x of style === 'pickup' ? [0.86, -0.62] : [0.86, -0.3, -1.02]) w.box('gomma', [0.012, 0.5, 0.01], [x, 0.58, s * 0.94], { bevel: 0, tiny: true });
    for (const x of style === 'pickup' ? [-0.4] : [-0.14, -0.86]) w.box('acciaio', [0.16, 0.025, 0.03], [x, 0.76, s * 0.95], { tiny: true });
    w.add(rod([0.7, 0.9, s * 0.78], [0.74, 0.94, s * 0.94], 0.02, 0.02, 6), 'gomma');
    w.add(loft([[0.66, 0.05, 0.9, 1.0], [0.72, 0.09, 0.88, 1.03], [0.8, 0.05, 0.9, 1.0]], 12), 'verniciato', { at: [0, 0, s * 1.0], ...coat });
    // Fari e fanali.
    w.add(loft([[1.84, 0.12, 0.55, 0.68], [1.98, 0.13, 0.54, 0.69], [2.06, 0.09, 0.56, 0.67]], 14), 'vetro', { at: [0, 0, s * 0.62], tint: 0xa8b4c0 });
    w.add(cyl(0.055, 0.055, 0.03, 14).rotateZ(PI / 2), 'energia', { at: [2.055, 0.615, s * 0.62], tint: 0xfff0d0, glow: lit ? 9 : 0.3 });
    w.box('energia', [0.05, 0.12, 0.3], [-2.06, 0.7, s * 0.62], { tint: 0xff2418, glow: lit ? 4 : 0.25, bevel: 0.01 });
    w.box('energia', [0.05, 0.05, 0.16], [1.99, 0.45, s * 0.68], { tint: 0xffa030, glow: lit ? 2 : 0.2, bevel: 0.01 });
  }
  // Griglia, paraurti, targhe, tergicristalli, cofano.
  w.box('gomma', [0.04, 0.13, 0.84], [2.075, 0.57, 0], { tint: DARK });
  for (let i = 0; i < 3; i++) w.box('acciaio', [0.03, 0.014, 0.8], [2.1, 0.53 + i * 0.04, 0], { tiny: true });
  w.add(loft([[1.9, 0.86, 0.26, 0.42, 6], [2.1, 0.78, 0.26, 0.42, 6], [2.15, 0.66, 0.29, 0.4, 6]], 16), 'plastica', { tint: style === 'pickup' ? 0xa8b0b8 : 0x24272c });
  w.add(loft([[-2.16, 0.68, 0.3, 0.44, 6], [-2.1, 0.8, 0.27, 0.46, 6], [-1.9, 0.86, 0.27, 0.46, 6]], 16), 'plastica', { tint: 0x24272c });
  for (const x of [-2.17, 2.16]) w.box('verniciato', [0.02, 0.1, 0.42], [x, 0.37, 0], { tint: 0xf0f0e8, bevel: 0 });
  for (const s of [-1, 1]) w.add(rod([1.02, 0.9, s * 0.36 + 0.14], [0.74, 1.04, s * 0.36 - 0.18], 0.01, 0.007, 4), 'gomma', { tiny: true });
  w.add(pipe([[-1.9, 0.2, 0.5], [-2.16, 0.19, 0.5], [-2.24, 0.18, 0.5]], 0.03, 7), 'metallo');
  if (look.open) w.within({ at: [0.84, 0, 0.93], turn: -1.05 }, () => {
    w.add(slab(1.1, 0.56, 0.07, 0.03), 'verniciato', { at: [-0.55, 0.58, 0], ...coat });
    w.box('gomma', [0.9, 0.34, 0.03], [-0.55, 0.56, -0.045], { tint: 0x3a3028 });
    w.add(plate([[-1.06, 0], [-0.06, 0], [-0.52, 0.36], [-1.04, 0.38]], 0.02, 0.005), 'vetro', { at: [0, 0.86, 0], tint: 0x3a4a58 });
  });
  if (look.top === 'taxi') w.box('energia', [0.2, 0.13, 0.56], [-0.3, 1.36, 0], { tint: 0xffd060, glow: lit ? 2.4 : 0.4, bevel: 0.03 });
  if (look.top === 'polizia') {
    w.box('plastica', [0.24, 0.06, 1.1], [-0.3, 1.33, 0], { tint: DARK });
    for (const s of [-1, 1]) {
      w.box('energia', [0.2, 0.1, 0.44], [-0.3, 1.39, s * 0.3], { tint: s > 0 ? 0x2a6aff : 0xff2a30, glow: 1.2, bevel: 0.03 });
      signs?.put('lampeggiante', { at: [-0.3, 1.42, s * 0.3], w: 1.5, h: 1.5, power: 2.4, flicker: s > 0 ? 7 : 8, tint: s > 0 ? 0x3a7aff : 0xff3038 });
    }
    w.box('verniciato', [1.5, 0.2, 0.02], [-0.1, 0.56, 0.95], { tint: 0x1a4ab8 });
    w.box('verniciato', [1.5, 0.2, 0.02], [-0.1, 0.56, -0.95], { tint: 0x1a4ab8 });
  }
}

/** Camion lungo 6 metri, alto 2,4, con il muso verso +x: `gelati` (cassone chiuso) o `sale` (tramoggia e lama da neve). */
export function lorry(w: Workshop, signs: Signs | null, { kind = 'gelati' as 'gelati' | 'sale', tint = 0xe8ecf0, trim = 0x2a6ab0, lit = true } = {}) {
  const r = 0.46;
  const coat = { tint: kind === 'sale' ? 0xff8a1c : tint, rough: 0.6 };
  // Telaio, serbatoio, parafanghi.
  for (const s of [-1, 1]) w.box('metallo', [5.6, 0.18, 0.12], [-0.1, 0.62, s * 0.42], { tint: 0x8a9098 });
  w.add(cyl(0.24, 0.24, 0.9, 18).rotateZ(PI / 2), 'acciaio', { at: [0.5, 0.52, 0.82] });
  for (const x of [2.1, -1.7]) for (const s of [-1, 1]) wheel(w, [x, r, s * 0.9], r, x > 0 ? 0.28 : 0.4, s, { dual: x < 0, rim: 0xe0e4e8 });
  for (const s of [-1, 1]) { w.add(plate([[-0.62, 0], [0.62, 0], [0.56, 0.2], [0.3, 0.34], [-0.3, 0.34], [-0.56, 0.2]], 0.44, 0.02), 'gomma', { at: [-1.7, 0.82, s * 0.86], tint: DARK }); arch(w, 2.1, r + 0.02, 1.03, r, s, coat.tint); }
  // Cabina: muso corto, parabrezza grande, visiera.
  w.add(loft([[1.28, 1.02, 0.5, 2.02, 7], [1.34, 1.06, 0.48, 2.1, 7], [2.3, 1.06, 0.46, 2.06, 7], [2.72, 1.04, 0.46, 1.42, 7], [2.9, 1.0, 0.48, 1.3, 7], [2.98, 0.92, 0.52, 1.2, 7]], 28), 'verniciato', coat);
  w.add(loft([[1.62, 1.075, 1.36, 1.9, 9], [2.28, 1.07, 1.36, 1.92, 9], [2.66, 0.98, 1.36, 1.44, 9]], 24), 'vetro', { tint: 0x22303c });
  w.add(taper([[2.72, 1.36, 0.92], [2.36, 1.98, 0.94]], () => 0.045, 6, 4), 'verniciato', coat);
  w.add(taper([[2.72, 1.36, -0.92], [2.36, 1.98, -0.94]], () => 0.045, 6, 4), 'verniciato', coat);
  w.box('verniciato', [0.3, 0.06, 1.9], [2.44, 2.05, 0], { ...coat, bevel: 0.02 });
  for (let i = -2; i < 3; i++) w.box('energia', [0.05, 0.05, 0.12], [2.42, 2.12, i * 0.36], { tint: 0xffa030, glow: lit ? 4 : 0.3, bevel: 0.01 });
  w.box('gomma', [0.05, 0.34, 1.3], [2.985, 0.94, 0], { tint: DARK });
  for (let i = 0; i < 5; i++) w.box('acciaio', [0.03, 0.02, 1.24], [3.01, 0.82 + i * 0.06, 0], { tiny: true });
  w.add(loft([[2.8, 1.08, 0.36, 0.62, 7], [3.02, 1.04, 0.36, 0.62, 7], [3.08, 0.94, 0.4, 0.58, 7]], 18), 'plastica', { tint: 0x30343a });
  for (const s of [-1, 1]) {
    w.add(cyl(0.12, 0.12, 0.04, 18).rotateZ(PI / 2), 'acciaio', { at: [3.0, 0.78, s * 0.8] });
    w.add(cyl(0.095, 0.095, 0.03, 18).rotateZ(PI / 2), 'energia', { at: [3.02, 0.78, s * 0.8], tint: 0xfff0d0, glow: lit ? 9 : 0.3 });
    w.add(pipe([[2.5, 1.5, s * 1.05], [2.62, 1.55, s * 1.24], [2.62, 1.86, s * 1.25]], 0.018, 6), 'gomma');
    w.box('gomma', [0.08, 0.36, 0.2], [2.62, 1.72, s * 1.25], { bevel: 0.02 });
    w.box('gomma', [0.012, 0.9, 0.01], [1.56, 1, s * 1.065], { bevel: 0 });
    w.box('acciaio', [0.18, 0.03, 0.03], [1.74, 1.22, s * 1.07], { tiny: true });
    w.box('mandorlata', [0.5, 0.05, 0.2], [1.72, 0.5, s * 1.0]);
    w.box('energia', [0.04, 0.16, 0.16], [-3.01, 0.72, s * 0.86], { tint: 0xff2418, glow: lit ? 4 : 0.25, bevel: 0.01 });
  }
  if (kind === 'gelati') {
    w.box('verniciato', [4.2, 1.62, 2.16], [-0.9, 1.58, 0], { tint, bevel: 0.03 });
    for (const s of [-1, 1]) {
      w.add(slab(4.0, 1.4, 0.02, 0.005), 'ondulata', { at: [-0.9, 1.58, s * 1.085], tint, uv: [3, 1] });
      w.box('verniciato', [4.24, 0.12, 0.04], [-0.9, 0.84, s * 1.09], { tint: trim });
      w.box('verniciato', [4.24, 0.07, 0.04], [-0.9, 2.34, s * 1.09], { tint: trim });
      for (let i = 0; i < 6; i++) w.box('energia', [0.14, 0.04, 0.02], [-2.8 + i * 0.76, 0.76, s * 1.1], { tint: i % 2 ? 0xff5030 : 0xffffff, glow: 0.5, bevel: 0, tiny: true });
    }
    for (const x of [-2.98, 1.18]) for (const s of [-1, 1]) w.box('acciaio', [0.07, 1.64, 0.07], [x, 1.58, s * 1.06]);
    // Gruppo frigorifero, porte posteriori con i maniglioni.
    w.box('lamiera', [0.34, 0.5, 1.3], [1.36, 2.06, 0], { tint: 0xc8d0d8 });
    for (const s of [-1, 1]) for (const k of [0.3, 0.72]) w.add(rod([-3.03, 0.86, s * k], [-3.03, 2.3, s * k], 0.018, 0.018, 6), 'acciaio');
    w.box('gomma', [0.02, 1.5, 0.02], [-3.01, 1.58, 0], { bevel: 0 });
    signs?.put('gelati', { at: [-0.9, 1.6, 1.105], w: 3.4, h: 1.2, power: 0.75 });
  } else {
    // Tramoggia del sale, nastro, girandola arancione e lama davanti.
    w.add(plate([[-1.9, 1.0], [1.9, 1.0], [1.9, 0.2], [1.2, -0.6], [-1.2, -0.6], [-1.9, 0.2]], 2.0, 0.03), 'verniciato', { at: [-0.95, 1.36, 0], tint: 0xffa030 });
    w.add(loft([[-2.7, 0.5, 2.2, 2.35], [-2.2, 0.86, 2.2, 2.52], [-0.9, 0.9, 2.2, 2.66], [0.3, 0.84, 2.2, 2.5], [0.8, 0.5, 2.2, 2.34]], 18), 'neve');
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) w.box('verniciato', [0.07, 1.3, 0.06], [-2.6 + i * 0.82, 1.7, s * 1.02], { tint: 0xd87818 });
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) w.box('verniciato', [0.3, 0.16, 0.02], [-2.5 + i * 0.52, 1.0, s * 1.03], { tint: i % 2 ? 0xf4f0e8 : 0xc82820, bevel: 0 });
    w.add(cyl(0.09, 0.1, 0.14, 12), 'energia', { at: [1.8, 2.18, 0], tint: 0xff9a20, glow: 5 });
    signs?.put('lampeggiante', { at: [1.8, 2.24, 0.1], w: 2.2, h: 2.2, power: 2.2, flicker: 7, tint: 0xff9a28 });
    w.within({ at: [3.02, 0.1, 0], turn: 0.16 }, () => {
      for (let i = 0; i < 6; i++) { const a = (i / 5) * 1.5; w.box('verniciato', [0.05, 0.19, 2.3], [0.16 - sin(a) * 0.14, 0.08 + i * 0.15, 0], { tint: 0xffb020, tilt: [0, 0, 0.5 - a * 0.66] }); }
      for (let i = -3; i < 4; i++) w.box('verniciato', [0.02, 0.72, 0.12], [0.16, 0.46, i * 0.32], { tint: 0x1a1a1a, tilt: [0.5, 0, 0.1], bevel: 0 });
      for (const s of [-1, 1]) w.add(rod([-0.02, 0.4, s * 0.5], [-0.5, 0.5, s * 0.4], 0.05, 0.05, 8), 'acciaio');
    });
  }
}

/** Ghiaccioli appesi lungo un bordo, da `a` a `b`. */
export function icicles(w: Workshop, a: P3, b: P3, n: number, long: number, seed = 1) {
  for (let i = 0; i < n; i++) {
    const t = (i + chance(i, seed)) / n;
    const h = long * (0.25 + chance(i, seed + 1) ** 2 * 0.9);
    w.add(taper([[0, 0.02, 0], [0.01, -h * 0.5, 0], [0, -h, 0]], (k) => 0.035 * (1 - k) + 0.003, 5, 4), 'ghiaccio', { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], tint: 0xdff4ff, tiny: true });
  }
}
/** Coppa di neve che si è posata su qualcosa: larga, bassa e irregolare. */
export const cap = (long: number, wide: number, h: number): THREE.BufferGeometry => loft([[-long / 2, wide * 0.2, 0, h * 0.3, 2.4], [-long * 0.4, wide * 0.42, -0.02, h * 0.8, 2.6], [-long * 0.1, wide * 0.5, -0.02, h, 2.6], [long * 0.25, wide * 0.48, -0.02, h * 0.88, 2.6], [long * 0.42, wide * 0.4, -0.02, h * 0.66, 2.4], [long / 2, wide * 0.16, 0, h * 0.24, 2.4]], 16);
