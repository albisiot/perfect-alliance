/**
 * Ponte ghiacciato (D-108): un ponte sospeso rosso nella bufera, all'ora blu. Auto lasciate con i fari accesi, lampioni
 * caldi nella neve, una rompighiaccio bloccata nel fiume. Strada, piazzole e mezzi fermi stanno dove dice `maps.ts`.
 */
import * as THREE from 'three';
import type { Box } from '../../maps';
import { chance, links, outline, write, type G } from '../../scene-kit';
import { plume, type Puff } from '../air';
import { floor, soft } from '../floor';
import { energy, Signs } from '../glow';
import type { Mood } from '../light';
import { dish, fuse, mast } from '../machines';
import type { PlaceKit, Scenery, Site } from '../rig';
import { boulder, cliff, cyl, fbm, fir, hill, lathe, loft, pipe, plate, rod, slab, taper, type P3 } from '../shapes';
import type { SkyLook } from '../sky';
import { traffic, vehicle } from '../traffic';
import { cap, car, icicles, lorry } from '../vehicles';
import { sheet, waterMaterial } from '../water';
import { open } from './common';

const { PI, sin, cos, abs, hypot, max, min, round } = Math;

const RIVER = -9;
const [RED, RED2] = [0xd8502c, 0xb03c20];
const WARM = 0xffc27a;

const STORM: Mood = {
  sun: { from: [-0.45, 0.62, -0.3], seen: [-0.42, 0.1, -0.9], color: 0xd0dcf0, power: 2.5 },
  fill: { from: [0.5, 0.5, 0.8], color: 0x9fbce8, power: 1.5 },
  sky: 0x9cb6da, ground: 0x6a84a4, ambient: 1.02, haze: 0x7890a8, hazeSun: 0xc8d0da, clear: 74, floor: -6, thick: 9,
  exposure: 0.92, grade: { shadow: [0, 0.005, 0.016], light: [1, 1, 1.01], saturation: 1, contrast: 1.04 },
};
const STORM_SKY: SkyLook = {
  zenith: 0x6c84a0, mid: 0x94a8bc, horizon: 0xb4c2d0, low: 0x7c92a8,
  sun: { size: 3, color: 0xe4ecf6, disc: 0.5, glow: 0.5 },
  clouds: { lit: 0xc8d4e0, shade: 0x8698ac, cover: 0.8, from: 0.02, to: 0.9, torn: 0.5, speed: 2.6 },
};
const DAWN: Mood = {
  ...STORM, sun: { from: [-0.55, 0.42, -0.45], seen: [-0.4, 0.07, -0.91], color: 0xffc498, power: 3.6 }, sky: 0xa8b6dc, ground: 0x8a8ca8, haze: 0xa39cb8, hazeSun: 0xffc8a0, clear: 66, exposure: 0.92,
  grade: { shadow: [0.004, 0.003, 0.014], light: [1.03, 1, 0.98], saturation: 1.1, contrast: 1.05 },
};
const DAWN_SKY: SkyLook = { zenith: 0x3c5a90, mid: 0x9c90b4, horizon: 0xffc49a, low: 0xb09cb0, sun: { size: 2, color: 0xffd8b0, disc: 10, glow: 1.2 }, clouds: { lit: 0xffc8b0, shade: 0x6a6c90, cover: 0.45, from: 0, to: 0.8, torn: 0.55, speed: 1 } };
const NIGHT: Mood = {
  ...STORM, sun: { from: [-0.4, 0.66, -0.35], seen: [-0.3, 0.24, -0.9], color: 0xa4bcf0, power: 1.9 }, fill: { from: [0.5, 0.5, 0.8], color: 0x7c98d8, power: 1.3 }, sky: 0x6684bc, ground: 0x465e88, ambient: 1, haze: 0x263a5c, hazeSun: 0x587a9c, clear: 62, exposure: 1.15,
};
const NIGHT_SKY: SkyLook = { zenith: 0x0a1228, mid: 0x182a4c, horizon: 0x3a5478, low: 0x24385a, sun: { size: 1.6, color: 0xe8f0ff, disc: 6, glow: 0.35 }, stars: 1, aurora: { a: 0x3affb0, b: 0x6a5cff, much: 1 }, clouds: { lit: 0x4a6488, shade: 0x101a30, cover: 0.3, from: 0, to: 0.6, torn: 0.6, speed: 0.8 } };

function build({ w, map, shared }: Site): Scenery {
  const road = map.floors.slice(0, 3) as Box[];
  const bays = links(map);
  const [west, east] = [road[0].x - road[0].w / 2, road[2].x + road[2].w / 2];
  const waist = road[1].w / 2;
  const half = (x: number) => (abs(x) < waist ? road[1].d / 2 : road[0].d / 2);
  const inBay = (x: number, side: number, gap = 0) => bays.some((b) => Math.sign(b.z) === side && abs(x - b.x) < b.w / 2 + gap);
  const signs = new Signs(w, 1024);
  signs.draw('faro', 64, 64, (g, s) => { const b = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); b.addColorStop(0, '#fff'); b.addColorStop(0.1, '#999'); b.addColorStop(0.35, '#2c2c2c'); b.addColorStop(1, '#000'); g.fillStyle = b; g.fillRect(0, 0, s, s); });
  signs.draw('lampeggiante', 64, 64, (g, s) => { const b = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); b.addColorStop(0, '#eee'); b.addColorStop(0.2, '#555'); b.addColorStop(1, '#000'); g.fillStyle = b; g.fillRect(0, 0, s, s); });
  const mist: Puff[] = [];
  const snow: Puff[] = [];
  const all = map.floors as Box[];

  // --- La strada: asfalto rattoppato, segnaletica consumata, neve spazzata dal vento, lastre di ghiaccio ---
  const blob = (g: G, x: number, z: number, rx: number, rz: number, seed: number) => {
    g.beginPath();
    for (let k = 0; k <= 18; k++) { const a = (k / 18) * PI * 2; const s = 0.72 + chance(k % 18, seed) * 0.5; g.lineTo(x + cos(a) * rx * s, z + sin(a) * rz * s); }
    g.fill();
  };
  /** Solchi delle ruote: la scia dei mezzi, con qualche sbandata vicino alle auto ferme. */
  const tracks = (g: G, wide: number, seed: number) => {
    g.lineWidth = wide;
    for (const [z0, skid] of [[-2.9, 0], [-1.5, 0], [1.35, 0], [2.75, 0], [-0.5, 1], [0.9, 1]]) {
      g.beginPath();
      for (let x = west - 1; x <= east + 1; x += 0.8) g.lineTo(x, z0 * (abs(x) < waist ? 0.9 : 1) + sin(x * 0.21 + z0 + seed) * 0.16 + (skid ? sin(x * 0.11 + 1) * 1.1 : 0));
      g.stroke();
    }
    for (const c of map.walls) for (const s of [-0.7, 0.7]) { const way = c.x > 0 ? -1 : 1; g.beginPath(); g.moveTo(c.x - way * 2, c.z + s); g.bezierCurveTo(c.x - way * 4.5, c.z + s, c.x - way * 5, (c.z > 0 ? 1.4 : -1.4) + s, c.x - way * 10, (c.z > 0 ? 2 : -2) + s); g.stroke(); }
  };
  floor(w, map, map.floors, { base: 'rattoppi', over: 'neve', baseTint: 0xb4bac4, overTint: 0xdfe9f4, gain: [2.7, 0.92], wet: { rough: 0.07, tint: 0xb4d2e6, flat: 0.96, shine: 1.9 }, glow: 2.4 }, {
    over: (g) => {
      // Un velo dappertutto, poi i cumuli contro i parapetti e lungo la mezzeria; le ruote lo tagliano.
      for (let i = 0; i < 260; i++) { const f = all[i % all.length]; const x = f.x + (chance(i, 1) - 0.5) * f.w; const z = f.z + (chance(i, 2) - 0.5) * f.d; g.fillStyle = `rgba(255,0,0,${0.12 + chance(i, 3) * 0.3})`; blob(g, x, z, 0.8 + chance(i, 4) * 2.4, 0.2 + chance(i, 5) * 0.5, i); }
      for (const b of bays) soft(g, 'rgba(255,0,0,.75)', 0.9, () => blob(g, b.x, b.z + Math.sign(b.z) * 1.4, b.w * 0.46, b.d * 0.3, b.x + 40));
      soft(g, 'rgba(255,0,0,.5)', 0.2, () => { for (let x = west; x < east; x += 1.1) blob(g, x, sin(x * 0.3) * 0.16, 1.1, 0.24, x + 90); });
      g.strokeStyle = 'rgba(0,0,0,.72)';
      tracks(g, 0.34, 0);
      for (const e of outline(all)) {
        const flat = e.side === 'n' || e.side === 's';
        const out = e.side === 'n' || e.side === 'w' ? -1 : 1;
        soft(g, 'rgba(255,0,0,.95)', 0.22, () => { for (let t = -e.long / 2; t < e.long / 2; t += 0.7) { const deep = 0.55 + fbm(t * 0.35 + e.x, e.z, 3, 3) * 0.5; if (flat) blob(g, e.x + t, e.z - out * deep * 0.3, 0.75, max(0.25, deep), round(t * 7 + e.z)); else blob(g, e.x - out * deep * 0.3, e.z + t, max(0.25, deep), 0.75, round(t * 7)); } });
      }
      for (const c of map.walls) soft(g, 'rgba(255,0,0,.9)', 0.25, () => { g.lineWidth = 0.7; g.strokeStyle = 'rgba(255,0,0,.9)'; g.strokeRect(c.x - c.w / 2 - 0.15, c.z - c.d / 2 - 0.15, c.w + 0.3, c.d + 0.3); });
    },
    paint: (g) => {
      for (let i = 0; i < 90; i++) { const f = all[i % all.length]; g.fillStyle = i % 3 ? 'rgba(16,22,32,.3)' : 'rgba(180,200,220,.12)'; blob(g, f.x + (chance(i, 11) - 0.5) * f.w, f.z + (chance(i, 12) - 0.5) * f.d, 0.3 + chance(i, 13) * 1.4, 0.2 + chance(i, 14) * 0.5, i + 20); }
      // Frenate nere.
      g.strokeStyle = 'rgba(8,10,14,.5)';
      tracks(g, 0.2, 0);
      // Segnaletica: mezzeria, bordi, frecce, scritte delle piazzole. Poi i graffi la consumano.
      g.fillStyle = 'rgba(236,240,244,.95)';
      for (let x = west + 1; x < east; x += 2.6) g.fillRect(x, -0.08, 1.5, 0.16);
      for (const s of [-1, 1]) for (let x = west; x < east; x += 0.5) { g.fillStyle = 'rgba(255,186,54,.95)'; g.fillRect(x, s * (half(x + 0.25) - 0.62) - 0.07, 0.5, 0.14); }
      for (const [x, z, way] of [[-31, 2.1, 1], [-6, 2, 1], [26, 2.1, 1], [-24, -2.1, -1], [7, -2, -1], [32, -2.1, -1]]) { g.save(); g.translate(x, z); g.scale(way, 1); g.fillStyle = 'rgba(236,240,244,.9)'; g.beginPath(); for (const [u, v] of [[-1.2, -0.09], [0.3, -0.09], [0.3, -0.34], [1.2, 0], [0.3, 0.34], [0.3, 0.09], [-1.2, 0.09]]) g.lineTo(u, v); g.fill(); g.restore(); }
      for (const b of bays) { write(g, 'SOS', b.x, b.z + Math.sign(b.z) * 0.6, 2, 'rgba(244,246,248,.8)', b.z > 0 ? 0 : PI); g.fillStyle = 'rgba(244,246,248,.8)'; for (let x = b.x - b.w / 2 + 0.4; x < b.x + b.w / 2 - 0.4; x += 0.9) g.fillRect(x, b.z - Math.sign(b.z) * (b.d / 2 - 1.55) - 0.06, 0.5, 0.12); }
      g.save();
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 2600; i++) { const f = road[i % 3]; g.fillStyle = `rgba(0,0,0,${0.4 + chance(i, 21) * 0.6})`; g.fillRect(f.x + (chance(i, 22) - 0.5) * f.w, f.z + (chance(i, 23) - 0.5) * f.d, 0.05 + chance(i, 24) * 0.4, 0.02 + chance(i, 25) * 0.05); }
      g.restore();
      // Crepe e giunti.
      g.strokeStyle = 'rgba(6,8,12,.75)';
      for (let i = 0; i < 46; i++) { const f = all[i % all.length]; let [x, z, a] = [f.x + (chance(i, 31) - 0.5) * f.w, f.z + (chance(i, 32) - 0.5) * f.d, chance(i, 33) * 6]; g.lineWidth = 0.02 + chance(i, 34) * 0.03; g.beginPath(); g.moveTo(x, z); for (let k = 0; k < 12; k++) { a += (chance(k, 35 + i) - 0.5) * 1.5; x += cos(a) * 0.24; z += sin(a) * 0.24; g.lineTo(x, z); } g.stroke(); }
      for (let x = west + 8; x < east; x += 8) {
        g.fillStyle = 'rgba(14,18,24,.96)'; g.fillRect(x - 0.2, -half(x), 0.4, half(x) * 2);
        g.fillStyle = 'rgba(150,164,180,.95)'; for (let z = -half(x), k = 0; z < half(x); z += 0.16, k++) g.fillRect(x - 0.17 + (k % 2) * 0.1, z, 0.24, 0.1);
      }
    },
    wet: (g) => {
      for (let i = 0; i < 34; i++) { const x = west + 3 + chance(i, 41) * (east - west - 6); const z = (chance(i, 42) - 0.5) * half(x) * 1.5; soft(g, '#00f', 0.16, () => blob(g, x, z, 0.7 + chance(i, 43) * 1.9, 0.3 + chance(i, 44) * 0.6, 50 + i)); }
      for (const b of bays) soft(g, '#00f', 0.2, () => blob(g, b.x + 1.6, b.z - Math.sign(b.z) * 0.6, 1.7, 0.9, b.x));
      g.strokeStyle = 'rgba(0,0,255,.5)';
      tracks(g, 0.22, 0);
    },
    glow: (g) => {
      // Da dove arrivano gli spettri: rosoni di brina.
      for (const e of map.entries) {
        soft(g, 'rgba(60,190,255,.3)', 0.5, () => { g.beginPath(); g.arc(e.x, e.z, 0.8, 0, PI * 2); g.fill(); });
        g.lineCap = 'round';
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * PI * 2;
          const at = (r: number, off = 0): [number, number] => [e.x + sin(a + off) * r, e.z + cos(a + off) * r];
          g.strokeStyle = 'rgba(190,246,255,.9)';
          g.lineWidth = 0.05;
          g.beginPath(); g.moveTo(e.x, e.z); g.lineTo(...at(0.98));
          for (const [r, long] of [[0.3, 0.16], [0.5, 0.26], [0.72, 0.18]]) for (const s of [-1, 1]) { g.moveTo(...at(r)); const [x, z] = at(r); g.lineTo(x + sin(a + s * 0.95) * long, z + cos(a + s * 0.95) * long); }
          g.stroke();
          g.lineWidth = 0.03;
          g.beginPath(); g.moveTo(...at(0.3)); g.lineTo(...at(0.3, PI / 3)); g.stroke();
        }
      }
    },
    dark: (g) => { for (const c of map.walls) { g.fillRect(c.x - c.w / 2 + 0.1, c.z - c.d / 2, c.w - 0.2, c.d); } },
  });
  for (const e of map.entries) w.lamp({ x: e.x, z: e.z, y: 0.2, color: 0x58ccff, power: 0.9, reach: 2.4 });

  // --- Parapetti: cordolo di cemento, guardrail d'acciaio, corrimano; neve ammucchiata contro ---
  const beam = plate([[0, 0], [0.07, 0.05], [0.07, 0.1], [0.012, 0.145], [0.012, 0.175], [0.07, 0.22], [0.07, 0.27], [0, 0.32], [-0.018, 0.32], [0.05, 0.265], [0.05, 0.225], [-0.008, 0.18], [-0.008, 0.14], [0.05, 0.095], [0.05, 0.055], [-0.018, 0]], 1, 0);
  const lump = [0, 1, 2].map((i) => boulder(80 + i, { detail: 3, rough: 0.22, layers: 0, sharp: 0 }));
  const drifts: { x: number; z: number; flat: boolean; s: number }[] = [];
  outline(all).forEach((e, n) => {
    const flat = e.side === 'n' || e.side === 's';
    const out = e.side === 'n' || e.side === 'w' ? -1 : 1;
    w.within({ at: [e.x, 0, e.z], turn: flat ? 0 : PI / 2 }, () => {
      const many = max(1, round(e.long / 2));
      const step = e.long / many;
      const face = flat ? -out : out;
      for (let i = 0; i < many; i++) {
        const x = (i + 0.5) * step - e.long / 2;
        w.box('cemento', [step - 0.03, 0.3, 0.38], [x, 0.14, 0], { bevel: 0.03, tint: [0xa8b2c0, 0x98a4b4, 0xb2bac6][i % 3] });
        w.box('verniciato', [0.09, 0.62, 0.11], [x, 0.54, -face * 0.05], { tint: 0xa4b0bc });
        for (const y of [0.52, 0.72]) w.add(cyl(0.018, 0.018, 0.04, 6).rotateX(PI / 2), 'acciaio', { at: [x, y, face * 0.08], tiny: true });
        if (chance(i, 51 + n) < 0.16) w.box('energia', [0.07, 0.09, 0.02], [x + 0.3, 0.62, face * 0.085], { tint: face > 0 ? 0xffa030 : 0xff4030, glow: 1.4, bevel: 0.01 });
      }
      w.add(beam, 'acciaio', { at: [0, 0.46, face * 0.02], turn: face > 0 ? -PI / 2 : PI / 2, size: [1, 1, e.long - 0.04], tint: 0xc4ccd4, rough: 1.2, metal: 0.45 });
      if (e.side === 'n') for (const y of [0.95, 1.2]) w.add(rod([-e.long / 2, y, -face * 0.08], [e.long / 2, y, -face * 0.08], 0.035, 0.035, 7), 'verniciato', { tint: RED });
      if (e.side === 'n') for (let i = 0; i <= many; i++) w.box('verniciato', [0.07, 0.95, 0.07], [min(e.long / 2 - 0.04, max(-e.long / 2 + 0.04, i * step - e.long / 2)), 0.75, -face * 0.08], { tint: RED2 });
      // Cornicione e ghiaccioli, dal lato del fiume.
      w.box('verniciato', [e.long + 0.1, 0.5, 0.16], [0, -0.28, -face * 0.24], { tint: RED2 });
      icicles(w, [-e.long / 2, -0.5, -face * 0.28], [e.long / 2, -0.5, -face * 0.28], round(e.long * 1.6), 0.6, n * 3 + 2);
    });
    for (let t = -e.long / 2 + 0.4; t < e.long / 2 - 0.3; t += 0.62) { const s = 0.5 + fbm(t * 0.35 + e.x, e.z, 3, 3) * 0.5; if (s > 0.28) drifts.push({ x: flat ? e.x + t : e.x - out * 0.16, z: flat ? e.z - out * 0.16 : e.z + t, flat, s }); }
  });
  w.scatter(lump[0], 'neve', drifts.length, (i) => { const d = drifts[i]; return { at: [d.x, 0.02, d.z], turn: (d.flat ? 0 : PI / 2) + (chance(i, 61) - 0.5) * 0.5, size: [0.62 + chance(i, 62) * 0.3, d.s * 0.36, 0.3 + d.s * 0.4], tint: 0xe4edf7 }; }, { shadow: false });
  w.scatter(lump[1], 'neve', 260, (i) => { const f = all[i % all.length]; const p = { x: f.x + (chance(i, 64) - 0.5) * f.w, z: f.z + (chance(i, 65) - 0.5) * f.d }; const s = 0.04 + chance(i, 66) ** 3 * 0.12; return open(map, p) ? { at: [p.x, 0.005, p.z], turn: i, size: [s * 1.3, s * 0.7, s], tint: 0xe4edf7 } : null; }, { shadow: false });

  // --- Sotto la strada: soletta, traliccio rosso, piloni nel fiume ---
  for (const f of all) w.box('cemento', [f.w + 0.3, 0.55, f.d + 0.3], [f.x, -0.32, f.z], { tint: 0x8a96a8 });
  const truss = (x0: number, x1: number, z: number, far = false) => {
    const n = round((x1 - x0) / 2.6);
    const step = (x1 - x0) / n;
    const look = { tint: RED, far };
    for (const y of [-0.8, -3]) w.box('verniciato', [x1 - x0, 0.24, 0.24], [(x0 + x1) / 2, y, z], look);
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * step;
      w.box('verniciato', [0.16, 2.1, 0.18], [x, -1.9, z], look);
      if (i < n) w.add(rod([x, i % 2 ? -0.9 : -2.9, z], [x + step, i % 2 ? -2.9 : -0.9, z], 0.07, 0.07, 6), 'verniciato', { ...look, tint: RED2 });
      if (!far) w.box('verniciato', [0.44, 0.34, 0.05], [x, i % 2 ? -0.98 : -2.8, z + 0.11], { tint: RED2, bevel: 0.01 });
    }
  };
  for (const s of [-1, 1]) { truss(west - 24, -waist, s * 5.3); truss(-waist, waist, s * 4); truss(waist, east + 24, s * 5.3); }
  for (const b of bays) { const s = Math.sign(b.z); truss(b.x - b.w / 2, b.x + b.w / 2, b.z + s * (b.d / 2 - 0.1)); for (const k of [-1, 1]) w.add(rod([b.x + k * (b.w / 2 - 0.4), -0.9, b.z + s * (b.d / 2 - 0.3)], [b.x + k * (b.w / 2 - 0.4), -5.4, b.z - s * (b.d / 2)], 0.16, 0.13, 8), 'verniciato', { tint: RED2 }); }

  // --- Le due torri, i cavi e i tiranti ---
  const [TOWER, LEG, TOP] = [13.7, 6.5, 26];
  const leg = (x: number, z: number) => {
    for (const [y0, y1, wide] of [[RIVER - 1, -3.4, 2.1], [-3.4, 8.2, 1.5], [8.2, 17, 1.3], [17, TOP, 1.1]]) {
      w.box('verniciato', [wide, y1 - y0, wide * 0.9], [x, (y0 + y1) / 2, z], { tint: RED, bevel: 0.06 });
      // Nervature e file di rivetti: niente lastre lisce.
      for (const s of [-1, 1]) {
        w.box('verniciato', [0.12, y1 - y0 - 0.1, wide * 0.9 + 0.12], [x + s * (wide / 2 - 0.1), (y0 + y1) / 2, z], { tint: RED2, bevel: 0.02 });
        for (let y = y0 + 0.5; y < y1 && y < 10; y += 0.42) for (const k of [-1, 1]) w.add(new THREE.SphereGeometry(0.028, 6, 4), 'verniciato', { at: [x + s * (wide / 2 - 0.1), y, z + k * (wide * 0.45 + 0.06)], tint: RED, tiny: true });
      }
      w.box('verniciato', [wide + 0.3, 0.22, wide + 0.16], [x, y1, z], { tint: RED2, bevel: 0.03 });
    }
    w.add(cap(1.7, 1.6, 0.4), 'neve', { at: [x, TOP + 0.1, z] });
    signs.put('faro', { at: [x, TOP + 1.1, z], w: 3.4, h: 3.4, power: 3.4, flicker: 6, tint: 0xff3a2a });
    w.add(cyl(0.05, 0.07, 1, 8), 'metallo', { at: [x, TOP + 0.7, z] });
  };
  for (const x of [-TOWER, TOWER]) {
    leg(x, -LEG);
    w.hide({ x, z: LEG }, 3, TOP, () => leg(x, LEG));
    for (const y of [8.8, 16.6, 24.6]) {
      w.box('verniciato', [1, 0.9, LEG * 2 - 1], [x, y, 0], { tint: RED, bevel: 0.05 });
      for (const s of [-1, 1]) w.box('verniciato', [0.1, 1.02, LEG * 2 - 1], [x + s * 0.5, y, 0], { tint: RED2, bevel: 0.02 });
      icicles(w, [x + 0.5, y - 0.48, -LEG + 1], [x + 0.5, y - 0.48, LEG - 1], 26, 1.2, x + y);
    }
    for (const [a, b] of [[9.3, 16.1], [17.1, 24.1]]) for (const s of [-1, 1]) w.add(rod([x, a, s * (LEG - 0.5)], [x, b, -s * (LEG - 0.5)], 0.16, 0.16, 8), 'verniciato', { tint: RED2 });
    // Piloni di cemento con il collare di ghiaccio.
    for (const z of [-LEG, LEG]) { w.add(lathe([[2.4, 0], [2.4, 3], [2, 3.5], [1.9, 5.2], [0.01, 5.2]], 10), 'cemento', { at: [x, RIVER - 1, z], tint: 0x8a96a8 }); w.add(cliff((a) => 3.1 + fbm(sin(a) * 2, x, cos(a) * 2, 3) * 1.1, 1.2, x + 5, { around: 30, down: 4, lip: 0.1, strata: 0.1, tip: 0.8 }), 'ghiaccio', { at: [x, RIVER + 0.5, z], tint: 0xdff2ff }); w.add(new THREE.CircleGeometry(3.3, 26).rotateX(-PI / 2), 'neve', { at: [x, RIVER + 0.52, z] }); }
    // Fari a terra che illuminano la torre nella neve.
    w.within({ at: [x + 1.3, 0.3, -half(x) - 0.5] }, () => { w.box('lamiera', [0.36, 0.26, 0.3], [0, 0.5, 0], { tint: 0x3a424c, tilt: [0.5, 0, 0] }); });
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 0.3, 17, 20, 1, true).translate(0, 8.5, 0), undefined);
    const light = energy(shared, ray.geometry, 'fascio', { a: 0xffb070, b: 0xff7a40, power: 0.5 });
    light.position.set(x, 0.7, -LEG + 1.1);
    light.rotation.x = -0.04;
    w.root.add(light);
    w.lamp({ x, z: -half(x) + 0.3, y: 1.5, color: 0xff9a50, power: 2, reach: 5 });
  }
  const sag = (x: number, low: number) => {
    const t = abs(x) / TOWER;
    if (t <= 1) return low + (TOP - low) * t * t;
    const k = (abs(x) - TOWER) / (east + 6 - TOWER);
    return TOP + (0.6 - TOP) * k - sin(k * PI) * 3.4;
  };
  for (const [side, low] of [[-1, 5.6], [1, 11]]) {
    const points: P3[] = [];
    for (let x = -east - 6; x <= east + 6.01; x += 1.6) points.push([x, sag(x, low), side * LEG]);
    points.push([TOWER, TOP, side * LEG], [-TOWER, TOP, side * LEG]);
    points.sort((a, b) => a[0] - b[0]);
    w.add(pipe(points, 0.21, 9, 150), 'verniciato', { tint: RED });
    w.add(pipe(points.map(([x, y, z]): P3 => [x, y + 0.17, z]), 0.13, 6, 130), 'neve');
    for (let x = -east; x <= east; x += 1.9) {
      if (abs(abs(x) - TOWER) < 1.1) continue;
      const y = sag(x, low);
      w.add(cyl(0.27, 0.27, 0.24, 10).rotateZ(PI / 2), 'verniciato', { at: [x, y, side * LEG], tint: RED2 });
      // Dal lato della telecamera i tiranti taglierebbero la vista: ci sono solo fuori dal campo.
      if (side > 0 || y < 1.5 || inBay(x, side, 0.3)) continue;
      for (const k of [-0.09, 0.09]) w.add(rod([x + k, y, side * LEG], [x + k, -0.5, side * (half(x) + 0.5)], 0.026, 0.026, 5), 'verniciato', { tint: 0xa8b2bc });
    }
  }

  // --- Lampioni: luce calda nella neve ---
  const cone = new THREE.CylinderGeometry(0.22, 2.5, 5, 22, 1, true);
  const cuv = cone.getAttribute('uv');
  for (let i = 0; i < cuv.count; i++) cuv.setY(i, 1 - cuv.getY(i));
  const posts: [number, number, number][] = [[-41, -5.8, 0], [-31, -5.8, 0], [-8.6, -4.5, 0], [8.8, -4.5, 1], [17.6, -5.8, 0], [28.6, -5.8, 0], [40.6, -5.8, 0], [-25.9, -10.8, 0], [4.4, -9.9, 0]];
  for (const [x, z, bad] of posts) w.within({ at: [x, 0, z] }, () => {
    w.add(cyl(0.16, 0.2, 0.5, 12), 'metallo', { at: [0, 0.25, 0], tint: 0x7a8694 });
    w.add(taper([[0, 0.3, 0], [0, 3.4, 0], [0, 4.9, 0.25], [0, 5.5, 1.2], [0, 5.55, 2.1]], (t) => 0.085 - t * 0.035, 9, 20), 'metallo', { tint: 0x7a8694 });
    w.add(loft([[-0.42, 0.06, 5.44, 5.54], [-0.3, 0.15, 5.4, 5.62], [0.3, 0.16, 5.42, 5.6], [0.44, 0.08, 5.46, 5.54]], 14), 'verniciato', { at: [0, 0, 2.3], turn: PI / 2, tint: 0x5a6470 });
    w.add(cap(0.9, 0.34, 0.14), 'neve', { at: [0, 5.58, 2.3], turn: PI / 2 });
    w.box('energia', [0.2, 0.03, 0.56], [0, 5.4, 2.3], { tint: 0xffdca8, glow: bad ? 3 : 9, bevel: 0.01 });
    signs.put('faro', { at: [0, 5.3, 2.46], w: 4.6, h: 4.6, power: bad ? 0.8 : 1.3, flicker: bad ? 1 : 9, tint: WARM });
    icicles(w, [0, 5.42, 0.8], [0, 5.42, 2], 7, 0.34, x);
    w.lamp({ x: 0, z: 2.4, y: 2.6, color: WARM, power: bad ? 2.2 : 4.6, reach: 7 });
    const light = energy(shared, cone, 'fascio', { a: 0xffd8a0, b: 0xffa860, power: bad ? 0.3 : 0.55 });
    light.position.set(x, 2.9, z + 2.3);
    w.root.add(light);
  });

  // --- Le auto e i camion abbandonati ---
  signs.draw('gelati', 340, 120, (g, a, b) => { g.fillStyle = '#20508c'; g.font = '900 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GELATI POLARI', a / 2, b * 0.42, a * 0.94); g.fillStyle = '#a02848'; g.font = '700 24px sans-serif'; g.fillText('freschi tutto l’anno', a / 2, b * 0.8); });
  signs.draw('led', 420, 120, (g, a, b) => { g.fillStyle = '#0a0602'; g.fillRect(0, 0, a, b); g.fillStyle = '#ffae28'; g.font = '900 50px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GHIACCIO', a * 0.6, b * 0.33); g.font = '900 34px sans-serif'; g.fillText('PONTE CHIUSO', a * 0.6, b * 0.74, a * 0.7); g.strokeStyle = '#ffae28'; g.lineWidth = 9; g.beginPath(); g.moveTo(58, 20); g.lineTo(104, 98); g.lineTo(12, 98); g.closePath(); g.stroke(); g.fillRect(53, 48, 10, 26); g.fillRect(53, 80, 10, 9); g.fillStyle = '#0a0602'; for (let x = 0; x < a; x += 5) g.fillRect(x, 0, 1.6, b); for (let y = 0; y < b; y += 5) g.fillRect(0, y, a, 1.6); });
  const beamlight = new THREE.CylinderGeometry(1.15, 0.12, 6.4, 18, 1, true).translate(0, 3.2, 0).rotateZ(-PI / 2);
  const shine = (x: number, y: number, z: number, way: number, power = 0.34) => { const l = energy(shared, beamlight, 'fascio', { a: 0xfff0d0, b: 0xffe0b0, power }); l.position.set(x, y, z); l.rotation.set(0, way > 0 ? 0 : PI, 0); w.root.add(l); };
  const looks = [{ tint: 0xd84a30, style: 'berlina', lit: true }, null, { tint: 0x3a78b8, style: 'furgoncino', open: true }, { tint: 0x8cb04a, style: 'berlina', lit: true, top: 'taxi' }, { tint: 0xc8ccd4, style: 'pickup', lit: true }, null] as const;
  map.walls.forEach((b, i) => {
    const way = i % 2 ? -1 : 1;
    const look = looks[i % looks.length];
    w.prop(b, b.w / 2, b.h, () => w.within({ turn: (way > 0 ? 0 : PI) + (chance(i, 71) - 0.5) * 0.05, size: 1 }, () => {
      if (look) { car(w, signs, look); w.add(cap(1.5, 1.3, 0.16), 'neve', { at: [-0.3, 1.27, 0] }); w.add(cap(1, 1.5, 0.1), 'neve', { at: [1.45, 0.82, 0] }); }
      else { lorry(w, signs, i === 1 ? { kind: 'gelati' } : { kind: 'sale' }); if (i === 1) w.add(cap(4, 2, 0.26), 'neve', { at: [-0.9, 2.38, 0] }); }
    }));
    if (!look || look.style !== 'furgoncino') {
      const nose = b.x + way * (b.w / 2);
      for (const s of [-0.62, 0.62]) shine(nose, look ? 0.62 : 0.78, b.z + s * (look ? 1 : 1.25), way);
      w.lamp({ x: nose + way * 2, z: b.z, y: 0.6, color: 0xffe0b0, power: 1.3, reach: 4.2, span: [1.4, 0] });
      w.lamp({ x: b.x - way * (b.w / 2 + 0.4), z: b.z, y: 0.6, color: 0xff3a24, power: 0.9, reach: 2 });
    }
  });

  // --- Blocchi di ghiaccio: lastroni spaccati che spuntano da un cumulo ---
  map.blocks.forEach((b, i) => w.prop(b, b.r, b.h, () => {
    w.add(lump[i % 3], 'neve', { at: [0, 0.04, 0], size: [b.r * 1.08, b.h * 0.26, b.r * 1.06], turn: i });
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + i;
      const far = k ? b.r * (0.3 + chance(k, 81 + i) * 0.4) : 0;
      const h = b.h * (k ? 0.4 + chance(k, 82 + i) * 0.46 : 1);
      const r = b.r * (k ? 0.17 + chance(k, 83 + i) * 0.13 : 0.36);
      const g = lathe([[r * 0.9, -0.2], [r, h * 0.3], [r * 0.8, h * 0.78], [r * 0.2, h], [0.001, h]], 5 + (k % 2)).toNonIndexed();
      g.computeVertexNormals();
      w.add(g, 'ghiaccio', { at: [sin(a) * far, 0, cos(a) * far], tilt: [cos(a) * far * 0.5, k, -sin(a) * far * 0.5], tint: [0xc8ecff, 0xe4f6ff, 0xa8dcf8][k % 3] });
      if (k < 4) w.add(g, 'energia', { at: [sin(a) * far, 0.05, cos(a) * far], tilt: [cos(a) * far * 0.5, k, -sin(a) * far * 0.5], size: [0.62, 0.86, 0.62], tint: 0x6ad8ff, glow: 0.7 });
    }
    w.lamp({ x: 0, z: 0.3, y: 0.5, color: 0x8adcff, power: 0.8, reach: b.r + 1.6 });
  }));

  // --- Piazzole e bordi: colonnine, sale, barriere con le luci, cartelli ---
  signs.draw('sos', 64, 90, (g, a, b) => { g.fillStyle = '#ff6a20'; g.fillRect(0, 0, a, b); g.fillStyle = '#fff'; g.font = '900 26px sans-serif'; g.textAlign = 'center'; g.fillText('SOS', a / 2, 30); g.lineWidth = 5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(a / 2, 62, 13, 2.6, 6.8); g.stroke(); });
  signs.draw('lastra', 110, 96, (g, a, b) => { g.fillStyle = '#d02020'; g.beginPath(); g.moveTo(a / 2, 2); g.lineTo(a - 3, b - 4); g.lineTo(3, b - 4); g.fill(); g.fillStyle = '#e8ecf0'; g.beginPath(); g.moveTo(a / 2, 24); g.lineTo(a - 24, b - 14); g.lineTo(24, b - 14); g.fill(); g.strokeStyle = '#101418'; g.lineWidth = 4; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(a / 2 + sin(k * 1.047) * 15, 62 + cos(k * 1.047) * 15); g.lineTo(a / 2 - sin(k * 1.047) * 15, 62 - cos(k * 1.047) * 15); g.stroke(); } });
  signs.draw('limite', 84, 84, (g, a) => { g.fillStyle = '#d02020'; g.beginPath(); g.arc(a / 2, a / 2, a / 2 - 2, 0, 7); g.fill(); g.fillStyle = '#e8ecf0'; g.beginPath(); g.arc(a / 2, a / 2, a / 2 - 13, 0, 7); g.fill(); g.fillStyle = '#101418'; g.font = '900 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('30', a / 2, a / 2 + 3); });
  signs.draw('ponte', 400, 84, (g, a, b) => { g.fillStyle = '#0c4a3a'; g.fillRect(0, 0, a, b); g.strokeStyle = '#cfe0da'; g.lineWidth = 4; g.strokeRect(6, 6, a - 12, b - 12); g.fillStyle = '#e8f0ec'; g.font = '900 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PONTE DEL NORD', a / 2, b * 0.4, a * 0.86); g.font = '700 18px sans-serif'; g.fillText('CITTÀ 12 km  ·  PASSO 40 km', a / 2, b * 0.74); });
  const board = (x: number, z: number, h: number, name: string, wide: number, tall: number, turn = 0) => w.within({ at: [x, 0, z], turn }, () => {
    w.add(cyl(0.04, 0.04, h, 8), 'metallo', { at: [0, h / 2, -0.05], tint: 0xa0acb8 });
    w.add(name === 'limite' ? cyl(wide / 2, wide / 2, 0.03, 24).rotateX(PI / 2) : name === 'lastra' ? plate([[-wide / 2, -tall / 2], [wide / 2, -tall / 2], [0, tall / 2]], 0.03, 0.004) : slab(wide, tall, 0.04, 0.01), 'verniciato', { at: [0, h - tall / 2 + 0.05, 0], tint: 0x303840 });
    signs.put(name, { at: [0, h - tall / 2 + 0.05, 0.035], w: wide, h: tall, power: 0.9 });
  });
  board(-36.5, -5.9, 2.9, 'limite', 0.8, 0.8, 0.25);
  board(-16.2, -5.9, 2.9, 'lastra', 1, 0.88, 0.2);
  board(10.9, -4.6, 2.8, 'lastra', 1, 0.88, -0.15);
  board(36.4, -5.9, 2.9, 'limite', 0.8, 0.8, -0.2);
  // Pannello a messaggio variabile, a sbalzo dal lato del fiume.
  w.within({ at: [-38.6, 0, -6] }, () => {
    w.add(taper([[0, -0.4, 0], [0, 3.6, 0], [0.3, 4.9, 0], [1.4, 5.2, 0], [4.6, 5.2, 0]], (t) => 0.16 - t * 0.06, 9, 20), 'metallo', { tint: 0x8a96a4 });
    w.box('lamiera', [4.5, 1.35, 0.3], [3.2, 4.5, 0], { tint: 0x2a323c });
    w.add(cap(4.5, 0.5, 0.2), 'neve', { at: [3.2, 5.16, 0] });
    signs.put('led', { at: [3.2, 4.5, 0.17], w: 4.2, h: 1.2, power: 2, flicker: 1 });
    w.lamp({ x: 3.2, z: 1.8, y: 2.5, color: 0xffa030, power: 0.9, reach: 4 });
  });
  w.within({ at: [22.4, 0, -6.1], turn: -0.06 }, () => { for (const s of [-1.6, 1.6]) w.add(cyl(0.06, 0.06, 4, 8), 'metallo', { at: [s, 2, -0.06], tint: 0xa0acb8 }); w.box('verniciato', [4.3, 0.95, 0.06], [0, 3.5, 0], { tint: 0x0c3a30 }); signs.put('ponte', { at: [0, 3.5, 0.05], w: 4.2, h: 0.88, power: 0.85 }); w.add(cap(4.3, 0.24, 0.12), 'neve', { at: [0, 3.97, 0] }); });
  for (const b of bays) {
    const s = Math.sign(b.z);
    const back = b.z + s * (b.d / 2 - 0.5);
    if (s < 0) w.within({ at: [b.x + 1.9, 0, back] }, () => {
      w.box('verniciato', [0.5, 1.7, 0.34], [0, 0.85, 0], { tint: 0xff6a20, bevel: 0.04 });
      signs.put('sos', { at: [0, 1.25, 0.18], w: 0.42, h: 0.6, power: 1.1 });
      w.box('gomma', [0.2, 0.3, 0.06], [0, 0.72, 0.18]);
      w.add(new THREE.SphereGeometry(0.08, 10, 8), 'energia', { at: [0, 1.8, 0], tint: 0x3a9aff, glow: 5 });
      w.add(cap(0.56, 0.4, 0.1), 'neve', { at: [0, 1.68, 0] });
      w.lamp({ x: 0, z: 0.5, y: 1.2, color: 0xff8a40, power: 0.7, reach: 2.2 });
    });
    // Cassone del sale e sacchi.
    w.within({ at: [b.x - 1.8 * s - 0.6, 0, back], turn: s > 0 ? PI : 0 }, () => {
      if (!open(map, { x: b.x - 1.8 * s - 0.6, z: back }, 0.7)) return;
      w.box('plastica', [1.1, 0.56, 0.6], [0, 0.3, 0], { tint: 0xffc02c, bevel: 0.05 });
      w.box('plastica', [1.2, 0.1, 0.7], [0, 0.62, -0.02], { tint: 0xe8a81c, bevel: 0.03, tilt: [-0.08, 0, 0] });
      w.add(cap(1.1, 0.7, 0.2), 'neve', { at: [0, 0.65, 0] });
      for (let i = 0; i < 4; i++) w.add(loft([[-0.3, 0.1, 0, 0.16, 3], [-0.2, 0.2, 0, 0.2, 3], [0.2, 0.2, 0, 0.19, 3], [0.3, 0.1, 0, 0.15, 3]], 12), 'telo', { at: [0.95 + (i % 2) * 0.1, 0.16 * (i >> 1), 0.05 - (i % 2) * 0.24], turn: i * 0.3, tint: 0xd8dcd8 });
    });
  }
  const cones: [number, number][] = [[-37.4, 4.9], [-25.2, 4.95], [-12.3, -3.8], [6.4, 3.8], [15, 4.9], [29.6, -4.95], [39.6, 4.9], [-3.9, -9.1], [23.7, 9.9]];
  for (const [x, z] of cones) if (open(map, { x, z }, 0.25)) w.within({ at: [x, 0, z], turn: x }, () => {
    w.box('gomma', [0.42, 0.05, 0.42], [0, 0.03, 0]);
    w.add(lathe([[0.15, 0.05], [0.04, 0.62], [0.001, 0.63]], 14), 'plastica', { tint: 0xff6a1c });
    for (const y of [0.24, 0.42]) w.add(cyl(0.155 - y * 0.18 + 0.005, 0.175 - y * 0.18 + 0.012, 0.09, 14), 'plastica', { at: [0, y, 0], tint: 0xf4f4f0 });
  });

  // --- Oltre le due estremità: la strada continua, chiusa da barriere, neve e una pattuglia ---
  for (const s of [-1, 1]) w.within({ at: [s * 44, 0, 0], turn: s > 0 ? 0 : PI }, () => {
    w.box('asfalto', [40, 0.5, 11], [20.2, -0.26, 0], { tint: 0xb8c4d4 });
    for (const k of [-1, 1]) { w.box('cemento', [40, 0.3, 0.38], [20.2, 0.14, k * 5.6], { tint: 0xa8b2c0 }); w.add(beam, 'acciaio', { at: [20.2, 0.46, k * 5.6], turn: k > 0 ? PI / 2 : -PI / 2, size: [1, 1, 40], tint: 0xb4bec8 }); for (let x = 2; x < 38; x += 2.4) w.box('verniciato', [0.09, 0.62, 0.11], [x, 0.54, k * 5.64], { tint: 0xa4b0bc }); }
    const jersey = plate([[-0.3, 0], [0.3, 0], [0.26, 0.14], [0.11, 0.34], [0.09, 0.84], [-0.09, 0.84], [-0.11, 0.34], [-0.26, 0.14]], 1.9, 0.02);
    for (let i = 0; i < 5; i++) { w.add(jersey, 'cemento', { at: [1 + chance(i, 91) * 0.24, 0, -4.1 + i * 2.05], tint: i % 2 ? 0xd88070 : 0xd0d8e0 }); if (i % 2 === 0) { w.add(cyl(0.07, 0.08, 0.16, 10), 'energia', { at: [1, 0.94, -4.1 + i * 2.05], tint: 0xffa020, glow: 4 }); signs.put('lampeggiante', { at: [1, 1, -4.0 + i * 2.05], w: 1.3, h: 1.3, power: 1.8, flicker: i ? 8 : 7, tint: 0xff9a28 }); } }
    for (let i = 0; i < 16; i++) { const q = 0.7 + chance(i, 92) * 1.7; w.add(lump[i % 3], 'neve', { at: [7 + chance(i, 93) * 9, 0, -5 + chance(i, 94) * 10], size: [q * 1.3, q * 0.8, q], turn: i, tint: 0xe4edf7 }); }
    w.within({ at: [4.3, 0, s > 0 ? -2.4 : 2.4], turn: 1.1 }, () => car(w, signs, s > 0 ? { tint: 0x6a7078, style: 'berlina' } : { tint: 0xe8ecf4, style: 'berlina', lit: true, top: 'polizia' }));
    if (s < 0) w.lamp({ x: 3, z: 1, y: 1.4, color: 0x4a7aff, power: 1.6, reach: 5 });
    // Imbocco della galleria nella montagna.
    w.add(plate([[-9, -3], [9, -3], [9, 7], [6, 9], [-6, 9], [-9, 7]], 2, 0.1, [Array.from({ length: 17 }, (_, i): [number, number] => [cos((i / 16) * PI) * 5.8, sin((i / 16) * PI) * 5.6])]), 'cemento', { at: [40, 0, 0], turn: PI / 2, far: true, tint: 0x8a96a8 });
    w.add(new THREE.CircleGeometry(5.8, 24, 0, PI), 'energia', { at: [41, 0, 0], turn: -PI / 2, tint: 0xffb060, glow: 0.5 });
  });

  // --- Lastroni dei compagni: ghiaccio alto sul fiume, con la neve sopra ---
  const berg = [0, 1].map((i) => cliff((a) => 1 + fbm(sin(a) * 1.6 + i * 5, 0, cos(a) * 1.6, 3) * 0.06, 8, 200 + i * 7, { around: 34, down: 14, lip: 0.06, strata: 0.14, tip: 0 }));
  map.asides.forEach((a, i) => {
    w.add(berg[i % 2], 'ghiaccio', { at: [a.x, a.y, a.z], size: a.r * 1.04, turn: i, tint: [0xd4f0ff, 0xbce4fa][i % 2] });
    w.add(new THREE.CircleGeometry(1, 34).rotateX(-PI / 2), 'neve', { at: [a.x, a.y - 0.01, a.z], size: a.r * 1.07, tint: 0xe4edf7 });
    for (let k = 0; k < 6; k++) { const t = chance(k + i * 7, 141) * 6.28; const q = 0.3 + chance(k, 142) * 0.4; w.add(lump[k % 3], 'neve', { at: [a.x + sin(t) * a.r * 0.94, a.y, a.z + cos(t) * a.r * 0.94], size: [q * 1.3, q * 0.42, q], turn: t, tint: 0xe4edf7 }); }
  });

  // --- Il fiume: acqua nera fra le lastre di ghiaccio alla deriva ---
  w.root.add(sheet(waterMaterial(shared, { deep: 0x0a2034, shallow: 0x2f6a84, waves: 0.5, speed: 1.5, foam: 0.25, flow: [0.8, 0.2] }), 460, RIVER, 0, -60));
  const floe = [0, 1, 2].map((s) => plate(Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 9) * PI * 2; const r = 0.7 + chance(i, 150 + s) * 0.45; return [cos(a) * r, sin(a) * r]; }), 0.3, 0.03).rotateX(-PI / 2));
  const spots = Array.from({ length: 190 }, (_, i) => { const s = 0.7 + chance(i, 151) ** 2 * 4.6; return { x: (chance(i, 152) - 0.5) * 190, z: 30 - chance(i, 153) * 96, s }; }).filter((p) => map.asides.every((a) => hypot(a.x - p.x, a.z - p.z) > a.r + p.s) && [-TOWER, TOWER].every((x) => abs(x - p.x) > 4 + p.s || abs(abs(p.z) - LEG) > 4 + p.s));
  floe.forEach((shape, k) => {
    const mine = spots.filter((_, i) => i % 3 === k);
    const place = (top: boolean) => w.scatter(shape, top ? 'neve' : 'ghiaccio', mine.length, (i) => ({ at: [mine[i].x, RIVER + (top ? 0.2 : 0.02), mine[i].z], turn: i * 1.9, size: top ? [mine[i].s * 0.93, 0.5, mine[i].s * 0.93] : [mine[i].s, 1, mine[i].s], tint: top ? 0xdde8f4 : 0x9cd0ea }), { shadow: false });
    for (const m of [place(false), place(true)]) if (m) w.moving.push((t) => { m.position.set(sin(t * 0.05 + k) * 1.2, sin(t * 0.7 + k * 2) * 0.05, 0); });
  });
  // Un'auto finita di sotto, mezza sommersa, con i fari ancora accesi.
  w.within({ at: [-29.4, RIVER + 0.35, -14.6], tilt: [0.16, 0.7, 0.42] }, () => car(w, signs, { tint: 0xd8b030, style: 'furgoncino', lit: true }));
  w.lamp({ x: -27.6, z: -13.6, y: RIVER + 0.5, color: 0xffe0b0, power: 1.6, reach: 4 });

  // --- La rompighiaccio incagliata, con il radar che gira e il faro che cerca ---
  w.within({ at: [25, RIVER, -36], turn: PI - 0.34 }, () => {
    const far = true;
    w.add(loft([[-15, 2.6, -1, 3.6, 3], [-14, 3.4, -1.6, 3.7, 3], [-4, 4, -2, 3.4, 4], [6, 3.9, -2, 3.7, 4], [11, 2.9, -1.4, 4.5, 3], [14.4, 1.1, 0.4, 5.3, 2.4], [15.6, 0.3, 2.8, 5.6, 2]], 30), 'verniciato', { tint: 0xd03a24, far });
    w.add(loft([[-15.02, 2.64, 2.5, 3.66, 4], [-14, 3.45, 2.5, 3.78, 4], [-4, 4.04, 2.3, 3.5, 4], [6, 3.95, 2.5, 3.8, 4], [11, 2.96, 3.2, 4.6, 3], [14.5, 1.14, 4, 5.4, 2.4], [15.66, 0.34, 4.5, 5.7, 2]], 24), 'verniciato', { tint: 0x182030, far });
    for (const [x, y, l, h, d] of [[-7, 5, 10, 2.8, 6], [-7.6, 7.4, 7.4, 2, 5.2], [-6.4, 9.2, 4.6, 1.7, 5.6]]) { w.box('verniciato', [l, h, d], [x, y, 0], { tint: 0xe4e8ec, far, bevel: 0.1 }); w.box('neve', [l + 0.2, 0.16, d + 0.2], [x, y + h / 2 + 0.06, 0], { far }); for (let i = 0; i < l / 0.9 - 1; i++) for (const s of [-1, 1]) w.box('energia', [0.42, 0.5, 0.04], [x - l / 2 + 0.8 + i * 0.9, y + 0.25, s * (d / 2 + 0.02)], { tint: chance(i, y) > 0.3 ? 0xffcf80 : 0x6a8098, glow: chance(i, y) > 0.3 ? 2.4 : 0.2, bevel: 0 }); }
    w.box('vetro', [0.1, 0.9, 5], [-4.06, 9.4, 0], { far });
    w.add(cyl(0.9, 1.1, 2.6, 16), 'verniciato', { at: [-11, 9, 0], tint: 0xd03a24, far });
    w.add(cyl(0.95, 0.95, 0.5, 16), 'verniciato', { at: [-11, 10, 0], tint: 0x182030, far });
    w.add(rod([-6.4, 10, 0], [-6.4, 15, 0], 0.13, 0.07, 8), 'verniciato', { tint: 0xe4e8ec, far });
    for (const y of [12, 13.4]) w.add(rod([-6.4, y, -1.4], [-6.4, y, 1.4], 0.05, 0.05, 6), 'verniciato', { tint: 0xe4e8ec, far });
    for (const x of [4, 8.4]) { w.add(rod([x, 3.6, 0], [x, 8, 0], 0.3, 0.2, 9), 'verniciato', { tint: 0xffb020, far }); w.add(rod([x, 7.6, 0], [x + 4, 10, 1], 0.16, 0.1, 8), 'verniciato', { tint: 0xffb020, far }); }
    for (let i = 0; i < 6; i++) w.box('ondulata', [2.3, 1.5, 1.4], [0.6 + (i % 3) * 2.5, 4.4 + (i > 2 ? 1.5 : 0), i % 2 ? 1 : -0.8], { tint: [0x2a6ab0, 0xd8a030, 0xb04030][i % 3], far });
    signs.put('faro', { at: [-6.4, 15.2, 0], w: 4, h: 4, power: 3, flicker: 6, tint: 0xff3a2a, turn: PI });
    w.lamp({ x: 0, z: -4, y: 2, color: WARM, power: 2.4, reach: 12, span: [9, 0] });
    mist.push(...plume(w.spot(-11, 10.4, 0), { n: 7, size: 2.2, rise: 8, time: 9, tint: 0xb8c0cc, seed: 4 }));
    // Il faro che cerca: gira sul tetto della plancia.
    const ray = energy(shared, new THREE.CylinderGeometry(3.6, 0.25, 44, 18, 1, true).translate(0, 22, 0).rotateZ(-PI / 2), 'fascio', { a: 0xfff4dc, b: 0xcfe4ff, power: 0.7 });
    ray.position.set(...w.spot(-4, 10.6, 0));
    w.root.add(ray);
    w.moving.push((t) => { ray.rotation.set(0, 1.5 + sin(t * 0.22) * 1.15, -0.06 + sin(t * 0.31) * 0.05); });
  });

  // --- La riva: boschi innevati, baite, strada con i soccorsi, funivia, montagne ---
  const bank = (x: number, z: number) => RIVER - 1 + 7.5 * min(1, max(0, (-z - 54 + sin(x * 0.05) * 5) / 16)) + fbm(x * 0.05, 7, z * 0.05, 4) * 2.4 + max(0, -z - 72) * 0.1;
  w.add(hill(260, 60, 90, 22, (x, z) => bank(x, z - 82)), 'neve', { at: [0, 0, -82], far: true, tint: 0xdde8f4 });
  const pines = [1, 2, 3].map((s) => fir(s));
  pines.forEach((shape, k) => w.scatter(shape, 'muschio', 210, (i) => { const x = (chance(i, 160 + k) - 0.5) * 220; const z = -62 - chance(i, 163 + k) ** 1.4 * 42; const h = 3.4 + chance(i, 166 + k) * 4.6; return abs(z + 68) < 2.6 ? null : { at: [x, bank(x, z) - 0.2, z], turn: i, size: [h * 1.1, h, h * 1.1], tint: [0x5a8078, 0x4a6e70, 0x6a8c80][(i + k) % 3] }; }, { shadow: false }));
  for (let i = 0; i < 9; i++) { const x = -88 + i * 21 + chance(i, 171) * 8; const z = -62.5 - chance(i, 172) * 4; w.within({ at: [x, bank(x, z), z], turn: (chance(i, 173) - 0.5) * 0.8 }, () => {
    w.box('legno', [4.4, 2.3, 3.4], [0, 1, 0], { tint: 0x8a6248, far: true });
    w.add(plate([[-2.9, 0], [2.9, 0], [0, 2]], 4.4, 0.04), 'neve', { at: [0, 2.1, 0], far: true });
    for (const s of [-1.2, 1.2]) { w.box('energia', [0.8, 0.8, 0.05], [s, 1.2, 1.72], { tint: 0xffc060, glow: 3.2, bevel: 0 }); }
    w.box('pietra', [0.6, 1.8, 0.6], [1.4, 3.6, -0.5], { far: true, tint: 0x8a8a92 });
    mist.push(...plume(w.spot(1.4, 4.6, -0.5), { n: 4, size: 1, rise: 5, time: 9, tint: 0xd8dee8, seed: i }));
    signs.put('faro', { at: [0, 1.2, 2.2], w: 7, h: 5, power: 0.6, flicker: 9, tint: WARM });
  }); }
  const shore = bank(0, -68) + 0.6;
  w.box('asfalto', [260, 0.4, 4.6], [0, shore, -68], { far: true, tint: 0xa8b4c4 });
  const van = vehicle([[slab(2, 1.9, 5, 0.25), [0, 1.3, 0], null], [slab(1.7, 0.7, 0.3, 0.1), [0, 1.6, 2.45], 0x10141c], [slab(1.6, 0.24, 0.1, 0.02), [0, 0.8, 2.56], 0xfff0d0, 12], [slab(1.6, 0.24, 0.1, 0.02), [0, 0.9, -2.56], 0xff2a30, 8], [slab(0.9, 0.24, 0.3, 0.05), [-0.5, 2.4, 1.6], 0x3a70ff, 14], [slab(0.9, 0.24, 0.3, 0.05), [0.5, 2.4, 1.6], 0xff3038, 14]]);
  w.root.add(traffic(shared, van, [{ from: [-130, shore + 0.2, -67], to: [130, shore + 0.2, -67], count: 7, speed: 9, size: 1, spread: 0.4, colors: [0xe4e8f0, 0xd84030, 0xe0a030] }, { from: [130, shore + 0.2, -69.2], to: [-130, shore + 0.2, -69.2], count: 8, speed: 7, size: 1, spread: 0.4, colors: [0xa8b0bc, 0x3a5a8a, 0xe4e8f0] }]));
  const gondola = vehicle([[slab(2.4, 2.2, 3.4, 0.4), [0, -4, 0], null], [slab(2.46, 1, 3.1, 0.1), [0, -3.7, 0], 0xffc878, 1.4], [cyl(0.07, 0.07, 3, 6), [0, -1.5, 0], 0x20262e], [slab(0.3, 0.3, 1.6, 0.05), [0, 0, 0], 0x20262e]]);
  const [low, high]: [P3, P3] = [[-96, 3, -80], [62, 27, -128]];
  w.root.add(traffic(shared, gondola, [{ from: low, to: high, count: 6, speed: 3, size: 1.1, spread: 0, colors: [0xd03a24, 0x2a6ab0] }, { from: [high[0], high[1], high[2] - 5], to: [low[0], low[1], low[2] - 5], count: 6, speed: 3, size: 1.1, spread: 0, colors: [0xe0a030, 0xd03a24] }]));
  for (const k of [0, -5]) w.add(rod([low[0], low[1] + 0.3, low[2] + k], [high[0], high[1] + 0.3, high[2] + k], 0.07, 0.07, 5), 'metallo', { far: true });
  for (const t of [0.12, 0.38, 0.64, 0.9]) { const p = low.map((v, i) => v + (high[i] - v) * t) as P3; w.add(taper([[p[0], p[1] + 0.4, p[2] - 2.5], [p[0], p[1] - 24, p[2] - 2.5]], (q) => 0.3 + q * 0.9, 6, 3), 'verniciato', { far: true, tint: 0x6a7684 }); w.box('verniciato', [0.5, 0.4, 7], [p[0], p[1] + 0.5, p[2] - 2.5], { far: true, tint: 0x6a7684 }); }
  const ridge = (seed: number, tall: number, rough: number) => hill(120, 54, 84, 30, (x, z) => max(-4, (1 - (abs(x) / 62) ** 2.2 - (abs(z) / 27) ** 1.6) * tall * (0.62 + fbm(x * 0.035 + seed, 1, 0.3, 3) * 0.5) + fbm(x * 0.06 + seed, 2, z * 0.06, 6, true) * rough));
  const peaks = [ridge(3, 24, 14), ridge(9, 30, 16)];
  for (const [x, z, k, s, t] of [[-96, -128, 0, 1.15, 0.1], [4, -140, 1, 1.1, -0.06], [104, -130, 0, 1.2, -0.1], [-46, -172, 1, 1.5, 0], [70, -176, 1, 1.55, 0.1], [-148, -74, 0, 1, 0.9], [150, -76, 1, 0.95, -0.9]]) w.add(peaks[k], 'roccia', { at: [x, -6, z], size: s, turn: t, far: true, tint: 0x98a6bc });
  for (const s of [-1, 1]) w.add(peaks[0], 'roccia', { at: [s * 131, -8, 2], size: 0.8, turn: s > 0 ? 0 : PI, far: true, tint: 0x98a6bc });
  // Ripetitore sulla torre di sinistra del colle, con la parabola.
  w.within({ at: [-60, bank(-60, -74), -74] }, () => { mast(w, signs, 16, { arms: 5 }); dish(w, 1.6, 2, 0.4); w.within({ at: [2, 0, 1] }, () => fuse(w, [1.6, 1.8, 1])); });

  for (let i = 0; i < 26; i++) mist.push({ at: [(chance(i, 181) - 0.5) * 170, RIVER + 2 + chance(i, 182) * 3, 22 - chance(i, 183) * 80], size: 7 + chance(i, 184) * 8, wide: 2.4 });
  for (let i = 0; i < 16; i++) mist.push({ at: [(chance(i, 185) - 0.5) * 220, 2 + chance(i, 186) * 9, -52 - chance(i, 187) * 50], size: 12 + chance(i, 188) * 12, wide: 2.2 });
  // Neve sollevata dal vento, rasente alla strada.
  for (let i = 0; i < 26; i++) { const x = west + chance(i, 191) * (east - west); snow.push({ at: [x, 0.25 + chance(i, 192) * 0.2, (chance(i, 193) - 0.5) * 9], size: 0.9 + chance(i, 194) * 1.2, wide: 3 }); }
  signs.finish();

  return {
    mood: STORM, sky: STORM_SKY,
    grains: [
      { count: 1500, box: [30, 13, 26], fall: [2.4, -2.3, 0.7], sway: 0.5, size: [0.022, 0.065], colors: [0xffffff, 0xd4e6f8], shape: 'flake', opacity: 0.9 },
      { count: 420, box: [34, 10, 24], fall: [8.5, -1.6, 1.4], sway: 0.3, size: [0.03, 0.1], colors: [0xffffff, 0xc4daf0], shape: 'soft', opacity: 0.4 },
    ],
    smoke: [
      { puffs: mist, lit: 0xc4d4e4, shade: 0x6c88a8, opacity: 0.34, torn: 0.5, near: 12, drift: { speed: 1.6, span: 200 } },
      { puffs: snow, lit: 0xf0f6ff, shade: 0xb4c8e0, opacity: 0.26, torn: 0.75, near: 2.5, low: 0, drift: { speed: 5.5, span: 96 } },
    ],
    kick: { color: 0xf0f6ff },
    wind: [1, 0.25, 1.7],
    eye: [0, 3, 0], mirror: 1, bloom: 0.5, vignette: 0.36, rays: true,
    moods: { 'Bufera all’ora blu': { mood: STORM, sky: STORM_SKY }, 'Alba gelida': { mood: DAWN, sky: DAWN_SKY }, 'Notte polare': { mood: NIGHT, sky: NIGHT_SKY } },
  };
}

export const place: PlaceKit = { textures: ['rattoppi', 'neve', 'cemento', 'acciaio', 'ferro', 'ghiaccio', 'lamiera', 'ondulata', 'mandorlata', 'roccia', 'muschio', 'asfalto', 'assi', 'telo', 'intonaco'], coat: { color: 0xe6eff9, from: 0.5, to: 0.86, rough: 0.5, much: 0.94 }, build };
/** Luce e cielo di tutti i giorni, per provarci sopra un personaggio (Character Lab). */
export const daily = { mood: STORM, sky: STORM_SKY };
