/**
 * Vulcano (D-108): un sentiero di rocce basaltiche sopra un mare di lava, sotto un cono in eruzione. I vulcanologi sono
 * scappati lasciando l'osservatorio acceso e i sensori piantati. Dove stanno rocce, passaggi e ostacoli lo dice `maps.ts`.
 */
import * as THREE from 'three';
import type { Disc } from '../../maps';
import { chance, links, rooms, trace, write, type G } from '../../scene-kit';
import type { Vec } from '../../world';
import { jet, plume, type Jet, type Puff } from '../air';
import { floor, soft } from '../floor';
import { Signs } from '../glow';
import type { Mood } from '../light';
import { cooler, dish, Fans, fuse, mast } from '../machines';
import type { PlaceKit, Scenery, Site } from '../rig';
import { boulder, cable, cliff, cyl, fbm, hill, lathe, ring, rod, slab, taper, type P3 } from '../shapes';
import type { SkyLook } from '../sky';
import { lavaFall, lavaMaterial, ribbon, sheet } from '../water';
import { inside, landing, open, spread } from './common';

const { PI, sin, cos, hypot, abs, round, max, min, exp } = Math;

/** Quota della lava. */
const SEA = -4.2;
const MAGMA = { color: 0xff5a14, power: 3.4, y: SEA, tall: 2.6 };

const DAY: Mood = {
  sun: { from: [-0.5, 0.62, -0.28], seen: [-0.5, 0.12, -0.86], color: 0xffc8a0, power: 3.9 },
  fill: { from: [0.5, 0.4, 0.8], color: 0xa8bce8, power: 1.7 },
  sky: 0xa09098, ground: 0x8a4c38, ambient: 1.15, haze: 0x6a4238, hazeSun: 0xf09a5c, clear: 96, floor: -2, thick: 7,
  exposure: 1.06, under: MAGMA, grade: { shadow: [0.014, 0.003, 0.004], light: [1, 0.985, 0.97], saturation: 0.93, contrast: 1.04 },
};
const DAY_SKY: SkyLook = {
  zenith: 0x1e1a24, mid: 0x5c3a36, horizon: 0xd87a4c, low: 0x6a3a2c,
  sun: { size: 2.1, color: 0xffb070, disc: 9, glow: 0.9 },
  clouds: { lit: 0xa8644a, shade: 0x221b1f, cover: 0.68, from: 0, to: 0.9, torn: 0.45, speed: 0.9 },
  storm: 0.7,
};
const NIGHT: Mood = {
  ...DAY, sun: { from: [-0.5, 0.62, -0.28], seen: [-0.4, 0.2, -0.86], color: 0xb8c4f0, power: 2.6 }, fill: { from: [0.5, 0.4, 0.8], color: 0x98acdc, power: 1.5 },
  sky: 0x8a84a8, ground: 0xa0583c, ambient: 1.25, haze: 0x3e2026, hazeSun: 0x8a3c30, exposure: 1.3, under: { ...MAGMA, power: 4.6, tall: 3.2 },
  grade: { shadow: [0.012, 0.003, 0.014], light: [1, 0.95, 0.94], saturation: 1.08, contrast: 1.1 },
};
const NIGHT_SKY: SkyLook = { ...DAY_SKY, zenith: 0x08070f, mid: 0x22121e, horizon: 0x8a2c1c, low: 0x3a1410, sun: { size: 1.8, color: 0xd8d8ff, disc: 3, glow: 0.3 }, clouds: { ...DAY_SKY.clouds!, lit: 0x6a2c22, shade: 0x0c0a10 }, stars: 0.4, storm: 1.2 };
const FIRE: Mood = { ...DAY, sun: { from: [-0.6, 0.42, -0.4], seen: [-0.42, 0.06, -0.9], color: 0xffa068, power: 4.4 }, sky: 0xb08478, haze: 0x9a3e20, hazeSun: 0xffb050, clear: 70 };
const FIRE_SKY: SkyLook = { ...DAY_SKY, zenith: 0x2c1420, mid: 0x8a3424, horizon: 0xff9440, sun: { size: 3, color: 0xffa050, disc: 14, glow: 1.6 }, clouds: { ...DAY_SKY.clouds!, lit: 0xff8448, shade: 0x341a1a, cover: 0.58 } };

/** Il grande cono a nord: dove sta, quanto è largo e la sua altezza in un punto, in metri dal suo asse. */
const CONE = { x: 15, z: -118, r: 74, tall: 27, mouth: 7 };
const slope = (x: number, z: number) => {
  const r = hypot(x, z);
  const a = Math.atan2(x, z);
  const body = CONE.tall * (exp(-r / 27) * 1.34 - 0.085);
  const gully = fbm(sin(a) * 3.1, r * 0.035, cos(a) * 3.1, 4, true) * min(6.5, r * 0.22);
  const rim = CONE.tall * (exp(-CONE.mouth / 27) * 1.34 - 0.085);
  return r < CONE.mouth ? rim - (CONE.mouth - r) * 1.1 + gully * 0.3 : body + gully;
};

function build({ w, map, shared }: Site): Scenery {
  const discs = rooms(map) as Disc[];
  const passes = links(map);
  const signs = new Signs(w, 512);
  const fans = new Fans(w);
  w.gain = 1.9;
  const steam: Puff[] = [];
  const hot: Puff[] = [];
  const jets: Jet[] = [];
  const dry = (p: Vec, gap: number) => discs.every((o) => hypot(o.x - p.x, o.z - p.z) > o.r + gap) && passes.every((b) => { const [u, v] = inside(b, p); return abs(u) > b.w / 2 + gap || abs(v) > b.d / 2; });
  const free = (p: Vec, gap: number) => dry(p, gap) && map.asides.every((a) => hypot(a.x - p.x, a.z - p.z) > a.r + gap);

  // --- Il sentiero: lastroni di lava fredda, cenere calpestata, crepe con il magma dentro ---
  const seam = (g: G, x: number, z: number, a: number, steps: number, long: number, seed: number) => {
    g.beginPath();
    g.moveTo(x, z);
    for (let i = 0; i < steps; i++) { a += (chance(i, seed) - 0.5) * 2.1; x += sin(a) * long; z += cos(a) * long; g.lineTo(x, z); }
    g.stroke();
  };
  // Crepe: partono dal bordo o da una bocca, si assottigliano e si diramano. Più si sale, più ce ne sono.
  const veins: { x: number; z: number; to: [number, number]; w: number }[] = [];
  const split = (x: number, z: number, a: number, steps: number, wide: number, seed: number) => {
    for (let i = 0; i < steps; i++) {
      a += (chance(i, seed) - 0.5) * 1.5;
      const long = 0.14 + chance(i, seed + 1) * 0.2;
      const to: [number, number] = [x + sin(a) * long, z + cos(a) * long];
      veins.push({ x, z, to, w: wide * (1 - (i / steps) * 0.8) });
      [x, z] = to;
      if (steps > 5 && chance(i, seed + 2) < 0.24) split(x, z, a + (chance(i, seed + 3) < 0.5 ? -1 : 1) * 0.9, round((steps - i) * 0.55), wide * 0.62, seed + i * 7 + 11);
    }
  };
  discs.forEach((f, i) => { for (let k = 0; k < 2 + i * 0.55; k++) { const a = chance(k, 60 + i) * PI * 2; split(f.x + sin(a) * f.r, f.z + cos(a) * f.r, a + PI, 16, 1, 300 + k * 31 + i * 97); } });
  map.entries.forEach((e, i) => { for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; split(e.x + sin(a) * 0.7, e.z + cos(a) * 0.7, a, 9, 0.9, 900 + i * 41 + k * 13); } });
  const cracks = (g: G, widths: readonly (readonly [number, string])[]) => {
    g.lineCap = 'round';
    for (const [wide, color] of widths) { g.strokeStyle = color; for (const v of veins) { g.lineWidth = wide * v.w; g.beginPath(); g.moveTo(v.x, v.z); g.lineTo(...v.to); g.stroke(); } }
  };
  const mouths = (g: G, seed: number, r: number, color: string, blur: number) => map.entries.forEach((e, i) => soft(g, color, blur, () => { g.beginPath(); for (let k = 0; k <= 16; k++) { const a = (k / 16) * PI * 2; const s = r * (0.8 + chance(k % 16, seed + i) * 0.4); g.lineTo(e.x + sin(a) * s, e.z + cos(a) * s); } g.fill(); }));
  const trail = (g: G) => { g.lineCap = g.lineJoin = 'round'; g.beginPath(); discs.forEach((f, i) => (i ? g.lineTo(f.x, f.z) : g.moveTo(f.x, f.z))); g.stroke(); };
  floor(w, map, map.floors, { base: 'crosta', over: 'terreno', baseTint: 0xd8ccc8, overTint: 0xa8a09c, gain: [1.75, 2.6], glow: 2.6 }, {
    over: (g) => {
      g.strokeStyle = '#f00';
      soft(g, 'rgba(255,0,0,.55)', 0.7, () => { g.lineWidth = 2; trail(g); });
      soft(g, 'rgba(255,0,0,.4)', 0.25, () => { g.lineWidth = 0.9; trail(g); });
      discs.forEach((o, k) => { for (let i = 0; i < 16; i++) { const p = spread(o, i, 30 + k); soft(g, `rgba(255,0,0,${0.2 + chance(i, 33) * 0.4})`, 0.4, () => { g.beginPath(); g.ellipse(p.x, p.z, 0.3 + chance(i, 34) * 1.3, 0.25 + chance(i, 35) * 0.7, i, 0, PI * 2); g.fill(); }); } });
    },
    paint: (g) => {
      for (let i = 0; i < 90; i++) { const o = discs[i % discs.length]; const p = spread(o, i, 41); soft(g, i % 3 ? 'rgba(12,8,10,.34)' : 'rgba(190,164,150,.14)', 0.4, () => { g.beginPath(); g.ellipse(p.x, p.z, 0.3 + chance(i, 42) * 1.1, 0.2 + chance(i, 43) * 0.6, i, 0, PI * 2); g.fill(); }); }
      // Impronte e solchi di ruote dei mezzi dell'osservatorio.
      g.strokeStyle = 'rgba(30,20,20,.22)';
      g.lineWidth = 0.16;
      for (const off of [-0.55, 0.55]) { g.save(); g.translate(off, off * 0.3); trail(g); g.restore(); }
      cracks(g, [[0.34, 'rgba(20,8,8,.3)'], [0.17, 'rgba(6,2,2,.95)']]);
      mouths(g, 80, 1.12, 'rgba(14,6,6,.8)', 0.14);
      mouths(g, 80, 0.82, 'rgba(4,1,1,1)', 0.03);
    },
    glow: (g) => {
      cracks(g, [[0.26, 'rgba(255,60,8,.1)'], [0.085, 'rgba(255,90,16,.9)'], [0.035, 'rgba(255,200,110,.9)']]);
      mouths(g, 80, 1.05, 'rgba(255,60,8,.2)', 0.24);
      mouths(g, 80, 0.74, 'rgba(255,74,10,.8)', 0.05);
      // Dentro, la crosta a zolle: il chiaro passa solo fra l'una e l'altra.
      map.entries.forEach((e, i) => { g.lineCap = 'round'; for (let k = 0; k < 7; k++) { g.strokeStyle = k % 2 ? 'rgba(255,214,120,.9)' : 'rgba(255,160,50,.9)'; g.lineWidth = 0.05 + chance(k, 84) * 0.05; const a = (k / 7) * PI * 2 + i; seam(g, e.x + sin(a) * 0.6, e.z + cos(a) * 0.6, a + PI, 5, 0.16, 85 + i * 9 + k); } });
    },
    dark: (g) => { for (const o of discs) { g.lineWidth = 0.6; trace(g, o, -0.1); g.stroke(); } },
  });
  map.entries.forEach((e, i) => {
    w.lamp({ x: e.x, z: e.z, y: 0.2, color: 0xff7a24, power: 1.7, reach: 3.2 });
    for (let k = 0; k < 9; k++) { const a = (k / 9) * PI * 2 + chance(k, i); const s = 0.1 + chance(k, 90 + i) * 0.13; w.add(pebbles[k % 3], 'basalto', { at: [e.x + sin(a) * 0.98, 0.02, e.z + cos(a) * 0.98], size: [s * 1.4, s * 0.7, s], turn: k * 1.7, tint: 0xa89490 }); }
    if (i % 2) hot.push(...plume([e.x, 0.1, e.z], { n: 3, size: 0.4, rise: 1.8, time: 3.4, seed: i }));
  });

  // --- Fianchi: pareti a balze e canne di basalto che scendono nella lava ---
  discs.forEach((o, k) => w.within({ at: [o.x, 0, o.z] }, () => w.add(cliff((a) => o.r + fbm(sin(a) * 2, k, cos(a) * 2, 2) * 0.08, o.r + 3.4, k * 5 + 3, { around: 76, down: 15, lip: 0.5, strata: 0.7, tip: 0.3 }), 'basalto', { tint: 0xb8a4a0 })));
  for (const b of passes) w.within({ at: [b.x, 0, b.z], turn: b.turn }, () => {
    w.add(slab(b.w + 0.3, 1.3, b.d, 0.22), 'basalto', { at: [0, -0.68, 0], tint: 0xb09c98 });
    w.add(slab(b.w - 0.9, 3.4, b.d, 0.5), 'basalto', { at: [0, -2.7, 0], tint: 0x98847f });
  });
  const pipes: { at: P3; r: number; h: number; tint: number }[] = [];
  const TONES = [0xbcb2b0, 0xa0948f, 0x867c79, 0xb0a5a0];
  const rim = (x: number, z: number, out: number, k: number, r: number) => {
    const top = -0.1 - out * (1.5 + chance(k, 101) * 1.5) + (chance(k, 102) - 0.5) * 0.5;
    pipes.push({ at: [x, min(top, -0.12), z], r, h: 0, tint: TONES[k % 4] });
  };
  let n = 0;
  for (const o of discs) for (let row = 0; row < 3; row++) {
    const far = o.r + 0.12 + row * 0.46;
    const count = round((far * PI * 2) / 0.5);
    for (let i = 0; i < count; i++, n++) {
      const a = ((i + row * 0.5) / count) * PI * 2;
      const p = { x: o.x + sin(a) * far, z: o.z + cos(a) * far };
      if (!dry(p, 0.06) || chance(n, 103) < 0.1) continue;
      rim(p.x, p.z, row * 0.46 + 0.05, n, 0.27 + chance(n, 104) * 0.09);
    }
  }
  for (const b of passes) for (const s of [-1, 1]) for (let i = 0; i < b.d / 0.5; i++, n++) {
    const [u, v] = [s * (b.w / 2 + 0.14 + chance(n, 105) * 0.3), (i + 0.5) * 0.5 - b.d / 2];
    const p = { x: b.x + cos(b.turn!) * u + sin(b.turn!) * v, z: b.z - sin(b.turn!) * u + cos(b.turn!) * v };
    if (dry(p, 0.05)) rim(p.x, p.z, chance(n, 106) * 0.5, n, 0.26 + chance(n, 107) * 0.1);
  }
  const hexa = new THREE.CylinderGeometry(1, 1, 1, 6).toNonIndexed().translate(0, -0.5, 0);
  hexa.computeVertexNormals();
  w.scatter(hexa, 'basalto', pipes.length, (i) => { const q = pipes[i]; return { at: q.at, turn: 0.3 + chance(i, 108) * 0.12, size: [q.r, q.at[1] - SEA + 0.6, q.r], tint: q.tint }; }, { shadow: false });

  // Massi lungo i bordi: bassi, e mai dove si passa.
  const stones = [0, 1, 2].map((i) => boulder(21 + i, { detail: 3, rough: 0.4, layers: 0.06, sharp: 0.7 }));
  stones.forEach((shape, k) => w.scatter(shape, 'basalto', 120, (i) => {
    const o = discs[i % discs.length];
    const a = (Math.floor(i / discs.length) / 12) * PI * 2 + chance(i, 2 + k) * 0.5 + k * 0.17;
    const s = 0.16 + chance(i, 4 + k) ** 2 * 0.44;
    const p = { x: o.x + sin(a) * (o.r + 0.1 - s * 0.2), z: o.z + cos(a) * (o.r + 0.1 - s * 0.2) };
    return landing(map, p, 0.3, 0.3) || !dry(p, -0.3) ? null : { at: [p.x, 0.02, p.z], tilt: [chance(i, 5) * 0.6, chance(i, 6) * 6, 0], size: [s * 1.3, s, s], tint: TONES[i % 4] };
  }));
  w.scatter(pebbles[0], 'basalto', 300, (i) => { const o = discs[i % discs.length]; const p = spread(o, i, 110, 0.3, 1); const s = 0.03 + chance(i, 111) ** 3 * 0.1; return open(map, p) ? { at: [p.x, 0.01, p.z], turn: i, size: [s * 1.3, s, s], tint: TONES[i % 4] } : null; }, { shadow: false });

  // --- Ostacoli: fasci di canne con il magma fra l'una e l'altra, e massi spaccati ---
  map.blocks.forEach((b, i) => w.prop(b, b.r, b.h, () => {
    if (b.look === 'basalt') {
      w.add(cyl(b.r * 0.72, b.r * 0.86, b.h * 0.42, 7), 'energia', { at: [0, b.h * 0.21, 0], tint: 0xff5a14, glow: 2 });
      const spots: [number, number][] = [[0, 0], ...[0, 1, 2, 3, 4, 5].map((k): [number, number] => [(k / 6) * PI * 2, 0.47]), ...Array.from({ length: 13 }, (_, k): [number, number] => [(k / 13) * PI * 2 + 0.2, 0.84])];
      spots.forEach(([a, far], k) => {
        const h = b.h * (k === 0 ? 1 : far < 0.5 ? 0.7 + chance(k, 20 + i) * 0.26 : 0.2 + chance(k, 21 + i) * 0.46);
        const r = b.r * (k === 0 ? 0.26 : 0.222);
        w.within({ at: [sin(a) * far * b.r, 0, cos(a) * far * b.r], tilt: [cos(a) * far * 0.05, 0, -sin(a) * far * 0.05] }, () => {
          const g = lathe([[r, 0], [r, h - 0.05], [r * 0.86, h], [0.001, h + 0.01]], 6).toNonIndexed();
          g.computeVertexNormals();
          w.add(g, 'basalto', { turn: 0.26, tint: TONES[k % 4] });
          // Le canne sono tagliate a tronchi, come le fa la lava raffreddandosi.
          for (let y = 0.45 + chance(k, 22) * 0.3; y < h - 0.2; y += 0.5 + chance(k + y * 10, 23) * 0.2) w.add(lathe([[r * 1.005, -0.018], [r * 1.035, 0], [r * 1.005, 0.018]], 6), 'basalto', { at: [0, y, 0], turn: 0.26, tint: 0x6a5c5a, tiny: true });
        });
      });
      w.lamp({ x: 0, z: 0, y: 0.3, color: 0xff6a1a, power: 2, reach: b.r + 2.4 });
    } else {
      w.add(boulder(40 + i, { detail: 7, rough: 0.34, layers: 0.1, sharp: 0.7 }), 'basalto', { at: [0, b.h * 0.4, 0], size: [b.r * 0.98, b.h * 0.64, b.r * 0.95], turn: i, tint: 0xc0aca6 });
      w.add(boulder(50 + i, { detail: 4, rough: 0.4 }), 'basalto', { at: [b.r * 0.5, 0.2, b.r * 0.55], size: [b.r * 0.42, b.r * 0.36, b.r * 0.4], turn: i * 2, tint: 0xa08c88 });
      w.add(boulder(53 + i, { detail: 4, rough: 0.4 }), 'basalto', { at: [-b.r * 0.6, 0.14, b.r * 0.4], size: [b.r * 0.34, b.r * 0.26, b.r * 0.3], turn: i * 3, tint: 0xa89490 });
      w.lamp({ x: 0, z: b.r, y: 0.1, color: 0xff6a1a, power: 0.7, reach: b.r + 1.2 });
    }
  }));

  // --- L'osservatorio abbandonato ---
  signs.draw('vulcano', 330, 64, (g, wide, tall) => { g.fillStyle = '#1a0c08'; g.fillRect(0, 0, wide, tall); g.strokeStyle = '#7a3410'; g.lineWidth = 4; g.strokeRect(5, 5, wide - 10, tall - 10); write(g, 'OSSERVATORIO', wide / 2, tall / 2 + 1, 36, '#ffb45a'); });
  signs.draw('sismo', 128, 72, (g, wide, tall) => { g.fillStyle = '#04140c'; g.fillRect(0, 0, wide, tall); g.strokeStyle = '#4dffa0'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < wide; x += 2) g.lineTo(x, tall / 2 + sin(x * 0.9) * (x > 50 && x < 92 ? 26 * chance(x, 2) : 4)); g.stroke(); });
  signs.draw('allarme', 96, 84, (g, wide, tall) => { g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(wide / 2, 4); g.lineTo(wide - 4, tall - 4); g.lineTo(4, tall - 4); g.fill(); g.fillStyle = '#140800'; g.fillRect(wide / 2 - 5, 26, 10, 28); g.fillRect(wide / 2 - 5, 60, 10, 10); });
  signs.draw('faro', 32, 32, (g, s) => { const b = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); b.addColorStop(0, '#fff'); b.addColorStop(0.16, '#bbb'); b.addColorStop(0.5, '#222'); b.addColorStop(1, '#000'); g.fillStyle = b; g.fillRect(0, 0, s, s); });
  for (const b of map.walls) w.prop(b, b.w / 2, b.h, () => {
    const front = b.d / 2;
    const wall = 0xf0e2d2;
    w.box('cemento', [b.w + 0.2, 0.16, b.d + 0.2], [0, 0.08, 0], { tint: 0x9a8a84 });
    w.box('intonaco', [b.w, b.h - 0.16, b.d], [0, 0.16 + (b.h - 0.16) / 2, 0], { tint: wall, bevel: 0.04 });
    for (const s of [-1, 1]) for (const z of [-1, 1]) w.box('intonaco', [0.2, b.h - 0.16, 0.2], [s * (b.w / 2 - 0.06), 0.16 + (b.h - 0.16) / 2, z * (b.d / 2 - 0.06)], { tint: 0xd8c4b2, bevel: 0.03 });
    // Tetto rosso di lamiera ondulata, gronda, cupola con la feritoia aperta e il telescopio che spunta.
    w.add(slab(b.w + 0.46, 0.09, b.d + 0.46, 0.03), 'ondulata', { at: [0, b.h + 0.05, 0], tint: 0xe0583a });
    w.box('verniciato', [b.w + 0.54, 0.14, 0.06], [0, b.h, front + 0.25], { tint: 0xa83c28 });
    for (const s of [-1, 1]) w.box('verniciato', [0.06, 0.14, b.d + 0.5], [s * (b.w / 2 + 0.25), b.h, 0], { tint: 0xa83c28 });
    w.within({ at: [-0.62, b.h + 0.1, -0.05] }, () => {
      w.add(cyl(0.84, 0.88, 0.26, 36), 'verniciato', { at: [0, 0.13, 0], tint: 0xd8d4ce });
      w.add(ring(0.86, 0.035, 40, 6), 'metallo', { at: [0, 0.27, 0], tilt: [PI / 2, 0, 0] });
      w.add(new THREE.SphereGeometry(0.82, 36, 14, 0.24, PI * 2 - 0.48, 0, PI / 2), 'verniciato', { at: [0, 0.27, 0], turn: -PI / 2 + 0.3, tint: 0xf2eee6, rough: 0.5 });
      for (let i = 0; i < 9; i++) { const a = 0.3 + 0.3 + (i / 8) * (PI * 2 - 0.6); w.add(taper([[sin(a) * 0.825, 0.27, cos(a) * 0.825], [sin(a) * 0.6, 0.85, cos(a) * 0.6], [0, 1.1, 0]], () => 0.014, 4, 10), 'metallo', { tiny: true }); }
      for (const s of [-1, 1]) w.within({ turn: 0.3 }, () => w.add(taper([[s * 0.2, 0.27, 0.81], [s * 0.2, 0.84, 0.58], [s * 0.18, 1.1, 0.02]], () => 0.03, 5, 12), 'metallo'));
      w.within({ at: [0, 0.5, 0], tilt: [-0.62, 0.3, 0] }, () => { w.add(cyl(0.13, 0.15, 1.3, 18), 'verniciato', { at: [0, 0, 0.42], tilt: [PI / 2, 0, 0], tint: 0x3a5a8a }); w.add(cyl(0.16, 0.16, 0.12, 18), 'acciaio', { at: [0, 0, 1.04], tilt: [PI / 2, 0, 0] }); w.add(new THREE.CircleGeometry(0.13, 18), 'vetro', { at: [0, 0, 1.105] }); });
    });
    w.within({ at: [b.w / 2 - 0.5, b.h + 0.1, -b.d / 2 + 0.4] }, () => mast(w, signs, 2.1, { guy: 0.34 }));
    w.within({ at: [b.w / 2 - 0.72, b.h + 0.1, 0.42] }, () => dish(w, 0.36, 0.34, 0.7));
    w.within({ at: [0.42, b.h + 0.1, 0.3], tilt: [0.5, 0, 0] }, () => { w.box('vetro', [0.7, 0.03, 0.5], [0, 0.24, 0], { tint: 0x16305a }); for (const x of [-0.17, 0, 0.17]) w.box('acciaio', [0.012, 0.01, 0.5], [x, 0.258, 0], { tiny: true }); w.box('metallo', [0.74, 0.02, 0.54], [0, 0.22, 0]); });
    // Finestre accese con la veneziana, porta lasciata aperta, insegna, scatola dei sensori.
    for (const x of [-1.22, -0.36]) {
      w.box('legno', [0.74, 0.66, 0.08], [x, 1.28, front + 0.02], { tint: 0xb07a50 });
      w.box('energia', [0.6, 0.52, 0.03], [x, 1.32, front + 0.055], { tint: 0xffdf9a, glow: 1.25, bevel: 0 });
      for (let i = 0; i < 4; i++) w.box('verniciato', [0.6, 0.03, 0.03], [x, 1.52 - i * 0.07, front + 0.075], { tint: 0xd8d0c0, tiny: true });
      w.box('legno', [0.03, 0.54, 0.04], [x, 1.32, front + 0.075], { tint: 0xb07a50 });
      w.box('cemento', [0.84, 0.06, 0.16], [x, 0.96, front + 0.07], { tint: 0xc8b4a4 });
    }
    const door = b.w * 0.27;
    w.box('legno', [0.96, 1.72, 0.1], [door, 1, front + 0.01], { tint: 0x8a5438 });
    w.box('energia', [0.78, 1.56, 0.03], [door, 0.96, front + 0.055], { tint: 0xffc878, glow: 0.9, bevel: 0 });
    w.within({ at: [door + 0.39, 0.96, front + 0.07], turn: 0.9 }, () => { w.box('legno', [0.76, 1.56, 0.05], [0.38, 0, 0], { tint: 0x9a5034 }); for (const y of [-0.4, 0.34]) w.box('legno', [0.54, 0.5, 0.02], [0.38, y, 0.03], { tint: 0xb06040 }); w.add(new THREE.SphereGeometry(0.035, 8, 6), 'acciaio', { at: [0.68, -0.05, 0.05], tint: 0xffcf70 }); });
    w.box('cemento', [1.3, 0.1, 0.5], [door, 0.05, front + 0.32], { tint: 0xa89890 });
    w.box('verniciato', [2.5, 0.42, 0.05], [-0.28, 1.95, front + 0.05], { tint: 0x140c0a, bevel: 0.01 });
    signs.put('vulcano', { at: [-0.28, 1.95, front + 0.09], w: 2.5, h: 0.48, power: 1.3, flicker: 1 });
    signs.put('sismo', { at: [door, 1.3, front + 0.08], w: 0.44, h: 0.26, power: 1.6, flicker: 2 });
    w.within({ at: [-b.w / 2 - 0.16, 0.2, 0.3], turn: -PI / 2 }, () => fuse(w, [0.6, 0.8, 0.2], 0x9aa08a));
    w.within({ at: [b.w / 2 + 0.06, 0, -0.5] }, () => w.within({ at: [0.34, 0, 0] }, () => cooler(w, fans, [0.6, 0.8, 0.9], { count: 1, tint: 0xb8b0a8 })));
    w.lamp({ x: door, z: front + 1, y: 1, color: 0xffc070, power: 2.4, reach: 4.4 });
    w.lamp({ x: -0.8, z: front + 0.8, y: 1, color: 0xffd090, power: 1.5, reach: 3.6 });
    steam.push(...plume(w.spot(-1, b.h + 0.4, -0.6), { n: 4, size: 0.5, rise: 2.4, time: 6, seed: 9 }));
  });

  // --- Tracce della spedizione lungo il bordo: paletti con il nastro, sensori, casse, cartelli ---
  passes.forEach((b, k) => w.within({ at: [b.x, 0, b.z], turn: b.turn }, () => {
    const long = max(1.4, b.d - 4.2);
    for (const s of [-1, 1]) {
      const x = s * (b.w / 2 + 0.02);
      const tops: P3[] = [];
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * (long / 2);
        const lean = (chance(i + k * 3, 120 + s) - 0.5) * 0.2;
        w.add(rod([x, -0.3, z], [x + lean * 0.5, 0.92, z + lean], 0.028, 0.022, 7), 'metallo', { tint: 0xd8c8b8 });
        w.add(cyl(0.05, 0.05, 0.1, 8), 'verniciato', { at: [x + lean * 0.5, 0.9, z + lean], tint: 0xff7a24 });
        tops.push([x + lean * 0.46, 0.84, z + lean * 0.9]);
        if (i === 1) { w.add(new THREE.SphereGeometry(0.04, 8, 6), 'energia', { at: [x + lean * 0.5, 0.98, z + lean], tint: 0xffb040, glow: 4 }); w.lamp({ x, z, y: 0.9, color: 0xffa040, power: 0.45, reach: 2 }); }
      }
      for (let i = 1; i < 3; i++) if (chance(i + k, 121 + s) > 0.25) w.add(cable(tops[i - 1], tops[i], 0.16, 0.014, 8, 4), 'plastica', { tint: 0xff5030 }); 
    }
  }));
  const gear: [number, number][] = [[-14.9, 20.6], [-7.2, 26.6], [5.3, 25], [9.6, 16.4], [20.6, 4.6], [-0.6, 5.3], [-11.6, 4.8], [-12.4, -5.6], [-3.3, -20.2], [13.2, -20.6]];
  gear.forEach(([x, z], i) => {
    if (!open(map, { x, z }, 0.3) || landing(map, { x, z }, 0.2)) return;
    w.within({ at: [x, 0, z], turn: i * 1.3 }, () => {
      if (i % 3 === 0) {
        w.box('verniciato', [0.62, 0.34, 0.42], [0, 0.17, 0], { tint: 0xd8a040 });
        w.box('verniciato', [0.64, 0.05, 0.44], [0, 0.35, 0], { tint: 0xb07a28 });
        for (const s of [-1, 1]) w.box('metallo', [0.06, 0.1, 0.02], [s * 0.18, 0.3, 0.22], { tiny: true });
        w.box('verniciato', [0.4, 0.26, 0.34], [0.58, 0.13, 0.1], { tint: 0x5a7a68 });
      } else {
        // Sismografo sul treppiede, con il cavo che va verso l'osservatorio.
        for (let k = 0; k < 3; k++) { const a = k * 2.09; w.add(rod([sin(a) * 0.26, 0, cos(a) * 0.26], [0, 0.66, 0], 0.016, 0.016, 5), 'metallo'); }
        w.add(cyl(0.11, 0.13, 0.2, 14), 'verniciato', { at: [0, 0.72, 0], tint: 0xf0ece4 });
        w.add(cyl(0.05, 0.05, 0.05, 10), 'energia', { at: [0, 0.85, 0], tint: i % 2 ? 0xff4030 : 0x50ff9a, glow: 4 });
        w.add(cable([0.1, 0.7, 0], [0.9, 0.01, 0.3], 0.3, 0.012, 8, 4), 'gomma');
      }
    });
  });
  for (const [x, z, turn] of [[-6.6, 21.2, 0.3], [12.5, 15, -0.2], [-13.2, -12.6, 0.3], [0.9, -23.6, -0.1]]) if (open(map, { x, z }, 0.3)) w.within({ at: [x, 0, z], turn }, () => {
    for (const s of [-0.34, 0.34]) w.box('legno', [0.07, 1.3, 0.07], [s, 0.65, 0], { tint: 0x9a7050 });
    w.box('verniciato', [0.98, 0.78, 0.04], [0, 1.06, 0.05], { tint: 0x2c2420 });
    signs.put('allarme', { at: [0, 1.07, 0.08], w: 0.74, h: 0.64, power: 1.1 });
  });

  // --- Il mare di lava, le zolle che galleggiano, gli zampilli ---
  w.root.add(sheet(lavaMaterial(shared, { flow: [0.55, 0.3], power: 0.8 }), 420, SEA, 6, -50));
  w.scatter(boulder(31, { detail: 3, rough: 0.4, layers: 0.02 }), 'crosta', 150, (i) => {
    const p = { x: (chance(i, 130) - 0.45) * 120, z: 44 - chance(i, 131) * 110 };
    const s = 0.5 + chance(i, 132) ** 2 * 2.4;
    return free(p, s + 0.8) ? { at: [p.x, SEA - 0.02, p.z], turn: i, size: [s * 1.5, 0.16 + chance(i, 133) * 0.3, s], tint: 0xa89490 } : null;
  }, { shadow: false });
  const burst = (x: number, z: number, beat: number, k = 1) => {
    jets.push({ at: [x, SEA, z], count: round(34 * k), speed: [4, 9], spread: 1.9, gravity: 9, life: 1.9, size: [0.06, 0.2], colors: [0xffd060, 0xff3a08], glow: 5, beat, wide: 0.5 });
    hot.push(...plume([x, SEA + 0.3, z], { n: 3, size: 1.1, rise: 3.5, time: 5, seed: x }));
  };
  for (const [x, z, t] of [[-3.5, 8, 5], [9, 9, 7], [-22, 14, 6], [25, 0, 5.5], [12, -12, 8], [-1, -12, 6.5], [-24, -16, 7.5], [1, 13.5, 9], [28, -24, 6], [-16, -28, 7], [6, -31, 5.2]]) if (free({ x, z }, 0.4)) burst(x, z, t);

  // --- Massi dei compagni: isolotti di canne spezzate ---
  const islet = [0, 1].map((i) => cliff(() => 1, 1.4, 60 + i * 3, { around: 40, down: 9, lip: 0.08, strata: 0.1, tip: 0.5 }));
  map.asides.forEach((a, i) => {
    w.add(islet[i % 2], 'basalto', { at: [a.x, a.y, a.z], size: [a.r * 1.02, a.r, a.r * 1.02], turn: i, tint: 0xb8a4a0 });
    w.add(new THREE.CircleGeometry(1, 30).rotateX(-PI / 2), 'crosta', { at: [a.x, a.y - 0.01, a.z], size: a.r * 1.04, tint: 0xc0aca8 });
    for (let k = 0; k < 8; k++) { const t = chance(k + i * 9, 140) * 6.28; const s = 0.16 + chance(k, 141) * 0.26; w.add(stones[k % 3], 'basalto', { at: [a.x + sin(t) * a.r, a.y + 0.04, a.z + cos(t) * a.r], size: [s * 1.2, s, s], turn: k, tint: TONES[k % 4] }); }
    w.lamp({ x: a.x, z: a.z, y: 0, color: 0xff6a20, power: 0.5, reach: a.r + 1.5 });
  });

  // --- Scogli, faraglioni e archi intorno ---
  const crag = [0, 1, 2].map((i) => boulder(70 + i, { detail: 8, rough: 0.5, layers: 0.1, sharp: 0.8 }));
  for (let i = 0; i < 54; i++) {
    const a = chance(i, 150) * PI * 2;
    const far = 33 + chance(i, 151) * 42;
    const p = { x: 2 + sin(a) * far, z: 2 + cos(a) * far };
    if (!free(p, 4)) continue;
    const s = 1.4 + chance(i, 152) * 3.4;
    w.add(crag[i % 3], 'basalto', { at: [p.x, SEA + s * 0.1, p.z], size: [s, s * (0.7 + chance(i, 153) * 1.5), s], turn: i, far: true, tint: TONES[i % 4] });
  }
  const arch = (x: number, z: number, wide: number, tall: number, turn: number, r: number) => w.within({ at: [x, SEA - 0.6, z], turn }, () => w.add(taper([[-wide, 0, 0], [-wide * 0.72, tall * 0.7, 0.4], [-wide * 0.1, tall, 0], [wide * 0.62, tall * 0.74, -0.5], [wide, 0, 0]], (t) => r * (0.72 + abs(t - 0.5) * 1.5) + sin(t * 31) * r * 0.1, 9, 40), 'basalto', { far: true, tint: 0xb8a49e }));
  arch(-36, 2, 8, 12, 0.5, 2);
  arch(40, -16, 9, 14, -0.4, 2.3);
  arch(-25, -35, 7, 10.5, 0.2, 1.7);
  // Le costole di una creatura antica, mezza sommersa.
  w.within({ at: [-33, SEA, -15], turn: 0.5 }, () => {
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const k = 1 - abs(i - 2.6) * 0.15; w.add(taper([[0, 4.4 * k, i * 2], [s * 3.2 * k, 4.2 * k, i * 2 + 0.3], [s * 3.9 * k, 1.5 * k, i * 2 + 0.7], [s * 2.7 * k, -0.7, i * 2 + 0.9]], (t) => 0.3 * k * (1 - t * 0.7), 7, 16), 'intonaco', { far: true, tint: 0xc8b090 }); }
    w.add(taper([[0, 3, -3.4], [0, 4.5, 0], [0, 4.6, 6], [0, 3.4, 12], [0, 1, 17], [0.6, -0.6, 20]], (t) => 0.46 * (1 - t * 0.8), 8, 30), 'intonaco', { far: true, tint: 0xb89c7c });
    w.add(boulder(77, { detail: 5, rough: 0.2, layers: 0.02, sharp: 0.1 }), 'intonaco', { at: [0, 2.2, -5.4], size: [1.5, 1.3, 2.4], far: true, tint: 0xc8b090 });
    for (const s of [-1, 1]) w.add(taper([[s * 0.7, 3, -5.8], [s * 1.7, 4.4, -4.4], [s * 2.1, 4.6, -2.6]], (t) => 0.3 * (1 - t), 7, 10), 'intonaco', { far: true, tint: 0xd8c4a0 });
  });

  // --- A nord la parete da cui il magma precipita, e dietro il cono in eruzione ---
  const falls: [number, number, number, number][] = [[-30, -43, 5, 11], [-6, -46, 3.4, 9], [31, -42, 5.6, 12], [49, -38, 3.4, 9]];
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const x = -74 + t * 156 + (chance(i, 160) - 0.5) * 3;
    const back = i % 2;
    const z = -47 - sin(t * PI) * 5 - back * 7 + (chance(i, 161) - 0.5) * 2;
    const near = falls.some(([fx, , fw]) => abs(fx - x) < fw * 0.9);
    const s = 4.2 + chance(i, 162) * 2.6;
    // Davanti al cono la parete si abbassa: l'eruzione deve vedersi da tutto il sentiero.
    const gap = exp(-(((x - 9) / 15) ** 2));
    const h = ((near ? 4.2 : 6.6) + chance(i, 163) * 5 + back * 3.4) * (1 - gap * 0.72);
    w.add(crag[i % 3], 'basalto', { at: [x, SEA + h * 0.28, z], size: [s * 1.25, h, s], turn: i * 2.1, far: true, tint: TONES[i % 4] });
  }
  for (const [x, z, wide, tall] of falls) {
    const top = SEA + tall;
    w.root.add(lavaFall(shared, ribbon([[x - 1, top + 1.6, z - 12], [x, top + 0.5, z - 3], [x, top, z + 0.4], [x + 0.2, top - 1.4, z + 1.9], [x, SEA + tall * 0.4, z + 2.4], [x, SEA - 0.3, z + 2.8]], (t) => wide * (0.8 + t * 0.5), [1, 0, 0], 34), { speed: 2.2, power: 1.25, long: 16 }));
    for (const s of [-1, 1]) w.add(crag[1], 'basalto', { at: [x + s * wide * 0.86, SEA + tall * 0.34, z + 1], size: [wide * 0.4, tall * 0.74, 2.8], turn: x, far: true, tint: TONES[0] });
    hot.push(...plume([x, SEA + 0.4, z + 4], { n: 6, size: 2.6, rise: 6, time: 7, seed: x, spread: wide }));
    jets.push({ at: [x, SEA, z + 3.4], count: 60, speed: [3, 8], spread: 3, gravity: 8, life: 1.7, size: [0.08, 0.24], colors: [0xffc050, 0xff3000], glow: 4, wide: wide * 0.6 });
  }
  w.add(hill(CONE.r * 2, CONE.r * 2, 110, 110, slope), 'basalto', { at: [CONE.x, SEA - 1, CONE.z], far: true, tint: 0xa08c88 });
  const mountain = hill(90, 60, 54, 36, (x, z) => max(-2, (1 - hypot(x / 45, z / 30)) * 26 + fbm(x * 0.06, 3, z * 0.06, 5, true) * 13 - 3));
  for (const [x, z, turn, s] of [[-78, -98, 0.3, 1.1], [104, -92, -0.5, 1.2], [-96, -24, 1.3, 1], [98, -10, 1.7, 0.95], [-44, -132, 0.1, 1.15]]) w.add(mountain, 'basalto', { at: [x, SEA - 1, z], turn, size: s, far: true, tint: 0x94807c });
  for (const [a, r1, wide, bend] of [[-0.62, 66, 2.1, 0.5], [-0.2, 58, 2.8, -0.35], [0.16, 70, 2.3, 0.4], [0.52, 62, 2.6, -0.4], [0.95, 52, 1.9, 0.5]]) {
    const points = Array.from({ length: 16 }, (_, i): P3 => { const t = i / 15; const r = CONE.mouth * 0.6 + (r1 - CONE.mouth * 0.6) * t; const q = a + sin(t * 5 + a * 9) * 0.1 * bend * 2 + t * bend * 0.16; const [x, z] = [sin(q) * r, cos(q) * r]; return [CONE.x + x, SEA - 1 + slope(x, z) + 0.7, CONE.z + z]; });
    w.root.add(lavaFall(shared, ribbon(points, (t) => wide * (0.8 + t * 1.5), [cos(a), 0, -sin(a)], 60), { speed: 0.9, power: 1.5, long: 26 }));
  }
  const crater = SEA + slope(CONE.mouth, 0);
  jets.push({ at: [CONE.x, crater - 2, CONE.z], count: 900, speed: [10, 25], spread: 8, gravity: 9, life: 4.6, size: [0.16, 0.7], colors: [0xffb040, 0xff2a04], glow: 5, wide: 3.5 });
  jets.push({ at: [CONE.x, crater - 2, CONE.z], count: 320, speed: [20, 34], spread: 15, gravity: 10, life: 6, size: [0.2, 0.95], colors: [0xffc860, 0xff2400], glow: 6, beat: 9, wide: 3 });
  const ash = plume([CONE.x, crater, CONE.z], { n: 22, size: 13, rise: 54, time: 30, spread: 8, seed: 5 });
  const banks = Array.from({ length: 26 }, (_, i) => ({ at: [(chance(i, 170) - 0.5) * 220, 3 + chance(i, 171) * 22, -62 - chance(i, 172) * 70] as P3, size: 13 + chance(i, 173) * 13, wide: 2.3, tint: [0xffffff, 0xd8c0b8][i % 2] }));
  const low = Array.from({ length: 22 }, (_, i) => ({ at: [(chance(i, 180) - 0.5) * 150, SEA + 1.5 + chance(i, 181) * 2, 40 - chance(i, 182) * 120] as P3, size: 5 + chance(i, 183) * 6, wide: 2.6, tint: 0xffffff }));

  // Tronchi bruciati sulle rocce più grandi, oltre il bordo.
  for (const [x, z, s] of [[-20.6, 19.6, 1], [20.2, 12.4, 1.2], [-4.4, 27.8, 0.9], [-24, -10.5, 1.1], [26.2, -19.4, 1.1], [3, -27.4, 0.9]] as const) w.within({ at: [x, -2.6, z], turn: x, size: s }, () => {
    w.add(stones[0], 'basalto', { at: [0, -0.6, 0], size: [1.3, 1.1, 1.2], tint: TONES[1] });
    w.add(taper([[0, -0.3, 0], [0.2, 1.3, 0.1], [0, 2.6, 0.3], [0.5, 3.8, 0.2]], (t) => 0.22 * (1 - t) + 0.03, 7, 16), 'corteccia', { tint: 0x4a3c38, bare: true });
    for (let k = 0; k < 5; k++) { const a = k * 1.9; const y = 1.4 + k * 0.4; w.add(taper([[0.1, y, 0.15], [sin(a) * 0.6, y + 0.35, cos(a) * 0.6], [sin(a + 0.3) * 1.1, y + 0.9, cos(a + 0.3) * 1.1]], (t) => 0.08 * (1 - t) + 0.012, 5, 9), 'corteccia', { tint: 0x4a3c38, bare: true }); }
  });
  w.root.add(jet(shared, jets));
  signs.finish();
  fans.finish();

  return {
    mood: DAY, sky: DAY_SKY,
    grains: [
      { count: 300, box: [32, 11, 28], fall: [0.25, 0.75, 0.1], sway: 0.6, size: [0.016, 0.05], colors: [0xffb040, 0xff4a10], glow: 4, shape: 'soft', opacity: 0.9 },
      { count: 420, box: [34, 12, 30], fall: [0.5, -0.55, 0.2], sway: 0.5, size: [0.018, 0.045], colors: [0x9a8c88, 0x5c5250], shape: 'flake', opacity: 0.55 },
    ],
    smoke: [
      { puffs: ash, lit: 0x8a5a4c, shade: 0x1c1416, opacity: 0.9, torn: 0.35, near: 20 },
      { puffs: banks, lit: 0x8a4a38, shade: 0x241619, opacity: 0.55, torn: 0.5, drift: { speed: 1.1, span: 220 }, near: 20 },
      { puffs: [...hot, ...low], lit: 0xd06a3c, shade: 0x4a2420, opacity: 0.3, torn: 0.65, near: 3 },
      { puffs: steam, lit: 0xd8c8c0, shade: 0x5a4a48, opacity: 0.25, torn: 0.6, near: 2 },
    ],
    kick: { color: 0x9a8880 },
    wind: [0.9, 0.3, 1],
    eye: [4, 3, 4], mirror: 1, bloom: 0.55, vignette: 0.34, heat: 1, rays: true,
    moods: { 'Cielo di cenere': { mood: DAY, sky: DAY_SKY }, 'Tramonto di fuoco': { mood: FIRE, sky: FIRE_SKY }, Notte: { mood: NIGHT, sky: NIGHT_SKY } },
  };
}
const pebbles = [0, 1, 2].map((i) => boulder(5 + i, { detail: 2, rough: 0.4, layers: 0.05 }));

export const place: PlaceKit = { textures: ['lava-fredda', 'basalto', 'terra', 'intonaco', 'cemento', 'ondulata', 'ferro', 'acciaio', 'assi', 'corteccia', 'lamiera', 'roccia'], coat: { color: 0x54484a, from: 0.72, to: 1.02, rough: 0.5, much: 0.55 }, build };
/** Luce e cielo di tutti i giorni, per provarci sopra un personaggio (Character Lab). */
export const daily = { mood: DAY, sky: DAY_SKY };
