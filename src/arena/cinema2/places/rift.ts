/**
 * Rift (D-108): cinque frammenti di un continente sospesi nel cielo, con ponti di assi, rovine, cascate che cadono nel vuoto e un
 * mare di nuvole sotto. Dove stanno isole, ponti e ostacoli lo dice `maps.ts`.
 */
import * as THREE from 'three';
import type { Disc } from '../../maps';
import { chance, links, rooms, trace, type G } from '../../scene-kit';
import { plume } from '../air';
import { floor, soft } from '../floor';
import { energy } from '../glow';
import { crown, flowers, grass, leaves, type Tuft } from '../green';
import type { Mood } from '../light';
import type { PlaceKit, Scenery, Site } from '../rig';
import { boulder, cliff, cyl, fbm, lathe, ring, rod, slab, taper, type P3 } from '../shapes';
import type { SkyLook } from '../sky';
import { ribbon, waterfall } from '../water';
import { haunted, landing, open, spread, tree, type Leafy } from './common';

const { PI, sin, cos, hypot, abs, round, max, min } = Math;

const DAY: Mood = {
  sun: { from: [-0.55, 0.62, -0.42], seen: [-0.36, 0.17, -0.92], color: 0xffdca0, power: 4.6 },
  fill: { from: [0.5, 0.4, 0.8], color: 0x9fccff, power: 1.25 },
  sky: 0xa8d4f2, ground: 0x7d8d5c, ambient: 0.85, haze: 0xa6d2e2, hazeSun: 0xffe2a8, clear: 96, floor: -15, thick: 12,
  exposure: 0.92, grade: { shadow: [0, 0.008, 0.022], light: [1, 0.965, 0.886], saturation: 1.1, contrast: 1.04 },
};
const DAY_SKY: SkyLook = {
  zenith: 0x1f6fb8, mid: 0x63b4dc, horizon: 0xf4e3bd, low: 0x86bccb,
  sun: { size: 1.5, color: 0xfff0c8, disc: 26, glow: 1.3 },
  clouds: { lit: 0xfff2da, shade: 0x8fb0cc, cover: 0.52, from: 0, to: 0.7, torn: 0.5, speed: 0.5 },
};
const NIGHT: Mood = {
  sun: { from: [-0.5, 0.66, -0.4], seen: [-0.3, 0.2, -0.93], color: 0xc4b4ff, power: 4.2 },
  fill: { from: [0.6, 0.3, 0.7], color: 0x4fc4d8, power: 1.5 },
  sky: 0x7c7ad0, ground: 0x4a4674, ambient: 1.05, haze: 0x2c2452, hazeSun: 0x9a6ade, clear: 84, floor: -11, thick: 9,
  exposure: 1.35, grade: { shadow: [0.012, 0.005, 0.036], light: [0.965, 0.941, 1], saturation: 1.12, contrast: 1.08 },
};
const NIGHT_SKY: SkyLook = {
  zenith: 0x0a0a2c, mid: 0x241a52, horizon: 0x6a3f92, low: 0x1c1840,
  sun: { size: 2.6, color: 0xe6dcff, disc: 4.5, glow: 0.5 },
  clouds: { lit: 0x8a78c8, shade: 0x1c1640, cover: 0.44, from: 0, to: 0.6, torn: 0.6, speed: 0.4 },
  stars: 1, nebula: { a: 0x7a2fb0, b: 0x1f8fb0, much: 0.9 }, aurora: { a: 0x38e0b0, b: 0x9a4aff, much: 0.55 },
};

const ROCK = 0xd9c8b0;
const LEAVES = [0x5a8c38, 0x7aa644, 0x437a34, 0x93b04c];
const BLOSSOM = [0xf2a8c0, 0xffd0dc, 0xe488ac];

function build({ w, map, mission, shared }: Site): Scenery {
  const islands = rooms(map) as Disc[];
  const [south, islet, west, east, temple] = islands;
  const crossings = links(map);
  const dark = mission.sky !== undefined;
  const night = { mood: NIGHT, sky: NIGHT_SKY };
  const now = mission.duel ? haunted(NIGHT, NIGHT_SKY, mission.sky!) : dark ? night : { mood: DAY, sky: DAY_SKY };
  const foliage: Leafy[] = [];
  const needles: Leafy[] = [];

  // --- Pavimenti: prato con sentieri consumati, e la piazza di pietra del tempio ---
  const cracks = (g: G, widths: readonly (readonly [number, string])[]) => {
    map.entries.forEach((e, k) => {
      for (const [wide, color] of widths) {
        g.strokeStyle = color;
        g.lineWidth = wide;
        for (let arm = 0; arm < 5; arm++) {
          let a = arm * 1.26 + chance(k, 40);
          let [x, z] = [e.x, e.z];
          g.beginPath();
          g.moveTo(x, z);
          for (let i = 0; i < 6; i++) {
            a += (chance(i + arm * 5, 41 + k) - 0.5) * 1.2;
            x += sin(a) * 0.27;
            z += cos(a) * 0.27;
            g.lineTo(x, z);
          }
          g.stroke();
        }
      }
    });
  };
  const paths: { x: number; z: number; w: number; d: number; turn: number; tone: number }[] = [];
  for (const b of crossings) {
    const [ux, uz] = [sin(b.turn!), cos(b.turn!)];
    for (const way of [-1, 1]) {
      const o = islands.find((f) => hypot(b.x + (ux * way * b.d) / 2 - f.x, b.z + (uz * way * b.d) / 2 - f.z) < f.r)!;
      if (o === temple) continue;
      for (let t = o === islet ? 1.9 : 2.9, i = 0; t < o.r - 0.3; t += 0.86, i++) {
        for (const k of [-0.95, -0.02, 0.9]) {
          const v = chance(i, 60 + k * 10 + o.x);
          if (v < 0.13) continue;
          const side = k + (chance(i, 61 + k) - 0.5) * 0.24;
          paths.push({ x: o.x - ux * way * t + uz * side, z: o.z - uz * way * t - ux * side, w: 0.72 + v * 0.3, d: 0.6 + chance(i, 62 + k) * 0.26, turn: b.turn! + (v - 0.5) * 0.5, tone: v });
        }
      }
    }
  }
  const runes = (g: G, o: Disc, size: number) => {
    for (const [r, wide] of [[2.75, 0.07], [2.15, 0.05]]) { g.lineWidth = wide; g.beginPath(); g.arc(o.x, o.z, r * size, 0, PI * 2); g.stroke(); }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2;
      g.save();
      g.translate(o.x + sin(a) * 2.45 * size, o.z + cos(a) * 2.45 * size);
      g.rotate(-a);
      g.scale(size, size);
      g.lineWidth = 0.05;
      g.beginPath();
      const v = i % 4;
      g.moveTo(0, -0.17); g.lineTo(0, 0.17);
      if (v === 0) { g.moveTo(-0.1, -0.08); g.lineTo(0.1, 0.06); }
      if (v === 1) { g.moveTo(0, -0.17); g.lineTo(0.12, -0.04); g.lineTo(0, 0.05); }
      if (v === 2) { g.moveTo(-0.12, 0.1); g.lineTo(0, -0.02); g.lineTo(0.12, 0.1); }
      if (v === 3) { g.moveTo(-0.1, -0.12); g.lineTo(0.1, -0.12); g.moveTo(-0.1, 0.1); g.lineTo(0.1, 0.1); }
      g.stroke();
      g.restore();
    }
  };
  floor(w, map, [south, islet, west, east], { base: 'erba', over: 'terreno', baseTint: dark ? 0xd6e4d4 : 0xf2ffd8, overTint: 0xe6cfae, wet: { rough: 0.08, tint: 0x6c7a74 }, glow: 2.6 }, {
    over: (g) => {
      for (const p of paths) soft(g, 'rgba(255,0,0,.5)', 0.35, () => { trace(g, { ...p, w: p.w + 0.35, d: p.d + 0.35 }); g.fill(); });
      // Terra nuda dove si combatte di più, e chiazze sparse.
      for (const o of [south, west, east]) soft(g, 'rgba(255,0,0,.4)', 1.5, () => { g.beginPath(); g.arc(o.x, o.z, o.r * 0.3, 0, PI * 2); g.fill(); });
      islands.slice(0, 4).forEach((o, k) => {
        for (let i = 0; i < 26; i++) {
          const p = spread(o, i, 30 + k, 0, 1);
          soft(g, `rgba(255,0,0,${0.25 + chance(i, 33) * 0.4})`, 0.4, () => { g.beginPath(); g.ellipse(p.x, p.z, 0.25 + chance(i, 34) * 0.7, 0.2 + chance(i, 35) * 0.45, chance(i, 36) * 3, 0, PI * 2); g.fill(); });
        }
        // Lungo il bordo la zolla si sfalda.
        for (let i = 0; i < 60; i++) { const a = (i / 60) * PI * 2; const s = 0.15 + chance(i, 37 + k) * 0.5; soft(g, 'rgba(255,0,0,.6)', 0.18, () => { g.beginPath(); g.arc(o.x + sin(a) * o.r, o.z + cos(a) * o.r, s, 0, PI * 2); g.fill(); }); }
      });
      for (const e of map.entries) soft(g, 'rgba(255,0,0,.9)', 0.5, () => { g.beginPath(); g.arc(e.x, e.z, 0.9, 0, PI * 2); g.fill(); });
    },
    wet: (g) => { for (const [o, a] of STREAMS(west, east)) stream(g, o, a, '#00f', 0.55); },
    paint: (g) => {
      for (const [o, s] of [[south, 1], [islet, 0.62]] as const) { g.strokeStyle = 'rgba(40,64,56,.55)'; runes(g, o, s); }
      cracks(g, [[0.2, 'rgba(22,8,34,.85)'], [0.1, 'rgba(8,2,14,1)']]);
    },
    glow: (g) => {
      for (const [o, s] of [[south, 1], [islet, 0.62]] as const) { g.strokeStyle = 'rgb(30,170,150)'; runes(g, o, s); soft(g, 'rgba(20,110,100,.6)', 0.2, () => { g.lineWidth = 0.1; g.beginPath(); g.arc(o.x, o.z, 2.45 * s, 0, PI * 2); g.stroke(); }); }
      cracks(g, [[0.1, 'rgba(150,50,230,.5)'], [0.035, 'rgb(225,160,255)']]);
    },
  });
  floor(w, map, [temple], { base: 'lastre', over: 'erba', baseTint: 0xe8e2cc, overTint: dark ? 0xc8dcc8 : 0xe4f6c4, wet: { rough: 0.1, tint: 0x7a8278 }, glow: 2.4 }, {
    over: (g) => {
      for (let i = 0; i < 90; i++) { const a = (i / 90) * PI * 2; const s = 0.3 + chance(i, 70) * 0.9; soft(g, 'rgba(255,0,0,.75)', 0.3, () => { g.beginPath(); g.arc(temple.x + sin(a) * temple.r, temple.z + cos(a) * temple.r, s, 0, PI * 2); g.fill(); }); }
      for (let i = 0; i < 46; i++) { const p = spread(temple, i, 71, 0.25, 1); soft(g, `rgba(255,0,0,${0.3 + chance(i, 73) * 0.45})`, 0.35, () => { g.beginPath(); g.ellipse(p.x, p.z, 0.2 + chance(i, 74) * 0.9, 0.15 + chance(i, 75) * 0.5, i, 0, PI * 2); g.fill(); }); }
      for (const b of [...map.blocks, ...map.walls]) soft(g, 'rgba(255,0,0,.6)', 0.3, () => { trace(g, b, 0.25); g.fill(); });
    },
    wet: (g) => { for (const a of [-0.42, 0.42]) stream(g, temple, a, '#00f', 0.5); },
    paint: (g) => {
      g.strokeStyle = 'rgba(38,40,32,.5)';
      for (const r of [6.9, 5.9, 4.1, 3.9, 1.6]) { g.lineWidth = 0.05; g.beginPath(); g.arc(temple.x, temple.z, r, 0, PI * 2); g.stroke(); }
      for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; g.lineWidth = 0.04; g.beginPath(); g.moveTo(temple.x + sin(a) * 4.1, temple.z + cos(a) * 4.1); g.lineTo(temple.x + sin(a) * 5.9, temple.z + cos(a) * 5.9); g.stroke(); }
      // Una stella d'oro intarsiata, consumata dai passi.
      g.fillStyle = 'rgba(196,150,60,.55)';
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; const long = i % 2 ? 2.3 : 3.7; g.beginPath(); g.moveTo(temple.x + sin(a) * long, temple.z + cos(a) * long); g.lineTo(temple.x + sin(a + 0.24) * 1.5, temple.z + cos(a + 0.24) * 1.5); g.lineTo(temple.x + sin(a - 0.24) * 1.5, temple.z + cos(a - 0.24) * 1.5); g.fill(); }
      cracks(g, [[0.2, 'rgba(22,8,34,.85)'], [0.1, 'rgba(8,2,14,1)']]);
    },
    glow: (g) => {
      g.strokeStyle = 'rgb(20,120,110)';
      g.lineWidth = 0.05;
      g.beginPath(); g.arc(temple.x, temple.z, 4, 0, PI * 2); g.stroke();
      cracks(g, [[0.1, 'rgba(150,50,230,.5)'], [0.035, 'rgb(225,160,255)']]);
    },
  });
  for (const e of map.entries) w.lamp({ x: e.x, z: e.z, y: 0.3, color: 0xa84dff, power: 0.9, reach: 3.4 });
  for (const o of [south, islet]) w.lamp({ x: o.x, z: o.z, y: 0.2, color: 0x2fe0c4, power: 0.5, reach: 4.5 });
  w.scatter(slab(1, 0.1, 1, 0.035), 'pietra', paths.length, (i) => { const p = paths[i]; return { at: [p.x, -0.03 + p.tone * 0.008, p.z], tilt: [(p.tone - 0.5) * 0.02, p.turn, (chance(i, 64) - 0.5) * 0.02], size: [p.w, 1, p.d], tint: [0xb8b4a0, 0xa19e8c, 0xc9c2ac][i % 3] }; }, { shadow: false, bare: true });

  /** Qui cade l'acqua: niente radici né massi davanti. */
  const streams = (o: Disc, a: number, near: number) => CASCADES(west, east, temple).some(([q, b]) => q === o && abs(Math.atan2(sin(a - b), cos(a - b))) < near);

  // --- Fianchi delle isole: strati di roccia che si chiudono in una punta, radici e rampicanti che pendono ---
  islands.forEach((o, k) => {
    w.within({ at: [o.x, 0, o.z] }, () => {
      w.add(cliff((a) => o.r + 0.02 + fbm(sin(a) * 2, k, cos(a) * 2, 2) * 0.05, o.r * 2.1 + 2, k * 3 + 2, { around: 110, down: 24, lip: 0.34, strata: 0.62 }), 'roccia', { tint: ROCK, size: [1, 1, 1] });
      // La zolla che si arrotonda sul bordo.
      w.add(lathe([[o.r + 0.42, -0.5], [o.r + 0.34, -0.2], [o.r + 0.16, -0.05], [o.r - 0.3, -0.012]], 96), 'terreno', { tint: 0xc8b090 });
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * PI * 2 + chance(i, 80 + k) * 0.25;
        if (landing(map, { x: o.x + sin(a) * o.r, z: o.z + cos(a) * o.r }, 0.2) || streams(o, a, 0.24)) continue;
        const r = o.r + 0.3;
        const long = 0.9 + chance(i, 82 + k) * 2.2;
        w.add(taper([[sin(a) * (r - 0.6), -0.06, cos(a) * (r - 0.6)], [sin(a) * (r + 0.15), -0.2, cos(a) * (r + 0.15)], [sin(a + 0.06) * (r + 0.34), -0.2 - long * 0.5, cos(a + 0.06) * (r + 0.34)], [sin(a + 0.1) * (r + 0.1), -0.2 - long, cos(a + 0.1) * (r + 0.1)]], (t) => 0.075 * (1 - t) + 0.012, 5, 10), 'corteccia', { tint: 0xc8a888, bare: true });
      }
    });
  });
  // Massi lungo il bordo.
  const stones = [0, 1, 2].map((i) => boulder(11 + i, { detail: 3, rough: 0.34, layers: 0.12 }));
  stones.forEach((shape, k) => w.scatter(shape, 'roccia', 74, (i) => {
    const o = islands[i % 5];
    const a = (Math.floor(i / 5) / 15) * PI * 2 + chance(i, 2 + k) * 0.5 + k * 0.14;
    const s = 0.16 + chance(i, 1 + k) ** 2 * 0.46;
    const far = o.r + 0.12 - s * 0.2;
    const [x, z] = [o.x + sin(a) * far, o.z + cos(a) * far];
    return landing(map, { x, z }) || streams(o, a, 0.16) ? null : { at: [x, 0.02, z], tilt: [chance(i, 5) * 0.5, chance(i, 3) * 6, 0], size: [s * 1.35, s * 0.9, s], tint: [ROCK, 0xc4b6a2, 0xe2d3bc][i % 3] };
  }));

  // --- Erba e fiori ---
  const tufts: Tuft[] = [];
  const bloom: Tuft[] = [];
  const onPath = (x: number, z: number, gap: number) => paths.some((p) => hypot(p.x - x, p.z - z) < gap);
  const wall = [...map.blocks, ...map.walls];
  islands.forEach((o, k) => {
    const plaza = o === temple;
    const count = round(o.r * o.r * (plaza ? 7 : 34));
    for (let i = 0; i < count; i++) {
      const p = spread(o, i, 100 + k * 5, plaza ? 0.55 : 0, 1.01);
      if (landing(map, p, 0.1, -1) || !open(map, p, 0) || onPath(p.x, p.z, 0.56) || map.entries.some((e) => hypot(e.x - p.x, e.z - p.z) < 0.9)) continue;
      // A chiazze: folta verso il bordo e contro le pietre, bassa dove si cammina.
      const thick = fbm(p.x * 0.34 + 9, 0, p.z * 0.34, 3) + (p.far / o.r) ** 3 * 0.9 + (wall.some((b) => hypot(b.x - p.x, b.z - p.z) < ('r' in b ? b.r : b.w / 2) + 0.35) ? 0.5 : 0) - 0.22;
      if (chance(i, 104 + k) > 0.5 + thick) continue;
      const tone = new THREE.Color(0x4f7a2a).lerp(new THREE.Color(chance(i, 106) > 0.75 ? 0xc2c45a : 0x8fbc44), chance(i, 105));
      tufts.push({ at: [p.x, -0.01, p.z], size: 0.14 + max(0, thick) * 0.2 + chance(i, 107) * 0.1, tint: tone.getHex() });
      if (!plaza && fbm(p.x * 0.5 - 20, 3, p.z * 0.5, 2) + chance(i, 108) * 0.5 > 0.72) for (let j = 0; j < 3; j++) bloom.push({ at: [p.x + (chance(i * 3 + j, 111) - 0.5) * 0.7, 0, p.z + (chance(i * 3 + j, 112) - 0.5) * 0.7], size: 0.2 + chance(i, 109) * 0.14, tint: [0xffe9f4, 0xffcf5a, 0xb7a2ff, 0xff9fb8][Math.floor(chance(i, 110 + k) * 4)] });
    }
  });
  grass(w, tufts, { blades: 8, wide: 0.02 });
  flowers(w, bloom);

  // --- Ponti di assi: travi sotto, assi irregolari, chiodi, pali fasciati di ferro e corde intrecciate ---
  const planks: { at: P3; tilt: P3; size: P3; tint: number }[] = [];
  const nails: { at: P3; size: number }[] = [];
  for (const [k, b] of crossings.entries()) {
    w.within({ at: [b.x, 0, b.z], turn: b.turn }, () => {
      const long = b.d - 2.6;
      const count = round(long / 0.36);
      for (let i = 0; i < count; i++) {
        const z = (i / (count - 1) - 0.5) * long;
        const v = chance(i, 52 + k);
        const wide = b.w - 0.12 + (chance(i, 53 + k) - 0.5) * 0.42;
        const x = (chance(i, 50 + k) - 0.5) * 0.16;
        const turn = (v - 0.5) * 0.06;
        planks.push({ at: w.spot(x, -0.028 + v * 0.014, z), tilt: [(chance(i, 55) - 0.5) * 0.05, b.turn! + turn, (chance(i, 56) - 0.5) * 0.012], size: [wide, 1, 0.3 + chance(i, 57 + k) * 0.05], tint: [0xffffff, 0xd8c6b0, 0xb9a890, 0xf2dcc0][Math.floor(v * 4)] });
        for (const s of [-1.42, 1.42]) nails.push({ at: w.spot(x + s, 0.03, z + 0.05), size: 1 });
      }
      for (const s of [-1.35, 0, 1.35]) w.add(rod([s, -0.27, -long / 2 - 0.7], [s, -0.27, long / 2 + 0.7], 0.12, 0.1, 9), 'corteccia', { bare: true, tint: 0xd8b890 });
      const posts = max(2, round(long / 2)) + 1;
      for (const s of [-1, 1]) {
        const x = (s * b.w) / 2 + s * 0.06;
        const P = (i: number, y: number): P3 => [x + s * sin(i * 2.1) * 0.03, y, (i / (posts - 1) - 0.5) * long];
        for (let i = 0; i < posts; i++) {
          const end = i === 0 || i === posts - 1;
          const h = end ? 1.02 : 0.74;
          w.add(taper([P(i, -0.5), P(i, 0.2), P(i, h)], (t) => (end ? 0.11 : 0.075) * (1 - t * 0.25), 8, 4), 'legno', { bare: true, tint: 0xc09468 });
          w.add(cyl(end ? 0.05 : 0.04, end ? 0.1 : 0.07, 0.07, 8), 'legno', { at: P(i, h + 0.03), bare: true, tint: 0xe0c09a });
          w.add(ring(end ? 0.105 : 0.078, 0.014, 14, 5), 'metallo', { at: P(i, h - 0.16), tilt: [PI / 2, 0, 0], tint: 0x9a8f84, tiny: true, bare: true });
          for (const y of [0.34, 0.63]) w.add(ring(0.085, 0.022, 12, 5), 'telo', { at: P(i, y), tilt: [PI / 2, 0, 0], tint: 0xc8a878, bare: true });
          if (i) for (const y of [0.34, 0.63]) {
            // Due trefoli che si attorcigliano.
            const [a, c] = [P(i - 1, y), P(i, y)];
            for (const q of [0, PI]) w.add(taper(Array.from({ length: 13 }, (_, j): P3 => { const t = j / 12; return [a[0] + (c[0] - a[0]) * t + cos(t * 22 + q) * 0.016, y - 0.07 * 4 * t * (1 - t) + sin(t * 22 + q) * 0.016, a[2] + (c[2] - a[2]) * t]; }), () => 0.017, 4, 24), 'telo', { tint: 0xd2b080, bare: true });
          }
          // Corde verticali e qualche nastro votivo.
          if (i && chance(i + k * 7, 58 + s) > 0.3) {
            const z = (((i - 0.5) / (posts - 1)) - 0.5) * long;
            w.add(rod([x, 0.56, z], [x, -0.1, z], 0.012, 0.012, 4), 'telo', { tint: 0xc8a878, bare: true, tiny: true });
            w.add(new THREE.PlaneGeometry(0.11, 0.34, 1, 3), 'telo', { at: [x, 0.38, z], turn: PI / 2, tint: [0xd8503a, 0xe8b23a, 0x3aa08c, 0xf0ead8][(i + k) % 4], sway: (_x, y) => (0.17 - y) * 0.16, bare: true, tiny: true });
          }
        }
      }
    });
  }
  const boards = w.scatter(slab(1, 0.1, 1, 0.018), 'legno', planks.length, (i) => planks[i], { bare: true, apart: true });
  if (boards) boards.userData.walk = true;
  w.scatter(cyl(0.022, 0.022, 0.012, 6), 'metallo', nails.length, (i) => nails[i], { shadow: false, bare: true });

  // --- Ostacoli: massi muschiosi, l'albero antico, l'obelisco, le colonne del tempio ---
  map.blocks.forEach((b, i) => w.prop(b, b.r, b.h, () => {
    if (b.look === 'rock') {
      w.add(boulder(21 + i, { detail: 9, rough: 0.3, layers: 0.12 }), 'roccia', { at: [0, b.h * 0.36, 0], size: [b.r, b.h * 0.66, b.r * 0.92], tint: ROCK });
      w.add(boulder(25 + i, { detail: 5 }), 'roccia', { at: [b.r * 0.72, 0.12, b.r * 0.4], size: 0.36, tint: 0xc4b6a2 });
      w.add(boulder(27 + i, { detail: 4 }), 'roccia', { at: [-b.r * 0.78, 0.08, b.r * 0.3], size: 0.24, tint: ROCK });
    } else if (b.look === 'tree') {
      tree(w, foliage, { h: 5.4, r: 0.5, wide: 2.7, seed: 3, tints: dark ? [0x8fa8e0, 0xb09ae8, 0x6f8ad0] : LEAVES, count: 620, leaf: 0.4, lean: 0.05, flat: 0.5 });
    } else if (b.look === 'obelisk') {
      for (const [s, h, y] of [[1.5, 0.16, 0.08], [1.22, 0.18, 0.25], [0.96, 0.16, 0.42]]) w.box('pietra', [s, h, s], [0, y, 0], { bevel: 0.03, tint: 0xc8c4b0 });
      w.add(cyl(0.3, 0.5, b.h - 0.6, 4).toNonIndexed(), 'pietra', { at: [0, b.h / 2 + 0.18, 0], turn: PI / 4, tint: 0xb4b09c });
      w.add(lathe([[0.001, 0.34], [0.3, 0], [0.001, -0.02]], 4).toNonIndexed(), 'acciaio', { at: [0, b.h - 0.12, 0], turn: PI / 4, tint: 0xe8b85a, rough: 0.6 });
      for (const turn of [0, PI / 2, PI, -PI / 2]) w.within({ turn }, () => {
        for (let k = 0; k < 4; k++) {
          const y = 0.95 + k * 0.42;
          const z = 0.425 - (y - 0.5) * 0.068;
          w.within({ at: [0, y, z], tilt: [-0.062, 0, 0] }, () => {
            w.box('energia', [0.035, 0.26, 0.02], [0, 0, 0], { bevel: 0, tint: 0x59f0dc, glow: 3 });
            w.box('energia', [0.2 - k * 0.03, 0.032, 0.02], [0, k % 2 ? 0.1 : -0.08, 0], { bevel: 0, tint: 0x59f0dc, glow: 3 });
          });
        }
      });
      w.add(new THREE.OctahedronGeometry(0.2, 0), 'energia', { at: [0, b.h + 0.52, 0], size: [1, 1.5, 1], tint: 0x8ffff0, glow: 4 });
      w.lamp({ x: 0, z: 0.5, y: 2, color: 0x4ff0dc, power: 1.6, reach: 6 });
    } else {
      column(b.r, b.h, i);
    }
  }));
  function column(r: number, h: number, i: number) {
    const whole = h > 2.5;
    const stone = { tint: [0xd8d2bc, 0xc8c2ae][i % 2] };
    w.box('pietra', [r * 2.15, 0.2, r * 2.15], [0, 0.1, 0], { bevel: 0.03, ...stone });
    w.add(lathe([[r * 1.0, 0.2], [r * 1.02, 0.26], [r * 0.96, 0.32], [r * 0.88, 0.34], [r * 0.92, 0.4], [r * 0.8, 0.46]], 28), 'pietra', stone);
    // Fusto scanalato, in rocchi; quello spezzato finisce di sbieco.
    const sides = 48;
    const top = whole ? h - 0.42 : h;
    const g = new THREE.CylinderGeometry(1, 1, 1, sides, 7);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const a = Math.atan2(p.getX(k), p.getZ(k));
      const t = p.getY(k) + 0.5;
      const full = hypot(p.getX(k), p.getZ(k)) > 0.5;
      const flute = full ? 1 - 0.075 * abs(sin(a * 8)) ** 0.5 : 0;
      const rad = r * (0.79 - t * 0.09 + sin(t * PI) * 0.015) * flute;
      const slope = whole ? 0 : (sin(a + i) * 0.28 + fbm(sin(a) * 2 + i, 0, cos(a) * 2, 2) * 0.34) * max(0, t - 0.5) * 2;
      p.setXYZ(k, sin(a) * rad, 0.44 + t * (top - 0.44) + (full ? slope : 0), cos(a) * rad);
    }
    g.computeVertexNormals();
    w.add(g, 'pietra', stone);
    for (const y of [1.15, 1.95]) if (y < top - 0.3) w.add(ring(r * 0.735, 0.012, 32, 4), 'terreno', { at: [0, y, 0], tilt: [PI / 2, 0, 0], tint: 0x8a8070 });
    if (whole) {
      w.add(lathe([[r * 0.68, top - 0.04], [r * 0.76, top + 0.02], [r * 0.72, top + 0.06], [r * 0.98, top + 0.24]], 28), 'pietra', stone);
      w.box('pietra', [r * 2.1, 0.18, r * 2.1], [0, top + 0.33, 0], { bevel: 0.03, ...stone });
      for (let k = 0; k < 20; k++) { const u = ((k % 5) - 2) * r * 0.4; w.within({ turn: Math.floor(k / 5) * (PI / 2) }, () => w.box('pietra', [r * 0.2, 0.07, 0.05], [u, top + 0.21, r * 0.99], { bevel: 0.01, ...stone })); }
    } else for (let k = 0; k < 3; k++) w.add(boulder(50 + k, { detail: 3 }), 'pietra', { at: [sin(k * 2.2 + i) * r * 1.2, 0.07, cos(k * 2.2 + i) * r * 1.2], size: 0.13 + k * 0.04, ...stone });
    // Edera che sale.
    if (i % 2) for (let k = 0; k < 46; k++) {
      const t = k / 46;
      const a = i + t * 4.4 + (chance(k, 17) - 0.5) * 0.9;
      const at = w.spot(sin(a) * r * 0.86, 0.15 + t * (top - 0.1), cos(a) * r * 0.86);
      foliage.push({ at, out: [sin(a), 0.4, cos(a)], size: 0.15 + chance(k, 18) * 0.1, tint: [0x4d7a30, 0x6a9640][k % 2], cover: w.slot });
    }
  }
  // Muri in rovina: conci uno sull'altro, sempre meno verso l'alto, con l'edera.
  map.walls.forEach((b, k) => w.prop(b, b.w / 2, b.h, () => {
    const rows = round(b.h / 0.38);
    const tall = b.h / rows;
    for (let y = 0; y < rows; y++) {
      let x = -b.w / 2 + (y % 2 ? 0 : -0.18);
      for (let i = 0; x < b.w / 2 - 0.1; i++) {
        const long = min(0.5 + chance(i + y * 9, 70 + k) * 0.5, b.w / 2 - x);
        const keep = y < 2 || chance(i + y * 4, 72 + k) > (y / rows) * 0.72;
        if (keep && long > 0.16) w.add(slab(long - 0.025, tall - 0.02, b.d - chance(i + y * 7, 71) * 0.14, 0.045), 'pietra', { at: [x + long / 2, (y + 0.5) * tall, (chance(i, y + 73) - 0.5) * 0.06], turn: (chance(i, y + 74) - 0.5) * 0.04, tint: [0xd2ccb6, 0xbcb6a2, 0xe0dac4, 0xaea892][Math.floor(chance(i * 3 + y, 75) * 4)] });
        x += long;
      }
    }
    for (let i = 0; i < 5; i++) w.add(stones[i % 3], 'pietra', { at: [(chance(i, 76 + k) - 0.5) * b.w, 0.06, (i % 2 ? 1 : -1) * (b.d / 2 + 0.16 + chance(i, 77) * 0.2)], size: 0.13 + chance(i, 78) * 0.13, turn: i, tint: 0xc4beaa });
    for (let i = 0; i < 40; i++) { const at = w.spot((chance(i, 79 + k) - 0.3) * b.w * 0.8, b.h * (0.3 + chance(i, 81) * 0.62), b.d / 2 + 0.03); foliage.push({ at, out: [0, 0.5, 1], size: 0.14 + chance(i, 82) * 0.1, tint: [0x4d7a30, 0x6a9640][i % 2], cover: w.slot }); }
  }));
  // Rocchi di colonna caduti, e cespugli lungo i bordi.
  for (let i = 0; i < 7; i++) {
    const a = 2.25 + i * 0.3;
    const [x, z] = [temple.x + sin(a) * 7.6, temple.z + cos(a) * 7.6];
    if (!landing(map, { x, z })) w.add(lathe([[0.001, -0.5], [0.4, -0.5], [0.42, -0.45], [0.42, 0.45], [0.4, 0.5], [0.001, 0.5]], 20), 'pietra', { at: [x, 0.3, z], tilt: [PI / 2, 0, a + chance(i, 77)], size: [0.9, 0.7 + chance(i, 78) * 0.7, 0.9], tint: 0xc8c2ae });
  }
  islands.forEach((o, k) => {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + chance(i, 120 + k) * 0.4;
      const p = { x: o.x + sin(a) * (o.r - 0.15), z: o.z + cos(a) * (o.r - 0.15) };
      if (landing(map, p, 1) || !open(map, p, 0.4)) continue;
      const s = 0.3 + chance(i, 122 + k) * 0.24;
      foliage.push(...crown([p.x, s * 0.5, p.z], [s, s * 0.7, s], 26, 0.19, dark ? [0x5a78a8, 0x7a6ab8] : [0x5b8a34, 0x7fa842, 0x447030], i + k * 9));
    }
  });

  // --- Cascate che cadono nel vuoto ---
  const mist = [];
  for (const [o, a] of CASCADES(west, east, temple)) {
    const wide = o === temple ? 1.1 : 1.5;
    const P = (r: number, y: number): P3 => [o.x + sin(a) * r, y, o.z + cos(a) * r];
    const fall = ribbon([P(o.r - 0.5, 0.03), P(o.r + 0.4, 0), P(o.r + 1.02, -0.62), P(o.r + 1.35, -2.4), P(o.r + 1.5, -7), P(o.r + 1.55, -15)], (t) => wide * (1 + t * 0.9), [cos(a), 0, -sin(a)], 30);
    w.root.add(waterfall(shared, fall, { long: 15, color: 0xe2f6ff }));
    for (const s of [-1, 1]) w.add(stones[1], 'roccia', { at: [o.x + sin(a) * (o.r - 0.1) + cos(a) * s * (wide / 2 + 0.26), 0.06, o.z + cos(a) * (o.r - 0.1) - sin(a) * s * (wide / 2 + 0.26)], size: [0.36, 0.32, 0.4], turn: s + a, tint: 0xa89c8c });
    mist.push(...plume(P(o.r + 1, -9), { n: 4, size: 2, rise: -3, time: 5, seed: o.x + 40, spread: 1 }));
  }

  // --- Isolotti dei compagni ---
  const small = [0, 1, 2].map((i) => cliff(() => 1, 2.3, 30 + i * 4, { around: 46, down: 13, lip: 0.06, strata: 0.1 }));
  map.asides.forEach((a, i) => {
    w.add(small[i % 3], 'roccia', { at: [a.x, a.y, a.z], size: a.r * 1.04, turn: i * 1.3, tint: ROCK });
    w.add(new THREE.CircleGeometry(1, 34).rotateX(-PI / 2), 'erba', { at: [a.x, a.y - 0.01, a.z], size: a.r * 1.05, tint: 0xe2f2c0 });
    for (let k = 0; k < 7; k++) { const t = chance(k + i * 7, 90) * 6.3; w.add(stones[k % 3], 'roccia', { at: [a.x + sin(t) * a.r, a.y + 0.04, a.z + cos(t) * a.r], size: 0.14 + chance(k, 91) * 0.24, turn: k, tint: ROCK }); }
    if (i % 3 === 0) for (let k = 0; k < 2; k++) { const t = 2 + k * 2.4 + i; w.within({ at: [a.x + sin(t) * a.r * 0.82, a.y, a.z + cos(t) * a.r * 0.82] }, () => tree(w, foliage, { h: 2.4, r: 0.14, wide: 0.95, seed: i * 3 + k, count: 90, leaf: 0.27, far: true, tints: dark ? [0x8f9ae0, 0xa08ad8] : k ? BLOSSOM : LEAVES })); }
  });

  // --- Il continente spezzato, tutto intorno: isole piccole e grandi con boschi, rovine e cascate ---
  const tops = [0, 1, 2].map((i) => {
    const g = new THREE.RingGeometry(0.001, 1, 40, 9).rotateX(-PI / 2);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const [x, z] = [p.getX(k), p.getZ(k)]; p.setY(k, hypot(x, z) > 0.99 ? -0.09 : (1 - x * x - z * z) * (0.1 + fbm(x * 2 + i * 7, 0, z * 2, 3) * 0.2)); }
    g.computeVertexNormals();
    return g;
  });
  const isle = (x: number, y: number, z: number, r: number, k: number, woods: number) => {
    w.add(small[k % 3], 'roccia', { at: [x, y, z], size: [r, r * (1 + chance(k, 54) * 0.6), r], turn: k, far: true, tint: ROCK });
    w.add(tops[k % 3], 'muschio', { at: [x, y, z], size: [r * 1.03, r, r * 1.03], turn: k, far: true, tint: dark ? 0x9ab0c8 : 0xd8f0a0 });
    for (let i = 0; i < woods; i++) {
      const p = spread({ x, z, r: r * 0.8 }, i, 130 + k);
      const h = (1.3 + chance(i, 132 + k) * 1.6) * (0.7 + r * 0.06);
      if ((i + k) % 3) {
        // Conifere: strati di aghi, sempre più larghi verso il basso.
        w.add(cyl(0.02, 0.09, h, 5), 'corteccia', { at: [p.x, y + h * 0.5, p.z], far: true });
        for (let j = 0; j < 16; j++) { const t = j / 16; const q = j * 2.4; const wide = (1 - t) * h * 0.24 + 0.05; needles.push({ at: [p.x + sin(q) * wide, y + h * (0.2 + t * 0.82), p.z + cos(q) * wide], out: [sin(q), 0.5, cos(q)], size: h * 0.17 * (1.25 - t), tint: dark ? 0x4a5c9a : [0x3f6a3a, 0x52803c][k % 2], cover: 0 }); }
      } else foliage.push(...crown([p.x, y + h * 0.62, p.z], [h * 0.4, h * 0.34, h * 0.4], 20, h * 0.26, dark ? [0x6a70b8, 0x8a6ac0] : k % 4 ? LEAVES : BLOSSOM, i + k));
    }
  };
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 6 + chance(i, 50);
    const far = 31 + chance(i, 51) * 30;
    isle(sin(a) * far, -15 + chance(i, 52) * 13, cos(a) * far - 4, 2 + chance(i, 53) * 3.6, i, i % 4 === 3 ? 0 : 4);
  }
  // A nord, dove si guarda quasi sempre: tre frammenti maestosi, con archi e torri in rovina.
  const giants: [number, number, number, number][] = [[-34, -3, -72, 15], [30, 1, -84, 18], [-2, -9, -112, 26], [-70, 2, -100, 17], [74, -4, -92, 16], [-54, -8, -44, 8], [56, -7, -48, 9]];
  giants.forEach(([x, y, z, r], k) => {
    isle(x, y, z, r, 40 + k, 26);
    for (let i = 0; i < 2; i++) { const a = (i ? 0.45 : -0.5) + k * 0.2; const P = (d: number, q: number): P3 => [x + sin(a) * (r + d), y + q, z + cos(a) * (r + d)]; w.root.add(waterfall(shared, ribbon([P(-0.04 * r, 0.1), P(0.06 * r, -0.03 * r), P(0.13 * r, -0.3 * r), P(0.16 * r, -1.8 * r)], (t) => r * (0.08 + t * 0.08), [cos(a), 0, -sin(a)], 14), { long: 9, speed: 0.55 })); }
    const ruins = { far: true, tint: 0xd8d0b8 };
    if (k < 3) for (let i = 0; i < 7; i++) {
      const [cx, cz] = [x + (i - 3) * r * 0.16, z + r * (0.3 - abs(i - 3) * 0.05)];
      const h = r * (0.3 + chance(i, 140 + k) * 0.34);
      w.add(cyl(r * 0.022, r * 0.027, h, 9), 'pietra', { at: [cx, y + h / 2, cz], ...ruins });
      w.box('pietra', [r * 0.075, r * 0.03, r * 0.075], [cx, y + h, cz], ruins);
      if (i % 3 === 1) w.box('pietra', [r * 0.24, r * 0.045, r * 0.08], [cx + r * 0.08, y + h + r * 0.03, cz], ruins);
    }
    if (k === 1 || k === 3) { w.add(ring(r * 0.3, r * 0.035, 30, 6), 'pietra', { at: [x - r * 0.3, y + r * 0.24, z + r * 0.2], ...ruins }); const gate = energy(shared, new THREE.CircleGeometry(r * 0.28, 32), 'portale', { a: 0x1aa6a8, b: 0xa8fff0, power: 1 }); gate.position.set(x - r * 0.3, y + r * 0.24, z + r * 0.2); w.root.add(gate); }
  });
  // Scogli che galleggiano piano, con i cristalli piantati dentro.
  const shard = lathe([[0.001, -0.5], [0.16, -0.3], [0.2, 0.15], [0.001, 0.6]], 6).toNonIndexed();
  shard.computeVertexNormals();
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.6;
    const far = 12 + (i % 3) * 6;
    const [x, z] = [sin(a) * far * 1.15, cos(a) * far - 2];
    const y = -2.4 - chance(i, 150) * 3;
    const s = 0.5 + chance(i, 151) * 0.9;
    w.within({ at: [x, y, z] }, () => {
      const rock = w.part((p) => {
        p.add(stones[i % 3], 'roccia', { size: [s, s * 1.25, s], tint: ROCK });
        for (let k = 0; k < 4; k++) p.add(shard, 'energia', { at: [sin(k * 1.7) * s * 0.55, s * (0.7 + chance(k, i) * 0.3), cos(k * 1.7) * s * 0.55], size: s * (0.6 + chance(k, 152) * 0.7), tilt: [cos(k * 1.7) * 0.5, k, -sin(k * 1.7) * 0.5], tint: 0xa873ff, glow: 1.6 });
      }, { shadow: false });
      w.moving.push((t) => { rock.position.y = sin(t * 0.5 + i) * 0.35; rock.rotation.y = t * 0.05 + i; });
    });
    w.lamp({ x, z, y, color: 0x9a5cff, power: 0.7, reach: 4 });
  }
  // Le fratture nel cielo, da cui arrivano i nemici.
  for (let i = 0; i < 4; i++) {
    const a = PI + [-0.62, -0.2, 0.3, 0.74][i];
    const tear = energy(shared, new THREE.CircleGeometry(1, 48), 'portale', { a: 0x5a1cc0, b: 0xc77dff, power: 0.9 });
    tear.scale.set(1.6, 9 + i * 1.5, 1);
    tear.position.set(sin(a) * 92, 7 + (i % 2) * 5, cos(a) * 92);
    tear.rotation.set(0, a + PI, [0.3, -0.22, 0.18, -0.34][i]);
    w.root.add(tear);
  }
  leaves(w, foliage, { kind: 'foglia', sway: 1 });
  leaves(w, needles, { kind: 'ago', sway: 0.6, shadow: false });

  const sea = Array.from({ length: 46 }, (_, i) => {
    const [x, z] = [(chance(i, 160) - 0.5) * 190, 34 - chance(i, 162) * 165];
    // Vicino alle isole le nuvole stanno più in basso: non devono tagliarle.
    return { at: [x, (hypot(x, z) < 52 ? -19 : -9.5) - chance(i, 161) * 7, z] as P3, size: 11 + chance(i, 163) * 13, wide: 2.1, tint: 0xffffff };
  });
  const banks = Array.from({ length: 14 }, (_, i) => ({ at: [(chance(i, 170) - 0.5) * 230, -4 + chance(i, 171) * 16, -95 - chance(i, 172) * 50] as P3, size: 13 + chance(i, 173) * 12, wide: 2.4, tint: 0xffffff }));
  const [lit, shade] = dark ? [0x8f84cc, 0x1e1a44] : [0xfff4e0, 0x8fb4d0];
  return {
    ...now,
    grains: [
      { count: 420, box: [34, 9, 30], fall: [0.1, 0.05, 0.05], sway: 0.7, size: [0.018, 0.045], colors: dark ? [0x7affe0, 0xc48aff] : [0xffe6a0, 0xfff8dc], glow: dark ? 3 : 1.6, shape: 'soft', opacity: 0.75 },
      { count: 60, box: [34, 10, 30], fall: [0.5, -0.5, 0.2], sway: 1, size: [0.05, 0.09], colors: dark ? [0x8f9ae0, 0xb09ae8] : [0xffc4d4, 0xb8cc5a], shape: 'leaf', opacity: 0.95 },
    ],
    smoke: [
      { puffs: [...sea, ...banks], lit, shade, opacity: 0.62, torn: 0.5, drift: { speed: 0.55, span: 230 }, near: 9 },
      { puffs: mist, lit, shade, opacity: 0.3, torn: 0.7, near: 2 },
    ],
    kick: { color: dark ? 0x6a6a9a : 0xc8bc92 },
    wind: [0.85, 0.35, 1],
    eye: [0, 3, 6], mirror: 1, bloom: 0.4, vignette: 0.3, rays: true,
    moods: { Giorno: { mood: DAY, sky: DAY_SKY }, Tramonto: { mood: SUNSET, sky: SUNSET_SKY }, Notte: night, ...(mission.duel ? { Superboss: now } : {}) },
  };
}

const SUNSET: Mood = {
  ...DAY, sun: { from: [-0.7, 0.34, -0.5], seen: [-0.42, 0.08, -0.9], color: 0xff9a5a, power: 4.4 }, fill: { from: [0.5, 0.4, 0.8], color: 0x7a7ae8, power: 0.9 },
  sky: 0xb49ad8, ground: 0x6d5a4c, haze: 0xe0a08a, hazeSun: 0xffc078, grade: { shadow: [0.016, 0.004, 0.03], light: [1, 0.933, 0.863], saturation: 1.12, contrast: 1.08 },
};
const SUNSET_SKY: SkyLook = { ...DAY_SKY, zenith: 0x34488f, mid: 0xb0739c, horizon: 0xffb066, low: 0xa8788a, sun: { size: 2.2, color: 0xffb060, disc: 20, glow: 1.6 }, clouds: { ...DAY_SKY.clouds!, lit: 0xffc08a, shade: 0x77608f } };

/** Da quali isole e da che parte cade l'acqua. */
const STREAMS = (west: Disc, east: Disc): [Disc, number][] => [[west, -0.16], [east, 0.16]];
const CASCADES = (west: Disc, east: Disc, temple: Disc): [Disc, number][] => [...STREAMS(west, east), [temple, -0.42], [temple, 0.42]];
/** Il rigagnolo che ci arriva, largo `wide`. */
function stream(g: G, o: Disc, a: number, color: string, wide: number) {
  soft(g, color, 0.2, () => {
    g.lineWidth = wide * 1.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(o.x + sin(a) * (o.r + 0.4), o.z + cos(a) * (o.r + 0.4));
    g.quadraticCurveTo(o.x + sin(a + 0.1) * o.r * 0.8, o.z + cos(a + 0.1) * o.r * 0.8, o.x + sin(a + 0.34) * o.r * 0.66, o.z + cos(a + 0.34) * o.r * 0.66);
    g.stroke();
  });
}

export const place: PlaceKit = {
  textures: ['erba', 'terra', 'muschio', 'roccia', 'lastre', 'intonaco', 'assi', 'corteccia', 'acciaio', 'ferro', 'telo'],
  coat: { color: 0x3f5c24, from: 0.62, to: 0.92, rough: 0.9, much: 0.85 },
  build,
};
/** Luce e cielo di tutti i giorni, per provarci sopra un personaggio (Character Lab). */
export const daily = { mood: DAY, sky: DAY_SKY };
