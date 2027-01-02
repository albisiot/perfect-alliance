/**
 * Luna park (D-108): un parco di divertimenti su palafitte, in mezzo al mare, all'ora in cui si accendono le luci. Ruota
 * panoramica, montagne russe con il giro della morte, calcinculo, nave dei pirati, torre e fuochi d'artificio si muovono
 * tutti, al largo. Giostra, tendoni e bancarelle del campo stanno dove dice `maps.ts`.
 */
import * as THREE from 'three';
import type { Disc } from '../../maps';
import { chance, links, merge, rooms, trace, type G } from '../../scene-kit';
import { fireworks, jet, plume, type Puff } from '../air';
import { Bulbs, type Play } from '../bulbs';
import { floor, soft } from '../floor';
import { energy, Signs } from '../glow';
import { flowers, type Tuft } from '../green';
import type { Mood } from '../light';
import type { PlaceKit, Scenery, Site } from '../rig';
import { around, cable, cyl, fbm, hill, lathe, loft, pipe, plate, ring, rod, slab, taper, type P3 } from '../shapes';
import { planet, type SkyLook } from '../sky';
import { sheet, waterMaterial } from '../water';
import type { Workshop } from '../workshop';
import { landing, open } from './common';

const { PI, sin, cos, abs, hypot, max, min, round, floor: down, sqrt } = Math;

const SEA = -4.6;
const [PINK, GOLD, AQUA, VIOLET] = [0xff4f86, 0xffc040, 0x35d0e4, 0x9468ff];
const CANDY = [PINK, GOLD, AQUA, VIOLET];
const [CREAM, RED] = [0xf0dcc4, 0xd8304c];
const WARM = 0xffc87c;
/** Oro da giostra: dipinto, non lucidato. Riflette poco, altrimenti di sera viene nero. */
const GILT = { tint: 0xf0b048, metal: 0.25, rough: 0.5, glow: 0.05 };

const DUSK: Mood = {
  sun: { from: [-0.5, 0.56, -0.34], seen: [-0.37, 0.035, -0.93], color: 0xffbd94, power: 2.6 },
  fill: { from: [0.42, 0.55, 0.8], color: 0xc0aeff, power: 1.7 },
  sky: 0x9c92cc, ground: 0x8c7088, ambient: 1.75, haze: 0x46306a, hazeSun: 0xc87484, clear: 170, floor: -5, thick: 7,
  exposure: 1.02, grade: { shadow: [0.006, 0.004, 0.018], light: [1, 1, 1.01], saturation: 0.98, contrast: 0.98 },
};
const DUSK_SKY: SkyLook = {
  zenith: 0x1c1650, mid: 0x5c2e86, horizon: 0xff7f78, low: 0x70386e,
  sun: { size: 2.6, color: 0xffcf96, disc: 5, glow: 0.9 },
  clouds: { lit: 0xff9e96, shade: 0x4a2c70, cover: 0.42, from: 0.02, to: 0.6, torn: 0.6, speed: 0.5 }, stars: 0.55,
};
const SUNSET: Mood = {
  ...DUSK, sun: { from: [-0.56, 0.44, -0.4], seen: [-0.37, 0.07, -0.93], color: 0xffb070, power: 4.2 }, fill: { ...DUSK.fill, color: 0xffc4c8, power: 1.5 },
  sky: 0xb49ac0, ground: 0xa07a6e, ambient: 1.35, haze: 0x9a5a74, hazeSun: 0xffb07a, clear: 130, exposure: 0.95,
};
const SUNSET_SKY: SkyLook = { zenith: 0x4a4a9a, mid: 0xc0688e, horizon: 0xffb474, low: 0xc8746a, sun: { size: 3, color: 0xffe0a0, disc: 14, glow: 1.2 }, clouds: { lit: 0xffc090, shade: 0x8c4a78, cover: 0.46, from: 0.02, to: 0.7, torn: 0.55, speed: 0.5 } };
const NIGHT: Mood = {
  ...DUSK, sun: { from: [0.42, 0.66, -0.3], seen: [0.3, 0.15, -0.94], color: 0xa8b8ff, power: 1.7 }, fill: { ...DUSK.fill, color: 0x9a90f0, power: 1.3 },
  sky: 0x7e80c4, ground: 0x705c84, ambient: 2, haze: 0x1a1948, hazeSun: 0x4a4a90, clear: 180, exposure: 1.22,
};
const NIGHT_SKY: SkyLook = { zenith: 0x070822, mid: 0x141540, horizon: 0x3a2c6a, low: 0x1c1a44, sun: { size: 1, color: 0xd0dcff, disc: 0, glow: 0.3 }, clouds: { lit: 0x4a4484, shade: 0x12102c, cover: 0.3, from: 0.02, to: 0.5, torn: 0.6, speed: 0.4 }, stars: 1, nebula: { a: 0x6a3ab0, b: 0x1c4aa0, much: 0.4 } };

/** Stoffa a spicchi alternati: lo stesso profilo, girato intorno all'asse un pezzo per volta. */
function stripes(w: Workshop, profile: [number, number][], n: number, tints: number[], { far = false, steps = 2, at = [0, 0, 0] as P3 } = {}) {
  const line = profile.map(([r, y]) => new THREE.Vector2(r, y));
  for (let i = 0; i < n; i++) w.add(new THREE.LatheGeometry(line, steps, (i / n) * PI * 2, (PI * 2) / n), 'telo', { at, tint: tints[i % tints.length], far });
}
/** Mezzo tondo di stoffa che pende dal bordo di una tenda. */
const scallop = (wide: number, tall: number) => plate([[-wide / 2, 0], ...Array.from({ length: 7 }, (_, i): [number, number] => { const a = PI + (i / 6) * PI; return [(cos(a) * wide) / 2, sin(a) * tall - 0.02]; }), [wide / 2, 0]], 0.03, 0);
function valance(w: Workshop, r: number, y: number, n: number, tints: number[], { far = false, tall = 0.24 } = {}) {
  const one = scallop((2 * PI * r) / n, tall);
  around(n, r, PI / n).forEach((p, i) => w.add(one, 'telo', { at: [p.x, y, p.z], turn: p.a, tint: tints[i % tints.length], far }));
}
/** Bandierina a punta, in cima alla sua asta. */
function pennant(w: Workshop, y: number, tint: number, { size = 1, far = false } = {}) {
  w.add(rod([0, y, 0], [0, y + 0.95 * size, 0], 0.022 * size, 0.014 * size, 6), 'plastica', { ...GILT, far });
  const cloth = new THREE.PlaneGeometry(0.7 * size, 0.34 * size, 8, 2).translate(0.35 * size, 0, 0);
  const p = cloth.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - p.getX(i) / (0.74 * size)));
  for (const turn of [0, PI]) w.add(turn ? cloth.clone().scale(-1, 1, 1) : cloth, 'telo', { at: [0, y + 0.76 * size, 0], turn, tint, far, sway: (x) => abs(x) * 0.3 });
}

/** Cavallo da giostra al galoppo, con sella, finimenti e criniera; guarda verso +x. Il palo gli passa per il dorso. */
function horse(w: Workshop, coat: number, saddle: number, mane: number) {
  const skin = { tint: coat };
  const gold = GILT;
  w.add(loft([[-0.52, 0.05, -0.02, 0.12, 2], [-0.47, 0.14, -0.14, 0.18, 2.3], [-0.3, 0.18, -0.2, 0.2, 2.3], [-0.02, 0.15, -0.16, 0.14, 2.3], [0.24, 0.165, -0.2, 0.18, 2.3], [0.4, 0.13, -0.13, 0.2, 2.2], [0.5, 0.05, 0, 0.14, 2]], 16), 'plastica', skin);
  w.add(taper([[0.34, 0.06, 0], [0.52, 0.32, 0], [0.58, 0.58, 0]], (t) => 0.145 - t * 0.065, 9, 7), 'plastica', skin);
  w.add(loft([[-0.11, 0.05, -0.05, 0.07, 2.2], [0, 0.07, -0.08, 0.075, 2.2], [0.16, 0.05, -0.05, 0.045, 2.2], [0.28, 0.042, -0.04, 0.03, 2.2], [0.32, 0.02, -0.02, 0.01, 2]], 12), 'plastica', { ...skin, at: [0.62, 0.6, 0], tilt: [0, 0, -0.62] });
  for (const s of [-1, 1]) {
    w.add(new THREE.ConeGeometry(0.026, 0.12, 5), 'plastica', { ...skin, at: [0.56, 0.72, s * 0.045] });
    w.add(new THREE.IcosahedronGeometry(0.016, 1), 'gomma', { at: [0.66, 0.62, s * 0.063] });
    w.add(taper([[0.34, -0.1, s * 0.09], [0.56, -0.17, s * 0.1], [0.5, -0.4, s * 0.1]], (t) => 0.062 - t * 0.032, 6, 7), 'plastica', skin);
    w.add(taper([[-0.34, -0.06, s * 0.1], [-0.4, -0.3, s * 0.1], [-0.62, -0.48, s * 0.1]], (t) => 0.075 - t * 0.045, 6, 7), 'plastica', skin);
    w.add(cyl(0.032, 0.046, 0.07, 7), 'plastica', { ...gold, at: [0.5, -0.43, s * 0.1] });
    w.add(cyl(0.032, 0.046, 0.07, 7), 'plastica', { ...gold, at: [-0.64, -0.5, s * 0.1], tilt: [0, 0, -0.9] });
  }
  for (let k = 0; k < 6; k++) w.add(loft([[-0.02, 0.018, -0.07, 0.05, 2], [0.03, 0.03, -0.11, 0.07, 2], [0.08, 0.012, -0.08, 0.05, 2]], 7), 'plastica', { at: [0.31 + k * 0.045, 0.22 + k * 0.092, 0], tilt: [0, 0, 0.5 + k * 0.1], tint: mane });
  w.add(taper([[-0.48, 0.1, 0], [-0.66, 0.18, 0], [-0.78, -0.06, 0.02], [-0.74, -0.34, 0]], (t) => 0.035 + sin(min(1, t * 1.2) * PI) * 0.045, 6, 9), 'plastica', { tint: mane });
  w.add(loft([[-0.24, 0.185, -0.1, 0.19, 2.4], [0.14, 0.172, -0.1, 0.165, 2.4]], 16), 'telo', { tint: saddle });
  w.add(loft([[-0.2, 0.09, 0.15, 0.3, 2.2], [-0.12, 0.13, 0.13, 0.235, 2.2], [0.04, 0.12, 0.12, 0.21, 2.2], [0.1, 0.07, 0.13, 0.28, 2.2]], 12), 'plastica', { tint: 0x7a3a24 });
  for (const [x, r] of [[0.3, 0.19], [-0.27, 0.196]]) w.add(ring(r, 0.012, 20, 5), 'plastica', { ...gold, at: [x, -0.005, 0], tilt: [0, PI / 2, 0] });
  w.add(ring(0.078, 0.01, 14, 5), 'plastica', { ...gold, at: [0.7, 0.545, 0], tilt: [0, PI / 2, -0.62] });
  w.add(rod([0, -1.5, 0], [0, 2.4, 0], 0.026, 0.026, 7), 'plastica', gold);
}

/** Orsetto di peluche, alto circa 1. */
const bear = (() => {
  const ball = (r: number, at: P3, size: P3 = [1, 1, 1]) => new THREE.IcosahedronGeometry(r, 1).scale(...size).translate(...at);
  return merge([ball(0.3, [0, 0.3, 0], [1, 1.05, 0.9]), ball(0.24, [0, 0.74, 0.02]), ball(0.09, [-0.18, 0.94, 0]), ball(0.09, [0.18, 0.94, 0]), ball(0.1, [0, 0.69, 0.21]), ball(0.12, [-0.3, 0.42, 0.1], [1, 1.3, 1]), ball(0.12, [0.3, 0.42, 0.1], [1, 1.3, 1]), ball(0.13, [-0.18, 0.08, 0.2], [1, 1, 1.3]), ball(0.13, [0.18, 0.08, 0.2], [1, 1, 1.3])], ['position', 'normal']);
})();

const STANDS = ['biglietti', 'tiro', 'papere', 'zucchero', 'popcorn'] as const;
type Stand = (typeof STANDS)[number];
/** Bancarella: bancone intarsiato, merce in mostra, tenda a righe bombata con la mantovana, insegna accesa. Guarda verso +z. */
function stand(w: Workshop, signs: Signs, bulbs: Bulbs, kind: Stand, [wide, h, deep]: P3, main: number, far = false) {
  const [x1, z1] = [wide / 2, deep / 2];
  const light = w.fine && !far;
  w.box('tavolato', [wide, 0.1, deep], [0, 0.05, 0], { tint: 0x8a6048, far });
  // Bancone: telaio scuro, pannelli dipinti con una losanga, piano di legno lucido.
  w.box('legno', [wide, 0.86, 0.1], [0, 0.48, z1 - 0.07], { tint: 0x5c3040, far });
  for (const s of [-1, 1]) w.box('legno', [0.1, 0.86, deep * 0.72], [s * (x1 - 0.05), 0.48, z1 - deep * 0.36], { tint: 0x5c3040, far });
  const panels = max(2, round(wide / 0.75));
  for (let i = 0; i < panels; i++) {
    const x = ((i + 0.5) / panels - 0.5) * (wide - 0.1);
    w.box('verniciato', [wide / panels - 0.14, 0.66, 0.05], [x, 0.49, z1], { tint: i % 2 ? CREAM : main, far, bevel: 0.015 });
    if (light) w.add(plate([[0, 0.24], [0.16, 0], [0, -0.24], [-0.16, 0]], 0.04, 0.01), 'plastica', { at: [x, 0.49, z1 + 0.03], ...GILT });
  }
  w.box('legno', [wide + 0.12, 0.07, 0.42], [0, 0.95, z1 - 0.1], { tint: 0xc89060, far, bevel: 0.02 });
  // Fondo, montanti e ripiani.
  w.box('legno', [wide, h - 0.5, 0.08], [0, h / 2 + 0.15, -z1 + 0.05], { tint: 0x6a3a52, far });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) w.add(rod([sx * (x1 - 0.06), 0.1, sz * (z1 - 0.06)], [sx * (x1 - 0.06), h + 0.1, sz * (z1 - 0.06)], 0.045, 0.045, 7), 'verniciato', { tint: CREAM, far });
  // Tenda bombata: strisce che scendono in avanti, con la mantovana.
  const n = round(wide / 0.34);
  const arc = (k: number): [number, number] => [-z1 - 0.1 + k * (deep + 0.62), h + 0.42 - k * k * 0.56];
  for (let i = 0; i < n; i++) {
    const tint = i % 2 ? CREAM : main;
    const s = (wide + 0.24) / n;
    const x = ((i + 0.5) / n - 0.5) * (wide + 0.24);
    for (let k = 0; k < 5; k++) { const [a, b] = [arc(k / 5), arc((k + 1) / 5)]; w.box('telo', [s, 0.035, hypot(b[0] - a[0], b[1] - a[1]) + 0.02], [x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2], { tilt: [Math.atan2(a[1] - b[1], b[0] - a[0]), 0, 0], tint, far, bevel: 0 }); }
    w.add(scallop(s, 0.17), 'telo', { at: [x, arc(1)[1] + 0.02, arc(1)[0]], tint, far, sway: far ? undefined : (_, y) => -y * 0.12 });
  }
  for (const sx of [-1, 1]) w.add(rod([sx * (x1 - 0.06), h - 0.5, z1 - 0.06], [sx * (x1 - 0.06), arc(0.94)[1] - 0.03, arc(0.94)[0]], 0.018, 0.018, 5), 'plastica', { ...GILT, far });
  bulbs.row(round(wide / 0.24), (t) => [(t - 0.5) * (wide + 0.1), arc(1)[1] + 0.07, arc(1)[0] + 0.05], [GOLD, 0xfff0d0], { play: 1, size: 0.075 });
  // Insegna sul tetto.
  const board = min(wide * 0.92, 2.9);
  w.box('legno', [board + 0.16, 0.62, 0.1], [0, h + 0.62, 0.1], { tint: 0x4a1c34, far, bevel: 0.03 });
  w.box('plastica', [board + 0.24, 0.05, 0.14], [0, h + 0.94, 0.1], { ...GILT, far });
  w.add(plate([[-0.34, 0], [0.34, 0], [0.24, 0.14], [0, 0.3], [-0.24, 0.14]], 0.1, 0.02), 'verniciato', { at: [0, h + 0.94, 0.1], tint: main, far });
  signs.put(kind, { at: [0, h + 0.62, 0.17], w: board, h: 0.52, power: 2.6, flicker: 1 });
  bulbs.row(round(board / 0.19), (t) => [(t - 0.5) * (board + 0.06), h + 0.89, 0.17], [GOLD], { play: 1, size: 0.05 });
  bulbs.row(round(board / 0.19), (t) => [(0.5 - t) * (board + 0.06), h + 0.35, 0.17], [GOLD], { play: 1, size: 0.05 });
  w.lamp({ x: 0, z: z1 + 0.5, y: 1.8, color: WARM, power: 2.2, reach: 3.4, span: [wide * 0.4, 0.2] });
  w.box('energia', [wide * 0.8, 0.05, 0.08], [0, h + 0.1, 0], { tint: WARM, glow: 2, far, bevel: 0 });
  if (far) return;
  // La merce.
  if (kind === 'tiro' || kind === 'papere') {
    for (const [y, z] of [[1.14, -z1 + 0.28], [1.56, -z1 + 0.2]]) w.box('legno', [wide - 0.24, 0.04, 0.3], [0, y, z], { tint: 0xc89060 });
    for (let i = 0; i < 11; i++) { const top = i > 5; w.add(bear, 'telo', { at: [((i % 6) - (top ? 2 : 2.5)) * wide * 0.15, top ? 1.58 : 1.16, top ? -z1 + 0.2 : -z1 + 0.3], turn: (chance(i, 7) - 0.5) * 0.7, size: 0.34 + chance(i, 8) * 0.08, tint: [0xffb0c8, 0xffe08a, 0x9ae0f0, 0xc8b0ff, 0xf0c8a0][i % 5] }); }
  }
  if (kind === 'tiro') {
    for (let i = 0; i < 5; i++) { const x = (i - 2) * wide * 0.17; for (const [r, t, z] of [[0.16, 0xf0f0f0, 0], [0.11, RED, 0.012], [0.06, 0xf0f0f0, 0.024], [0.025, RED, 0.036]]) w.add(cyl(r, r, 0.02, 18), 'verniciato', { at: [x, 2.02, -z1 + 0.13 + z], tilt: [PI / 2, 0, 0], tint: t }); }
    for (const x of [-0.7, 0.1, 0.8]) { w.add(rod([x, 1.05, z1 - 0.02], [x + 0.1, 1.07, z1 - 0.62], 0.022, 0.018, 6), 'acciaio', { tint: 0x6a7080 }); w.box('legno', [0.06, 0.11, 0.3], [x - 0.02, 1.03, z1 + 0.06], { tint: 0x8a5030 }); }
  }
  if (kind === 'papere') {
    // Vaschetta con le paperelle che galleggiano in fila.
    w.box('verniciato', [wide * 0.72, 0.16, 0.4], [0, 1.04, z1 - 0.2], { tint: AQUA });
    w.box('ghiaccio', [wide * 0.68, 0.02, 0.34], [0, 1.115, z1 - 0.2], { tint: 0x5ad0e8, bevel: 0 });
    for (let i = 0; i < 7; i++) { const x = (i - 3) * wide * 0.095; const z = z1 - 0.2 + (chance(i, 31) - 0.5) * 0.16; const t = i % 3 ? 0xffd030 : 0xff8aa8; w.add(new THREE.IcosahedronGeometry(0.06, 2), 'plastica', { at: [x, 1.16, z], size: [1.35, 0.85, 1], tint: t }); w.add(new THREE.IcosahedronGeometry(0.04, 2), 'plastica', { at: [x + 0.055, 1.235, z], tint: t }); w.add(new THREE.ConeGeometry(0.016, 0.04, 5), 'plastica', { at: [x + 0.105, 1.23, z], tilt: [0, 0, -PI / 2], tint: 0xff7a20 }); }
  }
  if (kind === 'biglietti') {
    for (const s of [-1, 1]) w.box('vetro', [wide * 0.4, 0.86, 0.03], [s * wide * 0.25, 1.5, z1 - 0.1], { bevel: 0.01 });
    w.box('legno', [0.1, 1.1, 0.1], [0, 1.5, z1 - 0.1], { tint: CREAM });
    w.add(ring(0.16, 0.02, 18, 6), 'plastica', { at: [-wide * 0.25, 1.28, z1 - 0.07], ...GILT });
    for (const [x, t] of [[0.5, RED], [0.72, AQUA], [0.94, GOLD]]) w.add(cyl(0.1, 0.1, 0.09, 16), 'telo', { at: [x, 1.04, z1 - 0.1], tint: t });
    w.box('energia', [wide * 0.86, 0.5, 0.03], [0, 1.6, -z1 + 0.14], { tint: 0xffb060, glow: 0.7, bevel: 0 });
  }
  if (kind === 'zucchero') {
    w.add(cyl(0.3, 0.24, 0.24, 20), 'acciaio', { at: [-0.7, 1.1, z1 - 0.3] });
    w.add(ring(0.3, 0.03, 22, 6), 'acciaio', { at: [-0.7, 1.22, z1 - 0.3], tilt: [PI / 2, 0, 0] });
    for (let i = 0; i < 9; i++) { const [x, y, z] = i < 5 ? [0.05 + i * 0.27, 1.24, z1 - 0.12 - (i % 2) * 0.12] : [(i - 7) * 0.5, 1.75, -z1 + 0.25]; const t = [0xff9ac4, 0x9adcf0, 0xffd6ea][i % 3]; w.add(new THREE.ConeGeometry(0.035, 0.26, 7), 'telo', { at: [x, y - 0.14, z], tilt: [PI, 0, 0], tint: CREAM }); for (let k = 0; k < 4; k++) w.add(new THREE.IcosahedronGeometry(0.1 + chance(k, i) * 0.035, 1), 'telo', { at: [x + (chance(k, i + 3) - 0.5) * 0.11, y + 0.05 + k * 0.045, z + (chance(k, i + 5) - 0.5) * 0.1], tint: t }); }
  }
  if (kind === 'popcorn') {
    w.box('verniciato', [0.9, 0.18, 0.5], [-0.5, 1.07, z1 - 0.34], { tint: RED });
    w.box('energia', [0.78, 0.44, 0.38], [-0.5, 1.36, z1 - 0.34], { tint: 0xffb850, glow: 0.9, bevel: 0.02 });
    w.box('verniciato', [0.94, 0.12, 0.54], [-0.5, 1.66, z1 - 0.34], { tint: RED });
    for (let i = 0; i < 46; i++) w.add(new THREE.IcosahedronGeometry(0.03, 0), 'telo', { at: [-0.5 + (chance(i, 41) - 0.5) * 0.74, 1.16 + chance(i, 42) ** 2 * 0.24, z1 - 0.13 + (chance(i, 43) - 0.5) * 0.02], tint: 0xfff0c0 });
    for (let i = 0; i < 4; i++) { const x = 0.24 + i * 0.25; for (let k = 0; k < 6; k++) w.add(new THREE.LatheGeometry([new THREE.Vector2(0.06, 0), new THREE.Vector2(0.095, 0.22)], 1, (k / 6) * PI * 2, PI / 3), 'telo', { at: [x, 0.99, z1 - 0.14], tint: k % 2 ? CREAM : RED }); for (let k = 0; k < 7; k++) w.add(new THREE.IcosahedronGeometry(0.036, 0), 'telo', { at: [x + (chance(k, i + 50) - 0.5) * 0.13, 1.22 + chance(k, i + 54) * 0.05, z1 - 0.14 + (chance(k, i + 58) - 0.5) * 0.13], tint: 0xfff0c0 }); }
  }
}

function build({ w, map, shared }: Site): Scenery {
  const [plaza, ...piers] = rooms(map) as Disc[];
  const discs = [plaza, ...piers];
  const ways = links(map);
  const hub = map.blocks[0];
  w.gain = 1.9;
  const puffs: Puff[] = [];
  const bulbs = new Bulbs(w);
  const signs = new Signs(w, 1024);
  const disc = (g: G, n: number, stops: [number, string][]) => { const b = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [k, c] of stops) b.addColorStop(k, c); g.fillStyle = b; g.fillRect(0, 0, n, n); };
  signs.draw('faro', 64, 64, (g, n) => disc(g, n, [[0, '#fff'], [0.1, '#999'], [0.35, '#2c2c2c'], [1, '#000']]));
  signs.draw('insegna', 760, 190, (g, wide, tall) => {
    g.font = '900 italic 150px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.translate(wide / 2, tall / 2 + 4);
    const k = min(1, (wide - 50) / g.measureText('LUNA PARK').width);
    g.scale(k, k);
    const fill = g.createLinearGradient(0, -60, 0, 60);
    for (const [at, c] of [[0, '#ffd060'], [0.5, '#ff5a8c'], [1, '#c02890']] as const) fill.addColorStop(at, c);
    g.shadowColor = '#ff2f86'; g.shadowBlur = 22; g.fillStyle = fill; g.fillText('LUNA PARK', 0, 0);
    g.shadowBlur = 6; g.strokeStyle = '#fff4e0'; g.lineWidth = 3.4; g.strokeText('LUNA PARK', 0, 0);
  });
  signs.draw('stella', 180, 180, (g, n) => {
    g.translate(n / 2, n / 2);
    for (const [r, wide, color] of [[80, 9, '#ffb020'], [56, 7, '#ff3f8e'], [34, 6, '#35d0e4']] as const) for (const [blur, width, style] of [[14, wide, color], [0, wide * 0.3, '#fff']] as const) { g.shadowColor = color; g.shadowBlur = blur; g.strokeStyle = style; g.lineWidth = width; g.lineJoin = 'round'; g.beginPath(); for (let k = 0; k < 10; k++) g.lineTo(sin((k / 10) * PI * 2) * r * (k % 2 ? 0.48 : 1), -cos((k / 10) * PI * 2) * r * (k % 2 ? 0.48 : 1)); g.closePath(); g.stroke(); }
  });
  const label = { w: 330, h: 60, font: '900 40px "Arial Black", Impact, sans-serif' };
  for (const [name, text, color] of [['biglietti', 'BIGLIETTI', '#ffb020'], ['tiro', 'TIRO A SEGNO', '#ff4f6a'], ['papere', 'PESCA LA PAPERA', '#35d0e4'], ['zucchero', 'ZUCCHERO FILATO', '#ff6ab0'], ['popcorn', 'POP CORN', '#ffb020'], ['mago', 'IL GRANDE MAGO', '#a070ff'], ['specchi', 'GLI SPECCHI', '#35d0e4'], ['molo0', 'MOLO DEI DESIDERI', '#35d0e4'], ['molo1', 'MOLO DELLE STELLE', '#a070ff'], ['drago', 'IL DRAGO', '#ff5a3a']] as const) signs.neon(name, text, color, label);

  // --- L'assito: tavole di mare, mosaico consumato intorno alla giostra, stelle sui moli, pozze dell'ultimo scroscio ---
  const star = (g: G, x: number, z: number, r: number, inner = 0.44, n = 5, turn = 0) => { g.beginPath(); for (let k = 0; k < n * 2; k++) { const a = (k / (n * 2)) * PI * 2 + turn; const q = r * (k % 2 ? inner : 1); g.lineTo(x + sin(a) * q, z - cos(a) * q); } g.closePath(); };
  const circle = (g: G, x: number, z: number, r: number, color: string, wide: number) => { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); g.arc(x, z, r, 0, PI * 2); g.stroke(); };
  const blob = (g: G, x: number, z: number, r: number, seed: number) => { g.beginPath(); for (let k = 0; k <= 16; k++) { const a = (k / 16) * PI * 2; const s = 0.6 + chance(k % 16, seed) * 0.6; g.lineTo(x + cos(a) * r * s * 1.3, z + sin(a) * r * s); } g.fill(); };
  const spot = (i: number, seed: number) => { const o = discs[i % 5 ? 0 : 1 + (down(i / 5) % 3)]; const a = chance(i, seed) * PI * 2; const r = sqrt(chance(i, seed + 1)) * o.r * 0.94; return { x: o.x + sin(a) * r, z: o.z + cos(a) * r }; };
  const inlay = [3.5, 7.6];
  floor(w, map, map.floors, { base: 'tavolato', over: 'lastre', baseTint: 0xd0a488, overTint: 0xd8c4c0, gain: [3.4, 1.9], wet: { rough: 0.06, tint: 0x9a8aa8, flat: 0.95, shine: 1.5 }, glow: 2.3 }, {
    over: (g) => { g.fillStyle = '#f00'; g.beginPath(); g.arc(hub.x, hub.z, inlay[1], 0, PI * 2); g.arc(hub.x, hub.z, 1, 0, PI * 2, true); g.fill(); },
    paint: (g) => {
      // Spicchi di mosaico, poi il consumo di mille scarpe.
      const wedge = (a0: number, a1: number, r0: number, r1: number) => { g.beginPath(); g.arc(hub.x, hub.z, r1, a0, a1); g.arc(hub.x, hub.z, r0, a1, a0, true); g.closePath(); g.fill(); };
      const tones = ['188,52,92', '232,206,168', '38,118,146', '232,206,168', '206,142,48', '232,206,168', '96,70,164', '232,206,168'];
      for (let i = 0; i < 32; i++) { g.fillStyle = `rgba(${tones[i % 8]},.78)`; wedge((i / 32) * PI * 2, ((i + 1) / 32) * PI * 2, inlay[0], 6.3); }
      for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? 'rgba(34,26,56,.82)' : 'rgba(236,214,176,.78)'; wedge((i / 64) * PI * 2, ((i + 1) / 64) * PI * 2, 6.44, 6.94); }
      g.fillStyle = 'rgba(214,160,70,.85)';
      for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * PI * 2; star(g, hub.x + sin(a) * 7.24, hub.z + cos(a) * 7.24, 0.2); g.fill(); }
      for (const [r, wide] of [[inlay[0] + 0.04, 0.1], [6.37, 0.09], [7, 0.07], [inlay[1] - 0.05, 0.12]]) circle(g, hub.x, hub.z, r, 'rgba(226,172,84,.92)', wide);
      circle(g, plaza.x, plaza.z, plaza.r - 0.62, 'rgba(244,226,196,.6)', 0.13);
      circle(g, plaza.x, plaza.z, plaza.r - 0.9, 'rgba(210,70,110,.6)', 0.07);
      piers.forEach((p, i) => {
        const tone = ['54,168,196', '136,98,216', '220,160,60'][i];
        circle(g, p.x, p.z, p.r - 0.62, 'rgba(244,226,196,.6)', 0.13);
        circle(g, p.x, p.z, 3.5, `rgba(${tone},.85)`, 0.16);
        g.fillStyle = `rgba(${tone},.6)`; star(g, p.x, p.z, 3.3); g.fill();
        g.fillStyle = 'rgba(244,226,196,.72)'; star(g, p.x, p.z, 2.3); g.fill();
        g.fillStyle = `rgba(${tone},.85)`; star(g, p.x, p.z, 1.5); g.fill();
      });
      // Freccia all'imbocco di ogni molo.
      for (const b of ways) { g.save(); g.translate(b.x, b.z); g.rotate(-b.turn!); g.fillStyle = 'rgba(244,226,196,.66)'; for (const z of [-1.2, 0, 1.2]) { g.beginPath(); for (const [x, y] of [[-0.9, -0.3], [0, 0.3], [0.9, -0.3], [0.9, 0.05], [0, 0.65], [-0.9, 0.05]]) g.lineTo(x, z + y); g.closePath(); g.fill(); } g.restore(); }
      g.save();
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 3000; i++) { const p = spot(i, 21); g.fillStyle = `rgba(0,0,0,${0.3 + chance(i, 23) * 0.5})`; g.save(); g.translate(p.x, p.z); g.rotate(chance(i, 24) * 6); g.fillRect(0, 0, 0.06 + chance(i, 25) * 0.5, 0.02 + chance(i, 26) * 0.06); g.restore(); }
      g.restore();
      // Macchie, scarpate, gomme da masticare, coriandoli e biglietti calpestati.
      for (let i = 0; i < 70; i++) { const p = spot(i, 31); soft(g, `rgba(34,18,26,${0.2 + chance(i, 33) * 0.22})`, 0.18, () => blob(g, p.x, p.z, 0.3 + chance(i, 34) * 0.8, i)); }
      for (let i = 0; i < 520; i++) { const p = spot(i, 41); g.save(); g.translate(p.x, p.z); g.rotate(chance(i, 43) * 6); g.fillStyle = ['rgba(255,93,143,.9)', 'rgba(255,201,74,.9)', 'rgba(74,208,224,.9)', 'rgba(255,255,255,.8)', 'rgba(154,123,255,.9)'][i % 5]; if (i % 13) g.fillRect(0, 0, 0.11, 0.055); else { g.fillStyle = 'rgba(244,232,206,.9)'; g.fillRect(0, 0, 0.26, 0.13); g.fillStyle = 'rgba(200,50,80,.8)'; g.fillRect(0.04, 0.03, 0.18, 0.02); g.fillRect(0.04, 0.07, 0.12, 0.02); } g.restore(); }
      // Botole da cui escono i teppisti: portelli a doppia anta con il ghigno di un pagliaccio dipinto.
      for (const e of map.entries) {
        g.save(); g.translate(e.x, e.z);
        g.fillStyle = 'rgba(20,10,20,.96)'; g.beginPath(); g.arc(0, 0, 0.98, 0, PI * 2); g.fill();
        g.fillStyle = 'rgba(96,40,54,1)'; g.beginPath(); g.arc(0, 0, 0.84, 0, PI * 2); g.fill();
        g.strokeStyle = 'rgba(28,12,22,.95)'; g.lineWidth = 0.03; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(-0.84, k * 0.22); g.lineTo(0.84, k * 0.22); g.stroke(); }
        g.lineWidth = 0.05; g.beginPath(); g.moveTo(0, -0.84); g.lineTo(0, 0.84); g.stroke();
        g.fillStyle = 'rgba(255,150,40,.9)'; for (const s of [-1, 1]) { star(g, s * 0.3, -0.2, 0.17, 0.4, 4); g.fill(); }
        g.beginPath(); g.arc(0, 0.06, 0.5, 0.18 * PI, 0.82 * PI); g.arc(0, -0.12, 0.52, 0.76 * PI, 0.24 * PI, true); g.closePath(); g.fill();
        g.restore();
      }
    },
    wet: (g) => { for (let i = 0; i < 40; i++) { const p = spot(i, 51); if (open(map, p, 0.4)) soft(g, '#00f', 0.16, () => blob(g, p.x, p.z, 0.35 + chance(i, 53) * 1.1, 60 + i)); } for (const b of ways) soft(g, '#00f', 0.16, () => blob(g, b.x + 0.7, b.z + 0.5, 0.9, b.x)); },
    glow: (g) => { for (const e of map.entries) { soft(g, 'rgba(255,90,30,.4)', 0.4, () => { g.beginPath(); g.arc(e.x, e.z, 0.9, 0, PI * 2); g.fill(); }); circle(g, e.x, e.z, 0.92, 'rgba(255,140,50,.95)', 0.07); } },
    dark: (g) => { for (const b of map.blocks) { g.beginPath(); g.arc(b.x, b.z, b.r, 0, PI * 2); g.fill(); } for (const b of map.walls) { trace(g, b); g.fill(); } for (const o of discs) { g.lineWidth = 0.5; g.beginPath(); g.arc(o.x, o.z, o.r, 0, PI * 2); g.stroke(); } },
  });

  // --- Palafitte, travi e fasce sotto le tavole ---
  const deck = (o: { x: number; z: number; r: number }, y: number, far = false) => {
    w.add(cyl(o.r, o.r, 0.16, far ? 30 : 56), 'legno', { at: [o.x, y - 0.1, o.z], tint: 0x8a5c44, far });
    w.add(new THREE.CylinderGeometry(o.r + 0.05, o.r + 0.05, 0.5, far ? 30 : 56, 1, true), 'legno', { at: [o.x, y - 0.3, o.z], tint: 0x6a4234, far });
    const n = round(o.r * 1.5);
    for (const p of around(n, o.r - 0.5, 0.2)) {
      w.add(rod([o.x + p.x, SEA - 2, o.z + p.z], [o.x + p.x, y - 0.3, o.z + p.z], 0.24, 0.2, 8), 'corteccia', { tint: 0x8a6a5c, far });
      if (far) continue;
      w.add(ring(0.25, 0.045, 12, 5), 'plastica', { at: [o.x + p.x, y - 1.2, o.z + p.z], tilt: [PI / 2, 0, 0], tint: 0x4a4450 });
      const q = { x: o.x + sin(p.a + (PI * 2) / n) * (o.r - 0.5), z: o.z + cos(p.a + (PI * 2) / n) * (o.r - 0.5) };
      w.add(rod([o.x + p.x, y - 3.2, o.z + p.z], [q.x, y - 0.8, q.z], 0.07, 0.07, 5), 'legno', { tint: 0x6a4838 });
    }
  };
  for (const o of discs) deck(o, 0);
  for (const b of ways) w.within({ at: [b.x, 0, b.z], turn: b.turn }, () => {
    w.box('legno', [b.w + 0.1, 0.4, b.d], [0, -0.24, 0], { tint: 0x6a4234 });
    for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) w.add(rod([s * b.w * 0.42, SEA - 2, z * b.d], [s * b.w * 0.42, -0.3, z * b.d], 0.24, 0.2, 8), 'corteccia', { tint: 0x8a6a5c });
  });

  // --- Parapetti: balaustri torniti, croci di sant'Andrea, rosoni, corrimano e una fila di lampadine ---
  type Post = { x: number; z: number; a: number };
  const rim = discs.flatMap((o) => { const n = round(o.r * 5); return around(n, o.r + 0.06).map((p): Post => ({ x: o.x + p.x, z: o.z + p.z, a: p.a })); }).filter((p) => !landing(map, p, 0.05, 0.5) && discs.every((o) => hypot(o.x - p.x, o.z - p.z) > o.r));
  const sides = ways.flatMap((b) => [-1, 1].flatMap((s) => Array.from({ length: round(b.d / 1.25) }, (_, i): Post => { const z = (i + 0.5) * 1.25 - b.d / 2; const x = s * (b.w / 2 + 0.06); return { x: b.x + cos(b.turn!) * x + sin(b.turn!) * z, z: b.z - sin(b.turn!) * x + cos(b.turn!) * z, a: b.turn! + (s * PI) / 2 }; }))).filter((p) => discs.every((o) => hypot(o.x - p.x, o.z - p.z) > o.r + 0.5));
  const fence = [...rim, ...sides];
  const half = 0.625;
  const panel = merge([
    slab(1.26, 0.07, 0.11, 0.02).translate(0, 0.84, 0), slab(1.26, 0.05, 0.06, 0.01).translate(0, 0.14, 0),
    rod([-half, 0.16, 0], [half, 0.8, 0], 0.02, 0.02, 5), rod([half, 0.16, 0], [-half, 0.8, 0], 0.02, 0.02, 5),
    ring(0.13, 0.018, 16, 5).translate(0, 0.48, 0), rod([0, 0.14, 0], [0, 0.35, 0], 0.014, 0.014, 5), rod([0, 0.61, 0], [0, 0.82, 0], 0.014, 0.014, 5),
  ].map((g) => (g.index ? g.toNonIndexed() : g)), ['position', 'normal']);
  w.scatter(panel, 'verniciato', fence.length, (i) => ({ at: [fence[i].x, 0, fence[i].z], turn: fence[i].a, size: 1, tint: 0xd8c8c4 }));
  const newel = lathe([[0, -0.3], [0.09, -0.3], [0.09, 0.06], [0.06, 0.1], [0.045, 0.22], [0.07, 0.42], [0.045, 0.62], [0.05, 0.74], [0.085, 0.78], [0.085, 0.9], [0.04, 0.94], [0.065, 1], [0.05, 1.06], [0, 1.08]], 10);
  const edge = (p: Post, s: number): P3 => [p.x + cos(p.a) * half * s, 0, p.z - sin(p.a) * half * s];
  w.scatter(newel, 'verniciato', fence.length, (i) => ({ at: edge(fence[i], 1), size: 1, tint: 0xe0d0c8 }));
  fence.forEach((p, i) => { const [x, , z] = edge(p, 1); bulbs.add([x, 1.16, z], CANDY[i % 4], { size: 0.15, play: 3, phase: i / 9, power: 0.9 }); });
  // Fioriere appese fuori, e salvagenti.
  const blooms: Tuft[] = [];
  const boxes = rim.filter((_, i) => i % 4 === 1);
  w.scatter(slab(1, 0.24, 0.26, 0.03), 'legno', boxes.length, (i) => ({ at: [boxes[i].x + sin(boxes[i].a) * 0.2, 0.62, boxes[i].z + cos(boxes[i].a) * 0.2], turn: boxes[i].a, size: 1, tint: 0xb04a5c }));
  boxes.forEach((p, i) => { for (let k = 0; k < 26; k++) { const s = (chance(k, i + 60) - 0.5) * 0.9; blooms.push({ at: [p.x + sin(p.a) * (0.12 + chance(k, i + 90) * 0.18) + cos(p.a) * s, 0.72, p.z + cos(p.a) * (0.12 + chance(k, i + 90) * 0.18) - sin(p.a) * s], size: 0.22 + chance(k, i + 70) * 0.12, tint: [0xff5a8c, 0xffd050, 0xffffff, 0xb48aff][(k + i) % 4] }); } });
  w.root.add(flowers(w, blooms));
  const buoys = rim.filter((_, i) => i % 11 === 6);
  for (const s of [0, 1]) w.scatter(new THREE.TorusGeometry(0.23, 0.07, 9, 7, PI / 2).rotateZ(s * PI / 2), 'plastica', buoys.length * 2, (i) => { const p = buoys[i >> 1]; return { at: [p.x - sin(p.a) * 0.09, 0.5, p.z - cos(p.a) * 0.09], tilt: [0, p.a, 0], size: i % 2 ? [-1, -1, 1] : 1, tint: s ? CREAM : 0xff5a30 }; });

  // --- Lampioni, ghirlande di luci e festoni di bandierine ---
  const TALL = 3.5;
  const lamps: (Post & { o: Disc })[] = discs.flatMap((o, k) => around(k ? 6 : 14, o.r + 0.3, k ? [0.3, -0.3, 0.52][k - 1] : PI / 14).map((p) => ({ x: o.x + p.x, z: o.z + p.z, a: p.a, o }))).filter((p) => !landing(map, p, 0.5, 1) && discs.every((o) => hypot(o.x - p.x, o.z - p.z) > o.r + 0.1));
  const shaft = lathe([[0, -0.4], [0.2, -0.4], [0.2, 0.16], [0.13, 0.24], [0.1, 0.5], [0.13, 0.56], [0.075, 0.66], [0.055, 1.9], [0.09, 1.95], [0.05, 2.02], [0.042, TALL - 0.3], [0.08, TALL - 0.26], [0.05, TALL - 0.16], [0, TALL - 0.1]], 12);
  for (const p of lamps) w.prop({ x: p.x, z: p.z, turn: p.a }, 0.34, TALL, () => {
    const iron = { tint: 0x6a6ab4, metal: 0.3 };
    w.add(shaft, 'plastica', iron);
    for (const s of [-1, 1]) {
      w.add(pipe([[0, TALL - 0.5, 0], [s * 0.2, TALL - 0.62, 0], [s * 0.42, TALL - 0.5, 0], [s * 0.44, TALL - 0.3, 0]], 0.022, 6, 14), 'plastica', iron);
      w.add(pipe([[s * 0.04, TALL - 0.85, 0], [s * 0.2, TALL - 0.86, 0], [s * 0.24, TALL - 0.72, 0], [s * 0.14, TALL - 0.66, 0]], 0.014, 5, 12), 'plastica', { ...GILT });
      w.add(cyl(0.1, 0.06, 0.08, 10), 'plastica', { at: [s * 0.44, TALL - 0.28, 0], ...GILT });
      w.add(new THREE.IcosahedronGeometry(0.145, 2), 'energia', { at: [s * 0.44, TALL - 0.12, 0], tint: 0xffd9a0, glow: 2.4 });
      signs.put('faro', { at: [s * 0.44, TALL - 0.12, 0], turn: -p.a, w: 1.5, h: 1.5, power: 0.5, flicker: 9, tint: WARM });
    }
    w.add(new THREE.IcosahedronGeometry(0.07, 1), 'plastica', { at: [0, TALL - 0.06, 0], ...GILT });
    w.lamp({ x: 0, z: -0.5, y: 2.9, color: WARM, power: 2, reach: 4.4 });
  });
  const flagA = plate([[-0.13, 0], [0.13, 0], [0, -0.3]], 0.008, 0);
  const bunting: { at: P3; turn: number; tint: number }[] = [];
  const strand = (a: P3, b: P3, sag: number, flags: boolean, play: Play = 0) => {
    const long = hypot(b[0] - a[0], b[2] - a[2]);
    const line = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    w.add(cable(a, b, sag, 0.012, 9, 4), 'gomma');
    const n = round(long / 0.36);
    bulbs.row(n, (t) => { const p = line((t * (n - 1) + 0.5) / n); return [p[0], p[1] - 0.07, p[2]]; }, flags ? [0xffd48a] : [0xffd48a, PINK, 0xffd48a, AQUA], { size: 0.12, play });
    if (flags) for (let i = 0, m = round(long / 0.34); i < m; i++) bunting.push({ at: line((i + 0.5) / m), turn: Math.atan2(-(b[2] - a[2]), b[0] - a[0]), tint: CANDY[i % 4] });
  };
  for (const o of discs) {
    const mine = lamps.filter((p) => p.o === o);
    mine.forEach((p, i) => { const q = mine[(i + 1) % mine.length]; if (mine.length > 1 && hypot(p.x - q.x, p.z - q.z) < o.r * 1.05 && (p.z + q.z) / 2 < o.z + 1) w.hide({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, 1.4, 3.3, () => strand([p.x, TALL - 0.55, p.z], [q.x, TALL - 0.55, q.z], 0.42, true)); });
  }

  // --- La giostra: cavallucci che salgono e scendono, specchi, cornici dorate e cupola a spicchi ---
  w.prop(hub, hub.r, 4.9, () => {
    const r = hub.r;
    const gold = GILT;
    w.add(lathe([[0, 0], [r, 0], [r, 0.1], [r * 0.97, 0.13], [r * 0.97, 0.28], [r, 0.32], [r, 0.38], [0, 0.38]], 52), 'verniciato', { tint: 0xa82c52 });
    for (const p of around(26, r * 0.985)) w.add(plate([[-0.14, -0.05], [0, -0.1], [0.14, -0.05], [0.14, 0.05], [0, 0.1], [-0.14, 0.05]], 0.03, 0.008), 'plastica', { ...gold, at: [p.x, 0.2, p.z], turn: p.a });
    bulbs.row(44, (t) => [sin(t * 2 * PI * (43 / 44)) * (r + 0.03), 0.35, cos(t * 2 * PI * (43 / 44)) * (r + 0.03)], [GOLD, CREAM], { play: 1, size: 0.08 });
    const spin = w.part((p) => {
      p.add(cyl(r * 0.94, r * 0.94, 0.05, 52), 'tavolato', { at: [0, 0.41, 0], tint: 0xe0b080 });
      p.add(ring(r * 0.94, 0.03, 52, 6), 'plastica', { ...gold, at: [0, 0.43, 0], tilt: [PI / 2, 0, 0] });
      // Tamburo centrale con specchi e pannelli dipinti.
      p.add(lathe([[0.86, 0.42], [0.92, 0.5], [0.8, 0.62], [0.76, 2.5], [0.9, 2.66], [0.96, 2.9]], 16), 'verniciato', { tint: CREAM });
      around(8, 0.79).forEach((q, i) => {
        p.add(plate([[-0.22, -0.7], [0.22, -0.7], [0.22, 0.5], [0.12, 0.68], [0, 0.74], [-0.12, 0.68], [-0.22, 0.5]], 0.05, 0.015), 'plastica', { ...gold, at: [q.x, 1.55, q.z], turn: q.a });
        p.add(plate([[-0.17, -0.64], [0.17, -0.64], [0.17, 0.46], [0.09, 0.6], [0, 0.66], [-0.09, 0.6], [-0.17, 0.46]], 0.03, 0), i % 2 ? 'vetro' : 'verniciato', { at: [sin(q.a) * 0.815, 1.55, cos(q.a) * 0.815], turn: q.a, tint: i % 2 ? 0x8aa0c0 : CANDY[(i / 2) % 4], rough: i % 2 ? 0.05 : undefined });
      });
      // Cupola con la gonna, coroncina di scudi e cornice.
      const R = r * 1.05;
      stripes(p, [[R, 3.12], [R * 0.82, 3.42], [R * 0.56, 3.72], [R * 0.3, 4.14], [0.1, 4.62]], 20, [RED, CREAM]);
      p.add(new THREE.CylinderGeometry(R * 0.99, R * 0.99, 0.04, 44), 'verniciato', { at: [0, 3.1, 0], tint: 0xf0c890 });
      p.add(new THREE.CylinderGeometry(R + 0.03, R - 0.02, 0.4, 44, 1, true), 'verniciato', { at: [0, 2.94, 0], tint: 0xa82c52 });
      for (const y of [2.74, 3.14]) p.add(ring(R + 0.02, 0.04, 52, 6), 'plastica', { ...gold, at: [0, y, 0], tilt: [PI / 2, 0, 0] });
      const shield = plate([[-0.3, -0.16], [-0.14, -0.3], [0, -0.36], [0.14, -0.3], [0.3, -0.16], [0.3, 0.2], [0.16, 0.34], [0, 0.44], [-0.16, 0.34], [-0.3, 0.2]], 0.07, 0.02);
      around(10, R + 0.05).forEach((q, i) => { p.add(shield, 'plastica', { ...gold, at: [q.x, 2.98, q.z], turn: q.a }); p.add(shield, i % 2 ? 'vetro' : 'verniciato', { at: [sin(q.a) * (R + 0.07), 2.98, cos(q.a) * (R + 0.07)], turn: q.a, size: [0.72, 0.72, 1], tint: i % 2 ? 0x8aa0c0 : CANDY[i % 4], rough: i % 2 ? 0.05 : undefined }); });
      valance(p, R, 2.76, 40, [CREAM, RED], { tall: 0.17 });
      p.add(lathe([[0, 4.5], [0.22, 4.52], [0.28, 4.66], [0.12, 4.78], [0.16, 4.9], [0.05, 5.02], [0, 5.3]], 14), 'plastica', gold);
      const own = new Bulbs(p);
      own.row(60, (t) => [sin(t * 2 * PI * (59 / 60)) * (R + 0.06), 2.74, cos(t * 2 * PI * (59 / 60)) * (R + 0.06)], [GOLD, CREAM, GOLD], { play: 1, size: 0.1 });
      for (let i = 0; i < 20; i += 2) own.row(9, (t) => { const a = (i / 20) * PI * 2; const q = R * (1 - t * 0.86); const y = 3.16 + t * 1.2 + t * t * 0.14; return [sin(a) * q, y, cos(a) * q]; }, [0xffe0a0], { play: 3, size: 0.09, step: 0.11 });
      for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; own.add([sin(a) * 2.1, 3.04, cos(a) * 2.1], WARM, { size: 0.1 }); }
      own.finish();
    });
    // I cavallucci, in due manti: girano con la pedana e ognuno va su e giù per conto suo.
    const herd = [w.copies(6, (p) => horse(p, 0xfff4ea, 0xd0305a, 0xffcf70)), w.copies(6, (p) => horse(p, 0x8a5a48, 0x2a8ac0, 0xffe8cc))];
    const [m, q, up, at, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3(1.12, 1.12, 1.12)];
    w.moving.push((t) => {
      const a = -t * 0.55;
      spin.rotation.y = a;
      herd.forEach((kind, k) => {
        for (let i = 0; i < 6; i++) {
          const b = a + ((i + k * 0.5) / 6) * PI * 2;
          const far = k ? r * 0.56 : r * 0.8;
          // `-sin, +cos` è la direzione di marcia: il muso (+x del pezzo) guarda avanti.
          kind.set(i, m.compose(at.set(sin(b) * far, 1.36 + sin(t * 1.9 + i * 2.1 + k) * 0.2, cos(b) * far), q.setFromAxisAngle(up, b + PI), one));
        }
        kind.done();
      });
    });
    w.lamp({ x: 0, z: 0, y: 2.6, color: 0xffb870, power: 3.2, reach: 6.4 });
  });
  // Ghirlande che scendono dalla cupola ai lampioni del lato opposto alla telecamera.
  for (const p of lamps.filter((q) => q.o === plaza && q.z < -3)) { const d = hypot(p.x - hub.x, p.z - hub.z); const k = 3.4 / d; const a: P3 = [hub.x + (p.x - hub.x) * k, 3.4, hub.z + (p.z - hub.z) * k]; w.hide({ x: (a[0] + p.x) / 2, z: (a[2] + p.z) / 2 }, 2.2, 3.4, () => strand(a, [p.x, TALL - 0.5, p.z], 0.5, false, 0)); }

  // --- I due tendoni ---
  map.blocks.slice(1).forEach((b, i) => w.prop({ x: b.x, z: b.z, turn: b.x > 0 ? -0.62 : 0.62 }, b.r, 4, () => {
    const r = b.r * 0.94;
    const main = i ? RED : 0x2486a8;
    stripes(w, [[r, 0], [r * 0.97, 0.9], [r, 1.78]], 16, [main, CREAM]);
    stripes(w, [[r * 1.1, 1.72], [r * 0.86, 1.98], [r * 0.5, 2.5], [r * 0.2, 3.04], [0.05, 3.5]], 16, [CREAM, main]);
    valance(w, r * 1.1, 1.75, 32, [main, 0xffc858], { tall: 0.2 });
    w.add(ring(r * 1.1, 0.03, 40, 6), 'plastica', { at: [0, 1.75, 0], tilt: [PI / 2, 0, 0], ...GILT });
    w.add(ring(r + 0.02, 0.05, 40, 6), 'legno', { at: [0, 0.06, 0], tilt: [PI / 2, 0, 0], tint: 0x7a4a3a });
    w.add(lathe([[0, 3.44], [0.12, 3.46], [0.15, 3.56], [0.06, 3.66], [0, 3.72]], 10), 'plastica', { ...GILT });
    pennant(w, 3.68, CANDY[i * 2 + 1], { size: 1.1 });
    // Ingresso: buio, tende raccolte, insegna e una luce che filtra.
    w.add(plate([[-0.52, 0], [0.52, 0], [0.52, 1.2], [0.3, 1.5], [0, 1.6], [-0.3, 1.5], [-0.52, 1.2]], 0.1, 0), 'gomma', { at: [0, 0.02, r - 0.06], tint: 0x1c0c20 });
    w.add(plate([[-0.3, 0], [0.3, 0], [0.24, 1.1], [0, 1.3], [-0.24, 1.1]], 0.04, 0), 'energia', { at: [0, 0.06, r - 0.02], tint: i ? 0xb030a0 : 0x6a40ff, glow: 0.5 });
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) w.add(taper([[s * (0.1 + k * 0.1), 1.56 - k * 0.03, r + 0.05], [s * (0.34 + k * 0.05), 1, r + 0.1], [s * (0.5 + k * 0.03), 0.62, r + 0.06], [s * (0.5 + k * 0.05), 0.04, r + 0.03]], (t) => 0.075 - sin(t * PI) * 0.03, 6, 8), 'telo', { tint: k % 2 ? main : 0xe8ac40 });
    w.box('legno', [1.9, 0.46, 0.08], [0, 2.02, r + 0.26], { tint: 0x3a1434, bevel: 0.03 });
    signs.put(i ? 'specchi' : 'mago', { at: [0, 2.02, r + 0.31], w: 1.8, h: 0.36, power: 2.6, flicker: 1 });
    bulbs.row(40, (t) => [sin(t * 2 * PI * (39 / 40)) * (r * 1.1 + 0.03), 1.76, cos(t * 2 * PI * (39 / 40)) * (r * 1.1 + 0.03)], [GOLD, CREAM], { play: 2, size: 0.085, step: 1 });
    w.lamp({ x: 0, z: r + 0.5, y: 1.5, color: i ? 0xff70c0 : 0xa080ff, power: 2, reach: 3.2 });
  }));

  // --- Le bancarelle ---
  map.walls.forEach((b, i) => w.prop(b, b.w / 2, 3.2, () => stand(w, signs, bulbs, STANDS[i], [b.w, b.h, b.d], [RED, 0x2486a8, 0x7a54d0, 0xe0508c, 0xd88a20][i])));
  // Palloncini legati alle bancarelle.
  const balloon = lathe([[0, -0.3], [0.03, -0.3], [0.02, -0.26], [0.1, -0.2], [0.2, -0.05], [0.235, 0.08], [0.2, 0.22], [0.11, 0.3], [0, 0.325]], 20);
  const cluster = (x: number, y: number, z: number, n: number, seed: number) => { for (let i = 0; i < n; i++) { const [dx, dy, dz] = [(chance(i, seed) - 0.5) * 0.9, 1.1 + chance(i, seed + 1) * 0.8, (chance(i, seed + 2) - 0.5) * 0.7]; w.add(rod([x, y, z], [x + dx, y + dy - 0.28, z + dz], 0.005, 0.005, 3), 'telo', { tint: CREAM }); w.add(balloon, 'plastica', { at: [x + dx, y + dy, z + dz], tilt: [dz * 0.4, 0, -dx * 0.4], tint: CANDY[(i + seed) % 4], rough: 0.35, sway: 0.05 }); } };
  map.walls.forEach((b, i) => w.prop(b, b.w / 2, 3.4, () => cluster((i % 2 ? 1 : -1) * (b.w / 2 - 0.1), 1, b.d / 2 - 0.1, 5, i * 5 + 3)));

  // --- Archi luminosi all'imbocco dei due moli lontani ---
  ways.slice(0, 2).forEach((b, i) => w.within({ at: [b.x, 0, b.z], turn: b.turn }, () => {
    const x = b.w / 2 + 0.32;
    const [tint, glow] = [[0x2486a8, AQUA], [0x6a48c0, VIOLET]][i];
    const arch = (y: number, r: number) => (t: number): P3 => [-cos(t * PI) * r, 2.5 + y + sin(t * PI) * 1.25, 0];
    const mid = w.spot(0, 0, 0);
    w.hide({ x: mid[0], z: mid[2] }, 2.9, 4.6, () => {
      for (const s of [-1, 1]) {
        w.add(lathe([[0, -0.4], [0.26, -0.4], [0.26, 0.3], [0.17, 0.4], [0.14, 2.2], [0.2, 2.3], [0.2, 2.5], [0, 2.6]], 14), 'verniciato', { at: [s * x, 0, 0], tint: CREAM });
        for (let k = 0; k < 5; k++) w.add(ring(0.165, 0.035, 16, 5), 'verniciato', { at: [s * x, 0.6 + k * 0.38, 0], tilt: [PI / 2 + 0.3, 0, 0], tint });
        bulbs.row(8, (t) => [s * (x - 0.17), 0.5 + t * 1.8, 0.1], [glow], { play: 3, size: 0.1, step: 0.13 });
      }
      for (const [y, dr] of [[0, 0], [0.42, 0.1]]) w.add(pipe(Array.from({ length: 13 }, (_, k) => arch(y, x + dr)(k / 12)), 0.055, 7, 30), 'verniciato', { tint });
      for (let k = 0; k < 14; k++) w.add(rod(arch(0, x)(k / 14), arch(0.42, x + 0.1)((k + 0.5) / 14), 0.022, 0.022, 5), 'verniciato', { tint: CREAM });
      bulbs.row(30, arch(0.46, x + 0.14), [GOLD, glow], { play: 1, size: 0.12 });
      bulbs.row(26, arch(-0.05, x - 0.05), [CREAM], { play: 1, size: 0.09 });
      w.box('legno', [3.5, 0.62, 0.1], [0, 3.3, 0], { tint: 0x2c1440, bevel: 0.04 });
      for (const f of [0, PI]) signs.put(`molo${i}`, { at: [0, 3.3, f ? -0.07 : 0.07], turn: f, w: 3.3, h: 0.56, power: 2.6, flicker: 1 });
      for (const f of [0, PI]) signs.put('stella', { at: [0, 4.32, f ? -0.05 : 0.05], turn: f, w: 0.95, h: 0.95, power: 2.4, flicker: 0 });
      w.add(plate([[0, 0.3], [0.1, 0.1], [0.3, 0.08], [0.14, -0.06], [0.2, -0.28], [0, -0.15], [-0.2, -0.28], [-0.14, -0.06], [-0.3, 0.08], [-0.1, 0.1]], 0.06, 0.01), 'legno', { at: [0, 4.3, 0], size: 1.4, tint: 0x2c1440 });
    });
    w.lamp({ x: 0, z: 0, y: 2.6, color: glow, power: 1.6, reach: 4.5 });
  }));

  // --- Panchine e cestini contro i parapetti, dove non passa nessuno ---
  const quiet = rim.filter((p) => hypot(p.x, p.z) < plaza.r + 1 && p.z < 9 && map.entries.every((e) => hypot(e.x - p.x, e.z - p.z) > 2.2) && map.walls.every((b) => hypot(b.x - p.x, b.z - p.z) > 2.8) && !landing(map, p, 1.6, 1.6));
  quiet.filter((_, i) => i % 6 === 2).forEach((p, i) => w.within({ at: [p.x - sin(p.a) * 0.3, 0, p.z - cos(p.a) * 0.3], turn: p.a + PI }, () => {
    if (i % 3 === 2) { w.add(lathe([[0, 0], [0.2, 0], [0.24, 0.06], [0.25, 0.7], [0.29, 0.74], [0.27, 0.78], [0.12, 0.9], [0, 0.92]], 16), 'verniciato', { tint: 0x2a7a92 }); w.add(ring(0.26, 0.02, 18, 5), 'plastica', { at: [0, 0.5, 0], tilt: [PI / 2, 0, 0], ...GILT }); return; }
    for (const s of [-0.6, 0.6]) w.add(pipe([[s, 0, 0.2], [s, 0.24, 0.12], [s, 0.42, 0.22], [s, 0.42, -0.1], [s, 0.86, -0.2]], 0.026, 6, 16), 'plastica', { tint: 0x6a6ab4, metal: 0.3 });
    for (let k = 0; k < 4; k++) w.box('legno', [1.5, 0.035, 0.08], [0, 0.45, 0.2 - k * 0.1], { tint: 0xd08a5a });
    for (let k = 0; k < 3; k++) w.box('legno', [1.5, 0.08, 0.035], [0, 0.56 + k * 0.12, -0.14 - k * 0.03], { tint: 0xd08a5a });
  }));

  // --- Le zattere dei compagni: pedane tonde da autoscontro, con i galleggianti e le luci ---
  map.asides.forEach((a, i) => w.within({ at: [a.x, a.y, a.z] }, () => {
    const tint = CANDY[i % 4];
    w.add(cyl(a.r, a.r, 0.2, 36), 'tavolato', { at: [0, -0.1, 0], tint: 0xd8a47c });
    w.add(cyl(a.r * 0.62, a.r * 0.62, 0.02, 30), 'verniciato', { at: [0, 0.004, 0], tint: 0xb89a90 });
    w.add(cyl(a.r * 0.56, a.r * 0.56, 0.02, 30), 'tavolato', { at: [0, 0.008, 0], tint: 0xd8a47c });
    for (let k = 0; k < 16; k++) w.add(new THREE.TorusGeometry(a.r + 0.06, 0.17, 7, 4, PI / 8).rotateX(PI / 2).rotateY((k / 16) * PI * 2), 'plastica', { at: [0, -0.12, 0], tint: k % 2 ? CREAM : tint });
    for (const p of around(7, a.r * 0.8, i)) w.add(cyl(0.34, 0.34, 1.1, 12), 'arrugginito', { at: [p.x, -0.62, p.z], tilt: [0, p.a, PI / 2], tint: 0x5a8ab0 });
    bulbs.row(28, (t) => [sin(t * 2 * PI * (27 / 28)) * (a.r + 0.2), 0.02, cos(t * 2 * PI * (27 / 28)) * (a.r + 0.2)], [tint, CREAM], { play: 2, size: 0.11, step: 1 });
    for (const p of around(3, a.r + 0.2, i + 0.5)) w.add(rod([p.x, -0.1, p.z], [p.x, 0.9, p.z], 0.035, 0.03, 6), 'verniciato', { tint: CREAM });
    w.lamp({ x: 0, z: 0, y: 0.6, color: tint, power: 1, reach: a.r + 1 });
  }));

  // --- Il mare, le fontane colorate e i pedalò a forma di cigno ---
  w.root.add(sheet(waterMaterial(shared, { deep: 0x1c2a6a, shallow: 0x4a6ab8, waves: 0.3, speed: 0.8, foam: 0.03, flow: [0.5, 0.7] }), 520, SEA, 0, -80));
  const fountains = [[-10.5, -30], [10.5, -30], [-27.5, -6], [27.5, -6]];
  w.root.add(jet(shared, fountains.flatMap(([x, z], i) => [
    { at: [x, SEA + 0.5, z] as P3, count: 260, speed: [12.2, 14.2] as [number, number], spread: 0.55, life: 2.9, size: [0.07, 0.2] as [number, number], colors: [[0xffb0d8, 0xff6aa8], [0xa8f0ff, 0x4ab8ff]][i % 2] as [number, number], opacity: 0.6 },
    ...around(7, 2.1, i).map((p) => ({ at: [x + p.x, SEA + 0.4, z + p.z] as P3, count: 46, speed: [6.6, 7.4] as [number, number], spread: 0.3, life: 1.6, size: [0.06, 0.16] as [number, number], colors: [[0xffe0a0, 0xffb060], [0xd8c0ff, 0x9a78ff]][i % 2] as [number, number], opacity: 0.55 })),
  ])));
  for (const [x, z] of fountains) { w.within({ at: [x, SEA, z] }, () => { w.add(lathe([[0, 0.3], [2.4, 0.3], [2.7, 0.5], [2.9, 0.4], [2.9, -0.3], [0, -0.3]], 30), 'intonaco', { tint: 0xc8b4c4, far: true }); w.add(lathe([[0.9, 0.3], [0.5, 0.6], [0.3, 0.9], [0.5, 1.1], [0, 1.1]], 16), 'intonaco', { tint: 0xe0ccd4, far: true }); bulbs.row(30, (t) => [sin(t * 6.07) * 2.92, 0.5, cos(t * 6.07) * 2.92], [AQUA, PINK], { size: 0.16, play: 3, step: 0.1 }); }); puffs.push({ at: [x, SEA + 1, z], size: 3.4, tint: 0xd8c8f0, wide: 1.5 }); w.lamp({ x, z, y: SEA + 2, color: x < 0 ? 0xff80c0 : 0x80d0ff, power: 2.6, reach: 6 }); }
  const swans = w.copies(6, (p) => {
    p.add(loft([[-1.1, 0.12, 0.3, 0.66, 2], [-0.9, 0.5, 0, 0.6, 2.4], [-0.2, 0.66, -0.12, 0.5, 2.6], [0.6, 0.5, -0.05, 0.5, 2.4], [1, 0.16, 0.14, 0.5, 2]], 18), 'plastica', { tint: 0xfff4f0 });
    p.add(taper([[0.8, 0.4, 0], [1.25, 0.9, 0], [0.92, 1.5, 0], [1.2, 1.86, 0]], (t) => 0.19 - t * 0.09, 9, 16), 'plastica', { tint: 0xfff4f0 });
    p.add(new THREE.IcosahedronGeometry(0.17, 2), 'plastica', { at: [1.24, 1.86, 0], size: [1.3, 0.9, 0.9], tint: 0xfff4f0 });
    p.add(new THREE.ConeGeometry(0.08, 0.26, 8), 'plastica', { at: [1.5, 1.8, 0], tilt: [0, 0, -PI / 2 - 0.25], tint: 0xff8a30 });
    for (const s of [-1, 1]) { p.add(plate([[-0.9, 0], [0.5, 0], [0.3, 0.4], [-0.2, 0.52], [-1, 0.72]], 0.08, 0.03), 'plastica', { at: [-0.1, 0.34, s * 0.62], tilt: [s * -0.24, 0, 0], tint: 0xffe4e4 }); p.box('telo', [0.5, 0.42, 0.44], [-0.1, 0.62, s * 0.24], { tint: s > 0 ? RED : 0x2486a8 }); }
  }, { shadow: false });
  const [m, q, e, at, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
  const nest = [[-4.6, -25.5], [4.2, -27], [-16.4, -23.6], [22.6, -19.6], [-24.5, 3], [24.6, 2.4]];
  w.moving.push((t) => { nest.forEach(([x, z], i) => swans.set(i, m.compose(at.set(x + sin(t * 0.13 + i) * 1.4, SEA + 0.1 + sin(t * 1.1 + i * 2) * 0.06, z + cos(t * 0.11 + i * 2) * 1.1), q.setFromEuler(e.set(sin(t * 0.9 + i) * 0.05, i * 1.3 + sin(t * 0.09 + i) * 0.9, sin(t * 1.2 + i * 3) * 0.04)), one))); swans.done(); });

  // --- Al largo: la passerella che unisce le attrazioni ---
  w.box('legno', [112, 0.5, 5], [2, -2.4, -39], { far: true, tint: 0x8a5c44 });
  for (let i = 0; i < 26; i++) for (const s of [-2, 2]) w.add(rod([-52 + i * 4.4, SEA - 1, -39 + s], [-52 + i * 4.4, -2.4, -39 + s], 0.26, 0.22, 7), 'corteccia', { far: true, tint: 0x8a6a5c });
  for (let i = 0; i < 90; i++) w.box('verniciato', [0.09, 1, 0.09], [-53 + i * 1.24, -1.7, -36.6], { far: true, tint: 0xefe2da, bevel: 0 });
  w.box('verniciato', [112, 0.1, 0.12], [2, -1.2, -36.6], { far: true, tint: 0xefe2da });
  bulbs.row(112, (t) => [-53.5 + t * 111, -1.06, -36.55], CANDY, { size: 0.2, play: 3, step: 0.07 });
  for (let i = 0; i < 12; i++) w.within({ at: [-50 + i * 9.4, -2.15, -38.4] }, () => { w.add(shaft, 'plastica', { far: true, tint: 0x6a6ab4, metal: 0.3 }); for (const s of [-1, 1]) { w.add(new THREE.IcosahedronGeometry(0.2, 1), 'energia', { at: [s * 0.4, TALL - 0.1, 0], tint: 0xffd9a0, glow: 2.6, far: true }); } signs.put('faro', { at: [0, TALL - 0.1, 0.2], w: 3.4, h: 3, power: 0.6, flicker: 9, tint: WARM }); });
  [[-45, 1, 3], [-36, 3, 2], [13, 4, 0], [22, 0, 4], [35, 1, 1], [48, 3, 2]].forEach(([x, main, kind]) => w.within({ at: [x, -2.15, -39.2] }, () => stand(w, signs, bulbs, STANDS[kind], [3.4, 2.4, 1.8], [RED, 0x2486a8, 0x7a54d0, 0xe0508c, 0xd88a20][main], true)));

  // --- La grande insegna ---
  w.within({ at: [-1.6, -2.2, -41.6] }, () => {
    const far = true;
    for (const s of [-1, 1]) w.within({ at: [s * 9.2, 0, 0] }, () => {
      for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) w.add(rod([x, 0, z], [x, 13, z], 0.12, 0.12, 6), 'verniciato', { tint: 0x8a3a80, far });
      for (let y = 0; y < 13; y += 1.3) for (const z of [-0.6, 0.6]) { w.add(rod([-0.6, y, z], [0.6, y + 1.3, z], 0.055, 0.055, 5), 'verniciato', { tint: 0xc05a9a, far }); w.add(rod([0.6, y, z], [-0.6, y + 1.3, z], 0.055, 0.055, 5), 'verniciato', { tint: 0xc05a9a, far }); }
      bulbs.row(26, (t) => [0, 0.5 + t * 12.3, 0.72], [PINK, GOLD], { size: 0.26, play: 3, step: 0.08 });
      w.add(new THREE.IcosahedronGeometry(0.62, 2), 'energia', { at: [0, 13.7, 0], tint: 0xffc070, glow: 1.9, far });
      signs.put('faro', { at: [0, 13.7, 0.7], w: 6, h: 6, power: 0.7, flicker: 9, tint: WARM });
    });
    const top = (t: number, up = 0): P3 => [(t - 0.5) * 18.4, 12.4 + up + sin(t * PI) * 2.2, 0];
    for (const up of [0, 0.9]) w.add(pipe(Array.from({ length: 11 }, (_, k) => top(k / 10, up)), 0.13, 6, 40), 'verniciato', { tint: 0x8a3a80, far });
    for (let k = 0; k < 24; k++) w.add(rod(top(k / 24), top((k + 0.5) / 24, 0.9), 0.05, 0.05, 5), 'verniciato', { tint: 0xc05a9a, far });
    bulbs.row(64, (t) => top(t, 1.1), [GOLD, CREAM], { size: 0.26, play: 1 });
    w.box('legno', [16.4, 3.9, 0.3], [0, 11, 0.1], { tint: 0x221036, far, bevel: 0.1 });
    w.box('verniciato', [16.8, 0.24, 0.5], [0, 9, 0.1], { ...GILT, far });
    signs.put('insegna', { at: [0, 11.05, 0.35], w: 15.6, h: 3.9, power: 2.5, flicker: 0 });
    for (const y of [9.2, 12.86]) bulbs.row(56, (t) => [(t - 0.5) * 16.2, y, 0.34], [GOLD, CREAM], { size: 0.2, play: 1 });
    signs.put('stella', { at: [0, 16.3, 0.4], w: 3.4, h: 3.4, power: 2.2 });
  });

  // --- La ruota panoramica: gira piano, e le cabine restano dritte ---
  const [WX, WY, WZ, WR] = [-22, 7.9, -60, 11.4];
  const CABS = 16;
  w.within({ at: [WX, 0, WZ] }, () => deckFar(w, 7.5, -3.4));
  w.within({ at: [WX, WY, WZ] }, () => {
    const far = true;
    for (const z of [-1.9, 1.9]) for (const s of [-1, 1]) { w.add(rod([s * 5.4, -11.2, z * 1.7], [s * 0.3, 0.2, z], 0.36, 0.26, 10), 'verniciato', { tint: CREAM, far }); w.add(rod([s * 2.9, -5.6, z * 1.36], [-s * 2.9, -5.6, z * 1.36], 0.13, 0.13, 7), 'verniciato', { tint: 0xe08ab8, far }); }
    w.add(cyl(0.62, 0.62, 4.6, 20), 'acciaio', { tilt: [PI / 2, 0, 0], far });
    for (const s of [-1, 1]) bulbs.row(24, (t) => [s * (5.3 - t * 4.9), -11 + t * 11, 3.6 - t * 1.4], [0xffd48a], { size: 0.24, play: 3, step: 0.09 });
    const wheel = w.part((p) => {
      for (const z of [-1.3, 1.3]) {
        for (const [r, thick] of [[WR, 0.14], [WR * 0.86, 0.1], [WR * 0.3, 0.1]]) p.add(ring(r, thick, 72, 7), 'verniciato', { at: [0, 0, z], tint: 0xf07ab0, far });
        for (let i = 0; i < CABS; i++) { const a = (i / CABS) * PI * 2; const b = ((i + 0.5) / CABS) * PI * 2; p.add(rod([sin(a) * 0.5, cos(a) * 0.5, z], [sin(a) * WR, cos(a) * WR, z], 0.075, 0.075, 6), 'verniciato', { tint: CREAM, far }); p.add(rod([sin(a) * WR, cos(a) * WR, z], [sin(b) * WR * 0.86, cos(b) * WR * 0.86, z], 0.05, 0.05, 5), 'verniciato', { tint: 0xf07ab0, far }); p.add(rod([sin(b) * WR * 0.86, cos(b) * WR * 0.86, z], [sin(b + PI / CABS) * WR, cos(b + PI / CABS) * WR, z], 0.05, 0.05, 5), 'verniciato', { tint: 0xf07ab0, far }); }
      }
      for (let i = 0; i < CABS; i++) { const a = (i / CABS) * PI * 2; p.add(rod([sin(a) * WR, cos(a) * WR, -1.3], [sin(a) * WR, cos(a) * WR, 1.3], 0.08, 0.08, 6), 'acciaio', { far }); }
      p.add(cyl(1.5, 1.5, 0.3, 28), 'verniciato', { at: [0, 0, 1.5], tilt: [PI / 2, 0, 0], tint: 0x3a1440, far });
      const own = new Bulbs(p);
      for (let i = 0; i < CABS; i++) { const a = (i / CABS) * PI * 2; own.row(15, (t) => [sin(a) * (1.8 + t * (WR * 0.84 - 1.8)), cos(a) * (1.8 + t * (WR * 0.84 - 1.8)), 1.42], [CANDY[i % 4]], { size: 0.3, play: 3, step: 0.075 }); }
      own.row(112, (t) => [sin(t * PI * 2 * (111 / 112)) * (WR + 0.1), cos(t * PI * 2 * (111 / 112)) * (WR + 0.1), 1.42], [GOLD, CREAM, PINK], { size: 0.27, play: 1 });
      own.row(72, (t) => [sin(t * PI * 2 * (71 / 72)) * WR * 0.86, cos(t * PI * 2 * (71 / 72)) * WR * 0.86, 1.42], [0xffb0d8], { size: 0.22, play: 0 });
      own.finish();
    }, { shadow: false });
    signs.put('stella', { at: [0, 0, 1.72], w: 3, h: 3, power: 2.2 });
    const cabs = w.copies(CABS, (p) => {
      p.add(loft([[-0.9, 0.5, -1.5, -0.6, 3], [-0.72, 0.86, -1.8, -0.4, 4], [0.72, 0.86, -1.8, -0.4, 4], [0.9, 0.5, -1.5, -0.6, 3]], 18), 'plastica', { tint: 0xffffff, far });
      p.box('energia', [1.3, 0.5, 1.76], [0, -0.16, 0], { tint: 0xffc888, glow: 0.9, far, bevel: 0.05 });
      for (const [x, z] of [[-0.7, -0.84], [0.7, -0.84], [0.7, 0.84], [-0.7, 0.84]]) p.box('acciaio', [0.09, 0.7, 0.09], [x, -0.12, z], { far });
      p.add(lathe([[1.16, 0.2], [0.8, 0.42], [0.2, 0.56], [0, 0.6]], 16), 'plastica', { tint: 0xfff0e0, far });
      p.add(rod([0, 0.5, -1], [0, 0.5, 1], 0.05, 0.05, 5), 'acciaio', { far });
    }, { shadow: false, tint: (i) => CANDY[i % 4] });
    const size = new THREE.Vector3(0.95, 0.95, 0.95);
    w.moving.push((t) => {
      const a = t * 0.085;
      wheel.rotation.z = -a;
      for (let i = 0; i < CABS; i++) { const b = a + (i / CABS) * PI * 2; cabs.set(i, m.compose(at.set(sin(b) * WR, cos(b) * WR - 0.5, 0), q.setFromEuler(e.set(0, 0, sin(t * 0.9 + i) * 0.05)), size)); }
      cabs.done();
    });
  });

  // --- Le montagne russe: la pista si inclina da sola secondo la velocità, e il treno la percorre come farebbe davvero ---
  const track = new THREE.CatmullRomCurve3(([[18, 0.4, -45.6], [30, 0.4, -45], [44, 0.8, -46], [57, 3, -52], [61, 8.4, -62], [55, 15, -70], [46, 17.6, -73], [37, 12.6, -73.4], [30, 3.4, -72.6], [25, 0.8, -72], [19.4, 5.2, -71.4], [24, 9.6, -70.6], [28.6, 5.2, -69.8], [23.4, 0.8, -69], [14, 3.4, -67], [7.4, 11, -61.6], [5.4, 8.6, -54.6], [9, 2.6, -48.6]] as P3[]).map((p) => new THREE.Vector3(...p)), true, 'centripetal');
  const N = 420;
  const long = track.getLength();
  const points = track.getSpacedPoints(N).slice(0, N);
  const gap = long / N;
  const peak = max(...points.map((p) => p.y));
  const lift = (i: number) => i < N * 0.36 && points[i].y < peak - 0.3 && i > N * 0.1;
  const speed = points.map((p, i) => (lift(i) ? 4.6 : max(4.6, sqrt(2 * 9.8 * 0.72 * (peak - p.y)))));
  const ups = points.map((p, i) => {
    const [a, b] = [points[(i + N - 5) % N], points[(i + 5) % N]];
    const bend = a.clone().add(b).sub(p.clone().multiplyScalar(2)).divideScalar((gap * 5) ** 2).multiplyScalar(speed[i] ** 2);
    return bend.add(new THREE.Vector3(0, 9.8, 0)).normalize();
  });
  const frames = points.map((p, i) => {
    const up = new THREE.Vector3();
    for (let k = -6; k <= 6; k++) up.add(ups[(i + k + N) % N]);
    const ahead = points[(i + 1) % N].clone().sub(points[(i + N - 1) % N]).normalize();
    const side = ahead.clone().cross(up).normalize();
    return { p, ahead, side, up: side.clone().cross(ahead) };
  });
  const along = (dx: number, dy: number): P3[] => frames.filter((_, i) => i % 3 === 0).map((f) => f.p.clone().addScaledVector(f.side, dx).addScaledVector(f.up, dy).toArray() as P3);
  for (const s of [-0.55, 0.55]) w.add(pipe(along(s, 0), 0.085, 6, 420, true), 'verniciato', { tint: 0x38c0d8, far: true });
  w.add(pipe(along(0, -0.5), 0.2, 7, 420, true), 'verniciato', { tint: 0xe8508c, far: true });
  const basis = new THREE.Matrix4();
  const facing = (i: number, off: number): { at: P3; tilt: P3 } => { const f = frames[i % N]; const turn = new THREE.Euler().setFromRotationMatrix(basis.makeBasis(f.side, f.up, f.ahead.clone().negate())); return { at: f.p.clone().addScaledVector(f.up, off).toArray() as P3, tilt: [turn.x, turn.y, turn.z] }; };
  const tie = merge([slab(1.24, 0.07, 0.12, 0), rod([-0.5, 0, 0], [0, -0.46, 0], 0.045, 0.045, 5), rod([0.5, 0, 0], [0, -0.46, 0], 0.045, 0.045, 5)].map((g) => (g.index ? g.toNonIndexed() : g)), ['position', 'normal']);
  w.scatter(tie, 'verniciato', N / 2, (i) => ({ ...facing(i * 2, 0), size: 1, tint: 0xf4e4f0 }), { shadow: false });
  frames.forEach((f, i) => {
    if (i % 3 === 0) bulbs.add(f.p.clone().addScaledVector(f.side, 0.72).toArray() as P3, i % 2 ? AQUA : 0xffffff, { size: 0.2, play: 1, phase: i / 24 });
    if (i % 3 === 1) bulbs.add(f.p.clone().addScaledVector(f.side, -0.72).toArray() as P3, i % 2 ? AQUA : 0xffffff, { size: 0.2, play: 1, phase: i / 24 });
    // Piloni a traliccio dove la pista non è capovolta.
    if (i % 9 || f.up.y < 0.35) return;
    const [x, y, z] = [f.p.x - f.up.x * 0.6, f.p.y - 0.6, f.p.z];
    const foot = 0.7 + max(0, y) * 0.13;
    for (const s of [-1, 1]) w.add(rod([x + f.side.x * s * foot, SEA - 1, z + f.side.z * s * foot], [x + f.side.x * s * 0.12, y, z + f.side.z * s * 0.12], 0.13, 0.1, 6), 'verniciato', { tint: 0xf4e4f0, far: true });
    for (let k = 1, n = down((y - SEA) / 2.6); k <= n; k++) { const t = k / (n + 1); const wide = foot * (1 - t) + 0.12 * t; const at2 = SEA + (y - SEA) * t; w.add(rod([x - f.side.x * wide, at2, z - f.side.z * wide], [x + f.side.x * wide, at2, z + f.side.z * wide], 0.05, 0.05, 5), 'verniciato', { tint: 0xd8b8d8, far: true }); }
  });
  // Quanto ci mette il treno a ogni passo: piano in salita, in picchiata in discesa.
  const clock = [0];
  for (let i = 0; i < N; i++) clock.push(clock[i] + gap / speed[i]);
  const lap = clock[N];
  const where = (time: number) => { const t = ((time % lap) + lap) % lap; let [a, b] = [0, N]; while (b - a > 1) { const c = (a + b) >> 1; if (clock[c] <= t) a = c; else b = c; } return a + (t - clock[a]) / (clock[a + 1] - clock[a]); };
  const CARS = 6;
  const train = w.copies(CARS, (p) => {
    const far = true;
    p.add(loft([[-1, 0.4, 0.14, 0.62, 3], [-0.85, 0.56, 0.08, 0.86, 3.4], [0.5, 0.58, 0.08, 0.8, 3.4], [0.95, 0.42, 0.12, 0.6, 3], [1.1, 0.16, 0.2, 0.4, 2.4]], 18).rotateY(PI / 2), 'plastica', { tint: 0xffffff, far });
    for (const z of [-0.36, 0.44]) for (const s of [-0.26, 0.26]) { p.add(new THREE.IcosahedronGeometry(0.15, 1), 'plastica', { at: [s, 1.24, z], tint: 0xffe0c8, far }); p.add(cyl(0.13, 0.18, 0.4, 8), 'telo', { at: [s, 0.95, z], tint: s > 0 ? 0xffe070 : 0x70d8f0, far }); for (const k of [-1, 1]) p.add(rod([s + k * 0.12, 1.06, z], [s + k * 0.17, 1.56, z], 0.035, 0.03, 5), 'plastica', { tint: 0xffe0c8, far }); }
    p.box('energia', [0.8, 0.07, 0.06], [0, 0.3, -1.06], { tint: 0xfff0c0, glow: 4, far, bevel: 0 });
  }, { shadow: false, tint: (i) => (i ? [RED, 0xffa030][i % 2] : 0x30c060) });
  const back = new THREE.Vector3();
  w.moving.push((t) => {
    const head = where(t);
    for (let i = 0; i < CARS; i++) {
      const s = (((head - (i * 2.25) / gap) % N) + N) % N;
      const k = down(s);
      const [f, n] = [frames[k], frames[(k + 1) % N]];
      const u = s - k;
      basis.makeBasis(f.side, f.up, back.copy(f.ahead).negate());
      train.set(i, basis.setPosition(f.p.x + (n.p.x - f.p.x) * u, f.p.y + (n.p.y - f.p.y) * u, f.p.z + (n.p.z - f.p.z) * u));
    }
    train.done();
  });
  // La stazione, con il drago.
  w.within({ at: [25, -2.2, -45.2] }, () => {
    const far = true;
    w.box('legno', [15, 0.4, 5], [0, 0.6, 0], { tint: 0x8a5c44, far });
    for (const x of [-6.6, -2.2, 2.2, 6.6]) for (const z of [-2, 2]) w.add(rod([x, -2, z], [x, 5, z], 0.14, 0.12, 8), 'verniciato', { tint: CREAM, far });
    for (let k = 0; k < 18; k++) w.add(plate([[-2.7, 0], [2.7, 0], [0, 1.3]], 0.86, 0), 'telo', { at: [-7.3 + k * 0.86, 5, 0], turn: PI / 2, tint: k % 2 ? CREAM : 0x2aa890, far });
    w.box('legno', [6, 1.2, 0.2], [0, 6.2, 2.2], { tint: 0x22102c, far });
    signs.put('drago', { at: [0, 6.2, 2.34], w: 5.7, h: 1.05, power: 2.6, flicker: 1 });
    bulbs.row(52, (t) => [(t - 0.5) * 15, 4.9, 2.75], [GOLD, CREAM], { size: 0.2, play: 1 });
  });

  // --- Il calcinculo: la corona gira e i seggiolini si aprono a ventaglio ---
  w.within({ at: [-41, 0, -52] }, () => {
    const far = true;
    deckFar(w, 6.5, -2.6);
    w.add(lathe([[1.5, -2.6], [1.5, -1.6], [0.9, -1.1], [0.72, 5.4], [1, 5.8]], 20), 'verniciato', { tint: 0x6a48c0, far });
    for (let k = 0; k < 6; k++) bulbs.row(16, (t) => [sin(t * 5 + k * 1.05) * 0.92, -1 + t * 6.2, cos(t * 5 + k * 1.05) * 0.92], [CANDY[k % 4]], { size: 0.22, play: 3, step: 0.07 });
    const top = w.part((p) => {
      stripes(p, [[4.9, 6.3], [3.4, 6.9], [1.7, 7.5], [0.2, 8.6]], 20, [VIOLET, CREAM], { far });
      stripes(p, [[0.9, 5.8], [3, 5.9], [4.9, 6.3]], 20, [0xffc858, 0xe8508c], { far });
      p.add(ring(4.92, 0.13, 48, 7), 'plastica', { at: [0, 6.3, 0], tilt: [PI / 2, 0, 0], ...GILT, far });
      valance(p, 4.92, 6.24, 40, [CREAM, VIOLET], { far, tall: 0.5 });
      const own = new Bulbs(p);
      own.row(72, (t) => [sin(t * 6.196) * 5, 6.34, cos(t * 6.196) * 5], [GOLD, CREAM], { size: 0.24, play: 1 });
      for (let k = 0; k < 20; k += 2) own.row(9, (t) => { const r = 4.7 - t * 4.2; return [sin((k / 20) * PI * 2) * r, 6.5 + t * 1.3 + t * t * 0.6, cos((k / 20) * PI * 2) * r]; }, [PINK], { size: 0.2, play: 3, step: 0.11 });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * PI * 2;
        const [r0, r1] = k % 2 ? [4.6, 7] : [3.5, 5.7];
        const y = k % 2 ? 1.9 : 1.6;
        for (const s of [-0.22, 0.22]) p.add(rod([sin(a) * r0 + cos(a) * s, 6.1, cos(a) * r0 - sin(a) * s], [sin(a) * r1 + cos(a) * s, y, cos(a) * r1 - sin(a) * s], 0.022, 0.022, 4), 'plastica', { tint: 0xd8d0e0, far });
        p.within({ at: [sin(a) * r1, y, cos(a) * r1], tilt: [0, a, 0] }, () => p.within({ tilt: [-0.5, 0, 0] }, () => { p.box('plastica', [0.56, 0.08, 0.46], [0, -0.1, 0], { tint: CANDY[k % 4], far }); p.box('plastica', [0.56, 0.5, 0.07], [0, 0.14, 0.2], { tint: CANDY[k % 4], far }); p.add(cyl(0.14, 0.18, 0.44, 7), 'telo', { at: [0, 0.16, 0], tint: [0x70d8f0, 0xffe070, 0xff90b0][k % 3], far }); p.add(new THREE.IcosahedronGeometry(0.14, 1), 'plastica', { at: [0, 0.5, 0], tint: 0xffe0c8, far }); }));
      }
      own.finish();
    }, { shadow: false });
    w.moving.push((t) => { top.rotation.y = t * 0.72; top.position.y = sin(t * 0.31) * 0.4; });
    w.lamp({ x: 0, z: 0, y: 3, color: 0xc090ff, power: 2, reach: 8 });
  });

  // --- La nave dei pirati, che dondola ---
  w.within({ at: [37, 0, -33] }, () => {
    const far = true;
    deckFar(w, 6.4, -2.8);
    for (const z of [-2.1, 2.1]) for (const s of [-1, 1]) w.add(rod([s * 4, -2.8, z * 1.15], [0, 7.4, z], 0.24, 0.18, 9), 'verniciato', { tint: 0xffb040, far });
    w.add(rod([0, 7.4, -2.5], [0, 7.4, 2.5], 0.26, 0.26, 12), 'acciaio', { far });
    for (const s of [-1, 1]) bulbs.row(22, (t) => [s * 4 * (1 - t), -2.6 + t * 10, 2.55 - t * 0.3], [GOLD, CREAM], { size: 0.2, play: 1 });
    w.within({ at: [0, 7.4, 0] }, () => {
      const ship = w.part((p) => {
        p.add(loft([[-4.3, 0.2, -6.4, -4.3, 2.4], [-3.8, 0.9, -7.4, -4.6, 2.8], [-2, 1.4, -8.5, -5.6, 3], [0, 1.5, -8.9, -6.1, 3], [2, 1.4, -8.5, -5.6, 3], [3.8, 0.8, -7.3, -4.4, 2.8], [4.6, 0.14, -6, -3.6, 2.4]], 20), 'legno', { tint: 0xa05a3a, far });
        for (const s of [-1, 1]) { p.add(pipe([[-4.3, -4.5, s * 0.3], [-2, -5.7, s * 1.45], [0, -6.2, s * 1.56], [2, -5.7, s * 1.45], [4.6, -3.7, s * 0.2]], 0.1, 6, 26), 'plastica', { ...GILT, far }); for (const x of [-2.6, 2.6]) p.add(rod([x, -5.7, s * 1.2], [0, 0, s * 1.4], 0.11, 0.1, 7), 'verniciato', { tint: CREAM, far }); }
        p.add(taper([[4.4, -4.2, 0], [5.2, -2.6, 0], [4.7, -1.5, 0], [5.3, -1, 0]], (t) => 0.4 - t * 0.22, 9, 14), 'plastica', { ...GILT, far });
        for (let i = 0; i < 10; i++) p.add(new THREE.IcosahedronGeometry(0.2, 1), 'plastica', { at: [-3 + down(i / 2) * 1.5, -5.2 + abs(down(i / 2) - 2) * 0.35, i % 2 ? 0.5 : -0.5], tint: 0xffe0c8, far });
        const own = new Bulbs(p);
        for (const s of [-1, 1]) own.row(30, (t) => { const x = -4.2 + t * 8.6; return [x, -6.3 + (x / 4.4) ** 2 * 2.1, s * (1.6 * sqrt(max(0.02, 1 - (x / 4.8) ** 2)))]; }, [GOLD, PINK], { size: 0.2, play: 1 });
        own.finish();
      }, { shadow: false });
      w.moving.push((t) => { ship.rotation.z = sin(t * 0.95) * 0.95; });
    });
    w.lamp({ x: 0, z: 0, y: 2, color: WARM, power: 2, reach: 8 });
  });

  // --- La torre di caduta, dietro l'insegna ---
  w.within({ at: [-5, 0, -76] }, () => {
    const far = true;
    deckFar(w, 5, -3);
    for (const p of around(4, 1.3, PI / 4)) w.add(rod([p.x, -3, p.z], [p.x, 25, p.z], 0.17, 0.15, 7), 'verniciato', { tint: CREAM, far });
    for (let y = -3; y < 25; y += 1.84) for (let k = 0; k < 4; k++) { const [a, b] = [around(4, 1.3, PI / 4)[k], around(4, 1.3, PI / 4)[(k + 1) % 4]]; w.add(rod([a.x, y, a.z], [b.x, y + 1.84, b.z], 0.06, 0.06, 5), 'verniciato', { tint: AQUA, far }); }
    for (const s of [-1, 1]) bulbs.row(60, (t) => [s * 0.95, -2 + t * 27, 1.1], [AQUA, 0xffffff], { size: 0.3, play: 3, step: 0.05 });
    w.add(new THREE.IcosahedronGeometry(1.1, 2), 'energia', { at: [0, 26, 0], tint: 0x80e0ff, glow: 1.6, far });
    signs.put('faro', { at: [0, 27.4, 0.5], w: 9, h: 9, tint: 0xff4060, power: 2, flicker: 6 });
    const cabin = w.part((p) => {
      p.add(ring(2.1, 0.42, 28, 9), 'plastica', { tilt: [PI / 2, 0, 0], tint: 0xffa030, far });
      for (const c of around(12, 2.6)) { p.box('plastica', [0.5, 0.9, 0.2], [c.x, 0, c.z], { turn: c.a, tint: RED, far }); p.add(new THREE.IcosahedronGeometry(0.2, 1), 'plastica', { at: [sin(c.a) * 2.8, 0.4, cos(c.a) * 2.8], tint: 0xffe0c8, far }); }
      const own = new Bulbs(p);
      own.row(30, (t) => [sin(t * 6.07) * 2.6, 0.5, cos(t * 6.07) * 2.6], [GOLD, CREAM], { size: 0.3, play: 2, step: 1 });
      own.finish();
    }, { shadow: false });
    // Sale con calma, resta un attimo in cima, precipita e rimbalza.
    w.moving.push((t) => { const k = (t % 15) / 15; cabin.position.y = k < 0.55 ? -1 + (k / 0.55) * 23 : k < 0.68 ? 22 : k < 0.77 ? 22 - ((k - 0.68) / 0.09) ** 2 * 21 : -1 + abs(sin((k - 0.77) * 34)) * 2 * (1 - (k - 0.77) / 0.23) ** 3; cabin.rotation.y = t * 0.12; });
  });

  // --- Il tendone del circo con i fari che spazzano il cielo ---
  w.within({ at: [-60, 0, -74] }, () => {
    const far = true;
    deckFar(w, 13, -2.8);
    stripes(w, [[11, -2.8], [11, 1.4]], 28, [RED, CREAM], { far });
    stripes(w, [[11.6, 1.2], [8.6, 2.8], [5, 6], [2.2, 9.4], [0.4, 12.4]], 28, [CREAM, RED], { far, steps: 1 });
    valance(w, 11.6, 1.3, 56, [0xffc858, RED], { far, tall: 0.8 });
    for (const [x, z] of [[-4, 0], [4, 0], [0, 0]]) w.within({ at: [x, 0, z] }, () => pennant(w, x ? 7.6 : 12.2, x ? GOLD : AQUA, { size: 3, far }));
    for (let k = 0; k < 28; k += 2) bulbs.row(13, (t) => { const r = 11.4 * (1 - t) ** 1.35 + 0.4; return [sin((k / 28) * PI * 2) * r, 1.5 + t * 11, cos((k / 28) * PI * 2) * r]; }, [GOLD], { size: 0.32, play: 3, step: 0.08 });
    bulbs.row(90, (t) => [sin(t * 6.21) * 11.8, 1.4, cos(t * 6.21) * 11.8], [CREAM, PINK], { size: 0.3, play: 1 });
  });
  for (const [x, z, a, b, k] of [[-60, -84, 0xff8ac8, 0x8a5aff, 0], [-8, -96, 0x8ad8ff, 0x5a7aff, 1], [52, -92, 0xffd890, 0xff7a5a, 2]]) {
    const ray = energy(shared, new THREE.CylinderGeometry(5, 0.4, 90, 18, 1, true).translate(0, 45, 0), 'fascio', { a, b, power: 0.34 });
    ray.position.set(x, -2, z);
    w.root.add(ray);
    w.moving.push((t) => { ray.rotation.set(sin(t * 0.17 + k * 2) * 0.22 - 0.1, 0, sin(t * 0.23 + k * 1.7) * 0.6); });
  }

  // --- La costa: colline scure, paese illuminato, faro che gira; yacht alla fonda ---
  const coast = (x: number, z: number) => -6 + 15 * min(1, max(0, (-z - 128 + sin(x * 0.03) * 12) / 34)) * (0.5 + fbm(x * 0.018, 3, z * 0.018, 4) * 1.1);
  w.add(hill(460, 90, 90, 18, (x, z) => coast(x, z - 165)), 'roccia', { at: [0, 0, -165], far: true, tint: 0x6a5a8a });
  for (let i = 0; i < 150; i++) {
    const x = (chance(i, 201) - 0.5) * 330;
    const z = -132 - chance(i, 202) ** 1.5 * 30;
    const y = max(SEA + 1, coast(x, z));
    const [a, h, d] = [3 + chance(i, 203) * 3, 2.4 + chance(i, 204) * 3.4, 3 + chance(i, 205) * 2];
    w.box('intonaco', [a, h, d], [x, y + h / 2 - 0.6, z], { far: true, tint: [0x9a7a94, 0x8a7ca8, 0xa88a90][i % 3], turn: chance(i, 206) - 0.5, bevel: 0 });
    w.add(new THREE.ConeGeometry(a * 0.76, 1.5, 4).rotateY(PI / 4), 'intonaco', { at: [x, y + h + 0.1, z], far: true, tint: 0x7a3a50, turn: chance(i, 206) - 0.5 });
    for (let k = 0; k < 3; k++) if (chance(i * 3 + k, 207) > 0.3) bulbs.add([x + (k - 1) * a * 0.3, y + h * (0.3 + chance(k, i) * 0.4) - 0.3, z + d / 2 + 0.6], [0xffc070, 0xffe0b0, 0xffa060][k], { size: 0.62, phase: chance(i, k) });
  }
  bulbs.row(130, (t) => [-170 + t * 340, SEA + 1.8, -126 + sin(t * 9) * 3], [0xffb060], { size: 0.5, step: 0.37 });
  w.within({ at: [72, coast(72, -134), -134] }, () => {
    w.add(lathe([[2, -6], [1.9, 0], [1.2, 12], [1.7, 12.4], [1.7, 13], [1, 13]], 16), 'intonaco', { tint: 0xf0e0e0, far: true });
    for (const y of [2.6, 7.6]) w.add(cyl(1.9 - y * 0.055, 2.02 - y * 0.055, 2.4, 16), 'intonaco', { at: [0, y, 0], tint: RED, far: true });
    w.add(cyl(0.9, 0.9, 1.8, 14), 'energia', { at: [0, 14, 0], tint: 0xfff0c0, glow: 3, far: true });
    w.add(lathe([[1.5, 14.9], [0.2, 16.2], [0, 16.6]], 14), 'intonaco', { tint: RED, far: true });
    signs.put('faro', { at: [0, 14, 1.4], w: 16, h: 16, power: 0.9, flicker: 9, tint: 0xfff0c0 });
    const beam = energy(shared, new THREE.CylinderGeometry(5.5, 0.6, 100, 16, 1, true).translate(0, 50, 0).rotateZ(-PI / 2), 'fascio', { a: 0xfff0c8, b: 0xffd890, power: 0.55 });
    beam.position.set(...w.spot(0, 14, 0));
    w.root.add(beam);
    w.moving.push((t) => { beam.rotation.y = t * 0.5; });
  });
  for (const [x, z, s] of [[-12, -112, 1], [30, -104, 1.25], [66, -96, 0.9], [-70, -108, 1.1]]) w.within({ at: [x, SEA, z], turn: 0.2, size: s }, () => {
    w.add(loft([[-7, 1.5, -0.2, 1.8, 3], [-3, 1.9, -0.5, 1.9, 3], [3, 1.7, -0.4, 2.2, 2.6], [7.6, 0.16, 0.9, 2.8, 2]], 16), 'plastica', { tint: 0xf0e8f4, far: true });
    w.box('plastica', [6, 1.3, 2.6], [-1.6, 2.5, 0], { tint: 0xfff4f8, far: true, bevel: 0.3 });
    w.box('energia', [5.4, 0.5, 2.66], [-1.6, 2.6, 0], { tint: 0xffc070, glow: 1.5, far: true });
    bulbs.row(14, (t) => [-7 + t * 14.4, 2.6 + sin(t * PI) * 4, 0], [0xffe0b0, PINK], { size: 0.3 });
  });

  // --- Palloncini sfuggiti di mano e fuochi d'artificio ---
  const loose = w.copies(16, (p) => { p.add(balloon, 'plastica', { rough: 0.35, size: 1.3, tint: 0xffffff }); p.add(rod([0, -0.38, 0], [0.04, -1.5, 0], 0.006, 0.004, 3), 'telo', { tint: CREAM }); }, { shadow: false, tint: (i) => CANDY[i % 4] });
  w.moving.push((t) => {
    for (let i = 0; i < 16; i++) { const every = 34 + chance(i, 221) * 14; const k = (t / every + chance(i, 222)) % 1; loose.set(i, m.compose(at.set((chance(i, 223) - 0.5) * 50 + k * 6 + sin(t * 0.5 + i) * 0.5, -5 + k * 34, -19 - chance(i, 224) * 22), q.setFromEuler(e.set(sin(t * 0.8 + i) * 0.12, 0, cos(t * 0.7 + i) * 0.12)), one)); }
    loose.done();
  });
  w.scatter(flagA, 'telo', bunting.length, (i) => ({ at: bunting[i].at, turn: bunting[i].turn, size: 1, tint: bunting[i].tint }), { shadow: false, sway: true });
  w.root.add(fireworks(shared, [
    { at: [-50, 21, -124], reach: 9, colors: [0xff5a9a, 0xffe0b0], every: 11, wait: 0 }, { at: [20, 24, -128], reach: 11, colors: [0xffc050, 0xff7040], every: 13, wait: 5 },
    { at: [64, 20, -120], reach: 8, colors: [0x4ad8ff, 0xffffff], every: 12, wait: 8.4 }, { at: [-14, 22, -132], reach: 10, colors: [0xa878ff, 0xff8ad8], every: 14, wait: 11 },
  ], { power: 1.7 }));
  for (let i = 0; i < 18; i++) puffs.push({ at: [(chance(i, 231) - 0.5) * 190, SEA + 1.4 + chance(i, 232), -34 - chance(i, 233) * 84], size: 6 + chance(i, 234) * 8, wide: 2.6 });
  puffs.push(...map.walls.slice(4).flatMap((b) => plume([b.x, 2.6, b.z], { n: 4, size: 0.4, rise: 1.8, time: 4, tint: 0xfff0e0, seed: 9 })));
  signs.finish();
  bulbs.finish();
  w.root.add(planet(shared, { at: [34, 13.6, -100], r: 3.4, a: 0xc4b4c4, b: 0xe4d4d4, rim: 0xffd0c0, light: [-0.75, 0.1, 0.6] }));

  return {
    mood: DUSK, sky: DUSK_SKY,
    grains: [
      { count: 130, box: [26, 9, 22], fall: [0.25, -0.5, 0.1], sway: 0.7, size: [0.035, 0.075], colors: [0xff5a90, 0xffd050], shape: 'card', opacity: 0.95 },
      { count: 130, box: [26, 9, 22], fall: [0.2, -0.42, 0.14], sway: 0.8, size: [0.035, 0.075], colors: [0x4ad0e8, 0xb088ff], shape: 'card', opacity: 0.95 },
      { count: 160, box: [28, 7, 22], fall: [0.1, 0.07, 0], sway: 0.5, size: [0.015, 0.04], colors: [0xffd890, 0xffb0c8], glow: 1.7, shape: 'soft', opacity: 0.55 },
    ],
    smoke: [{ puffs, lit: 0xd89ab0, shade: 0x54407a, opacity: 0.24, torn: 0.6, near: 8, drift: { speed: 0.5, span: 190 } }],
    kick: { color: 0xe0c0a8 },
    wind: [0.9, 0.35, 0.8],
    eye: [0, 3.2, 3], mirror: 1.15, bloom: 0.5, vignette: 0.34, rays: false,
    moods: { Crepuscolo: { mood: DUSK, sky: DUSK_SKY }, 'Tramonto d’oro': { mood: SUNSET, sky: SUNSET_SKY }, 'Notte di festa': { mood: NIGHT, sky: NIGHT_SKY } },
  };
}

/** Pedana rotonda su palafitte per un'attrazione al largo, intorno al punto in cui si costruisce. */
function deckFar(w: Workshop, r: number, y: number) {
  w.add(cyl(r, r, 0.4, 32), 'legno', { at: [0, y, 0], tint: 0x8a5c44, far: true });
  w.add(ring(r, 0.09, 40, 5), 'verniciato', { at: [0, y + 1, 0], tilt: [PI / 2, 0, 0], tint: 0xefe2da, far: true });
  for (const p of around(round(r * 2.4), r)) w.add(rod([p.x, y, p.z], [p.x, y + 1, p.z], 0.05, 0.05, 5), 'verniciato', { tint: 0xefe2da, far: true });
  for (const p of around(round(r * 1.3), r - 0.6, 0.3)) w.add(rod([p.x, SEA - 1, p.z], [p.x, y, p.z], 0.28, 0.24, 7), 'corteccia', { tint: 0x8a6a5c, far: true });
}

export const place: PlaceKit = { textures: ['tavolato', 'lastre', 'assi', 'telo', 'intonaco', 'ferro', 'acciaio', 'corteccia', 'roccia', 'ruggine', 'ghiaccio'], build };
/** Luce e cielo di tutti i giorni, per provarci sopra un personaggio (Character Lab). */
export const daily = { mood: DUSK, sky: DUSK_SKY };
