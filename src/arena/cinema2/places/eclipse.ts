/**
 * Eclipse (D-108): due tetti bagnati in cima a una metropoli, con il vuoto in mezzo, le strade sessanta metri più sotto e
 * l'eclissi fra i grattacieli. Dove stanno tetti, passerelle e ostacoli lo dice `maps.ts`.
 */
import * as THREE from 'three';
import type { Box } from '../../maps';
import { chance, links, outline, rooms, trace, write, type Edge, type G } from '../../scene-kit';
import { plume, type Puff } from '../air';
import { floor, soft } from '../floor';
import { energy, Facades, Signs, type Facade } from '../glow';
import type { Mood } from '../light';
import { cooler, dish, duct, Fans, fuse, mast, wires } from '../machines';
import type { MatterName } from '../materials';
import type { PlaceKit, Scenery, Site } from '../rig';
import { cable, cyl, lathe, plate, ring, rod, slab, type P3 } from '../shapes';
import type { SkyLook } from '../sky';
import { roadcar, skycar, traffic, type Lane } from '../traffic';
import { haunted, open } from './common';

const { PI, sin, cos, abs, round, max } = Math;

const NIGHT: Mood = {
  sun: { from: [-0.42, 0.84, -0.46], seen: [-0.24, 0.105, -0.96], color: 0xdcc0ff, power: 2.9 },
  fill: { from: [0.55, 0.45, 0.75], color: 0xa4b8f0, power: 2.5 },
  sky: 0x8a88c4, ground: 0x7a5678, ambient: 1.95, haze: 0x2c2358, hazeSun: 0x8a4a92, clear: 92, floor: -18, thick: 30,
  exposure: 1.22, grade: { shadow: [0.006, 0.005, 0.024], light: [1, 0.965, 0.98], saturation: 1, contrast: 1.06 },
};
const NIGHT_SKY: SkyLook = {
  zenith: 0x070a28, mid: 0x23184e, horizon: 0x8a3f86, low: 0x2c1c4a,
  sun: { size: 4.2, color: 0xffc8ea, disc: 7, glow: 0.42, eclipse: true },
  clouds: { lit: 0xb0629e, shade: 0x1a1438, cover: 0.5, from: 0, to: 0.62, torn: 0.55, speed: 0.6 },
  stars: 0.34,
};
const DUSK: Mood = {
  ...NIGHT, sun: { from: [-0.6, 0.42, -0.5], seen: [-0.24, 0.1, -0.96], color: 0xff9a6a, power: 4 }, fill: { from: [0.55, 0.45, 0.75], color: 0x7a8cff, power: 1.2 },
  sky: 0x8a78d0, ground: 0x6a4458, haze: 0x8a4a7a, hazeSun: 0xffa070, grade: { shadow: [0.014, 0.003, 0.026], light: [1, 0.94, 0.9], saturation: 1.12, contrast: 1.07 },
};
const DUSK_SKY: SkyLook = { ...NIGHT_SKY, zenith: 0x1c2460, mid: 0x6a3a86, horizon: 0xff8a5c, low: 0x5a3060, sun: { size: 4.2, color: 0xffb878, disc: 9, glow: 0.8, eclipse: true }, clouds: { ...NIGHT_SKY.clouds!, lit: 0xff9a78, shade: 0x4a2c5c }, stars: 0.25 };
const DEEP: Mood = { ...NIGHT, sun: { ...NIGHT.sun, color: 0x9ab8ff, power: 2.5 }, sky: 0x4a62b0, ground: 0x38305c, haze: 0x1c2450, hazeSun: 0x5a78c8, clear: 66, exposure: 1.4 };
const DEEP_SKY: SkyLook = { ...NIGHT_SKY, zenith: 0x04061a, mid: 0x0e1638, horizon: 0x2c4a8a, low: 0x141c3c, clouds: { ...NIGHT_SKY.clouds!, lit: 0x5a78b8, shade: 0x0c1028, cover: 0.62 }, stars: 0.4 };

const PINK = 0xff3ea5;
const CYAN = 0x2ee6ff;
const AMBER = 0xffb03b;
const STREET = -62;

function build({ w, map, mission, shared }: Site): Scenery {
  const roofs = rooms(map) as Box[];
  const [first, second] = roofs;
  const ways = links(map);
  const pad = { x: second.x + 1.2, z: second.z, r: 3.7 };
  const night = { mood: NIGHT, sky: NIGHT_SKY };
  const now = mission.duel ? haunted(NIGHT, NIGHT_SKY, mission.sky!) : night;
  const signs = new Signs(w);
  const facades = new Facades(w);
  const fans = new Fans(w);
  const steam: Puff[] = [];
  w.gain = 2.3;

  // --- Insegne: tutto in una sola immagine ---
  const stacked = (name: string, text: string, color: string, size = 46) => signs.draw(name, 64, 26 + text.length * (size + 2), (g, wide, tall) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `900 ${size}px sans-serif`;
    for (const [blur, line, style] of [[12, 4, color], [0, 1.2, '#fff']] as const) {
      g.shadowColor = color;
      g.shadowBlur = blur;
      g.strokeStyle = style;
      g.lineWidth = line;
      [...text].forEach((c, i) => g.strokeText(c, wide / 2, 14 + (i + 0.5) * (size + 2)));
      g.strokeRect(5, 4, wide - 10, tall - 8);
    }
  });
  signs.neon('eclipse', 'ECLIPSE', '#ff4fb4', { w: 512, h: 128, font: '900 96px sans-serif' });
  signs.neon('cromo', 'CARTELLO CROMO', '#35e4ff', { w: 508, h: 112, font: '900 66px sans-serif', frame: true });
  stacked('hotel', 'HOTEL', '#ff4fb4');
  stacked('vega', 'VEGA', '#35e4ff');
  stacked('ramen', 'RAMEN', '#ffb03b');
  stacked('orbita', 'ORBITA', '#a06bff');
  stacked('luna', 'LUNA', '#ffd24a');
  signs.neon('scale', 'SCALE', '#ff4fb4', { w: 150, h: 54, font: '900 34px sans-serif', frame: true });
  signs.neon('tetto', 'TETTO 2', '#35e4ff', { w: 150, h: 54, font: '900 30px sans-serif', frame: true });
  signs.draw('faro', 32, 32, (g, n) => {
    const b = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    b.addColorStop(0, '#fff');
    b.addColorStop(0.16, '#bbb');
    b.addColorStop(0.5, '#222');
    b.addColorStop(1, '#000');
    g.fillStyle = b;
    g.fillRect(0, 0, n, n);
  });
  // Ologrammi pubblicitari: un'eclissi che si apre, un volto di eroe, un pianeta con la sua compagnia di viaggi.
  signs.draw('ologramma', 200, 260, (g, n, tall) => {
    g.strokeStyle = g.fillStyle = '#54e8ff';
    g.lineWidth = 2;
    for (let r = 30; r < 92; r += 9) { g.globalAlpha = 1 - r / 110; g.beginPath(); g.arc(n / 2, 104, r, 0, PI * 2); g.stroke(); }
    g.globalAlpha = 1;
    g.lineWidth = 7;
    g.beginPath(); g.arc(n / 2, 104, 58, 0.5, 4.9); g.stroke();
    g.beginPath(); g.arc(n / 2, 104, 30, 0, PI * 2); g.fill();
    g.fillStyle = '#000';
    g.beginPath(); g.arc(n / 2 + 11, 98, 27, 0, PI * 2); g.fill();
    g.fillStyle = '#54e8ff';
    g.textAlign = 'center';
    g.font = '900 27px sans-serif';
    g.fillText('ECLISSI BAR', n / 2, tall - 40, n - 16);
    g.font = '700 16px sans-serif';
    g.fillText('APERTO FINO ALL’ALBA', n / 2, tall - 16, n - 16);
  });
  signs.draw('eroe', 200, 260, (g, n, tall) => {
    g.fillStyle = '#ff62bd';
    g.beginPath(); g.moveTo(50, 40); g.quadraticCurveTo(n / 2, -4, 150, 40); g.lineTo(156, 110); g.quadraticCurveTo(140, 168, n / 2, 186); g.quadraticCurveTo(60, 168, 44, 110); g.closePath(); g.fill();
    g.fillStyle = '#000';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(n / 2 + s * 10, 96); g.lineTo(n / 2 + s * 46, 78); g.lineTo(n / 2 + s * 44, 102); g.quadraticCurveTo(n / 2 + s * 26, 112, n / 2 + s * 10, 96); g.fill(); }
    g.fillRect(n / 2 - 20, 142, 40, 5);
    g.fillStyle = '#ff62bd';
    g.textAlign = 'center';
    g.font = '900 25px sans-serif';
    g.fillText('ALLEANZA', n / 2, tall - 42, n - 10);
    g.font = '700 16px sans-serif';
    g.fillText('ARRUOLATI OGGI', n / 2, tall - 18, n - 10);
  });
  signs.draw('viaggi', 260, 170, (g, n, tall) => {
    g.fillStyle = '#123a66';
    g.fillRect(0, 0, n, tall);
    g.fillStyle = '#ffb24a';
    g.beginPath(); g.arc(80, 78, 42, 0, PI * 2); g.fill();
    g.strokeStyle = '#ffe2b0';
    g.lineWidth = 6;
    g.beginPath(); g.ellipse(80, 78, 70, 16, -0.35, 0, PI * 2); g.stroke();
    g.fillStyle = '#fff';
    g.font = '900 30px sans-serif';
    g.fillText('ORBITA', 150, 70, 104);
    g.font = '700 15px sans-serif';
    g.fillText('linea celeste', 150, 92, 104);
    g.fillStyle = '#35e4ff';
    g.fillRect(12, tall - 30, n - 24, 4);
    g.font = '700 14px sans-serif';
    g.fillText('ANELLI · CORONA · NOTTE ETERNA', 14, tall - 9, n - 28);
  });
  signs.draw('borsa', 300, 40, (g, n, tall) => {
    g.fillStyle = '#ffcf5a';
    g.font = '900 27px monospace';
    g.fillText('ECL ▲ 4.2  NOVA ▼ 1.1  KRO ▲ 9', 6, tall - 11, n - 12);
  });

  // --- Pavimento dei tetti: lastre, guaina rattoppata, pozzanghere, emblema e piazzola ---
  const pools = Array.from({ length: 22 }, (_, i) => {
    const o = roofs[i % 2];
    return { x: o.x + (chance(i, 31) - 0.5) * (o.w - 3), z: o.z + (chance(i, 32) - 0.5) * (o.d - 3), r: 0.5 + chance(i, 33) ** 2 * 1.9, k: chance(i, 34) };
  });
  const arc = (g: G, x: number, z: number, r: number, line = 0) => {
    g.beginPath();
    g.arc(x, z, r, 0, PI * 2);
    if (line) { g.lineWidth = line; g.stroke(); } else g.fill();
  };
  const joints = (g: G, line: number) => {
    g.lineWidth = line;
    for (const o of roofs) {
      const [x0, z0] = [o.x - o.w / 2, o.z - o.d / 2];
      for (let x = 2; x < o.w; x += 2) { g.beginPath(); g.moveTo(x0 + x, z0); g.lineTo(x0 + x, z0 + o.d); g.stroke(); }
      for (let z = 2; z < o.d; z += 2) { g.beginPath(); g.moveTo(x0, z0 + z); g.lineTo(x0 + o.w, z0 + z); g.stroke(); }
    }
  };
  const crack = (g: G, x: number, z: number, a: number, seed: number, steps = 9) => {
    g.beginPath();
    g.moveTo(x, z);
    for (let i = 0; i < steps; i++) { a += (chance(i, seed) - 0.5) * 1.5; x += sin(a) * 0.24; z += cos(a) * 0.24; g.lineTo(x, z); }
    g.stroke();
  };
  const neon = (g: G, alpha: number, line: number) => {
    for (const [o, c] of [[first, '255,62,165'], [second, '46,230,255']] as const) { g.strokeStyle = `rgba(${c},${alpha})`; g.lineWidth = line; trace(g, o, -0.7); g.stroke(); }
    g.strokeStyle = `rgba(255,62,165,${alpha})`;
    arc(g, 0, 0, 3.4, line * 1.2);
    arc(g, 0, 0, 3.75, line * 0.5);
  };
  floor(w, map, roofs, { base: 'rattoppi', over: 'cemento', baseTint: 0xc0bcd6, overTint: 0xc8c4de, wet: { rough: 0.05, tint: 0xb0b4d0, flat: 1, shine: 2, ripple: true }, glow: 3 }, {
    paint: (g) => {
      for (const [o, tint] of [[first, '86,44,120'], [second, '24,78,104']] as const) {
        g.fillStyle = `rgba(${tint},.2)`;
        g.fillRect(o.x - o.w / 2, o.z - o.d / 2, o.w, o.d);
      }
      // Lastre più scure e più chiare, macchie di pioggia e di olio.
      for (const o of roofs) for (let i = 0; i < (o.w * o.d) / 4; i++) {
        const v = chance(i * 3, o.w);
        g.fillStyle = v < 0.24 ? 'rgba(6,4,18,.3)' : v > 0.84 ? 'rgba(190,180,230,.08)' : 'rgba(0,0,0,0)';
        g.fillRect(o.x - o.w / 2 + (i % (o.w / 2)) * 2, o.z - o.d / 2 + Math.floor(i / (o.w / 2)) * 2, 2, 2);
      }
      for (let i = 0; i < 46; i++) { const o = roofs[i % 2]; soft(g, `rgba(8,6,20,${0.14 + chance(i, 41) * 0.2})`, 0.35, () => { g.beginPath(); g.ellipse(o.x + (chance(i, 42) - 0.5) * o.w, o.z + (chance(i, 43) - 0.5) * o.d, 0.3 + chance(i, 44), 0.2 + chance(i, 45) * 0.5, i, 0, PI * 2); g.fill(); }); }
      g.strokeStyle = 'rgba(6,4,16,.75)';
      joints(g, 0.05);
      g.save();
      g.translate(0.035, 0.035);
      g.strokeStyle = 'rgba(200,190,240,.14)';
      joints(g, 0.02);
      g.restore();
      // Emblema dell'eclisse e piazzola: vernice vera, quindi consumata.
      g.fillStyle = 'rgba(255,168,58,.86)';
      arc(g, 0, 0, 1.9);
      g.fillStyle = 'rgba(34,22,66,.96)';
      arc(g, 0.6, -0.4, 1.8);
      g.fillStyle = 'rgba(10,20,38,.5)';
      arc(g, pad.x, pad.z, pad.r);
      g.strokeStyle = 'rgba(255,206,74,.92)';
      arc(g, pad.x, pad.z, pad.r - 0.2, 0.2);
      g.strokeStyle = 'rgba(255,206,74,.5)';
      arc(g, pad.x, pad.z, pad.r - 0.75, 0.07);
      write(g, 'H', pad.x, pad.z + 0.15, 3.6, 'rgba(238,240,250,.85)');
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; g.save(); g.translate(pad.x + sin(a) * (pad.r + 0.32), pad.z + cos(a) * (pad.r + 0.32)); g.rotate(-a); g.fillStyle = 'rgba(238,240,250,.6)'; g.fillRect(-0.06, -0.18, 0.12, 0.36); g.restore(); }
      // Corsie di servizio verso le passerelle.
      for (const b of ways) for (const [x, way] of [[first.x + first.w / 2 - 0.3, -1], [second.x - second.w / 2 + 0.3, 1]] as const) for (let i = 0; i < 4; i++) {
        g.fillStyle = `rgba(255,206,74,${0.8 - i * 0.16})`;
        g.beginPath(); g.moveTo(x + way * (i * 0.5), b.z - 0.7); g.lineTo(x + way * (i * 0.5 + 0.35), b.z); g.lineTo(x + way * (i * 0.5), b.z + 0.7); g.lineTo(x + way * (i * 0.5 - 0.2), b.z + 0.7); g.lineTo(x + way * (i * 0.5 + 0.15), b.z); g.lineTo(x + way * (i * 0.5 - 0.2), b.z - 0.7); g.fill();
      }
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 420; i++) {
        const [cx, cz, r] = i % 2 ? [pad.x, pad.z, pad.r] : [0, 0, 2];
        const [a, d] = [chance(i, 51) * PI * 2, Math.sqrt(chance(i, 52)) * r];
        g.fillStyle = `rgba(0,0,0,${0.2 + chance(i, 53) * 0.6})`;
        g.beginPath(); g.ellipse(cx + sin(a) * d, cz + cos(a) * d, 0.02 + chance(i, 54) * 0.09, 0.01 + chance(i, 55) * 0.05, i, 0, PI * 2); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.lineJoin = 'round';
      for (const [line, color] of [[0.05, 'rgba(4,2,12,.85)'], [0.015, 'rgba(210,200,240,.2)']] as const) {
        g.lineWidth = line;
        g.strokeStyle = color;
        for (let i = 0; i < 26; i++) { const o = roofs[i % 2]; crack(g, o.x + (chance(i, 61) - 0.5) * o.w * 0.94, o.z + (chance(i, 62) - 0.5) * o.d * 0.94, i, 63 + i, 5 + (i % 7)); }
      }
      // Botole da cui salgono i nemici.
      for (const e of map.entries) {
        g.fillStyle = '#0a0814';
        g.fillRect(e.x - 0.8, e.z - 0.8, 1.6, 1.6);
        for (let i = -8; i < 8; i++) { g.save(); g.beginPath(); g.rect(e.x - 0.95, e.z - 0.95, 1.9, 1.9); g.rect(e.x + 0.8, e.z - 0.8, -1.6, 1.6); g.clip('evenodd'); g.fillStyle = i % 2 ? '#14121c' : '#f08a24'; g.beginPath(); g.moveTo(e.x + i * 0.26, e.z - 1); g.lineTo(e.x + i * 0.26 + 0.26, e.z - 1); g.lineTo(e.x + i * 0.26 + 1.26, e.z + 1); g.lineTo(e.x + i * 0.26 + 1, e.z + 1); g.fill(); g.restore(); }
      }
      neon(g, 0.9, 0.1);
    },
    over: (g) => {
      for (const o of roofs) { g.lineWidth = 1.7; trace(g, o, -0.55); g.stroke(); }
      for (const b of ways) for (const s of [-1, 1]) g.fillRect(b.x + s * (b.w / 2 + 1) - 1.6, b.z - b.d / 2, 3.2, b.d);
      arc(g, 0, 0, 4.1);
      for (const o of roofs) for (let i = 0; i < 9; i++) { const [c, r] = [Math.floor(chance(i, 71) * (o.w / 2)), Math.floor(chance(i, 72) * (o.d / 2))]; g.fillRect(o.x - o.w / 2 + c * 2, o.z - o.d / 2 + r * 2, 2 + 2 * (i % 2), 2); }
    },
    wet: (g) => {
      for (const p of pools) soft(g, `rgba(0,0,255,${0.6 + p.k * 0.4})`, 0.22, () => { g.beginPath(); for (let k = 0; k <= 14; k++) { const a = (k / 14) * PI * 2; const r = p.r * (0.7 + chance(k % 14, p.r * 9) * 0.5); g.lineTo(p.x + sin(a) * r * 1.35, p.z + cos(a) * r * 0.8); } g.fill(); });
            // Un velo d'acqua dappertutto: si asciuga solo in parte.
      for (let i = 0; i < 60; i++) { const o = roofs[i % 2]; soft(g, `rgba(0,0,255,${0.1 + chance(i, 81) * 0.16})`, 0.9, () => arc(g, o.x + (chance(i, 82) - 0.5) * o.w, o.z + (chance(i, 83) - 0.5) * o.d, 0.8 + chance(i, 84) * 2)); }
    },
    glow: (g) => {
      neon(g, 0.3, 0.16);
      neon(g, 0.95, 0.07);
      for (const e of map.entries) {
        g.strokeStyle = 'rgba(255,110,24,.9)';
        g.lineWidth = 0.05;
        g.strokeRect(e.x - 0.78, e.z - 0.78, 1.56, 1.56);
        soft(g, 'rgba(255,96,20,.5)', 0.16, () => g.fillRect(e.x - 0.6, e.z - 0.6, 1.2, 1.2));
      }
      g.fillStyle = 'rgba(255,214,120,.9)';
      for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; arc(g, pad.x + sin(a) * (pad.r - 0.2), pad.z + cos(a) * (pad.r - 0.2), 0.06); }
    },
    dark: (g) => { for (const o of roofs) { g.lineWidth = 0.5; trace(g, o, -0.1); g.stroke(); } },
  });
  // Griglie delle botole: barre in rilievo sopra la luce.
  for (const e of map.entries) w.within({ at: [e.x, 0, e.z] }, () => {
    for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) w.box('metallo', [0.045, 0.02, 1.5], [k, 0.012, 0], { bevel: 0.005 });
    for (const k of [-0.4, 0.4]) w.box('metallo', [1.5, 0.02, 0.05], [0, 0.014, k], { bevel: 0.005 });
    w.lamp({ x: 0, z: 0, y: 0.1, color: 0xff7a1a, power: 1, reach: 2.6 });
  });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; w.lamp({ x: sin(a) * 3.4, z: cos(a) * 3.4, y: 0.1, color: PINK, power: 0.5, reach: 2.4 }); }

  // --- Passerelle sospese: grata, travi a traliccio, ringhiere di cavi ---
  const [x0, x1] = [first.x + first.w / 2, second.x - second.w / 2];
  const decks = ways.map((b) => ({ x: (x0 + x1) / 2, z: b.z, w: x1 - x0 + 0.5, d: b.d }));
  const deck = floor(w, { ...map, blocks: [], walls: [] }, decks, { base: 'mandorlata', over: 'griglia', baseTint: 0x9aa4bc, overTint: 0x7c86a0, wet: { rough: 0.08, tint: 0x6a7288, shine: 1.2 }, glow: 2.5 }, {
    paint: (g) => {
      for (const b of decks) for (const z of [b.z - b.d / 2 + 0.18, b.z + b.d / 2 - 0.18]) {
        g.save();
        g.beginPath(); g.rect(b.x - b.w / 2, z - 0.16, b.w, 0.32); g.clip();
        for (let x = b.x - b.w / 2 - 0.4, i = 0; x < b.x + b.w / 2 + 0.4; x += 0.25, i++) { g.fillStyle = i % 2 ? 'rgba(16,16,24,.92)' : 'rgba(255,196,50,.9)'; g.beginPath(); g.moveTo(x, z - 0.17); g.lineTo(x + 0.25, z - 0.17); g.lineTo(x + 0.45, z + 0.17); g.lineTo(x + 0.2, z + 0.17); g.fill(); }
        g.restore();
      }
      g.strokeStyle = 'rgba(8,8,16,.8)';
      g.lineWidth = 0.05;
      for (const b of decks) for (let x = b.x - b.w / 2 + 1.5; x < b.x + b.w / 2; x += 1.5) { g.beginPath(); g.moveTo(x, b.z - b.d / 2); g.lineTo(x, b.z + b.d / 2); g.stroke(); }
    },
    over: (g) => { for (const b of decks) for (let i = 0; i < 4; i++) if (i % 2) g.fillRect(b.x - b.w / 2 + i * 1.5 + 0.1, b.z - 1, 1.3, 2); },
    wet: (g) => { for (const b of decks) for (let i = 0; i < 5; i++) soft(g, 'rgba(0,0,255,.8)', 0.3, () => arc(g, b.x + (chance(i, b.z) - 0.5) * b.w, b.z + (chance(i, b.z + 2) - 0.5) * b.d, 0.4 + chance(i, 5) * 0.5)); },
    glow: (g) => { g.fillStyle = 'rgba(255,190,60,.8)'; for (const b of decks) for (const z of [b.z - b.d / 2 + 0.38, b.z + b.d / 2 - 0.38]) g.fillRect(b.x - b.w / 2, z - 0.015, b.w, 0.03); },
  });
  deck.position.y = 0.025;
  for (const b of decks) {
    for (const x of [x0 + 0.02, x1 - 0.02]) w.box('mandorlata', [0.5, 0.05, b.d - 0.1], [x, 0.01, b.z], { tint: 0xc8a24a });
    w.box('metallo', [b.w - 0.5, 0.14, b.d + 0.3], [b.x, -0.06, b.z], { tint: 0x4a5068 });
    for (const s of [-1, 1]) {
      const z = b.z + s * (b.d / 2 + 0.06);
      w.box('verniciato', [b.w - 0.3, 0.2, 0.14], [b.x, -0.2, z], { tint: 0x39405c });
      w.box('verniciato', [b.w - 0.3, 0.14, 0.12], [b.x, -1.35, z], { tint: 0x39405c });
      for (let i = 0; i < 6; i++) { const [a, c] = [b.x - b.w / 2 + 0.3 + i * 0.95, b.x - b.w / 2 + 0.3 + (i + 1) * 0.95]; w.add(rod([a, i % 2 ? -0.25 : -1.3, z], [c, i % 2 ? -1.3 : -0.25, z], 0.045, 0.045, 6), 'verniciato', { tint: 0x39405c }); }
      for (let i = 0; i < 3; i++) w.box('energia', [0.5, 0.05, 0.06], [b.x + (i - 1) * 1.9, -1.45, z], { tint: AMBER, glow: 2.5 });
      // Ringhiera: montanti, corrimano, cavi tesi e una riga di luce.
      const y = s < 0 ? 0.98 : 0.62;
      for (let i = 0; i < 5; i++) w.box('verniciato', [0.06, y, 0.06], [b.x - b.w / 2 + 0.5 + (i * (b.w - 1)) / 4, y / 2, z], { tint: 0x596080 });
      w.add(rod([x0, y, z], [x1, y, z], 0.035, 0.035, 8), 'acciaio');
      for (let k = 1; k < 4; k++) w.add(rod([x0, (y * k) / 4, z], [x1, (y * k) / 4, z], 0.014, 0.014, 4), 'metallo', { tiny: true });
      w.box('energia', [b.w - 0.4, 0.03, 0.03], [b.x, 0.3, z - s * 0.05], { tint: 0xffc44a, glow: 2.6 });
      w.lamp({ x: b.x, z, y: 0.3, color: 0xffc44a, power: 0.8, reach: 2.2, span: [b.w / 2, 0] });
    }
    for (let i = 0; i < 4; i++) w.add(cable([x0, -0.5 - i * 0.14, b.z - 0.9 + i * 0.5], [x1, -0.5 - i * 0.1, b.z - 0.7 + i * 0.5], 0.5 + chance(i, b.z) * 0.6, 0.03, 12, 5), 'gomma');
  }

  // --- Parapetti: moduli di cemento, copertina di lamiera, ringhiera e righe al neon ---
  const between = (e: Edge) => e.x > x0 + 0.3 && e.x < x1 - 0.3;
  for (const e of outline(map.floors as Box[])) {
    if (between(e)) continue;
    const flat = e.side === 'n' || e.side === 's';
    const out = e.side === 'n' || e.side === 'w' ? -1 : 1;
    const color = e.x < x0 + 1 ? PINK : CYAN;
    w.within({ at: [e.x, 0, e.z], turn: flat ? 0 : PI / 2 }, () => {
      const n = max(1, round(e.long / 1.9));
      const step = e.long / n;
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * step - e.long / 2;
        w.box('cemento', [step - 0.025, 0.5, 0.34], [x, 0.25, 0], { bevel: 0.02, tint: [0x8a84a8, 0x7c769a, 0x948eb2][Math.floor(chance(i, e.x) * 3)] });
        w.box('lamiera', [step - 0.3, 0.2, 0.03], [x, 0.24, -out * 0.172], { tint: 0x6a6688, tiny: true });
        w.box('lamiera', [step - 0.01, 0.045, 0.46], [x, 0.52, 0], { tint: 0x9a96b6, bevel: 0.012 });
        if (e.side === 's') continue;
        w.box('verniciato', [0.05, 0.46, 0.05], [x - step / 2 + 0.03, 0.76, out * 0.06], { tint: 0x4a4e6c });
        for (const k of [-1, 1]) w.add(cyl(0.02, 0.02, 0.03, 6), 'acciaio', { at: [x - step / 2 + 0.03 + k * 0.06, 0.55, out * 0.06], tiny: true });
      }
      if (e.side !== 's') for (const [y, r] of [[0.98, 0.03], [0.78, 0.018]]) w.add(rod([-e.long / 2, y, out * 0.06], [e.long / 2, y, out * 0.06], r, r, 7), 'acciaio');
      w.box('energia', [e.long - 0.08, 0.028, 0.028], [0, 0.44, -out * 0.19], { tint: color, glow: 3.2, bevel: 0 });
      w.box('energia', [e.long - 0.08, 0.02, 0.05], [0, 0.55, -out * 0.17], { tint: color, glow: 2.2, bevel: 0 });
      // Sotto il parapetto, sul lato della strada: cornicione e tubi che corrono lungo il palazzo.
      w.box('cemento', [e.long + 0.3, 0.34, 0.5], [0, -0.2, out * 0.16], { tint: 0x6a6486 });
      w.box('cemento', [e.long + 0.1, 0.2, 0.36], [0, -0.5, out * 0.1], { tint: 0x5a5474 });
      for (const k of [0, 1]) w.add(rod([-e.long / 2, -0.8 - k * 0.2, out * 0.2], [e.long / 2, -0.8 - k * 0.2, out * 0.2], 0.06, 0.06, 7), k ? 'arrugginito' : 'lamiera');
      w.lamp({ x: 0, z: -out * 0.4, y: 0.4, color, power: 0.75, reach: 2.8, span: flat ? [e.long / 2, 0] : [0, e.long / 2] });
    });
  }
  // Canaline, tubi e scoli lungo i bordi: bassi, non intralciano.
  for (const o of roofs) {
    const z = o.z - o.d / 2 + 0.16;
    for (const k of [0, 1]) duct(w, [[o.x - o.w / 2 + 0.3, 0.07 + k * 0.02, z + k * 0.17], [o.x + o.w / 2 - 0.3, 0.07 + k * 0.02, z + k * 0.17]], 0.055, k ? 0x7a5a50 : 0x8a8ea8, k ? 'arrugginito' : 'lamiera');
    for (const [x, z] of [[o.x - o.w / 2 + 1, o.z + o.d / 2 - 1], [o.x + o.w / 2 - 1, o.z + o.d / 2 - 1], [o.x + o.w / 2 - 1, o.z - o.d / 2 + 1]]) { w.add(cyl(0.22, 0.24, 0.03, 20), 'metallo', { at: [x, 0.01, z] }); for (let i = -2; i < 3; i++) w.box('gomma', [0.3, 0.012, 0.03], [x, 0.03, z + i * 0.07], { tiny: true }); }
  }
  for (const [x, z] of [[-9.55, -2.4], [9.5, 8.3], [33.1, 6.6], [16, -11.4], [33.05, -9.8]]) if (open(map, { x, z })) w.within({ at: [x, 0, z], turn: x < 0 ? PI / 2 : x > 20 ? -PI / 2 : 0 }, () => fuse(w, [0.5, 0.6, 0.26]));

  // --- I due tetti sono la cima di due palazzi ---
  roofs.forEach((o, i) => {
    facades.add({ at: [o.x, STREET, o.z], w: o.w, h: -STREET - 0.55, d: o.d, grid: i ? [1.5, 1.6] : [1.25, 1.7], style: i ? 3 : 2, lit: 0.4, wall: i ? 0x52708c : 0x6c5c94, warm: 0.5 });
    for (let y = -7; y > -50; y -= 9) w.box('lamiera', [o.w + 0.5, 0.35, o.d + 0.5], [o.x, y, o.z], { tint: 0x4a4868, far: true });
  });

  // --- Serbatoi dell'acqua: doghe di legno, cerchi, scala e tetto a punta ---
  for (const b of map.blocks) w.prop(b, b.r, b.h, () => {
    const [low, high] = [0.62, b.h - 0.42];
    for (let i = 0; i < 4; i++) { const a = i * (PI / 2) + PI / 4; w.box('verniciato', [0.12, low, 0.12], [sin(a) * b.r * 0.72, low / 2, cos(a) * b.r * 0.72], { tint: 0x3c3a58 }); w.box('metallo', [0.24, 0.03, 0.24], [sin(a) * b.r * 0.72, 0.015, cos(a) * b.r * 0.72]); w.add(rod([sin(a) * b.r * 0.72, 0.08, cos(a) * b.r * 0.72], [sin(a + PI / 2) * b.r * 0.72, low - 0.06, cos(a + PI / 2) * b.r * 0.72], 0.022, 0.022, 5), 'metallo'); }
    w.add(cyl(b.r * 0.94, b.r * 0.94, 0.08, 26), 'verniciato', { at: [0, low, 0], tint: 0x3c3a58 });
    const n = 30;
    for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; w.add(slab((PI * 2 * b.r * 0.93) / n - 0.012, high - low - chance(i, 91) * 0.03, 0.07, 0.014), 'tavolato', { at: [sin(a) * b.r * 0.92, (low + high) / 2, cos(a) * b.r * 0.92], turn: a, tint: [0xe0b890, 0xc8a07c, 0xf0caa0, 0xb89070][Math.floor(chance(i, 92 + b.x) * 4)] }); }
    w.add(cyl(b.r * 0.9, b.r * 0.9, high - low - 0.05, 26), 'gomma', { at: [0, (low + high) / 2, 0] });
    for (const k of [0.1, 0.34, 0.6, 0.86]) w.add(lathe([[b.r * 0.955, -0.03], [b.r * 0.985, -0.03], [b.r * 0.985, 0.03], [b.r * 0.955, 0.03]], 34), 'arrugginito', { at: [0, low + (high - low) * k, 0] });
    w.add(lathe([[b.r * 1.08, high - 0.02], [b.r * 1.1, high + 0.03], [0.1, b.h], [0.001, b.h + 0.02]], 26), 'ondulata', { tint: 0x6a5a86 });
    w.add(cyl(0.07, 0.09, 0.16, 10), 'acciaio', { at: [0, b.h + 0.04, 0] });
    w.add(ring(b.r * 0.99, 0.022, 40, 6), 'energia', { at: [0, low - 0.02, 0], tilt: [PI / 2, 0, 0], tint: AMBER, glow: 3 });
    w.within({ turn: 0.5 }, () => {
      for (const x of [-0.17, 0.17]) w.add(rod([x, 0.1, b.r * 1.03], [x, high + 0.2, b.r * 1.03], 0.018, 0.018, 5), 'acciaio');
      for (let y = 0.3; y < high + 0.1; y += 0.24) w.add(rod([-0.17, y, b.r * 1.03], [0.17, y, b.r * 1.03], 0.013, 0.013, 5), 'acciaio', { tiny: true });
    });
    duct(w, [[-b.r * 0.5, low, 0.3], [-b.r * 0.5, 0, 0.3]], 0.07, 0xffffff, 'arrugginito');
    w.lamp({ x: 0, z: 0, y: 0.5, color: AMBER, power: 1.5, reach: b.r + 2.2 });
  });

  // --- Uscite delle scale e cassoni dell'aria ---
  map.walls.forEach((b, k) => w.prop(b, max(b.w, b.d) / 2, b.h, () => {
    if (b.look !== 'cabin') {
      cooler(w, fans, [b.w, b.h, b.d], { tint: [0x9490b4, 0x86a0ae, 0xa09ab0][k % 3] });
      w.box('energia', [0.05, 0.05, 0.02], [b.w / 2 - 0.16, b.h - 0.2, b.d / 2 + 0.01], { tint: k % 2 ? 0x4dffa0 : 0xff4050, glow: 4 });
      const at = w.spot(0, b.h, 0);
      steam.push(...plume(at, { n: 4, size: 0.5, rise: 1.7, time: 4.5, seed: k + 3, spread: 0.35 }));
      return;
    }
    const pink = k < 3;
    const glow = pink ? PINK : CYAN;
    const wall = pink ? 0x8a80b4 : 0x7a92b0;
    // Muri a pannelli prefabbricati, zoccolo scuro, spigoli di metallo.
    for (let y = 0; y < 2; y++) {
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) w.box('cemento', [b.w / 4 - 0.02, (b.h - 0.34) / 2 - 0.02, 0.1], [(i - 1.5) * (b.w / 4), 0.24 + (y + 0.5) * ((b.h - 0.34) / 2), s * (b.d / 2 - 0.05)], { tint: wall, bevel: 0.015 });
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) w.box('cemento', [0.1, (b.h - 0.34) / 2 - 0.02, b.d / 3 - 0.02], [s * (b.w / 2 - 0.05), 0.24 + (y + 0.5) * ((b.h - 0.34) / 2), (i - 1) * (b.d / 3)], { tint: wall, bevel: 0.015 });
    }
    w.box('gomma', [b.w - 0.14, b.h - 0.1, b.d - 0.14], [0, b.h / 2, 0], { tint: 0x2a2838 });
    w.box('cemento', [b.w + 0.06, 0.22, b.d + 0.06], [0, 0.11, 0], { tint: 0x5c5878 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) w.box('lamiera', [0.09, b.h - 0.1, 0.09], [x * (b.w / 2 - 0.01), b.h / 2, z * (b.d / 2 - 0.01)], { tint: 0x5a5878 });
    w.box('lamiera', [b.w + 0.36, 0.1, b.d + 0.36], [0, b.h - 0.02, 0], { tint: 0x6c6890 });
    w.box('rattoppi', [b.w + 0.2, 0.04, b.d + 0.2], [0, b.h + 0.04, 0], { tint: 0x6a6684 });
    for (const s of [-1, 1]) { w.box('energia', [b.w + 0.3, 0.025, 0.02], [0, b.h - 0.02, s * (b.d / 2 + 0.185)], { tint: glow, glow: 3, bevel: 0 }); w.box('energia', [0.02, 0.025, b.d + 0.3], [s * (b.w / 2 + 0.185), b.h - 0.02, 0], { tint: glow, glow: 3, bevel: 0 }); }
    // Porta di sicurezza socchiusa: dentro c'è luce calda.
    const door = -b.w * 0.2;
    const front = b.d / 2;
    w.box('metallo', [1.34, 2.02, 0.1], [door, 1.01, front + 0.02], { tint: 0x4a4864 });
    w.box('energia', [1.06, 1.82, 0.03], [door, 0.93, front + 0.07], { tint: 0xffd79a, glow: 1.5, bevel: 0 });
    for (const [x, tint] of [[-0.3, 0x6a6a8c], [0.34, 0x75759a]] as const) { w.box('verniciato', [0.46, 1.8, 0.05], [door + x, 0.92, front + 0.11], { tint }); for (let i = 0; i < 3; i++) w.box('verniciato', [0.34, 0.42, 0.02], [door + x, 0.4 + i * 0.52, front + 0.14], { tint, tiny: true }); }
    w.add(rod([door + 0.08, 0.86, front + 0.19], [door + 0.08, 1.16, front + 0.19], 0.014, 0.014, 5), 'acciaio', { tiny: true });
    w.box('mandorlata', [1.5, 0.05, 0.5], [door, 0.025, front + 0.28]);
    w.box('lamiera', [1.6, 0.05, 0.5], [door, 2.14, front + 0.24], { tint: 0x5a5878 });
    w.box('energia', [0.8, 0.03, 0.08], [door, 2.1, front + 0.3], { tint: 0xffe2b0, glow: 4 });
    w.lamp({ x: door, z: front + 0.9, y: 1.1, color: 0xffcf90, power: 2.3, reach: 4 });
    signs.put(pink ? 'scale' : 'tetto', { at: [b.w * 0.25, 1.82, front + 0.1], w: 1.45, h: 0.52, power: 2.6, flicker: pink ? 1 : 0 });
    w.box('gomma', [1.5, 0.56, 0.05], [b.w * 0.25, 1.82, front + 0.04]);
    w.lamp({ x: b.w * 0.25, z: front + 0.5, y: 1.6, color: glow, power: 1.6, reach: 3.4 });
    w.within({ at: [b.w * 0.3, 0.3, front + 0.1] }, () => fuse(w, [0.6, 0.8, 0.18], 0x4a5470));
    for (let i = 0; i < 3; i++) w.add(rod([b.w * 0.3 - 0.18 + i * 0.16, 1.1, front + 0.07], [b.w * 0.3 - 0.18 + i * 0.16, 1.5, front + 0.07], 0.018, 0.018, 5), 'acciaio', { tiny: true });
    // Scala a pioli sul fianco, griglia d'aria, tubi.
    const side = pink ? 1 : -1;
    for (const z of [-0.2, 0.2]) w.add(rod([side * (b.w / 2 + 0.12), 0.2, z], [side * (b.w / 2 + 0.12), b.h + 0.5, z], 0.018, 0.018, 5), 'acciaio');
    for (let y = 0.4; y < b.h + 0.4; y += 0.26) w.add(rod([side * (b.w / 2 + 0.12), y, -0.2], [side * (b.w / 2 + 0.12), y, 0.2], 0.013, 0.013, 5), 'acciaio', { tiny: true });
    duct(w, [[-side * (b.w / 2 + 0.1), 0.05, b.d * 0.3], [-side * (b.w / 2 + 0.1), b.h + 0.3, b.d * 0.3], [-side * (b.w / 2 - 0.6), b.h + 0.3, b.d * 0.3]], 0.08);
    // Sul tetto: condizionatore, antenna, parabola.
    w.within({ at: [b.w * 0.2, b.h + 0.06, -0.2] }, () => cooler(w, fans, [1.5, 0.62, 0.95]));
    w.within({ at: [-b.w * 0.35, b.h + 0.06, -b.d * 0.3] }, () => mast(w, signs, 2.5));
    w.within({ at: [-b.w * 0.12, b.h + 0.06, b.d * 0.16] }, () => dish(w, 0.42, 0.4, pink ? 0.6 : -0.5));
    steam.push(...plume(w.spot(b.w * 0.2, b.h + 0.7, -0.2), { n: 4, size: 0.55, rise: 2, time: 5, seed: k + 20, spread: 0.3 }));
  }));

  // --- I due cartelloni oltre il bordo nord, su tralicci veri ---
  const board = (name: string, x: number, z: number, wide: number, tint: number, flicker: 0 | 1) => w.within({ at: [x, 0, z] }, () => {
    const tall = wide / 4;
    const y = tall / 2 + 1.05;
    w.box('gomma', [wide, tall, 0.1], [0, y, 0], { tint: 0x14101f });
    for (let i = 0; i <= 6; i++) w.box('lamiera', [0.05, tall, 0.05], [(i / 6 - 0.5) * wide, y, 0.05], { tint: 0x2c2840 });
    for (const s of [-1, 1]) { w.box('verniciato', [wide + 0.3, 0.13, 0.22], [0, y + s * (tall / 2 + 0.05), 0], { tint: 0x4a4668 }); w.box('verniciato', [0.13, tall + 0.2, 0.22], [s * (wide / 2 + 0.08), y, 0], { tint: 0x4a4668 }); w.box('energia', [wide, 0.03, 0.03], [0, y + s * (tall / 2 - 0.05), 0.1], { tint, glow: 2.8, bevel: 0 }); }
    for (const k of [-0.4, -0.13, 0.13, 0.4]) {
      w.box('verniciato', [0.14, y + tall / 2, 0.14], [k * wide, (y + tall / 2) / 2 - 0.5, -0.5], { tint: 0x3a3654 });
      for (let i = 0; i < 3; i++) w.add(rod([k * wide, 0.2 + i * 1, -0.5], [k * wide, 0.7 + i * 1, 0], 0.03, 0.03, 5), 'verniciato', { tint: 0x3a3654 });
      w.add(rod([k * wide, -0.5, -1.4], [k * wide, y + tall * 0.3, -0.5], 0.05, 0.05, 6), 'verniciato', { tint: 0x3a3654 });
    }
    w.box('griglia', [wide, 0.05, 0.6], [0, 0.94, -0.1]);
    for (const k of [-0.33, 0, 0.33]) { w.add(rod([k * wide, y - tall / 2, 0], [k * wide, y - tall / 2 - 0.1, 0.55], 0.02, 0.02, 5), 'acciaio'); w.box('energia', [0.4, 0.05, 0.1], [k * wide, y - tall / 2 - 0.08, 0.58], { tint: 0xffe2c0, glow: 3 }); }
    signs.put(name, { at: [0, y, 0.13], w: wide - 0.3, h: tall - 0.25, power: 3, flicker });
    w.lamp({ x: 0, z: 1.6, y: 1.8, color: tint, power: 2.6, reach: 6, span: [wide / 2 - 0.5, 0] });
  });
  board('eclipse', 2.6, first.z - first.d / 2 - 0.9, 9, PINK, 1);
  board('cromo', 24, second.z - second.d / 2 - 0.9, 9.5, CYAN, 0);
  wires(w, [-9.4, 3.1, -8.4], [-1.8, 3, -10.4], 3, 0.7);
  wires(w, [7, 3.1, -10.4], [19.3, 3.2, -13.4], 4, 1.6);

  // --- La città ---
  const clear = (x: number, z: number, half: number, gap = 1.6) => !roofs.some((f) => abs(x - f.x) < f.w / 2 + half + gap && abs(z - f.z) < f.d / 2 + half + gap) && !map.asides.some((a) => abs(x - a.x) < a.r + half + gap && abs(z - a.z) < a.r + half + gap) && !(x > x0 - half - 0.5 && x < x1 + half + 0.5 && z > -60 && z < 40);
  const units: { at: P3; turn: number; size: P3; tint: number }[] = [];
  const WALLS = [0x6a6690, 0x4c6a8a, 0x806a8c, 0x5c6680, 0x8a7c8a, 0x46587a];
  const put = (name: MatterName, size: P3, at: P3, tint: number) => w.box(name, size, at, { far: true, tint, bevel: 0.08 });
  /** Un grattacielo: corpo a gradoni, cornici, costole, coronamento e antenna. Ogni seme dà un'architettura diversa. */
  const tower = (x: number, z: number, wide: number, deep: number, top: number, k: number) => {
    const v = (n: number) => chance(k, 300 + n);
    const wall = WALLS[Math.floor(v(1) * WALLS.length)];
    const style = Math.floor(v(2) * 4) as 0 | 1 | 2 | 3;
    const grid: [number, number] = [[1.25, 1.5], [1.9, 1.35], [0.95, 1.6], [1.4, 1.5]][style] as [number, number];
    const look: Omit<Facade, 'at' | 'w' | 'h' | 'd'> = { grid, style, wall, lit: 0.26 + v(3) * 0.3, warm: 0.35 + v(4) * 0.5 };
    const steps = top > 2 ? 1 + Math.floor(v(5) * 3) : 1;
    let [from, a, b] = [STREET, wide, deep];
    for (let i = 0; i < steps; i++) {
      const to = i === steps - 1 ? top : top - (top - STREET) * (steps - 1 - i) * (0.1 + v(6) * 0.07);
      facades.add({ at: [x, from, z], w: a, h: to - from, d: b, ...look });
      put('cemento', [a + 0.5, 0.5, b + 0.5], [x, to + 0.05, z], wall);
      if (v(7) > 0.45) for (const s of [-1, 1]) for (const q of [-1, 1]) put('cemento', [0.45, to - from, 0.45], [x + s * (a / 2), (from + to) / 2, z + q * (b / 2)], wall);
      if (to > -24 && v(8 + i) > 0.35) w.box('energia', [a + 0.56, 0.1, b + 0.56], [x, to - 0.3, z], { far: true, tint: [PINK, CYAN, 0xa06bff, AMBER][Math.floor(v(9) * 4)], glow: 1.6, bevel: 0 });
      // Impianti sul terrazzo.
      for (let q = 0; q < 3; q++) units.push({ at: [x + (chance(q, k + 7) - 0.5) * a * 0.66, to + 0.3, z + (chance(q, k + 8) - 0.5) * b * 0.66], turn: 0, size: [1 + chance(q, k) * 1.6, 0.7 + chance(q, k + 1) * 1.3, 1 + chance(q, k + 2) * 1.4], tint: [0x6a6a86, 0x50566e, 0x7c7890][q % 3] });
      from = to;
      a *= 0.62 + v(10) * 0.2;
      b *= 0.62 + v(11) * 0.2;
    }
    if (top < 3) return;
    const crown = Math.floor(v(12) * 5);
    if (crown === 0) { put('cemento', [a * 0.8, 2.4, b * 0.8], [x, top + 1.4, z], wall); w.add(rod([x, top + 2, z], [x, top + 9 + v(13) * 8, z], 0.22, 0.05, 6), 'acciaio', { far: true }); }
    else if (crown === 1) w.add(cyl(0.01, a * 0.72, a * 1.3, 4).toNonIndexed(), 'verniciato', { at: [x, top + a * 0.65, z], turn: PI / 4, size: [1, 1, b / a], far: true, tint: wall });
    else if (crown === 2) { for (const s of [-1, 1]) put('cemento', [0.3, 5, b * 0.9], [x + s * a * 0.4, top + 2.6, z], wall); w.box('energia', [a * 0.8, 0.14, 0.14], [x, top + 4.4, z + b * 0.44], { far: true, tint: CYAN, glow: 2 }); }
    else if (crown === 3) { w.add(lathe([[a * 0.5, 0], [a * 0.52, 0.5], [a * 0.4, 2.4], [a * 0.18, 3.6], [0.1, 4]], 20), 'verniciato', { at: [x, top, z], far: true, tint: wall }); w.add(ring(a * 0.5, 0.1, 30, 5), 'energia', { at: [x, top + 0.7, z], tilt: [PI / 2, 0, 0], far: true, tint: PINK, glow: 2 }); }
    const tip = top + [9 + v(13) * 8 + 0.5, a * 1.3 + 0.4, 5.6, 4.4, 1][crown];
    signs.put('faro', { at: [x, tip, z + 0.1], w: 3, h: 3, tint: 0xff3040, power: 2.4, flicker: 6 });
  };
  let k = 0;
  for (let gx = -78; gx < 110; gx += 12.5) for (let gz = -118; gz < 46; gz += 12.5, k++) {
    const [x, z] = [gx + (chance(k, 201) - 0.5) * 3.4, gz + (chance(k, 202) - 0.5) * 3.4];
    const [wide, deep] = [7.4 + chance(k, 203) * 3, 7.4 + chance(k, 204) * 3];
    if (!clear(x, z, max(wide, deep) / 2)) continue;
    // Verso l'eclissi la città si abbassa: lì si apre il cielo.
    const open = abs(x - 5 - (z - 12) * 0.23) < 13 && z < -18;
    const north = z < -24;
    const sideways = x < -20 || x > 44;
    const top = open ? -14 + chance(k, 205) * 10 : north ? 1 + chance(k, 206) ** 1.5 * 34 + max(0, -z - 50) * 0.16 : sideways && z < 12 ? -12 + chance(k, 207) * 22 : -26 + chance(k, 208) * 14;
    tower(x, z, wide, deep, top, k);
  }
  w.scatter(slab(1, 1, 1, 0.06), 'verniciato', units.length, (i) => ({ ...units[i], at: [units[i].at[0], units[i].at[1] + units[i].size[1] / 2, units[i].at[2]] }), { shadow: false });

  // Insegne verticali, schermi e ologrammi sui palazzi che si vedono di più.
  const column = (name: string, x: number, y: number, z: number, h: number, tint: number) => {
    const wide = name === 'orbita' ? h * 0.205 : h * 0.24;
    w.box('gomma', [wide + 0.3, h + 0.3, 0.5], [x, y, z - 0.3], { far: true, tint: 0x14121e });
    for (const s of [-1, 1]) w.box('verniciato', [wide * 0.9, 0.16, 1.6], [x, y + s * h * 0.34, z - 1], { far: true, tint: 0x3a3654 });
    signs.put(name, { at: [x, y, z], w: wide, h, tint, power: 2.2, flicker: 1 });
  };
  column('hotel', -13.5, 4.6, -24, 9, 0xffffff);
  column('ramen', 12.6, 3.2, -27, 7, 0xffffff);
  column('vega', 37.4, 6, -25.5, 8, 0xffffff);
  column('orbita', -24.6, 3, -17, 10, 0xffffff);
  column('luna', 46.8, 1.6, -13, 7, 0xffffff);
  const screen = (name: string, at: P3, wide: number, tall: number, turn = 0) => {
    w.within({ at, turn }, () => {
      w.box('gomma', [wide + 0.6, tall + 0.6, 0.5], [0, 0, -0.35], { far: true, tint: 0x14121e });
      for (const s of [-1, 1]) w.box('verniciato', [0.3, 0.3, 3], [s * wide * 0.35, -tall * 0.2, -1.8], { far: true, tint: 0x3a3654 });
      signs.put(name, { at: [0, 0, 0], w: wide, h: tall, power: 1.5, flicker: 2 });
    });
  };
  screen('viaggi', [17.5, 11, -33.5], 12, 7.8);
  screen('viaggi', [52, 7, -34], 12, 7.8, -0.4);
  screen('borsa', [22.5, 2.2, -33], 15, 2);
  for (const [name, at, h, tint] of [['ologramma', [30.5, 9.5, -40], 12, 0xffffff], ['eroe', [-26, 9, -25], 11, 0xffffff], ['ologramma', [64, 7, -30], 12, 0xff9ad8]] as const) {
    signs.put(name, { at: [...at] as P3, w: h * 0.77, h, tint, power: 1.25, flicker: 3 });
    const beam = energy(shared, cyl(h * 0.3, 0.7, h * 0.5, 24).translate(0, h * 0.25, 0), 'fascio', { a: name === 'eroe' ? PINK : CYAN, b: 0xffffff, power: 0.5 });
    beam.position.set(at[0], at[1] - h * 0.86, at[2]);
    w.root.add(beam);
  }

  // --- Terrazze dei palazzi vicini, dove combattono i compagni ---
  map.asides.forEach((a, i) => {
    const color = i % 2 ? PINK : CYAN;
    const side = a.r * 2;
    facades.add({ at: [a.x, STREET, a.z], w: side, h: a.y - STREET - 0.3, d: side, style: (i % 4) as 0 | 1 | 2 | 3, grid: [1.1, 1.5], lit: 0.4, wall: WALLS[i % 6], warm: 0.6 });
    w.within({ at: [a.x, a.y, a.z] }, () => {
      w.box('rattoppi', [side, 0.3, side], [0, -0.15, 0], { tint: i % 2 ? 0x6a5c82 : 0x54708a, bevel: 0.02 });
      for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const [x, z] = [sx * (a.r + 0.06), sz * (a.r + 0.06)];
        w.box('cemento', [sx ? 0.22 : side + 0.3, 0.4, sz ? 0.22 : side + 0.3], [x, 0.05, z], { tint: 0x7c769a });
        w.box('lamiera', [sx ? 0.3 : side + 0.36, 0.04, sz ? 0.3 : side + 0.36], [x, 0.27, z], { tint: 0x9a96b6 });
        w.box('energia', [sx ? 0.03 : side, 0.03, sz ? 0.03 : side], [x * 0.96, 0.18, z * 0.96], { tint: color, glow: 2.6, bevel: 0 });
      }
      w.within({ at: [-a.r * 0.66, 0, -a.r * 0.7], turn: i }, () => cooler(w, fans, [1, 0.6, 0.75], { count: 1 }));
      if (i % 3 === 0) w.within({ at: [a.r * 0.8, 0, -a.r * 0.8] }, () => mast(w, signs, 2.6, { guy: 0.4 }));
      if (i % 3 === 1) w.within({ at: [a.r * 0.76, 0, -a.r * 0.76] }, () => dish(w, 0.55, 0.5, 0.3 * i));
      w.lamp({ x: 0, z: 0, y: 1, color, power: 0.9, reach: a.r + 1 });
    });
    if (i % 2) steam.push(...plume([a.x - a.r * 0.66, a.y + 0.7, a.z - a.r * 0.7], { n: 3, size: 0.6, rise: 2.6, time: 6, seed: i + 50 }));
  });
  for (const [a, b] of [[[9.9, 0.3, -8], [12, -1.9, -11]], [[-10.2, 0.4, -6], [-12, -2.6, -5]], [[33.7, 0.4, -6], [35.6, -2.8, -7.4]]] as [P3, P3][]) wires(w, a, b, 3, 0.6);

  // --- Strade in fondo, traffico e corsie dell'aria ---
  w.add(new THREE.PlaneGeometry(260, 220).rotateX(-PI / 2), 'asfalto', { at: [12, STREET, -40], far: true, tint: 0x4a4a62 });
  const roads: Lane[] = [];
  const RUSH = [0x3a4058, 0x6a6a7c, 0x1c2030, 0x7a2a3a];
  for (const [x, n] of [[11.4, 16], [14, 16], [-20, 12], [45, 12]]) for (const s of [-1, 1]) roads.push({ from: [x + s * 1.3, STREET + 0.1, s * 70 - 30], to: [x + s * 1.3, STREET + 0.1, s * -70 - 30], count: n, speed: 10 + s, spread: 0.4, colors: RUSH });
  for (const z of [-20, 14, -52]) for (const s of [-1, 1]) roads.push({ from: [s * 90 + 10, STREET + 0.1, z + s * 1.6], to: [s * -90 + 10, STREET + 0.1, z + s * 1.6], count: 14, speed: 9, spread: 0.4, colors: RUSH });
  for (const r of roads.filter((_, i) => i % 2)) { const wide = abs(r.to[0] - r.from[0]) > 1; w.box('energia', wide ? [180, 0.05, 0.3] : [0.3, 0.05, 140], [wide ? 10 : r.from[0] - 1.3, STREET + 0.08, wide ? r.from[2] - 1.6 : -30], { far: true, tint: 0xffb060, glow: 1, bevel: 0 }); }
  w.root.add(traffic(shared, roadcar(), roads, { power: 1.4, seed: 4 }));
  const air: Lane[] = [
    { from: [-90, 7, -58], to: [110, 9, -50], count: 15, speed: 13, spread: 3 }, { from: [110, 12.5, -66], to: [-90, 11, -72], count: 15, speed: 15, spread: 3 },
    { from: [12.2, -14, 60], to: [11.6, -12, -120], count: 9, speed: 11, spread: 1 }, { from: [14.6, -19, -120], to: [13.8, -20, 60], count: 9, speed: 12, spread: 1 },
    { from: [-70, -9, -19], to: [90, -8, -21.5], count: 10, speed: 10, spread: 1.2 }, { from: [-36, 4, -100], to: [-25, -3, 50], count: 7, speed: 12, spread: 2 }, { from: [50, -2, 50], to: [60, 5, -100], count: 7, speed: 12, spread: 2 },
  ];
  w.root.add(traffic(shared, skycar(), air.map((l) => ({ ...l, size: 1.15 })), { power: 1, seed: 9 }));
  // Un dirigibile attraversa piano la città con il suo schermo.
  const ship = w.part((p) => {
    p.add(new THREE.SphereGeometry(1, 30, 18), 'verniciato', { size: [9, 2.5, 2.5], tint: 0x6a4c9a });
    for (const s of [-1, 1]) { p.box('energia', [9, 0.1, 0.1], [0, -0.3, s * 2.5], { tint: PINK, glow: 2.4 }); p.add(plate([[0, 0], [2.6, 1.5], [3.2, 1.5], [2.6, 0]], 0.12), 'verniciato', { at: [6.2, 0.6, s * 0.7], tilt: [s * 0.6, 0, 0], tint: 0x8a5cc0 }); }
    p.add(plate([[0, 0], [2.6, 2], [3.3, 2], [2.6, 0]], 0.12), 'verniciato', { at: [6, 1, 0], tint: 0x8a5cc0 });
    p.box('lamiera', [4.2, 0.9, 1.2], [-0.6, -2.7, 0], { tint: 0x4a4668, bevel: 0.2 });
    p.box('energia', [3.6, 0.28, 1.24], [-0.6, -2.6, 0], { tint: 0xffd79a, glow: 2 });
    for (const s of [-1, 1]) p.add(cyl(0.4, 0.5, 1.2, 14), 'lamiera', { at: [2.8, -2.2, s * 1.5], tilt: [0, 0, PI / 2], tint: 0x4a4668 });
  }, { shadow: false });
  w.moving.push((t) => { const s = ((t * 1.1 + 70) % 170) - 75; ship.position.set(s, 19 + sin(t * 0.3) * 0.6, -74); });
  // Un pianeta di luce sopra il palazzo più alto: l'insegna più grande della città.
  const globe = energy(shared, new THREE.SphereGeometry(4.4, 32, 20), 'campo', { a: 0xff4fb4, b: 0xffa0e0, power: 0.55, grid: [18, 10] });
  const halo = energy(shared, cyl(7.4, 7.4, 0.5, 60), 'campo', { a: 0x35e4ff, b: 0xffffff, power: 0.9, grid: [60, 1] });
  globe.position.set(43, 16, -56);
  halo.position.copy(globe.position);
  halo.rotation.z = 0.34;
  w.root.add(globe, halo);
  w.moving.push((t) => { globe.rotation.y = t * 0.18; halo.rotation.y = -t * 0.1; });

  // --- Fumi dagli scarichi e foschia fra i palazzi ---
  for (const [x, y, z, s] of [[-31, -4, -30, 2.4], [22, 1.6, -31, 2], [50, 2, -24, 2.2], [-17, -6, 3, 1.5], [41, -7, 8, 1.6]]) steam.push(...plume([x, y, z], { n: 7, size: s, rise: s * 6, time: 11, seed: x, spread: 0.3 }));
  const fog = Array.from({ length: 44 }, (_, i) => ({ at: [(chance(i, 160) - 0.4) * 190, -20 - chance(i, 161) * 20, 34 - chance(i, 162) * 160] as P3, size: 11 + chance(i, 163) * 10, wide: 2.2, tint: [0xffffff, 0xe0c8ff, 0xc8e4ff][i % 3] }));
  signs.finish();
  facades.finish(1.25, { street: 0xff9a5c, glow: 1.6, ground: STREET });
  fans.finish();

  return {
    ...now,
    grains: [
      { count: 260, box: [26, 12, 24], fall: [0.6, -11, 0.3], sway: 0.05, size: [0.012, 0.02], colors: [0xb8c4ff, 0xe0c8ff], glow: 0.8, shape: 'streak', opacity: 0.3 },
      { count: 120, box: [34, 9, 30], fall: [0.35, 0.05, 0.1], sway: 0.6, size: [0.016, 0.034], colors: [0xff8ad0, 0x7adfff], glow: 2, shape: 'soft', opacity: 0.55 },
    ],
    smoke: [
      { puffs: steam, lit: 0xb4a4d8, shade: 0x3a3060, opacity: 0.26, torn: 0.6, near: 3 },
      { puffs: fog, lit: 0x9a5c9c, shade: 0x241c48, opacity: 0.4, torn: 0.5, drift: { speed: 0.7, span: 190 }, near: 10 },
    ],
    kick: { color: 0x8c90b8 },
    wind: [0.9, 0.25, 0.8],
    eye: [3, 3, 2], mirror: 1.5, bloom: 0.5, vignette: 0.34,
    moods: { Crepuscolo: { mood: DUSK, sky: DUSK_SKY }, Eclissi: night, 'Notte fonda': { mood: DEEP, sky: DEEP_SKY }, ...(mission.duel ? { Superboss: now } : {}) },
  };
}

export const place: PlaceKit = { textures: ['rattoppi', 'cemento', 'mandorlata', 'griglia', 'ferro', 'acciaio', 'lamiera', 'ondulata', 'ruggine', 'tavolato', 'asfalto'], build };
/** Luce e cielo di tutti i giorni, per provarci sopra un personaggio (Character Lab). */
export const daily = { mood: DUSK, sky: DUSK_SKY };
