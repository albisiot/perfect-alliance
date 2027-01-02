/**
 * Astronave (D-108): cinque stanze di una stazione aliena unite da corridoi, posate su uno scafo che arriva fino
 * all'orizzonte, con un pianeta che sorge dietro la plancia. Le stesse stanze, a luci verdi, sono la nave madre da sabotare.
 * Dove stanno stanze, tavoli e casse lo dice `maps.ts`.
 */
import * as THREE from 'three';
import type { Box } from '../../maps';
import { chance, links, merge, outline, rooms, trace, write, type Edge, type G } from '../../scene-kit';
import { jet, plume, type Puff } from '../air';
import { floor, soft } from '../floor';
import { energy, Facades, Signs } from '../glow';
import { crown, flowers, leaves, type Tuft } from '../green';
import type { Mood } from '../light';
import { Fans, fuse, wires } from '../machines';
import type { PlaceKit, Scenery, Site } from '../rig';
import { boulder, cyl, dome, lathe, pipe, plate, ring, rod, slab, taper, type P3 } from '../shapes';
import { planet, type SkyLook } from '../sky';
import { traffic, vehicle } from '../traffic';
import type { Workshop } from '../workshop';
import { haunted } from './common';

const { PI, sin, cos, abs, round, max, min, floor: down, hypot } = Math;

// --- Luci ------------------------------------------------------------------------------------------------------------

const ORBIT: Mood = {
  sun: { from: [-0.52, 0.74, -0.42], seen: [-0.4, 0.078, -0.91], color: 0xf0f2ff, power: 2.8 },
  fill: { from: [0.5, 0.5, 0.8], color: 0xc4d6f2, power: 2.3 },
  sky: 0x95a5bf, ground: 0x5c6678, ambient: 1.8, haze: 0x14203a, hazeSun: 0x6a8ab8, clear: 150, floor: -8, thick: 7,
  exposure: 1.24, grade: { shadow: [0.002, 0.007, 0.018], light: [1, 1, 1.01], saturation: 1.02, contrast: 1.07 },
};
const ORBIT_SKY: SkyLook = {
  zenith: 0x03050f, mid: 0x071026, horizon: 0x12264a, low: 0x060c1c,
  sun: { size: 0.9, color: 0xf2f6ff, disc: 22, glow: 0.26 },
  stars: 1, nebula: { a: 0x2a5cc8, b: 0x8a3ab8, much: 0.55 },
};
const ALARM: Mood = {
  ...ORBIT, sun: { ...ORBIT.sun, color: 0xffdccc, power: 2.2 }, fill: { ...ORBIT.fill, color: 0xffa492, power: 1.9 },
  sky: 0xa88488, ground: 0x74484e, ambient: 1.75, haze: 0x2c121a, hazeSun: 0xb85a4a, exposure: 1.26, grade: { shadow: [0.012, 0.003, 0.006], light: [1.03, 0.97, 0.96], saturation: 1, contrast: 1.08 },
};
const ALARM_SKY: SkyLook = { ...ORBIT_SKY, mid: 0x180a18, horizon: 0x3a1420, nebula: { a: 0xc83a2a, b: 0x6a2ab0, much: 0.6 } };
const DARK_SIDE: Mood = {
  ...ORBIT, sun: { ...ORBIT.sun, color: 0xb4c8ff, power: 1.9 }, fill: { ...ORBIT.fill, color: 0x92a8e0, power: 1.8 },
  sky: 0x7284b0, ground: 0x485474, ambient: 1.7, haze: 0x0c1430, hazeSun: 0x3a5ab0, exposure: 1.34,
};
const DARK_SIDE_SKY: SkyLook = { ...ORBIT_SKY, horizon: 0x0c1a3c, sun: { size: 3, color: 0xa8c8ff, disc: 5, glow: 0.4, eclipse: true }, nebula: { a: 0x2a9ac8, b: 0x3a3ac0, much: 0.9 } };
/** A bordo della nave madre: luci malate e una nebulosa verde. */
const HIVE: Mood = {
  ...ORBIT, sun: { ...ORBIT.sun, color: 0xecfff4, power: 2.6 }, fill: { ...ORBIT.fill, color: 0xb4e4d0, power: 2.1 },
  sky: 0x86a69c, ground: 0x506a62, ambient: 1.75, haze: 0x10282a, hazeSun: 0x58a888, clear: 120, exposure: 1.24, grade: { shadow: [0.002, 0.009, 0.01], light: [0.98, 1.01, 0.99], saturation: 1, contrast: 1.08 },
};
const HIVE_SKY: SkyLook = { ...ORBIT_SKY, mid: 0x06201c, horizon: 0x104a3c, low: 0x061814, sun: { ...ORBIT_SKY.sun!, color: 0xd8ffe8 }, nebula: { a: 0x2ac88a, b: 0x6a3ac8, much: 0.7 } };

/** Quota dello scafo su cui stanno le stanze. */
const HULL = -7.5;
const TALL = 3.3;
const RED = 0xff3526;

function build({ w, map, mission, shared }: Site): Scenery {
  const list = rooms(map) as Box[];
  const ways = links(map);
  const [, , , garden, hold] = list;
  const [table, core] = map.blocks;
  const hive = mission.sky !== undefined && !mission.duel;
  const now = mission.duel ? haunted(ORBIT, ORBIT_SKY, mission.sky!, 0.36) : hive ? { mood: HIVE, sky: HIVE_SKY } : { mood: ORBIT, sky: ORBIT_SKY };
  /** Una luce per stanza: sala, reattore, plancia, serra, stiva. */
  const LIGHT = hive ? [0x5affb4, 0xff6a2a, 0x8a7aff, 0x9dff5a, 0xffc24a] : [0x4ad4ff, 0xff6a2a, 0x6a9cff, 0x62ffa4, 0xffc24a];
  const NAME = ['SALA K7', 'REATTORE', 'PLANCIA', 'SERRA', 'STIVA'];
  const css = (hex: number, alpha: number) => { const c = new THREE.Color(hex).convertLinearToSRGB(); return `rgba(${round(c.r * 255)},${round(c.g * 255)},${round(c.b * 255)},${alpha})`; };
  const roomOf = (x: number, z: number) => list.reduce((a, f, i) => (hypot(x - f.x, z - f.z) < hypot(x - list[a].x, z - list[a].z) ? i : a), 0);
  const signs = new Signs(w);
  const fans = new Fans(w);
  const facades = new Facades(w);
  const steam: Puff[] = [];
  const [STEEL, DARK, COAT] = hive ? [0xa4b4ae, 0x424e4c, 0x76908a] : [0xc4cad4, 0x565c68, 0x9aa2b0];
  w.gain = 2.5;

  // --- Schermi e scritte ---
  signs.draw('faro', 64, 64, (g, s) => { const b = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); b.addColorStop(0, '#fff'); b.addColorStop(0.1, '#999'); b.addColorStop(0.35, '#2c2c2c'); b.addColorStop(1, '#000'); g.fillStyle = b; g.fillRect(0, 0, s, s); });
  NAME.forEach((name, i) => signs.draw(`nome${i}`, 300, 46, (g, n, tall) => {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 34px sans-serif';
    g.fillText([...name].join('\u200a'), n / 2, tall / 2 + 2, n - 60);
    for (const s of [0, 1]) for (let k = 0; k < 3; k++) { g.globalAlpha = 1 - k * 0.3; g.fillRect(s ? n - 10 - k * 9 : 4 + k * 9, 8, 5, tall - 16); }
  }));
  const frame = (g: G, n: number, tall: number, title: string) => {
    g.strokeStyle = g.fillStyle = '#7fd4ff';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(10, 3); g.lineTo(n - 3, 3); g.lineTo(n - 3, tall - 12); g.lineTo(n - 12, tall - 3); g.lineTo(3, tall - 3); g.lineTo(3, 10); g.closePath(); g.stroke();
    g.font = '700 13px sans-serif';
    g.fillText(title, 12, 20);
    g.fillRect(10, 26, n - 20, 1.5);
  };
  signs.draw('mappa', 240, 150, (g, n, tall) => {
    frame(g, n, tall, 'ROTTA · SETTORE 7');
    g.strokeStyle = '#3a8ac8';
    for (let r = 16; r < 62; r += 15) { g.beginPath(); g.ellipse(92, 90, r * 1.25, r * 0.72, -0.2, 0, PI * 2); g.stroke(); }
    g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(92, 90, 9, 0, PI * 2); g.fill();
    for (const [x, y, r, c] of [[60, 80, 4, '#7fd4ff'], [128, 104, 6, '#ff9a5a'], [150, 66, 5, '#9affc8']] as const) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); }
    g.fillStyle = '#7fd4ff'; g.font = '11px monospace';
    ['V 7.4', 'Δ 0.02', 'ORB ✕', 'K7 ▲', 'Z 118'].forEach((t, i) => g.fillText(t, 184, 48 + i * 19));
  });
  signs.draw('onda', 240, 120, (g, n, tall) => {
    frame(g, n, tall, 'NUCLEO · PRESSIONE');
    for (const [amp, c] of [[22, '#7fd4ff'], [13, '#ff7a4a']] as const) { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); for (let x = 10; x < n - 10; x += 2) g.lineTo(x, 72 + sin(x * 0.07 + amp) * amp * sin(x * 0.021)); g.stroke(); }
    for (let i = 0; i < 22; i++) { g.fillStyle = i < 15 ? '#4ab8ff' : '#ff5a3a'; g.fillRect(12 + i * 10, tall - 16, 7, -4); }
  });
  signs.draw('dati', 170, 150, (g, n, tall) => {
    frame(g, n, tall, 'SISTEMI');
    for (let i = 0; i < 9; i++) { g.fillStyle = i === 5 ? '#ff6a4a' : '#5ab8f0'; g.fillRect(12, 36 + i * 12, 20 + chance(i, 3) * 70, 5); g.fillRect(118, 36 + i * 12, 8 + chance(i, 5) * 34, 5); }
  });
  signs.draw('globo', 170, 150, (g, n, tall) => {
    frame(g, n, tall, 'SUPERFICIE');
    g.strokeStyle = '#7affc4';
    g.lineWidth = 1.6;
    for (const k of [0.2, 0.55, 0.85, 1]) { g.beginPath(); g.ellipse(n / 2, 90, 46 * k, 46, 0, 0, PI * 2); g.stroke(); }
    for (const k of [-0.6, 0, 0.6]) { g.beginPath(); g.ellipse(n / 2, 90 + k * 46, 46 * Math.sqrt(1 - k * k), 8, 0, 0, PI * 2); g.stroke(); }
  });
  signs.draw('allarme', 240, 70, (g, n, tall) => {
    g.fillStyle = '#ff4a34';
    for (let x = -20; x < n; x += 26) { g.beginPath(); g.moveTo(x, 9); g.lineTo(x + 13, 9); g.lineTo(x + 21, 0); g.lineTo(x + 8, 0); g.fill(); g.beginPath(); g.moveTo(x, tall); g.lineTo(x + 13, tall); g.lineTo(x + 21, tall - 9); g.lineTo(x + 8, tall - 9); g.fill(); }
    g.textAlign = 'center';
    g.font = '900 30px sans-serif';
    g.fillText(hive ? 'INTRUSI A BORDO' : 'FUORI ORBITA', n / 2, tall / 2 + 11, n - 14);
  });
  signs.draw('glifi', 330, 34, (g, n) => {
    g.strokeStyle = '#bff0ff';
    g.lineWidth = 3;
    for (let i = 0; i < 13; i++) { const x = 8 + i * 25; g.beginPath(); for (let k = 0; k < 4; k++) g.lineTo(min(n - 4, x + chance(i, k) * 17), 5 + chance(i, k + 9) * 24); g.stroke(); g.beginPath(); g.arc(x + chance(i, 20) * 16, 6 + chance(i, 21) * 22, 2.6, 0, PI * 2); g.stroke(); }
  });
  // Il riflesso di un vetro: due fasce oblique appena accennate.
  signs.draw('vetro', 128, 96, (g, n, tall) => {
    for (const [x, wide, a] of [[16, 30, 0.5], [54, 9, 0.35], [84, 22, 0.28]] as const) { const b = g.createLinearGradient(0, 0, 0, tall); b.addColorStop(0, `rgba(200,225,255,${a})`); b.addColorStop(1, 'rgba(120,160,220,.05)'); g.fillStyle = b; g.beginPath(); g.moveTo(x + 22, 0); g.lineTo(x + 22 + wide, 0); g.lineTo(x + wide - 12, tall); g.lineTo(x - 12, tall); g.fill(); }
    g.strokeStyle = 'rgba(190,220,255,.5)'; g.strokeRect(1, 1, n - 2, tall - 2);
  });

  // --- Pavimento: pannelli modulari, grate lungo i corridoi, righe di luce ---
  const seams = (g: G, f: Box, size: number, line: number) => {
    g.lineWidth = line;
    const [nx, nz] = [round(f.w / size), round(f.d / size)];
    for (let i = 1; i < nx; i++) { const x = f.x - f.w / 2 + (i * f.w) / nx; g.beginPath(); g.moveTo(x, f.z - f.d / 2); g.lineTo(x, f.z + f.d / 2); g.stroke(); }
    for (let i = 1; i < nz; i++) { const z = f.z - f.d / 2 + (i * f.d) / nz; g.beginPath(); g.moveTo(f.x - f.w / 2, z); g.lineTo(f.x + f.w / 2, z); g.stroke(); }
  };
  const circle = (g: G, x: number, z: number, r: number, line = 0) => { g.beginPath(); g.arc(x, z, r, 0, PI * 2); if (line) { g.lineWidth = line; g.stroke(); } else g.fill(); };
  /** Contorno con gli angoli tagliati, come i pannelli della stazione. */
  const chamfer = (g: G, f: Box, grow: number, cut = 1) => { const [a, b] = [f.w / 2 + grow, f.d / 2 + grow]; g.beginPath(); for (const [x, z] of [[-a + cut, -b], [a - cut, -b], [a, -b + cut], [a, b - cut], [a - cut, b], [-a + cut, b], [-a, b - cut], [-a, -b + cut]]) g.lineTo(f.x + x, f.z + z); g.closePath(); };
  const doors = [[-7.1, 0, 0.5, 4], [7.1, 0, 0.5, 4], [-11.9, 0, 0.5, 4], [11.9, 0, 0.5, 4], [0, -6.1, 4, 0.5], [0, 6.1, 4, 0.5], [0, -10.4, 4, 0.5], [0, 10.4, 4, 0.5], [-17.5, -6.1, 4, 0.5], [17.5, 6.1, 4, 0.5], [-6.6, -15.5, 0.5, 4], [6.6, 15.5, 0.5, 4]];
  const guides = (g: G) => {
    for (const f of ways) { const across = f.w > f.d; for (const k of [-1.3, 1.3]) { g.beginPath(); g.moveTo(across ? f.x - f.w / 2 + 0.7 : f.x + k, across ? f.z + k : f.z - f.d / 2 + 0.7); g.lineTo(across ? f.x + f.w / 2 - 0.7 : f.x + k, across ? f.z + k : f.z + f.d / 2 - 0.7); g.stroke(); } }
  };
  const all = map.floors as Box[];
  floor(w, map, all, { base: 'tecnologica', over: 'griglia', baseTint: hive ? 0xa2b4ae : 0xb8bcc6, overTint: hive ? 0x6a8a80 : 0x868c9a, gain: [1.7, 1.4], wet: { rough: 0.16, tint: 0xc4d4ee, flat: 0.72, shine: 1.5 }, glow: 2.6 }, {
    paint: (g) => {
      for (const f of ways) { g.fillStyle = 'rgba(10,14,24,.42)'; g.fillRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d); }
      list.forEach((f, k) => {
        g.fillStyle = css([0x1c3a5c, 0x4a1c10, 0x142a64, 0x0e4030, 0x4a3810][k], hive ? 0.16 : 0.15);
        g.fillRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d);
        // Pannelli scambiati nel tempo: nessuno ha più lo stesso colore del vicino.
        const size = k === 2 ? 1.625 : 2;
        const [nx, nz] = [round(f.w / size), round(f.d / size)];
        for (let i = 0; i < nx * nz; i++) {
          const v = chance(i, k + 3);
          g.fillStyle = v < 0.26 ? 'rgba(4,8,18,.34)' : v > 0.86 ? 'rgba(206,224,255,.13)' : v > 0.8 ? css(LIGHT[k], 0.1) : 'rgba(0,0,0,0)';
          g.fillRect(f.x - f.w / 2 + ((i % nx) * f.w) / nx, f.z - f.d / 2 + (down(i / nx) * f.d) / nz, f.w / nx, f.d / nz);
        }
        g.strokeStyle = 'rgba(2,5,12,.85)';
        seams(g, f, size, 0.06);
        g.save(); g.translate(0.045, 0.045); g.strokeStyle = 'rgba(190,215,255,.17)'; seams(g, f, size, 0.02); g.restore();
        for (let i = 0; i <= nx * (nz + 1); i++) for (const [a, b] of [[0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]]) { g.fillStyle = 'rgba(2,5,12,.7)'; circle(g, f.x - f.w / 2 + ((i % (nx + 1)) * f.w) / nx + a, f.z - f.d / 2 + (down(i / (nx + 1)) * f.d) / nz + b, 0.035); }
        g.strokeStyle = css(LIGHT[k], 0.4);
        g.lineWidth = 0.34; chamfer(g, f, -0.62, 1.1); g.stroke();
      });
      // Sigle delle stanze, a vernice, e il nome della stanza verso cui si va.
      for (const [k, at] of [[1, 4.4], [2, 3.5], [3, 4.4], [4, 0.1]]) write(g, NAME[k], list[k].x, list[k].z + at, 1, css(LIGHT[k], 0.5));
      for (const [k, x, z, turn] of [[1, -5.4, 0, -PI / 2], [3, 5.4, 0, PI / 2], [2, 0, -4.9, 0], [4, 0, 4.9, 0]]) write(g, NAME[k], x, z, 0.62, css(LIGHT[k], 0.95), turn);
      for (const [x, z, a, b] of doors) {
        g.save();
        g.beginPath(); g.rect(x - a / 2, z - b / 2, a, b); g.clip();
        g.fillStyle = 'rgba(8,10,16,.92)'; g.fillRect(x - a / 2, z - b / 2, a, b);
        g.fillStyle = 'rgba(255,190,48,.9)';
        for (let i = -3; i < 14; i++) { const k = -2 + i * 0.36; g.beginPath(); if (a > b) { g.moveTo(x + k, z - b); g.lineTo(x + k + 0.18, z - b); g.lineTo(x + k + 0.7, z + b); g.lineTo(x + k + 0.52, z + b); } else { g.moveTo(x - a, z + k); g.lineTo(x - a, z + k + 0.18); g.lineTo(x + a, z + k + 0.7); g.lineTo(x + a, z + k + 0.52); } g.fill(); }
        g.restore();
      }
      // Sala: piazzola del tavolo, con le tacche di una bussola.
      g.fillStyle = 'rgba(6,12,26,.55)'; circle(g, table.x, table.z, 3.1);
      g.strokeStyle = css(LIGHT[0], 0.75); circle(g, table.x, table.z, 2.95, 0.1); circle(g, table.x, table.z, 2.2, 0.05);
      for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2; const r = i % 4 ? 2.78 : 2.62; g.lineWidth = i % 4 ? 0.03 : 0.07; g.beginPath(); g.moveTo(table.x + sin(a) * r, table.z + cos(a) * r); g.lineTo(table.x + sin(a) * 2.9, table.z + cos(a) * 2.9); g.stroke(); }
      // Reattore: fascia di pericolo e bruciature a raggiera.
      for (let i = 0; i < 36; i++) { g.strokeStyle = i % 2 ? 'rgba(255,180,44,.9)' : 'rgba(8,8,12,.95)'; g.lineWidth = 0.34; g.beginPath(); g.arc(core.x, core.z, 2.25, (i / 36) * PI * 2, ((i + 1.02) / 36) * PI * 2); g.stroke(); }
      for (let i = 0; i < 26; i++) { const a = chance(i, 31) * PI * 2; soft(g, `rgba(4,2,4,${0.25 + chance(i, 32) * 0.35})`, 0.16, () => { g.lineWidth = 0.1 + chance(i, 33) * 0.3; g.beginPath(); g.moveTo(core.x + sin(a) * 2, core.z + cos(a) * 2); g.lineTo(core.x + sin(a + 0.1) * (2.6 + chance(i, 34) * 2), core.z + cos(a + 0.1) * (2.6 + chance(i, 34) * 2)); g.stroke(); }); }
      // Stiva: corsie dei carichi numerate.
      for (const [i, x] of [-3.6, 0, 3.6].entries()) { g.strokeStyle = 'rgba(255,206,90,.7)'; g.lineWidth = 0.1; g.setLineDash([0.5, 0.26]); g.strokeRect(hold.x + x - 1.5, hold.z - 3.4, 3, 2.7); g.setLineDash([]); write(g, `0${i + 1}`, hold.x + x, hold.z - 2, 1.1, 'rgba(255,206,90,.45)'); }
      // Consumo: graffi, strisciate e macchie d'olio dove passano tutti.
      for (let i = 0; i < 190; i++) {
        const f = all[i % all.length];
        const [x, z, a] = [f.x + (chance(i, 41) - 0.5) * f.w * 0.94, f.z + (chance(i, 42) - 0.5) * f.d * 0.94, chance(i, 43) * PI * 2];
        g.strokeStyle = i % 3 ? `rgba(214,226,248,${0.08 + chance(i, 44) * 0.16})` : 'rgba(2,4,10,.4)';
        g.lineWidth = 0.012 + chance(i, 45) * 0.02;
        g.beginPath(); g.moveTo(x, z); g.quadraticCurveTo(x + sin(a) * 0.4, z + cos(a) * 0.4 + 0.08, x + sin(a) * (0.5 + chance(i, 46)), z + cos(a) * (0.5 + chance(i, 46))); g.stroke();
        if (i % 6 === 0) soft(g, `rgba(2,4,10,${0.2 + chance(i, 47) * 0.3})`, 0.3, () => { g.beginPath(); g.ellipse(x, z, 0.3 + chance(i, 48) * 0.7, 0.2 + chance(i, 49) * 0.3, a, 0, PI * 2); g.fill(); });
      }
      // Portelli dei nemici.
      for (const e of map.entries) { g.fillStyle = 'rgba(8,8,14,.96)'; circle(g, e.x, e.z, 1.06); g.fillStyle = '#0a0406'; circle(g, e.x, e.z, 0.86); }
    },
    over: (g) => {
      for (const f of ways) { const across = f.w > f.d; for (const k of [-1.66, 1.66]) g.fillRect(across ? f.x - f.w / 2 : f.x + k - 0.34, across ? f.z + k - 0.34 : f.z - f.d / 2, across ? f.w : 0.68, across ? 0.68 : f.d); g.fillRect(f.x - (across ? f.w / 2 : 0.5), f.z - (across ? 0.5 : f.d / 2), across ? f.w : 1, across ? 1 : f.d); }
      g.lineWidth = 0.75;
      for (const f of list) { chamfer(g, f, -0.38, 1.2); g.stroke(); }
      circle(g, core.x, core.z, 2.1);
      circle(g, table.x, table.z, 2.15);
      for (const b of map.walls) if (b.look === 'planter') g.fillRect(b.x - b.w / 2 - 0.4, b.z - b.d / 2 - 0.4, b.w + 0.8, b.d + 0.8);
    },
    wet: (g) => {
      // Lucido di cera: specchia di più in sala e in plancia, poco dove si lavora.
      list.forEach((f, k) => { g.globalAlpha = [0.62, 0.34, 0.74, 0.42, 0.3][k]; chamfer(g, f, -0.9, 1.2); g.fill(); });
      g.globalAlpha = 1;
      for (let i = 0; i < 46; i++) { const f = list[i % 5]; soft(g, `rgba(0,0,255,${0.14 + chance(i, 51) * 0.22})`, 0.7, () => circle(g, f.x + (chance(i, 52) - 0.5) * f.w * 0.8, f.z + (chance(i, 53) - 0.5) * f.d * 0.8, 0.5 + chance(i, 54) * 1.3)); }
    },
    glow: (g) => {
      list.forEach((f, k) => { for (const [line, a] of [[0.2, 0.22], [0.05, 0.95]]) { g.strokeStyle = css(LIGHT[k], a); g.lineWidth = line; chamfer(g, f, -0.8, 1.25); g.stroke(); } });
      for (const [line, a] of [[0.18, 0.2], [0.045, 0.85]]) { g.strokeStyle = css(LIGHT[0], a); g.lineWidth = line; g.setLineDash([0.9, 0.3]); guides(g); }
      g.setLineDash([]);
      for (const [line, a] of [[0.22, 0.25], [0.06, 0.95]]) { g.strokeStyle = css(LIGHT[0], a); circle(g, table.x, table.z, 2.5, line); }
      // Il calore del nucleo trapela dalle giunture.
      const heat = g.createRadialGradient(core.x, core.z, 1.2, core.x, core.z, 4.6);
      heat.addColorStop(0, css(LIGHT[1], 0.75)); heat.addColorStop(1, css(LIGHT[1], 0));
      g.fillStyle = heat;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; g.beginPath(); g.moveTo(core.x + sin(a) * 1.3, core.z + cos(a) * 1.3); g.lineTo(core.x + sin(a - 0.018) * 4.4, core.z + cos(a - 0.018) * 4.4); g.lineTo(core.x + sin(a + 0.018) * 4.4, core.z + cos(a + 0.018) * 4.4); g.fill(); }
      for (const e of map.entries) {
        g.fillStyle = css(RED, 0.5); circle(g, e.x, e.z, 0.72);
        g.strokeStyle = css(RED, 0.95); circle(g, e.x, e.z, 0.99, 0.05);
      }
    },
    dark: (g) => { g.lineWidth = 0.7; for (const f of list) { trace(g, f, -0.1); g.stroke(); } },
  });
  // Diaframmi dei portelli: lame d'acciaio sopra la luce rossa, in un anello imbullonato.
  const blade = plate([[0.08, 0], [0.3, 0.34], [0.86, 0.3], [0.9, -0.12], [0.5, -0.16]], 0.014, 0.004).rotateX(-PI / 2);
  const bolt = cyl(0.035, 0.04, 0.03, 6);
  const at = map.entries;
  w.scatter(blade, 'acciaio', at.length * 6, (i) => { const e = at[down(i / 6)]; return { at: [e.x, 0.012, e.z], turn: (i % 6) * (PI / 3), size: 0.98, tint: STEEL }; }, { shadow: false });
  w.scatter(lathe([[0.9, 0], [0.91, 0.022], [1.05, 0.022], [1.07, 0]], 30), 'acciaio', at.length, (i) => ({ at: [at[i].x, 0, at[i].z], size: 1, tint: STEEL }), { shadow: false });
  w.scatter(bolt, 'acciaio', at.length * 8, (i) => { const e = at[down(i / 8)]; const a = (i % 8) * (PI / 4) + 0.2; return { at: [e.x + sin(a) * 0.98, 0.025, e.z + cos(a) * 0.98], size: 0.8, tint: STEEL }; }, { shadow: false });
  for (const e of at) w.lamp({ x: e.x, z: e.z, y: 0.1, color: RED, power: 0.8, reach: 2.4 });
  list.forEach((f, k) => { for (const s of [-1, 1]) { w.lamp({ x: f.x, z: f.z + s * (f.d / 2 - 0.8), y: 0.12, color: LIGHT[k], power: 0.6, reach: 2.6, span: [f.w / 2 - 1.4, 0] }); w.lamp({ x: f.x + s * (f.w / 2 - 0.8), z: f.z, y: 0.12, color: LIGHT[k], power: 0.6, reach: 2.6, span: [0, f.d / 2 - 1.4] }); } });

  // --- Muri ---
  const turnOf = { n: 0, w: PI / 2, e: -PI / 2, s: PI };
  const lightOf = (x: number, z: number) => LIGHT[roomOf(x, z)];
  /** Porte che si aprono e si chiudono da sole: le due ante, e quando. */
  const leafs: { a: THREE.Object3D; b: THREE.Object3D; off: number }[] = [];
  const octagon = (a: number, b: number, c: number, y: number): [number, number][] => [[-a + c, y - b], [a - c, y - b], [a, y - b + c], [a, y + b - c], [a - c, y + b], [-a + c, y + b], [-a, y + b - c], [-a, y - b + c]];
  const shells = new Map<string, THREE.BufferGeometry>();
  /** Il telaio di una finestra: un pezzo solo, con il foro a otto lati. */
  const shell = (s: number, low: number, high: number) => {
    const key = `${s.toFixed(2)}${low}${high}`;
    if (!shells.has(key)) { const [a, b] = [s / 2 - 0.14, (high - low) / 2 - 0.12]; shells.set(key, plate([[-s / 2, low], [s / 2, low], [s / 2, high], [-s / 2, high]], 0.22, 0.03, [octagon(a, b, 0.24, (low + high) / 2)])); }
    return shells.get(key)!;
  };
  type Kind = 'finestra' | 'schermo' | 'ventola' | 'porta' | 'tubi';
  const module = (kind: Kind, s: number, color: number, k: number, high = TALL) => {
    const v = (q: number) => chance(k, q + 60);
    // Zoccolo, pannello basso con la sua cassetta, riga di luce, trave in alto: sono uguali per tutti.
    w.box('metallo', [s, 0.3, 0.42], [0, 0.15, 0.02], { tint: DARK });
    w.box('energia', [s - 0.16, 0.03, 0.03], [0, 0.2, 0.235], { tint: color, glow: 1.9, bevel: 0 });
    w.box('tecnologica', [s - 0.04, 0.82, 0.24], [0, 0.71, 0], { tint: COAT });
    w.add(plate(octagon(s / 2 - 0.24, 0.27, 0.1, 0.7), 0.07, 0.02), 'lamiera', { at: [0, 0, 0.14], tint: v(1) > 0.5 ? STEEL : 0x6a7a94 });
    for (const [x, y] of [[-1, 0.5], [1, 0.5], [-1, 0.9], [1, 0.9]]) w.add(bolt, 'acciaio', { at: [x * (s / 2 - 0.38), y, 0.185], tilt: [PI / 2, 0, 0], tiny: true });
    if (v(2) > 0.55) for (let i = 0; i < 4; i++) w.box('gomma', [s * 0.36, 0.03, 0.02], [0, 0.58 + i * 0.075, 0.182], { tiny: true });
    else if (v(2) > 0.25) w.box('verniciato', [0.34, 0.2, 0.05], [s * 0.1, 0.7, 0.19], { tint: v(3) > 0.5 ? 0xc8342a : 0xd89a2a });
    w.box('energia', [s - 0.1, 0.045, 0.05], [0, 1.16, 0.13], { tint: color, glow: 2.6, bevel: 0 });
    w.box('verniciato', [0.2, high, 0.4], [-s / 2, high / 2, 0.03], { tint: DARK, bevel: 0.05 });
    w.box('acciaio', [0.07, high - 1.5, 0.05], [-s / 2, high / 2 + 0.3, 0.25], { tint: STEEL });
    if (high < 2.4) { w.box('tecnologica', [s + 0.02, 0.24, 0.46], [0, high, 0], { tint: COAT, bevel: 0.06 }); w.box('tecnologica', [s - 0.1, high - 1.3, 0.14], [0, high / 2 + 0.6, 0], { tint: DARK }); return; }
    w.box('tecnologica', [s + 0.02, 0.44, 0.5], [0, high - 0.1, 0], { tint: COAT, bevel: 0.08 });
    w.box('energia', [s * 0.62, 0.05, 0.1], [0, high - 0.35, 0.16], { tint: 0xe4f2ff, glow: 2.1, bevel: 0 });
    for (const [q, r] of [[0.16, 0.055], [0, 0.075], [-0.17, 0.045]]) w.add(rod([-s / 2, high + 0.17, q], [s / 2, high + 0.17, q], r, r, 7), q ? 'acciaio' : 'verniciato', { tint: q ? STEEL : 0x8a2c26 });
    const [low, top] = [1.2, high - 0.3];
    const mid = (low + top) / 2;
    if (kind === 'finestra') {
      w.add(shell(s, low, top), 'verniciato', { tint: COAT });
      w.add(shell(s - 0.16, low + 0.06, top - 0.06), 'gomma', { at: [0, 0, 0.02], size: [0.97, 1, 1.06] });
      signs.put('vetro', { at: [0, mid, 0], w: s - 0.3, h: top - low - 0.26, power: 0.2, flicker: 9, tint: 0xa8d0ff });
    } else if (kind === 'schermo') {
      w.add(plate(octagon(s / 2 - 0.02, (top - low) / 2, 0.2, mid), 0.24, 0.04), 'tecnologica', { tint: COAT });
      w.box('gomma', [s - 0.3, 1.08, 0.06], [0, mid + 0.08, 0.13]);
      signs.put(['mappa', 'onda', 'mappa', 'allarme'][down(v(5) * 4)], { at: [0, mid + 0.08, 0.17], w: s - 0.4, h: 0.96, power: 1.5, flicker: 2, tint: color });
      for (let i = 0; i < 7; i++) w.box('energia', [0.07, 0.04, 0.03], [(i - 3) * 0.13, mid - 0.62, 0.14], { tint: [0xff5a3a, 0x6affb0, 0x6ac8ff, 0xffd05a][down(chance(i, k) * 4)], glow: 2.2, tiny: true });
      w.lamp({ x: 0, z: 0.7, y: mid, color, power: 0.7, reach: 2.6 });
    } else if (kind === 'ventola') {
      const r = min(s, top - low) / 2 - 0.14;
      w.add(plate([[-s / 2, low], [s / 2, low], [s / 2, top], [-s / 2, top]], 0.24, 0.03, [Array.from({ length: 20 }, (_, i) => [sin((i / 20) * PI * 2) * r, mid + cos((i / 20) * PI * 2) * r] as [number, number])]), 'tecnologica', { tint: COAT });
      w.add(cyl(r, r, 0.04, 24), 'gomma', { at: [0, mid, -0.14], tilt: [PI / 2, 0, 0] });
      w.add(ring(r, 0.05, 28, 7), 'acciaio', { at: [0, mid, 0.12], tint: STEEL });
      w.add(ring(r * 0.86, 0.02, 28, 5), 'energia', { at: [0, mid, -0.1], tint: color, glow: 2.4 });
      fans.add([0, mid, 0], r * 0.9, { tilt: [PI / 2, 0, 0], speed: 2.5 + v(7) * 3 });
      for (const a of [0, PI / 2]) w.add(rod([sin(a) * r, mid + cos(a) * r, 0.14], [-sin(a) * r, mid - cos(a) * r, 0.14], 0.016, 0.016, 5), 'acciaio', { tint: STEEL });
    } else if (kind === 'porta') {
      // Una porta chiusa: dietro, una camera di luce che si vede quando le ante si scostano.
      w.add(plate([[-s / 2, low], [s / 2, low], [s / 2, top], [-s / 2, top]], 0.24, 0.03, [[[-0.62, low - 0.01], [0.62, low - 0.01], [0.62, top - 0.4], [0.34, top - 0.14], [-0.34, top - 0.14], [-0.62, top - 0.4]]]), 'tecnologica', { tint: COAT });
      w.box('energia', [1.3, 2.9, 0.04], [0, 1.5, -0.2], { tint: color, glow: 1.1 });
      const leaf = (side: number) => w.part((p) => {
        p.add(plate([[0, 0.3], [side * 0.66, 0.3], [side * 0.66, top - 0.1], [side * 0.3, top - 0.1], [0, top - 0.1]], 0.08, 0.015), 'acciaio', { at: [0, 0, 0.2], tint: STEEL });
        for (const y of [0.7, 1.3, 1.9, 2.4]) p.box('lamiera', [0.5, 0.3, 0.04], [side * 0.34, y, 0.25], { tint: 0x5a6a86 });
        p.box('energia', [0.025, top - 0.7, 0.03], [side * 0.03, top / 2 + 0.1, 0.25], { tint: RED, glow: 2 });
      }, { shadow: false });
      leafs.push({ a: leaf(-1), b: leaf(1), off: k * 3.7 });
    } else {
      w.box('tecnologica', [s, top - low, 0.14], [0, mid, -0.06], { tint: DARK });
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * (s / 5.6);
        const r = 0.05 + v(i + 8) * 0.05;
        w.add(rod([x, low, 0.08], [x, top, 0.08], r, r, 9), (['acciaio', 'lamiera', 'verniciato'] as const)[(i + k) % 3], { tint: [STEEL, 0x7a8698, 0xa83a2c][(i + k) % 3] });
        const y = low + 0.3 + v(i + 15) * 0.9;
        w.add(cyl(r * 1.5, r * 1.5, 0.1, 10), 'acciaio', { at: [x, y, 0.08], tint: DARK });
        if (i % 2) { w.add(ring(0.09, 0.018, 14, 5), 'verniciato', { at: [x, y + 0.24, 0.08 + r + 0.07], tint: 0xd8402c }); w.add(rod([x, y + 0.24, 0.08], [x, y + 0.24, 0.1 + r + 0.05], 0.018), 'acciaio', { tiny: true }); }
      }
      w.box('energia', [0.1, 0.5, 0.04], [0, mid, 0.17], { tint: color, glow: 2 });
    }
  };
  /** Che cosa c'è su ogni muro di fondo, stanza per stanza; nei corridoi si vede fuori. */
  const KINDS: Kind[][] = [['schermo', 'finestra', 'finestra', 'finestra', 'finestra', 'schermo'], ['tubi', 'ventola', 'ventola', 'tubi'], [], ['finestra', 'finestra', 'porta', 'finestra', 'finestra', 'finestra'], ['tubi', 'ventola', 'tubi']];
  const counts = [0, 0, 0, 0, 0];
  let serial = 0;
  for (const e of outline(all)) {
    const k = roomOf(e.x, e.z);
    const color = lightOf(e.x, e.z);
    const passage = !within(list[k], e, 0.6);
    if (e.side === 'n') {
      const bridge = k === 2 && !passage;
      const back = k === 4 && !passage;
      const high = back ? 1.7 : bridge ? 4.3 : TALL;
      const n = round(e.long / (bridge ? 2.7 : 1.9));
      const s = e.long / n;
      for (let i = 0; i < n; i++) {
        const p = { x: e.x - e.long / 2 + (i + 0.5) * s, z: e.z };
        const kind = bridge ? 'finestra' : passage ? (i % 3 === 1 && n > 4 ? 'tubi' : 'finestra') : KINDS[k][counts[k]++ % KINDS[k].length];
        const make = () => w.within({ at: [p.x, 0, p.z] }, () => module(kind, s, color, serial++, high));
        // Solo questi possono stare fra la telecamera e chi combatte.
        if ((k === 0 || k === 1 || k === 4) && !passage) w.hide(p, s / 2, high, make);
        else make();
      }
      w.within({ at: [e.x + e.long / 2, 0, e.z] }, () => w.box('verniciato', [0.2, high, 0.4], [0, high / 2, 0.03], { tint: DARK, bevel: 0.05 }));
      w.lamp({ x: e.x, z: e.z + 1, y: 2.9, color: 0xcfe4ff, power: 0.9, reach: 3.6, span: [e.long / 2 - 0.5, 0] });
      continue;
    }
    const tall = e.side === 's' ? 0.44 : 1.12;
    w.within({ at: [e.x, 0, e.z], turn: turnOf[e.side] }, () => {
      const n = max(1, round(e.long / 2));
      const s = e.long / n;
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * s - e.long / 2;
        w.box('tecnologica', [s - 0.03, tall - 0.1, 0.28], [x, tall / 2, 0], { tint: i % 2 ? COAT : 0x6e7e98, bevel: 0.03 });
        w.box('lamiera', [s + 0.01, 0.1, 0.4], [x, tall, 0], { tint: STEEL, bevel: 0.03 });
        w.box('verniciato', [0.14, tall + 0.04, 0.44], [x - s / 2, tall / 2, 0], { tint: DARK });
        if (e.side !== 's') {
          w.add(plate(octagon(s / 2 - 0.26, 0.26, 0.1, 0.55), 0.05, 0.015), 'lamiera', { at: [x, 0, 0.16], tint: chance(i, e.x) > 0.5 ? STEEL : 0x64748e });
          if (chance(i, e.z + 3) > 0.6) for (let q = 0; q < 4; q++) w.box('gomma', [s * 0.4, 0.03, 0.02], [x, 0.44 + q * 0.07, 0.19], { tiny: true });
        } else {
          // Visti da fuori, dove li guarda la telecamera: tubi, griglie e luci di posizione.
          w.box('gomma', [s * 0.5, 0.14, 0.03], [x, 0.24, -0.145], { tint: 0x0c1018 });
          for (let q = 0; q < 3; q++) w.box('acciaio', [s * 0.48, 0.016, 0.03], [x, 0.2 + q * 0.04, -0.155], { tint: STEEL, tiny: true });
        }
      }
      w.box('energia', [e.long - 0.2, 0.03, 0.05], [0, tall + 0.045, 0.1], { tint: color, glow: 2.5, bevel: 0 });
      if (e.side !== 's') for (const [y, r, q] of [[tall + 0.14, 0.05, -0.08], [tall + 0.1, 0.035, -0.18]]) w.add(rod([-e.long / 2, y, q], [e.long / 2, y, q], r, r, 7), 'acciaio', { tint: STEEL });
      // Fianco della stanza, sotto il pavimento.
      w.box('tecnologica', [e.long + 0.2, 0.42, 0.5], [0, -0.24, -0.06], { tint: COAT, bevel: 0.06 });
      w.box('energia', [e.long - 0.6, 0.05, 0.03], [0, -0.52, -0.2], { tint: color, glow: 1.9, bevel: 0 });
      w.box('verniciato', [e.long, 0.5, 0.3], [0, -0.78, 0.04], { tint: DARK });
      for (const q of [0, 1]) w.add(rod([-e.long / 2, -0.66 - q * 0.22, -0.2], [e.long / 2, -0.66 - q * 0.22, -0.2], 0.07, 0.07, 7), q ? 'lamiera' : 'acciaio', { tint: q ? 0x8a3a2c : STEEL });
      w.lamp({ x: 0, z: 0.5, y: 0.5, color, power: 0.6, reach: 2.6, span: e.side === 's' ? [e.long / 2, 0] : [0, e.long / 2] });
    });
  }

  // --- Portali delle porte: un arco d'un pezzo, le ante rientrate, il nome acceso ---
  const arch = plate([[-2.76, 0], [-2.86, 2.8], [-2.2, 3.72], [2.2, 3.72], [2.86, 2.8], [2.76, 0], [2.06, 0], [2.06, 2.34], [1.56, 2.96], [-1.56, 2.96], [-2.06, 2.34], [-2.06, 0]], 0.62, 0.06);
  const lit = (color: number) => {
    for (const s of [-1, 1]) {
      w.box('energia', [0.03, 2.2, 0.08], [s * 2.05, 1.16, 0], { tint: color, glow: 2.8, bevel: 0 });
      w.add(slab(0.03, 0.78, 0.08, 0), 'energia', { at: [s * 1.8, 2.63, 0], tilt: [0, 0, s * 0.68], tint: color, glow: 2.8 });
      w.box('acciaio', [0.34, 2.3, 0.14], [s * 1.98, 1.18, 0], { tint: STEEL });
      for (const y of [0.5, 1.2, 1.9]) for (const q of [-1, 1]) w.box('lamiera', [0.36, 0.4, 0.06], [s * 2.44, y, q * 0.33], { tint: 0x64748e });
      for (const q of [-1, 1]) w.box('energia', [0.1, 0.22, 0.03], [s * 2.42, 1.56, q * 0.37], { tint: RED, glow: 2 });
    }
    w.box('energia', [2.9, 0.03, 0.08], [0, 2.95, 0], { tint: color, glow: 2.8, bevel: 0 });
  };
  const gateway = (x: number, z: number, turn: number, k: number, label: boolean) => w.prop({ x, z, turn }, 2.5, 3.7, () => {
    w.add(arch, 'tecnologica', { tint: COAT });
    lit(LIGHT[k]);
    if (label) { w.box('gomma', [2.9, 0.5, 0.08], [0, 3.32, 0.32]); signs.put(`nome${k}`, { at: [0, 3.32, 0.37], w: 2.7, h: 0.42, power: 2.4, tint: LIGHT[k], flicker: 1 }); }
    for (const s of [-1, 1]) { w.add(dome(0.11, 0, PI / 2, 14, 6), 'energia', { at: [s * 2.36, 3.52, 0], tint: RED, glow: 1.6 }); w.add(cyl(0.14, 0.16, 0.06, 14), 'metallo', { at: [s * 2.36, 3.5, 0] }); signs.put('faro', { at: [s * 2.36, 3.6, 0.1], w: 1.5, h: 1.5, tint: RED, power: 1.5, flicker: s > 0 ? 7 : 8, turn: -turn }); }
    w.lamp({ x: 0, z: 0, y: 2.6, color: LIGHT[k], power: 1, reach: 3.4 });
  });
  for (const [x, z, turn, k, label] of [[0, -6.24, 0, 2, 1], [-17.5, -6.24, 0, 2, 1], [-7.24, 0, PI / 2, 1, 0], [7.24, 0, PI / 2, 3, 0], [-11.76, 0, PI / 2, 1, 0], [11.76, 0, PI / 2, 3, 0]]) gateway(x, z, turn, k, !!label);
  // Verso la telecamera restano solo due pilastrini bassi, per non nascondere chi combatte.
  for (const [x, z, k] of [[0, 6.22, 4], [0, 10.28, 0], [0, -10.28, 0], [17.5, 6.22, 4]]) for (const s of [-1, 1]) w.within({ at: [x + s * 2.2, 0, z] }, () => {
    w.box('tecnologica', [0.42, 0.96, 0.6], [0, 0.48, 0], { tint: COAT, bevel: 0.06 });
    w.box('lamiera', [0.5, 0.08, 0.68], [0, 0.98, 0], { tint: STEEL });
    w.box('energia', [0.03, 0.7, 0.3], [-s * 0.22, 0.5, 0], { tint: LIGHT[k], glow: 2.6, bevel: 0 });
    w.add(dome(0.1, 0, PI / 2, 12, 6), 'energia', { at: [0, 1.02, 0], tint: RED, glow: 1.8 });
    w.lamp({ x: 0, z: 0, y: 0.5, color: LIGHT[k], power: 0.7, reach: 1.8 });
  });

  // --- Costoloni agli angoli di fondo: la volta della stazione, che si perde nel buio ---
  for (const [k, f] of list.entries()) if (k !== 4) for (const s of [-1, 1]) {
    const [x, z] = [f.x + s * (f.w / 2 + 0.34), f.z - f.d / 2 - 0.3];
    w.hide({ x, z }, 0.5, 6, () => w.within({ at: [x, 0, z] }, () => {
      const P: P3[] = [[0, -1, 0], [s * 0.1, 1.6, -0.05], [0, 3.6, 0.05], [-s * 0.62, 5.1, 0.5], [-s * 1.7, 6.1, 1.2]];
      w.add(taper(P, (t) => 0.3 * (1 - t) ** 0.6 + 0.05, 8, 24), 'metallo', { tint: COAT, rough: 0.8 });
      w.add(taper(P.map(([a, b, c]) => [a - s * 0.2, b, c + 0.2] as P3), (t) => 0.045 * (1 - t) + 0.012, 6, 24), 'energia', { tint: LIGHT[k], glow: 2.2 });
      for (const [y, r] of [[0.5, 0.42], [1.9, 0.38], [3.1, 0.34]]) w.add(cyl(r, r * 1.04, 0.16, 12), 'acciaio', { at: [s * 0.06, y, 0], tint: STEEL });
    }));
  }

  // --- Sala: il tavolo con l'ologramma ---
  const holo = (geometry: THREE.BufferGeometry, kind: 'campo' | 'fascio' | 'nucleo', x: number, y: number, z: number, look: Parameters<typeof energy>[3], spin = 0) => {
    const m = energy(shared, geometry, kind, look);
    m.position.set(x, y, z);
    w.root.add(m);
    if (spin) w.moving.push((t) => { m.rotation.y = t * spin; });
    return m;
  };
  w.prop(table, table.r, table.h, () => {
    const r = table.r;
    w.add(lathe([[r * 0.98, 0], [r, 0.07], [r * 0.82, 0.14], [r * 0.62, 0.34], [r * 0.64, 0.5], [r * 0.9, 0.7], [r, 0.78], [r, 0.87], [r * 0.94, 0.9], [r * 0.86, 0.9], [r * 0.84, 0.86], [0.001, 0.86]], 40), 'tecnologica', { tint: COAT });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; w.within({ turn: a }, () => { w.add(plate([[-0.14, 0], [0.14, 0], [0.24, 0.66], [-0.24, 0.66]], 0.14, 0.03), 'acciaio', { at: [0, 0.06, r * 0.86], tilt: [-0.12, 0, 0], tint: STEEL }); w.box('energia', [0.05, 0.42, 0.03], [0, 0.38, r * 0.965], { tint: LIGHT[0], glow: 2.8 }); w.box('gomma', [0.42, 0.02, 0.22], [0, 0.9, r * 0.88], {}); for (const q of [-0.13, 0, 0.13]) w.box('energia', [0.08, 0.02, 0.1], [q, 0.915, r * 0.88], { tint: [0x7affc4, LIGHT[0], 0xffb45a][(i + round(q * 8) + 9) % 3], glow: 1.8, tiny: true }); }); }
    w.add(ring(r * 0.84, 0.025, 48, 6), 'energia', { at: [0, 0.89, 0], tilt: [PI / 2, 0, 0], tint: LIGHT[0], glow: 3.2 });
    w.add(cyl(r * 0.8, r * 0.8, 0.02, 40), 'vetro', { at: [0, 0.87, 0] });
    w.lamp({ x: 0, z: 0, y: 1.4, color: LIGHT[0], power: 2, reach: 4.6 });
  });
  holo(cyl(1.35, 0.5, 1.5, 32).translate(0, 0.75, 0), 'fascio', table.x, table.h, table.z, { a: LIGHT[0], b: 0xffffff, power: 0.5 });
  holo(new THREE.SphereGeometry(0.56, 32, 20), 'campo', table.x, 1.78, table.z, { a: LIGHT[0], b: 0xe4fbff, power: 0.95, grid: [14, 8] }, 0.25);
  holo(new THREE.SphereGeometry(0.4, 24, 16), 'nucleo', table.x, 1.78, table.z, { a: new THREE.Color(LIGHT[0]).multiplyScalar(0.28).getHex(), b: LIGHT[0], power: 0.5, grid: [5, 3] }, 0.25);
  for (const [r, tilt, speed] of [[0.84, 0.3, 0.5], [1.05, -0.22, -0.32]]) { const m = holo(new THREE.TorusGeometry(r, 0.012, 6, 64), 'campo', table.x, 1.78, table.z, { a: 0xbff0ff, b: 0xffffff, power: 1.3, grid: [40, 1] }); w.moving.push((t) => { m.rotation.set(PI / 2 + tilt, 0, t * speed); }); }

  // --- Reattore ---
  const coil = (p: Workshop, r: number, y: number, n: number) => { p.add(ring(r, 0.09, 40, 10), 'metallo', { at: [0, y, 0], tilt: [PI / 2, 0, 0], tint: 0x9a5a3a }); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; p.box('acciaio', [0.2, 0.26, 0.24], [sin(a) * r, y, cos(a) * r], { turn: a, tint: DARK }); p.box('energia', [0.1, 0.1, 0.03], [sin(a) * (r + 0.13), y, cos(a) * (r + 0.13)], { turn: a, tint: LIGHT[1], glow: 2.8 }); } };
  w.prop(core, core.r, core.h, () => {
    const [r, h] = [core.r, core.h];
    w.add(lathe([[r * 1.02, 0], [r * 1.04, 0.12], [r * 0.92, 0.22], [r * 0.94, 0.5], [r * 0.7, 0.62], [r * 0.56, 0.7], [0.001, 0.7]], 36), 'tecnologica', { tint: 0x8a7670 });
    w.add(lathe([[0.001, h - 0.5], [r * 0.56, h - 0.5], [r * 0.72, h - 0.4], [r * 0.9, h - 0.3], [r * 0.9, h - 0.08], [r * 0.6, h + 0.06], [0.001, h + 0.1]], 36), 'tecnologica', { tint: 0x8a7670 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      w.within({ turn: a }, () => {
        w.add(pipe([[0, 0.1, r * 1.0], [0, 0.8, r * 0.98], [0, 1.4, r * 1.02], [0, h - 0.25, r * 0.86]], 0.085, 9), 'metallo', { tint: DARK });
        w.box('energia', [0.07, 0.5, 0.03], [0, 1.2, r * 1.1], { tint: LIGHT[1], glow: 3 });
        w.add(rod([0.3, 0.2, r * 0.98], [0.3, h - 0.3, r * 0.82], 0.03, 0.03, 6), 'acciaio', { tint: STEEL });
      });
    }
    const spin = w.part((p) => coil(p, r * 0.84, 0, 6));
    const spin2 = w.part((p) => coil(p, r * 0.84, 0, 9));
    w.moving.push((t) => { spin.position.y = 1.02 + sin(t * 1.6) * 0.12; spin.rotation.y = t * 0.8; spin2.position.y = 1.52 - sin(t * 1.6) * 0.12; spin2.rotation.y = -t * 0.6; });
    w.lamp({ x: 0, z: 0, y: 1.3, color: LIGHT[1], power: 3, reach: 6.4 });
  });
  holo(cyl(0.72, 0.72, core.h - 1.1, 28), 'nucleo', core.x, core.h / 2 + 0.06, core.z, { a: 0xd83a10, b: 0xffb060, power: 1.1, grid: [6, 4] });
  holo(cyl(1.42, 1.42, core.h - 0.75, 40).translate(0, 0, 0), 'campo', core.x, core.h / 2, core.z, { a: LIGHT[1], b: 0xffd0a0, power: 0.32, grid: [26, 5] });
  // Cavi grossi dal nucleo alle pareti, posati nel grigliato.
  for (const [x, z] of [[-22.9, -2.4], [-22.9, 3.2], [-19.4, 5.8], [-14.2, -5.8], [-20.6, -5.8]]) { const a = Math.atan2(x - core.x, z - core.z); for (const o of [-0.12, 0.12]) w.add(taper([[core.x + sin(a + o) * 1.5, 0.05, core.z + cos(a + o) * 1.5], [core.x + sin(a + o * 2) * 3, 0.035, core.z + cos(a + o * 2) * 3], [x + o, 0.035, z + o]], () => 0.05, 6, 14), 'gomma', { tint: o > 0 ? 0x2a1a18 : 0x17181b }); }
  // Generatori fuori bordo: tre torri di bobine con l'arco elettrico.
  for (const [x, z] of [[-26.7, 1.3], [-27.4, 5.8], [-31.4, 2.6]]) w.within({ at: [x, 0, z] }, () => {
    w.add(lathe([[1.7, HULL], [1.9, HULL + 0.6], [1.3, HULL + 1.6], [1.1, -2], [1.24, -1.6], [1.24, -1.2], [0.7, -0.9], [0.46, 2.4], [0.8, 2.6], [0.9, 3], [0.5, 3.5], [0.001, 3.6]], 26), 'tecnologica', { tint: COAT });
    for (let i = 0; i < 9; i++) w.add(ring(0.84 - i * 0.03, 0.085, 28, 8), i % 3 ? 'metallo' : 'energia', { at: [0, -0.7 + i * 0.36, 0], tilt: [PI / 2, 0, 0], tint: i % 3 ? 0xa8663a : LIGHT[1], glow: i % 3 ? 0 : 2 });
    w.lamp({ x: 0, z: 0, y: 2, color: LIGHT[1], power: 1.4, reach: 5 });
    signs.put('faro', { at: [0, 3.6, 0], w: 3.4, h: 3.4, tint: LIGHT[1], power: 1.5, flicker: 6 });
  });
  const arcs = [[-26.7, 1.3, -27.4, 5.8], [-31.4, 2.6, -26.7, 1.3]].map(([x, z, x2, z2], i) => holo(pipe(Array.from({ length: 10 }, (_, q) => { const t = q / 9; const j = q && q < 9 ? 1 : 0; return [x + (x2 - x) * t + (chance(q, i + 3) - 0.5) * 0.7 * j, 3.2 + sin(t * PI) * 0.7 + (chance(q, i + 7) - 0.5) * 0.7 * j, z + (z2 - z) * t] as P3; }), 0.035, 5, 30), 'nucleo', 0, 0, 0, { a: 0xffb878, b: 0xffffff, power: 3, grid: [1, 20] }));
  w.moving.push((t) => arcs.forEach((m, i) => { const k = (t * 0.9 + i * 0.5) % 1; m.visible = k < 0.34 && (t * 17) % 1 > 0.3; }));

  // --- Plancia: postazioni con gli schermi sospesi ---
  const consoles = map.walls.filter((b) => b.look === 'console');
  consoles.forEach((b, j) => {
    const long = max(b.w, b.d);
    const turn = b.w > b.d ? 0 : PI / 2;
    w.prop({ x: b.x, z: b.z, turn }, long / 2, 1.9, () => {
      const deep = min(b.w, b.d);
      w.add(plate([[-deep / 2, 0], [deep / 2, 0], [deep / 2 - 0.06, 0.52], [deep / 2, 0.74], [-deep / 2 + 0.2, b.h], [-deep / 2, b.h]], long, 0.04), 'tecnologica', { turn: -PI / 2, tint: COAT });
      w.box('metallo', [long + 0.04, 0.1, deep + 0.06], [0, 0.05, 0], { tint: DARK });
      for (const s of [-1, 1]) w.add(plate([[-deep / 2 - 0.05, 0], [deep / 2 + 0.05, 0], [deep / 2 + 0.05, 0.8], [-deep / 2 + 0.16, b.h + 0.07], [-deep / 2 - 0.05, b.h + 0.07]], 0.1, 0.025), 'verniciato', { at: [s * long / 2, 0, 0], turn: -PI / 2, tint: DARK });
      w.box('energia', [long - 0.2, 0.03, 0.03], [0, 0.56, deep / 2 - 0.02], { tint: LIGHT[2], glow: 2.8, bevel: 0 });
      // Il piano inclinato con i comandi, girato verso chi sta a sud.
      const n = round(long / 0.8);
      w.within({ at: [0, 0.91, 0.08], tilt: [0.34, 0, 0] }, () => {
        for (let i = 0; i < n; i++) {
          const x = ((i + 0.5) / n - 0.5) * (long - 0.2);
          w.box('gomma', [0.7, 0.03, 0.56], [x, 0, 0]);
          signs.put(['dati', 'onda', 'globo', 'mappa'][(i + j) % 4], { at: [x, 0.03, -0.06], tilt: [-PI / 2, 0, 0], w: 0.62, h: 0.38, power: 1.5, flicker: 2, tint: [0xffffff, 0xbfd8ff][i % 2] });
          for (let q = 0; q < 6; q++) w.box('energia', [0.07, 0.03, 0.05], [x + (q - 2.5) * 0.1, 0.02, 0.21], { tint: [0xff5a3a, 0x6affb0, 0x8ab8ff, 0xffd05a][down(chance(i * 6 + q, j) * 4)], glow: 2, tiny: true });
        }
      });
      for (let i = 0; i < max(1, n - 1); i++) { const x = ((i + 0.5) / max(1, n - 1) - 0.5) * (long - 0.3); signs.put(['globo', 'mappa', 'dati'][(i + j) % 3], { at: [x, 1.52, -deep / 2 + 0.1], tilt: [-0.1, 0, 0], w: 0.98, h: 0.72, power: 2.4, flicker: 3, tint: i % 2 ? 0xffffff : LIGHT[2] }); }
      w.lamp({ x: 0, z: 0.3, y: 1.3, color: LIGHT[2], power: 1.5, reach: 3.2 });
    });
  });
  // Coni di luce dalle travi.
  for (const [x, z, k] of [[-4.6, -5.3, 0], [4.6, -5.3, 0], [-20.8, -5.3, 1], [-4, -19.6, 2], [0, -19.6, 2], [4, -19.6, 2], [14.4, -5.3, 3], [20.6, -5.3, 3]]) holo(cyl(0.16, 1.15, 3, 20), 'fascio', x, 1.5, z, { a: 0xdcebff, b: LIGHT[k], power: 0.2 });

  // --- Serra: vasche con piante di un altro mondo, e dietro il vetro una giungla ---
  const LEAF = hive ? [0x7a4ab8, 0x4a8a7a, 0x9a5ac8] : [0x2f9a6a, 0x54b86a, 0x3a7ab0];
  const foliage: Parameters<typeof leaves>[1] = [];
  const palms: Parameters<typeof leaves>[1] = [];
  const blooms: Tuft[] = [];
  const bulb = (x: number, y: number, z: number, h: number, tint: number, seed: number) => {
    const lean = (chance(seed, 5) - 0.5) * 0.5;
    w.add(taper([[x, y, z], [x + lean * 0.3, y + h * 0.6, z], [x + lean, y + h, z + 0.06]], (t) => 0.035 * (1 - t * 0.6), 6, 10), 'verniciato', { tint: 0x3a7a5a });
    w.add(lathe([[0.001, 0], [0.07, 0.03], [0.1, 0.1], [0.06, 0.19], [0.001, 0.24]], 12), 'energia', { at: [x + lean, y + h - 0.03, z + 0.06], tint, glow: 2.3 });
  };
  map.walls.filter((b) => b.look === 'planter').forEach((b, j) => w.prop(b, max(b.w, b.d) / 2, 2.2, () => {
    const [a, c] = [b.w, b.d];
    w.box('tecnologica', [a, b.h - 0.16, c], [0, (b.h - 0.16) / 2, 0], { tint: 0xb8ccd0, bevel: 0.08 });
    w.box('lamiera', [a + 0.08, 0.1, c + 0.08], [0, b.h - 0.14, 0], { tint: STEEL, bevel: 0.03 });
    w.box('energia', [a + 0.02, 0.03, c + 0.02], [0, 0.34, 0], { tint: LIGHT[3], glow: 2, bevel: 0 });
    w.box('terreno', [a - 0.16, 0.08, c - 0.16], [0, b.h - 0.1, 0], { tint: 0x6a5240 });
    const n = round(max(a, c) / 0.42);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (max(a, c) - 0.3);
      const [x, z] = a > c ? [u, (chance(i, j) - 0.5) * (c - 0.5)] : [(chance(i, j) - 0.5) * (a - 0.5), u];
      const s = 0.3 + chance(i, j + 9) * 0.16;
      (i % 3 === 1 ? palms : foliage).push(...crown(w.spot(x, b.h + s * 0.55, z), [s * 1.1, s * 0.85, s * 1.1], 18, 0.2, LEAF, i + j * 9, w.slot));
      if (i % 2) bulb(x, b.h - 0.1, z, 0.75 + chance(i, j + 4) * 0.4, [0xff6ad0, 0x6affe0, 0xffd05a][(i + j) % 3], i + j * 7);
      blooms.push({ at: w.spot(x + 0.14, b.h - 0.06, z + 0.12), size: 0.3, tint: [0xff8ad8, 0x9affea, 0xffe08a][i % 3] });
    }
    // Lampada di coltura su due archetti.
    const long = max(a, c);
    w.within({ turn: a > c ? 0 : PI / 2 }, () => {
      for (const s of [-1, 1]) w.add(pipe([[s * (long / 2 - 0.12), b.h - 0.1, -0.5], [s * (long / 2 - 0.12), 1.7, -0.5], [s * (long / 2 - 0.2), 2.05, -0.2], [s * (long / 2 - 0.24), 2.08, 0]], 0.03, 7), 'acciaio', { tint: STEEL });
      w.box('lamiera', [long - 0.2, 0.07, 0.22], [0, 2.1, 0], { tint: STEEL });
      w.box('energia', [long - 0.34, 0.03, 0.13], [0, 2.05, 0], { tint: 0xf2b8ff, glow: 2.6 });
    });
    w.lamp({ x: 0, z: 0, y: 1.6, color: LIGHT[3], power: 1.5, reach: 3.4 });
  }));
  // La giungla dietro la parete: una veranda con il suo scheletro di vetro.
  const grove = { x: garden.x + 1.2, z: -9.1, w: 8.6, d: 5.4 };
  w.within({ at: [grove.x, 0, grove.z] }, () => {
    w.box('terreno', [grove.w, 0.5, grove.d], [0, -0.3, 0], { tint: 0x5a4838 });
    w.box('tecnologica', [grove.w + 0.5, 1, grove.d + 0.4], [0, -1, 0], { tint: COAT });
    for (let i = 0; i < 6; i++) {
      const x = (i / 5 - 0.5) * grove.w;
      w.add(pipe([[x, 3.3, 2.7], [x, 4.6, 1.6], [x, 5, 0], [x, 4, -2], [x, 0, -2.7]], 0.06, 7), 'acciaio', { tint: STEEL });
    }
    for (const [y, z] of [[4.6, 1.6], [5, 0], [4, -2], [2, -2.5]]) w.add(rod([-grove.w / 2, y, z], [grove.w / 2, y, z], 0.045, 0.045, 6), 'acciaio', { tint: STEEL });
    for (let i = 0; i < 12; i++) {
      const [x, z] = [(chance(i, 71) - 0.5) * (grove.w - 1.4), (chance(i, 72) - 0.5) * (grove.d - 1.6)];
      const h = 1.5 + chance(i, 73) * 1.7;
      const lean = (chance(i, 74) - 0.5) * 0.9;
      w.add(taper([[x, 0, z], [x + lean * 0.3, h * 0.5, z], [x + lean, h, z]], (t) => 0.13 * (1 - t) + 0.05, 7, 12), 'corteccia', { tint: hive ? 0x6a5a8a : 0x6a8a80 });
      const r = 0.6 + chance(i, 75) * 0.5;
      (i % 2 ? palms : foliage).push(...crown(w.spot(x + lean, h + 0.1, z), [r, r * 0.62, r], 34, i % 2 ? 0.5 : 0.36, LEAF, i + 40));
      if (i % 2) bulb(x + 0.3, 0, z + 0.5, 1.1 + chance(i, 76), [0xff6ad0, 0x6affe0][i % 4 > 1 ? 1 : 0], i + 60);
    }
    w.lamp({ x: 0, z: 0.5, y: 1.5, color: LIGHT[3], power: 1.8, reach: 5, span: [grove.w / 2, 0] });
  });

  // --- Stiva: contenitori sigillati ---
  const crate = (wide: number, h: number, deep: number, tint: number, color: number) => {
    w.box('ondulata', [wide - 0.1, h - 0.16, deep - 0.1], [0, h / 2, 0], { tint });
    for (const x of [-1, 1]) for (const z of [-1, 1]) w.box('metallo', [0.14, h, 0.14], [x * (wide / 2 - 0.07), h / 2, z * (deep / 2 - 0.07)], { tint: DARK });
    for (const y of [0.07, h - 0.07]) { for (const z of [-1, 1]) w.box('metallo', [wide, 0.13, 0.13], [0, y, z * (deep / 2 - 0.065)], { tint: DARK }); for (const x of [-1, 1]) w.box('metallo', [0.13, 0.13, deep], [x * (wide / 2 - 0.065), y, 0], { tint: DARK }); }
    w.box('lamiera', [wide - 0.2, 0.05, deep - 0.2], [0, h - 0.04, 0], { tint });
    w.box('gomma', [wide * 0.5, h * 0.34, 0.05], [0, h * 0.52, deep / 2 - 0.02]);
    w.box('energia', [0.05, h * 0.5, 0.03], [-wide / 2 + 0.24, h / 2, deep / 2], { tint: color, glow: 2.6 });
  };
  map.walls.filter((b) => b.look === 'crate').forEach((b, j) => w.prop(b, max(b.w, b.d) / 2, b.h, () => {
    crate(b.w, b.h * 0.66, b.d, [0xb87a2e, 0x4a6a9a, 0x9a4a34][j % 3], LIGHT[4]);
    signs.put('glifi', { at: [0, b.h * 0.345, b.d / 2 + 0.02], w: b.w * 0.44, h: 0.14, power: 1.6, tint: LIGHT[4] });
    w.within({ at: [b.w * (j % 2 ? 0.12 : -0.14), b.h * 0.66, 0], turn: 0.16 - j * 0.14 }, () => crate(b.w * 0.58, b.h * 0.34, b.d * 0.66, 0x7a8698, 0x6ac8ff));
    w.lamp({ x: 0, z: b.d / 2 + 0.3, y: 0.5, color: LIGHT[4], power: 0.8, reach: 2 });
  }));

  // --- Piccoli impianti lungo i muri ---
  for (const [x, z, turn] of [[-6.72, -4.6, PI / 2], [6.72, 4.4, -PI / 2], [-22.7, 3.4, PI / 2], [22.72, 4.2, -PI / 2], [-6.2, -17.9, PI / 2], [6.22, 13.4, -PI / 2], [-6.2, 12.4, PI / 2]]) w.within({ at: [x, 0, z], turn }, () => fuse(w, [0.6, 0.9, 0.24], DARK));
  for (const [a, b, c] of [[[-6.7, 1.3, -5.6], [-11.9, 1.3, -5.6], 0.9], [[6.7, 1.3, -5.6], [11.9, 1.3, -5.6], 0.9], [[-6.7, 0.2, 5.8], [-11.9, 0.6, 5.6], 1.4], [[6.7, 0.2, 5.8], [11.9, 0.6, 5.6], 1.4], [[6.6, 1.5, -12], [11.9, 1.6, -7], 1]] as [P3, P3, number][]) wires(w, a, b, 4, c, 0.03, a[0]);

  // --- Lo scafo: una città di lamiera fino all'orizzonte ---
  const PLATE = hive ? 0x5a7470 : 0x66748e;
  w.add(new THREE.PlaneGeometry(190, 118).rotateX(-PI / 2), 'tecnologica', { at: [0, HULL, -26], far: true, tint: PLATE });
  // Ogni stanza è la cima di un modulo con i suoi oblò.
  list.forEach((f, i) => { facades.add({ at: [f.x, HULL, f.z], w: f.w + 0.3, h: -HULL - 1, d: f.d + 0.3, style: 1, grid: [2.2, 1.6], lit: 0.3, wall: 0x4a566c, warm: i === 1 ? 0.9 : 0.25 }); w.box('tecnologica', [f.w + 1.6, 0.9, f.d + 1.6], [f.x, HULL + 0.45, f.z], { far: true, tint: COAT, bevel: 0.2 }); });
  for (const f of ways) { const across = f.w > f.d; const long = max(f.w, f.d); w.within({ at: [f.x, 0, f.z], turn: across ? 0 : PI / 2 }, () => { w.box('tecnologica', [long, 0.5, 3.4], [0, -1.25, 0], { tint: DARK, bevel: 0.1 }); for (const s of [-1, 1]) w.add(rod([-long / 2, -1.7, s * 0.8], [long / 2, -1.7, s * 0.8], 0.2, 0.2, 9), 'lamiera', { tint: COAT }); w.add(lathe([[0.5, HULL], [0.36, HULL + 1.2], [0.36, -2.2], [0.8, -1.5]], 12), 'metallo', { tint: DARK }); }); }
  const inRooms = (x: number, z: number, gap: number) => all.some((f) => abs(x - f.x) < f.w / 2 + gap && abs(z - f.z) < f.d / 2 + gap) || (abs(x - grove.x) < 5 + gap && abs(z - grove.z) < 3 + gap);
  // Blocchi, sfiati e cassoni sparsi: bassi vicino alle stanze, sempre più alti verso i fianchi.
  const lumps = Array.from({ length: 620 }, (_, i) => {
    const [x, z] = [(chance(i, 101) - 0.5) * 150, 26 - chance(i, 102) * 104];
    const s: P3 = [0.8 + chance(i, 103) ** 2 * 5, 0.3 + chance(i, 104) ** 3 * 2.4, 0.8 + chance(i, 105) ** 2 * 5];
    return inRooms(x, z, 1 + max(s[0], s[2]) / 2) ? null : { at: [x, HULL + s[1] / 2, z] as P3, size: s, tint: [0x76849c, 0x566278, 0x8a98b0, 0x3c4658][i % 4] };
  });
  w.scatter(slab(1, 1, 1, 0.05), 'tecnologica', lumps.length, (i) => lumps[i], { shadow: false });
  w.scatter(slab(1, 1, 1, 0), 'energia', 260, (i) => { const [x, z] = [(chance(i, 111) - 0.5) * 140, 22 - chance(i, 112) * 96]; const flat = i % 2; return inRooms(x, z, 2) ? null : { at: [x, HULL + 0.06, z], size: flat ? [1.5 + chance(i, 113) * 7, 0.08, 0.12] : [0.12, 0.08, 1.5 + chance(i, 113) * 7], tint: i % 7 ? LIGHT[0] : LIGHT[1] }; }, { glow: 1.6, shadow: false });
  // Trincee illuminate che corrono verso prua.
  for (const x of [-10.2, 10.2, -36, 36]) { w.box('gomma', [1.7, 0.05, 110], [x, HULL + 0.04, -26], { far: true, tint: 0x0a0e18 }); for (const s of [-1, 1]) w.box('energia', [0.16, 0.14, 108], [x + s * 0.92, HULL + 0.1, -26], { far: true, tint: LIGHT[0], glow: 1.7, bevel: 0 }); for (const s of [-1, 1]) w.box('tecnologica', [0.5, 0.5, 110], [x + s * 1.3, HULL + 0.25, -26], { far: true, tint: COAT }); }
  // Torri di comando ai lati: lasciano libero il centro, dove sorge il pianeta.
  const ports: { at: P3; size: P3; tint: number }[] = [];
  const spire = (x: number, z: number, h: number, wide: number, k: number) => {
    const c = k % 3 ? LIGHT[0] : LIGHT[2];
    const v = (q: number) => chance(k, q + 120);
    let y = HULL;
    let a = wide / 2;
    const long = 1 + v(1) * 0.9;
    for (let i = 0; i < 4; i++) {
      const tall = h * [0.44, 0.28, 0.19, 0.09][i];
      const top = a * [0.78, 0.86, 0.7, 0.9][i];
      // Quattro o sei lati, rastremati: fianchi di corazza, non facciate.
      w.add(cyl(top * 1.414, a * 1.414, tall, 4).rotateY(PI / 4).toNonIndexed(), 'tecnologica', { at: [x, y + tall / 2, z], size: [1, 1, long], far: true, tint: [0x8a94a6, 0x747e92, 0x9aa4b4][(i + k) % 3] });
      for (const s of [-1, 1]) w.box('lamiera', [a * 0.3, tall * 0.8, 0.5], [x + s * a * 0.5, y + tall * 0.44, z + (a + top) * 0.5 * long], { far: true, tint: DARK, bevel: 0.1 });
      const rows = max(1, down(tall / 1.5));
      for (let q = 0; q < rows; q++) for (let u = 0; u < 9; u++) if (chance(q * 9 + u, k + i * 7) > 0.5) {
        const f = (q + 0.6) / rows;
        const edge = a + (top - a) * f;
        ports.push({ at: [x + ((u - 4) / 4.6) * edge, y + tall * f, z + edge * long + 0.03], size: [edge * 0.14, 0.2, 0.12], tint: chance(u, q + k) > 0.3 ? 0xffe4b8 : c });
      }
      y += tall;
      a = top;
      w.box('tecnologica', [a * 2 + 0.7, 0.4, a * 2 * long + 0.7], [x, y, z], { far: true, tint: STEEL, bevel: 0.15 });
      w.box('energia', [a * 2 + 0.74, 0.09, a * 2 * long + 0.74], [x, y - 0.12, z], { far: true, tint: c, glow: 1.8, bevel: 0 });
      a *= [0.72, 0.74, 0.6, 1][i];
    }
    const tip = y + 4 + v(3) * 6;
    w.add(rod([x, y, z], [x, tip, z], 0.16, 0.03, 6), 'acciaio', { far: true });
    for (const s of [-1, 1]) w.add(plate([[0, 0], [wide * 0.9, 0], [wide * 0.2, h * 0.5], [0, h * 0.62]], 0.4, 0.06), 'tecnologica', { at: [x + s * wide * 0.4, HULL, z], turn: s > 0 ? 0 : PI, far: true, tint: COAT });
    signs.put('faro', { at: [x, tip, z + 0.2], w: 3.4, h: 3.4, tint: RED, power: 2.2, flicker: 6 });
  };
  ([[-34, -34, 15, 6], [-46, -48, 24, 8], [-28, -52, 13, 5], [-62, -36, 20, 8], [-52, -18, 13, 6], [30, -38, 13, 5.4], [43, -50, 23, 8], [58, -40, 19, 8], [26, -58, 11, 5], [50, -22, 14, 6], [70, -58, 26, 9], [-72, -60, 27, 10], [-9, -62, 7.4, 5], [11, -66, 8.4, 6]] as const).forEach(([x, z, h, wide], k) => spire(x, z, h, wide, k));
  w.scatter(slab(1, 1, 1, 0), 'energia', ports.length, (i) => ports[i], { glow: 1.7, shadow: false });
  // L'anello della stazione attraversa il cielo dietro le torri: si perde oltre i bordi.
  w.within({ at: [0, HULL - 6, -92], tilt: [0.1, 0, 0.05] }, () => {
    w.add(new THREE.TorusGeometry(74, 2.3, 10, 120, PI), 'tecnologica', { far: true, tint: 0x8494b0 });
    w.add(new THREE.TorusGeometry(74, 0.5, 6, 120, PI), 'metallo', { at: [0, 0, 2.6], far: true, tint: DARK });
    for (let i = 0; i < 74; i++) if (chance(i, 131) > 0.22) { const a = 0.03 + (i / 74) * 3.08; w.box('energia', [0.5, 1.5, 0.1], [cos(a) * 73.2, sin(a) * 73.2, 2.32], { tilt: [0, 0, a], far: true, tint: i % 6 ? 0xffdca0 : LIGHT[0], glow: 1.6, bevel: 0 }); }
    for (let i = 0; i < 15; i++) { const a = 0.1 + (i / 14) * 2.94; w.box('tecnologica', [5.6, 2.2, 5.4], [cos(a) * 74, sin(a) * 74, 0], { tilt: [0, 0, a], far: true, tint: COAT, bevel: 0.3 }); }
  });

  // --- Moli d'attracco, dove combattono i compagni ---
  map.asides.forEach((a, i) => w.within({ at: [a.x, a.y, a.z], turn: PI / 8 }, () => {
    const c = i % 2 ? LIGHT[2] : LIGHT[0];
    w.add(cyl(a.r * 1.08, a.r, 0.34, 8), 'tecnologica', { at: [0, -0.17, 0], tint: COAT });
    w.add(lathe([[a.r * 0.98, -0.34], [a.r * 0.5, -0.9], [0.42, -1.4], [0.42, HULL - a.y + 0.8], [1.1, HULL - a.y]], 8), 'metallo', { tint: DARK });
    for (const [r, k] of [[0.98, 0.05], [0.56, 0.035]]) w.add(new THREE.RingGeometry(a.r * r - k, a.r * r + k, 8).rotateX(-PI / 2).rotateY(PI / 8), 'energia', { at: [0, 0.012, 0], tint: c, glow: 2.4 });
    for (let k = 0; k < 8; k++) { const q = (k / 8) * PI * 2 + PI / 8; w.add(cyl(0.06, 0.09, 0.42, 8), 'acciaio', { at: [sin(q) * a.r * 1.02, 0.2, cos(q) * a.r * 1.02], tint: STEEL }); w.add(new THREE.SphereGeometry(0.06, 10, 8), 'energia', { at: [sin(q) * a.r * 1.02, 0.44, cos(q) * a.r * 1.02], tint: c, glow: 2.6 }); }
    w.lamp({ x: 0, z: 0, y: 1, color: c, power: 0.9, reach: a.r + 1 });
  }));
  // Campo di forza basso intorno ai moli: una sola superficie per tutti.
  const fences = map.asides.map((a) => new THREE.CylinderGeometry(a.r * 1.02, a.r * 1.02, 0.42, 8, 1, true).rotateY(PI / 8).translate(a.x, a.y + 0.24, a.z));
  w.root.add(energy(shared, merge(fences, ['position', 'normal', 'uv']), 'campo', { a: LIGHT[0], b: 0xffffff, power: 0.5, grid: [26, 1.5] }));

  // --- Spazio: pianeti, luna, flotta, navette fra le stanze ---
  w.root.add(
    planet(shared, { at: [-36, -25.5, -100], r: 33, a: hive ? 0x1c4a34 : 0x123a78, b: hive ? 0xa8c87a : 0xb8d4e8, rim: hive ? 0x7affb0 : 0x6ab4ff, light: [-0.2, 0.86, -0.36] }),
    planet(shared, { at: [58, 9.5, -100], r: 5.4, a: hive ? 0x5a3a7a : 0x9a6a4a, b: hive ? 0xc88ad8 : 0xe8c89a, rim: 0xffd8a8, light: [-0.7, 0.4, 0.5], bands: 5, ring: hive ? 0xb89ae0 : 0xe0c8a0 }),
    planet(shared, { at: [14, 13.5, -100], r: 1.5, a: 0x6a6e78, b: 0xc8ccd4, rim: 0xa8b4c8, light: [-0.8, 0.3, 0.4] }),
  );
  const frigate = vehicle([
    [slab(1.5, 0.9, 8, 0.3), [0, 0, 0], null], [slab(0.9, 0.7, 4, 0.2), [0, 0.7, -1.2], null], [slab(5.2, 0.16, 2.2, 0.06), [0, -0.1, -2], null], [slab(0.24, 1.7, 1.5, 0.06), [0, 1.2, -3], null],
    [slab(0.94, 0.14, 1.8, 0), [0, 0.82, -0.2], 0xffdca0, 3], [slab(1.52, 0.08, 5, 0), [0, 0.1, 0.8], LIGHT[0], 1.6], [cyl(0.4, 0.5, 0.5, 12), [-0.75, 0, -4.1], LIGHT[0], 8, [PI / 2, 0, 0]], [cyl(0.4, 0.5, 0.5, 12), [0.75, 0, -4.1], LIGHT[0], 8, [PI / 2, 0, 0]], [slab(0.16, 0.16, 7, 0), [0, 0, -7.6], LIGHT[0], 1.4],
  ]);
  w.root.add(traffic(shared, frigate, [
    { from: [-120, 9, -84], to: [120, 15, -96], count: 7, speed: 3.4, spread: 5, colors: [0x7a869c, 0x5a6884, 0x94a0b4] },
    { from: [110, 13, -72], to: [-110, 7, -60], count: 6, speed: 4.6, spread: 5, size: 0.7, colors: [0x7a869c, 0x8a5a4a] },
    { from: [30, 24, 40], to: [14, 4, -130], count: 3, speed: 11, spread: 6, size: 0.8, colors: [0x94a0b4] },
  ], { power: 1, seed: 3 }));
  const shuttle = vehicle([[slab(0.7, 0.34, 1.3, 0.14), [0, 0, 0], null], [slab(0.5, 0.2, 0.5, 0.08), [0, 0.18, 0.3], 0x0b0d14], [slab(0.5, 0.06, 0.04, 0), [0, 0.02, 0.66], 0xffffff, 8], [cyl(0.12, 0.14, 0.1, 8), [-0.24, 0, -0.68], LIGHT[0], 8, [PI / 2, 0, 0]], [cyl(0.12, 0.14, 0.1, 8), [0.24, 0, -0.68], LIGHT[0], 8, [PI / 2, 0, 0]], [slab(1.1, 0.05, 0.3, 0.01), [0, -0.05, -0.3], null]]);
  w.root.add(traffic(shared, shuttle, [
    { from: [-10.2, -4.6, 40], to: [-10.2, -4.6, -74], count: 9, speed: 7, spread: 0.5 }, { from: [10.2, -5, -74], to: [10.2, -5, 40], count: 9, speed: 8, spread: 0.5 },
    { from: [-70, -2.2, -25], to: [70, -1.6, -25], count: 8, speed: 8, spread: 1 }, { from: [70, 0, -31], to: [-70, 1, -31], count: 8, speed: 6, spread: 1.4 },
  ], { power: 1, seed: 8 }));
  // Rocce alla deriva, che girano piano.
  const drift = Array.from({ length: 14 }, (_, i) => ({ at: [(chance(i, 141) - 0.5) * 190, 9 + chance(i, 142) * 20, -84 - chance(i, 143) * 50] as P3, size: 0.4 + chance(i, 144) ** 2 * 1.7 }));
  w.scatter(boulder(5, { detail: 3 }), 'basalto', drift.length, (i) => ({ ...drift[i], tilt: [i, i * 2, 0], tint: 0x7c7e88 }), { shadow: false });

  // --- Vapore, scintille ---
  for (const [x, y, z, s] of [[-10, HULL + 0.6, -5, 1.1], [9, HULL + 0.6, 5, 1.1], [-25, HULL + 0.5, 9, 1.4], [25, HULL + 0.5, -14, 1.5], [-12, HULL + 0.5, -24, 1.6]]) steam.push(...plume([x, y, z], { n: 6, size: s, rise: s * 4, time: 9, seed: x, spread: 0.4 }));
  for (const [x, z] of [[-22.6, -5.7], [-12.4, -5.7], [-22.8, 5.2]]) steam.push(...plume([x, 0.2, z], { n: 5, size: 0.5, rise: 2.2, time: 4.2, seed: x + z, spread: 0.2 }));
  w.root.add(jet(shared, [
    { at: [-12.6, 2.4, -5.9], count: 46, speed: [0.4, 2.6], spread: 1.7, gravity: 9, life: 0.8, size: [0.012, 0.03], colors: [0xfff0c0, 0xff7a2a], glow: 6, beat: 3.1 },
    { at: [6.5, 1.6, -5.9], count: 36, speed: [0.3, 2], spread: 1.4, gravity: 9, life: 0.7, size: [0.01, 0.026], colors: [0xe0f4ff, 0x4ab8ff], glow: 6, beat: 4.7 },
    { at: [-2.6, 3, 10.3], count: 30, speed: [0.2, 1.6], spread: 1.3, gravity: 9, life: 0.8, size: [0.01, 0.026], colors: [0xfff0c0, 0xff7a2a], glow: 6, beat: 5.3 },
  ]));
  w.moving.push((t) => { for (const l of leafs) { const k = (t + l.off) % 13; const o = k < 1 ? k : k < 3.4 ? 1 : k < 4.4 ? 4.4 - k : 0; const s = o * o * (3 - 2 * o) * 0.5; l.a.position.x = -s; l.b.position.x = s; } });

  leaves(w, foliage, { kind: 'foglia', sway: 0.25, shadow: false });
  leaves(w, palms, { kind: 'palma', sway: 0.25, shadow: false });
  flowers(w, blooms);
  signs.finish();
  facades.finish(1.1, { street: LIGHT[0], glow: 0.5, ground: HULL });
  fans.finish({ blades: 6, tint: STEEL });

  return {
    ...now,
    grains: [{ count: 130, box: [30, 7, 26], fall: [0.1, 0.06, 0.05], sway: 0.4, size: [0.008, 0.02], colors: [0xa8d4ff, 0xffffff], glow: 1.4, shape: 'soft', opacity: 0.45 }],
    smoke: [{ puffs: steam, lit: 0xa8bcd8, shade: 0x2c3a54, opacity: 0.24, torn: 0.6, near: 2.5 }],
    kick: { color: 0x9ab4d8 },
    wind: [0.3, 0.1, 0.3],
    eye: [3.4, 2.4, 2.6], mirror: 1.7, bloom: 0.55, vignette: 0.34, rays: true,
    moods: { Orbita: { mood: ORBIT, sky: ORBIT_SKY }, Allarme: { mood: ALARM, sky: ALARM_SKY }, 'Lato in ombra': { mood: DARK_SIDE, sky: DARK_SIDE_SKY }, 'Nave madre': { mood: HIVE, sky: HIVE_SKY }, ...(mission.duel ? { Superboss: now } : {}) },
  };
}

/** Il lato sta nella stanza, non in un corridoio. */
const within = (f: Box, e: Edge, gap: number) => abs(e.x - f.x) < f.w / 2 + gap && abs(e.z - f.z) < f.d / 2 + gap;

export const place: PlaceKit = { textures: ['pannelli', 'griglia', 'acciaio', 'ferro', 'lamiera', 'ondulata', 'terra', 'corteccia', 'basalto'], build };
/** Luce e cielo di tutti i giorni, per provarci sopra un personaggio (Character Lab). */
export const daily = { mood: ORBIT, sky: ORBIT_SKY };
