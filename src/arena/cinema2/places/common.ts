/** Ciò che serve a più di un luogo di Cinema 2.0 (D-108): dove c'è posto, alberi, catene di punti. */
import * as THREE from 'three';
import type { ArenaMap, Box, Disc } from '../../maps';
import { chance, links } from '../../scene-kit';
import type { Vec } from '../../world';
import { crown } from '../green';
import type { Mood } from '../light';
import { taper, type P3 } from '../shapes';
import type { SkyLook } from '../sky';
import type { Workshop } from '../workshop';

const { sin, cos, hypot, abs, PI } = Math;

/** Il punto, visto dal rettangolo: di traverso e per il lungo. */
export const inside = (b: Box, p: Vec): [number, number] => {
  const [c, s] = [cos(b.turn ?? 0), sin(b.turn ?? 0)];
  const [dx, dz] = [p.x - b.x, p.z - b.z];
  return [dx * c - dz * s, dx * s + dz * c];
};
export const within = (b: Box, p: Vec, grow = 0) => {
  const [u, v] = inside(b, p);
  return abs(u) < b.w / 2 + grow && abs(v) < b.d / 2 + grow;
};
/** Il punto è libero da ostacoli, con un margine. */
export const open = (map: ArenaMap, p: Vec, gap = 0.1) => map.blocks.every((b) => hypot(b.x - p.x, b.z - p.z) > b.r + gap) && map.walls.every((b) => !within(b, p, gap));
/** Qui arriva un passaggio: il bordo resta libero. */
export const landing = (map: ArenaMap, p: Vec, side = 0.5, end = 0.6) => links(map).some((b) => { const [u, v] = inside(b, p); return abs(u) < b.w / 2 + side && abs(v) < b.d / 2 + end; });
/** Punto a caso dentro un cerchio, sparso in modo uniforme. */
export const spread = (o: Disc, i: number, seed: number, from = 0, to = 1): Vec & { far: number; a: number } => {
  const a = chance(i, seed) * PI * 2;
  const far = Math.sqrt(from * from + (to * to - from * from) * chance(i, seed + 11)) * o.r;
  return { x: o.x + sin(a) * far, z: o.z + cos(a) * far, far, a };
};

export type Leafy = ReturnType<typeof crown>[number];
/**
 * Tronco contorto con radici e rami; le foglie si aggiungono a `out`, perché quelle di tutti gli alberi si disegnino insieme.
 * Si costruisce intorno a (0, 0, 0) del pezzo in corso.
 */
export function tree(w: Workshop, out: Leafy[], { h = 5, r = 0.4, wide = 2, seed = 1, tints = [0x4f8a3a, 0x6fa84a, 0x3f7434], count = 260, leaf = 0.42, far = false, lean = 0.12, bark = 0xffffff, flat = 0.62 } = {}) {
  const c = (k: number) => chance(k, seed * 3 + 1) - 0.5;
  const top: P3 = [lean * h + c(1) * 0.5, h * 0.66, c(2) * 0.7];
  const trunk: P3[] = [[0, -0.15, 0], [c(3) * 0.3, h * 0.2, c(4) * 0.3], [lean * h * 0.5 + c(5) * 0.4, h * 0.42, c(6) * 0.4], top];
  const look = { tint: bark, far };
  w.add(taper(trunk, (t) => r * (1 - t * 0.55) + r * 0.75 * (1 - t) ** 9, far ? 6 : 10, far ? 8 : 18), 'corteccia', look);
  if (!far) {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + c(i + 10);
      const long = r * (2.2 + chance(i, seed) * 1.3);
      w.add(taper([[sin(a) * r * 0.5, 0.42 * r, cos(a) * r * 0.5], [sin(a) * long * 0.55, 0.14, cos(a) * long * 0.55], [sin(a + 0.25) * long, -0.06, cos(a + 0.25) * long]], (t) => r * 0.34 * (1 - t) + 0.03, 6, 9), 'corteccia', look);
    }
  }
  const boughs = far ? 3 : 6;
  const slot = w.slot;
  const put = (p: P3, size: P3, n: number, k: number) => {
    const at = w.spot(...p);
    out.push(...crown(at, size, n, leaf, tints, seed * 7 + k, slot));
  };
  put([top[0], h * 0.84, top[2]], [wide * 0.72, wide * flat * 0.8, wide * 0.72], Math.round(count * 0.34), 0);
  for (let i = 0; i < boughs; i++) {
    const a = i * (2 * PI / boughs) + c(i + 20) * 0.7 + seed;
    const from = h * (0.4 + 0.05 * (i % 4));
    const k = from / (h * 0.66);
    const start: P3 = [top[0] * k ** 1.4, from, top[2] * k];
    const long = wide * (0.66 + chance(i, seed + 2) * 0.24);
    const end: P3 = [start[0] + sin(a) * long, from + h * (0.16 + chance(i, seed + 4) * 0.14), start[2] + cos(a) * long];
    w.add(taper([start, [(start[0] + end[0]) / 2, (from + end[1]) / 2 - 0.05 * h * c(i), (start[2] + end[2]) / 2], end], (t) => r * 0.42 * (1 - t * 0.8), 6, 8), 'corteccia', look);
    put([end[0], end[1] + 0.2, end[2]], [wide * 0.5, wide * flat * 0.52, wide * 0.5], Math.round((count * 0.66) / boughs), i + 1);
  }
}

/** Il colore del cielo di una rivincita, che in origine è quasi nero, reso pieno e luminoso. */
const vivid = (tint: number) => {
  const c = new THREE.Color(tint);
  return c.multiplyScalar(1 / Math.max(c.r, c.g, c.b, 0.001));
};
/**
 * Lo stesso luogo sotto il cielo di un superboss: foschia, nuvole e luci prendono il suo colore, così ogni rivincita si
 * riconosce. `much`: quanto pesa.
 */
export function haunted(mood: Mood, sky: SkyLook, tint: number, much = 0.6): { mood: Mood; sky: SkyLook } {
  const full = vivid(tint);
  const mix = (hex: number, dim: number, k = much) => {
    const from = new THREE.Color(hex);
    const light = Math.max(from.r, from.g, from.b);
    return from.lerp(full.clone().multiplyScalar(light * dim), k).getHex();
  };
  return {
    mood: {
      ...mood, sun: { ...mood.sun, color: mix(mood.sun.color, 1, much * 0.45) }, fill: { ...mood.fill, color: mix(mood.fill.color, 1.2) },
      sky: mix(mood.sky, 1.1), ground: mix(mood.ground, 1), ambient: mood.ambient * 1.2, haze: mix(mood.haze, 1.1), hazeSun: mix(mood.hazeSun, 1.2),
    },
    sky: {
      ...sky, zenith: mix(sky.zenith, 0.9), mid: mix(sky.mid, 1.1), horizon: mix(sky.horizon, 1.2), low: mix(sky.low, 1),
      sun: sky.sun && { ...sky.sun, color: mix(sky.sun.color, 1, much * 0.5) },
      clouds: sky.clouds && { ...sky.clouds, lit: mix(sky.clouds.lit, 1.15), shade: mix(sky.clouds.shade, 1) },
      nebula: sky.nebula && { ...sky.nebula, a: mix(sky.nebula.a, 1.2), b: mix(sky.nebula.b, 0.9, much * 0.6) },
      aurora: sky.aurora && { ...sky.aurora, a: mix(sky.aurora.a, 1.1), b: mix(sky.aurora.b, 1) },
    },
  };
}
