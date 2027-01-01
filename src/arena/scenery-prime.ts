/**
 * L'aspetto dei tre campi all'aperto di Prime (D-106): il sentiero sul vulcano, il ponte ghiacciato e il luna park sul molo.
 * La pianta viene da `maps.ts`; qui c'è solo ciò che sta fermo. Lava che sale, frane, zone e scuolabus sono in `goal-views.ts`.
 */
import * as THREE from 'three';
import { rock } from './costume';
import type { ArenaMap, Box, Disc } from './maps';
import { canvasTexture, chance, cube, cylinder, fence, ground, links, many, outline, prop, rooms, shades, trace, write, type Cover, type G } from './scene-kit';

const { PI, sin, cos, hypot } = Math;
const toon = (color: number) => new THREE.MeshToonMaterial({ color });
const glow = (color: number) => new THREE.MeshBasicMaterial({ color });

/** Qui si passa da un pezzo all'altro: niente sassi né parapetti. */
function crossing(map: ArenaMap) {
  const boxes = links(map);
  return (x: number, z: number, grow = 0.25) => boxes.some((b) => {
    const [dx, dz] = [x - b.x, z - b.z];
    const [c, s] = [cos(b.turn ?? 0), sin(b.turn ?? 0)];
    return Math.abs(dx * c - dz * s) < b.w / 2 + grow && Math.abs(dx * s + dz * c) < b.d / 2 + grow;
  });
}

/** Distesa molto grande sotto al campo: lava, ghiaccio o mare. */
function expanse(scene: THREE.Scene, y: number, tiles: number, draw: (g: G, size: number) => void) {
  const map = canvasTexture(1024, draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(tiles, tiles);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map }));
  mesh.position.y = y;
  scene.add(mesh);
}
/** Spezzata irregolare, da crepa o da increspatura. */
function crack(g: G, x: number, z: number, turn: number, steps: number, long: number, k: number, wild = 1.1) {
  g.beginPath();
  g.moveTo(x, z);
  for (let i = 0; i < steps; i++) {
    turn += (chance(i, k) - 0.5) * wild;
    x += sin(turn) * long;
    z += cos(turn) * long;
    g.lineTo(x, z);
  }
  g.stroke();
}
/** Macchie sparse su un pezzo di pavimento rotondo. */
function blots(g: G, f: Disc, count: number, k: number, colors: string[], size: number) {
  for (let i = 0; i < count; i++) {
    const [a, r] = [chance(i, k) * PI * 2, Math.sqrt(chance(i, k + 1)) * f.r];
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.ellipse(f.x + sin(a) * r, f.z + cos(a) * r, size * (0.4 + chance(i, k + 2)), size * (0.3 + chance(i, k + 3) * 0.6), a, 0, PI * 2);
    g.fill();
  }
}

// --- Vulcano ---------------------------------------------------------------------------------------------------------

export function volcano(scene: THREE.Scene, map: ArenaMap, covers: Cover[]) {
  const discs = rooms(map) as Disc[];
  const passes = links(map);
  const open = crossing(map);
  ground(scene, map.floors, (g) => {
    for (const f of map.floors) {
      g.fillStyle = '#4a3f3c';
      trace(g, f);
      g.fill();
    }
    discs.forEach((f, i) => {
      const bg = g.createRadialGradient(f.x, f.z, 0.5, f.x, f.z, f.r);
      bg.addColorStop(0, '#6e5f58');
      bg.addColorStop(0.75, '#54473f');
      bg.addColorStop(1, '#3a2f2c');
      g.fillStyle = bg;
      trace(g, f);
      g.fill();
      blots(g, f, 46, 10 + i, ['rgba(30,22,22,.28)', 'rgba(150,132,120,.16)', 'rgba(92,76,70,.35)'], 0.9);
    });
    // Il sentiero battuto, più chiaro, da una roccia all'altra.
    g.lineCap = g.lineJoin = 'round';
    for (const [w, color] of [[3, 'rgba(170,146,122,.16)'], [2.1, 'rgba(190,164,136,.2)']] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      discs.forEach((f, i) => (i ? g.lineTo(f.x, f.z) : g.moveTo(f.x, f.z)));
      g.stroke();
    }
    // Crepe con la luce dentro, più fitte salendo.
    discs.forEach((f, i) => {
      for (let k = 0; k < 2 + i * 0.7; k++) {
        const a = chance(k, 60 + i) * PI * 2;
        const at = [f.x + sin(a) * f.r * 0.98, f.z + cos(a) * f.r * 0.98] as const;
        for (const [w, color] of [[0.42, 'rgba(255,90,20,.16)'], [0.2, 'rgba(26,10,8,.9)'], [0.08, '#ff9a3a']] as const) {
          g.strokeStyle = color;
          g.lineWidth = w;
          crack(g, at[0], at[1], a + PI, 4, 0.55, 70 + k + i);
        }
      }
    });
    // Bocche da cui saltano fuori i nemici.
    for (const e of map.entries) {
      const mouth = g.createRadialGradient(e.x, e.z, 0.1, e.x, e.z, 1);
      mouth.addColorStop(0, '#ffd27a');
      mouth.addColorStop(0.35, '#ff6a1a');
      mouth.addColorStop(0.75, '#5a1a0c');
      mouth.addColorStop(1, 'rgba(60,20,12,0)');
      g.fillStyle = mouth;
      g.beginPath();
      g.arc(e.x, e.z, 1, 0, PI * 2);
      g.fill();
    }
    shades(g, map);
  }, toon(0x3a2a26), 2.6);

  // Lava ferma, sotto: placche scure con la luce fra una e l'altra.
  expanse(scene, -4.2, 7, (g, n) => {
    g.fillStyle = '#d4561c';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 190; i++) {
      const [x, y] = [chance(i, 1) * n, chance(i, 2) * n];
      g.fillStyle = ['#34120e', '#431810', '#2a0e0c', '#5a2012'][i % 4];
      // Ripetuta ai bordi, perché le giunture non si vedano.
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
        g.beginPath();
        for (let k = 0; k < 7; k++) g.lineTo(x + dx + cos((k / 7) * 6.28) * (38 + chance(i, 3 + k) * 46), y + dy + sin((k / 7) * 6.28) * (30 + chance(i, 12 + k) * 38));
        g.fill();
      }
    }
  });

  const dark = toon(0x453a38);
  many(scene, new THREE.ConeGeometry(1, 1, 9).rotateX(PI), toon(0x2e2422), discs.length, (i) => ({ at: [discs[i].x, -2.4 - discs[i].r * 0.4, discs[i].z], turn: i, size: [discs[i].r * 0.86, discs[i].r * 0.9, discs[i].r * 0.86] }));
  many(scene, rock(3), dark, 300, (i) => {
    const o = discs[i % discs.length];
    const a = (Math.floor(i / discs.length) / 30) * PI * 2 + chance(i, 4) * 0.12;
    const s = 0.22 + chance(i, 5) * 0.4;
    const [x, z] = [o.x + sin(a) * o.r, o.z + cos(a) * o.r];
    return open(x, z) ? null : { at: [x, 0.05, z], turn: chance(i, 6) * 6, size: [s * 1.3, s * 1.1, s] };
  });
  // Cordoli lungo i passaggi, bassi: di qua e di là c'è la lava.
  many(scene, rock(5), dark, passes.length * 16, (i) => {
    const b = passes[Math.floor(i / 16)];
    const [t, side] = [((Math.floor((i % 16) / 2) / 7) - 0.5) * (b.d - 3.4), i % 2 ? 1 : -1];
    const s = 0.2 + chance(i, 7) * 0.16;
    return { at: [b.x + sin(b.turn!) * t + cos(b.turn!) * side * b.w * 0.5, 0.02, b.z + cos(b.turn!) * t - sin(b.turn!) * side * b.w * 0.5], turn: i, size: [s * 1.4, s, s * 1.4] };
  });

  map.blocks.forEach((b, i) => {
    const add = prop(scene, covers, b, b.r, b.h);
    if (b.look === 'basalt') {
      // Fascio di colonne a sei facce, ognuna alta diversa.
      for (let k = 0; k < 7; k++) {
        const [a, far] = [(k / 6) * PI * 2, k === 6 ? 0 : b.r * 0.62];
        const h = b.h * (k === 6 ? 1 : 0.5 + chance(k, 20 + i) * 0.42);
        add(cylinder(b.r * 0.36, b.r * 0.38, h, 6), [0x5b4f50, 0x4c4244, 0x6a5c5b][k % 3], [sin(a) * far, h / 2, cos(a) * far]);
      }
      add(new THREE.TorusGeometry(b.r * 0.96, 0.05, 5, 18), 0xff6a1a, [0, 0.06, 0], { glow: true, tilt: [PI / 2, 0, 0] });
    } else {
      add(rock(10 + i), 0x5a4a46, [0, b.h * 0.42, 0], { size: [b.r, b.h * 0.64, b.r * 0.94], tilt: [0, i, 0] });
      add(rock(24 + i), 0x7a6258, [b.r * 0.12, b.h * 0.78, 0], { size: [b.r * 0.55, b.h * 0.22, b.r * 0.5] });
    }
  });
  for (const w of map.walls) {
    // L'osservatorio: casetta bianca, cupola e antenna.
    const add = prop(scene, covers, w, w.w / 2, w.h + 0.6);
    add(cube(w.w, w.h - 0.5, w.d), 0xd9d2c4, [0, (w.h - 0.5) / 2, 0]);
    add(cube(w.w + 0.25, 0.18, w.d + 0.25), 0x8a4a34, [0, w.h - 0.45, 0]);
    add(new THREE.SphereGeometry(0.85, 16, 8, 0, PI * 2, 0, PI / 2), 0xc7ced2, [-0.65, w.h - 0.4, 0]);
    add(cube(0.24, 0.62, 0.2), 0x2a2c34, [-0.65, w.h + 0.12, 0.72], { tilt: [-0.6, 0, 0] });
    add(cylinder(0.04, 0.05, 1.5, 6), 0x5a5e66, [1.15, w.h + 0.3, -0.3]);
    add(new THREE.IcosahedronGeometry(0.12, 0), 0xff4a3a, [1.15, w.h + 1.05, -0.3], { glow: true });
    add(cube(0.8, 1.25, 0.06), 0x6a4a38, [0.75, 0.62, w.d / 2 + 0.02]);
    for (const x of [-1.1, -0.2]) add(cube(0.6, 0.5, 0.06), 0xffd98a, [x, 1.05, w.d / 2 + 0.02], { glow: true });
  }

  const { asides } = map;
  many(scene, new THREE.CylinderGeometry(1, 0.82, 1.1, 9), toon(0x3b2f2d), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.56, a.z], turn: i, size: [a.r * 1.03, 1, a.r * 1.03] }; });
  many(scene, new THREE.TorusGeometry(1, 0.035, 5, 26).rotateX(PI / 2), glow(0xff7a22), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.98, a.z], size: [a.r * 0.96, 2, a.r * 0.96] }; });

  // Il cratere, lontano, con le colate; e colonne di fumo.
  const peak = new THREE.Mesh(cylinder(7, 34, 34, 22), toon(0x2c1c1c));
  peak.position.set(30, 9, -66);
  scene.add(peak);
  const mouth = new THREE.Mesh(cylinder(6.4, 7.2, 1.6, 22), new THREE.MeshBasicMaterial({ color: 0xff8a2a, fog: false }));
  mouth.position.set(30, 26, -66);
  scene.add(mouth);
  [-0.75, -0.3, 0.12, 0.6].forEach((a, i) => {
    // Le colate scendono lungo il fianco del cono.
    const stream = new THREE.Mesh(cylinder(1.5, 0.7 + (i % 2) * 0.5, 43, 6), new THREE.MeshBasicMaterial({ color: 0xff6a1a, fog: false }));
    stream.position.set(30 + sin(a) * 20.6, 9, -66 + cos(a) * 20.6);
    stream.rotation.set(-Math.atan2(27, 34), a, 0, 'YXZ');
    scene.add(stream);
  });
  many(scene, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 26, (i) => ({ at: [30 + (chance(i, 41) - 0.35) * (6 + i * 1.6), 29 + i * 1.15, -68 - chance(i, 42) * 8], turn: i, size: [3 + i * 0.32, 2.4 + i * 0.22, 3 + i * 0.3], color: [0x3a2224, 0x4a2a28, 0x2e1c20][i % 3] }));
  many(scene, rock(8), dark, 46, (i) => {
    const [a, far] = [chance(i, 51) * PI * 2, 34 + chance(i, 52) * 30];
    const s = 1.6 + chance(i, 53) * 4;
    return { at: [sin(a) * far, -4, cos(a) * far], turn: i, size: [s, s * (0.5 + chance(i, 54)), s] };
  });
}

// --- Ponte ghiacciato ------------------------------------------------------------------------------------------------

export function icebridge(scene: THREE.Scene, map: ArenaMap, covers: Cover[]) {
  const road = map.floors.slice(0, 3) as Box[];
  const bays = links(map);
  const [west, east] = [road[0].x - road[0].w / 2, road[2].x + road[2].w / 2];
  /** Mezza larghezza della strada in questo punto. */
  const half = (x: number) => (Math.abs(x) < road[1].w / 2 - 1.5 ? road[1].d / 2 : road[0].d / 2);
  ground(scene, map.floors, (g) => {
    for (const f of map.floors as Box[]) {
      g.fillStyle = bays.includes(f) ? '#4e5964' : '#3f4a56';
      g.fillRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d);
    }
    for (let i = 0; i < 260; i++) {
      const x = west + chance(i, 1) * (east - west);
      g.fillStyle = i % 2 ? 'rgba(20,28,38,.16)' : 'rgba(190,212,228,.08)';
      g.fillRect(x, (chance(i, 2) - 0.5) * half(x) * 2, 0.5 + chance(i, 3) * 2.2, 0.2 + chance(i, 4) * 0.7);
    }
    // Mezzeria tratteggiata, bordi gialli, giunti d'acciaio.
    g.fillStyle = 'rgba(240,246,250,.8)';
    for (let x = west + 1; x < east; x += 2.6) g.fillRect(x, -0.09, 1.4, 0.18);
    g.fillStyle = 'rgba(255,205,84,.75)';
    for (let x = west; x < east; x += 0.5) for (const s of [-1, 1]) g.fillRect(x, s * (half(x) - 0.55) - 0.07, 0.5, 0.14);
    for (let x = west + 8; x < east; x += 8) {
      g.fillStyle = '#28313b';
      g.fillRect(x - 0.16, -half(x), 0.32, half(x) * 2);
      g.fillStyle = '#8b98a5';
      for (let z = -half(x); z < half(x); z += 0.44) g.fillRect(x - 0.16, z, 0.32, 0.12);
    }
    for (const b of bays) write(g, 'SOS', b.x, b.z + Math.sign(b.z) * 0.6, 2, 'rgba(255,255,255,.4)', b.z > 0 ? 0 : PI);
    // Ghiaccio sull'asfalto e neve ammucchiata ai lati.
    for (let i = 0; i < 26; i++) {
      const x = west + 3 + chance(i, 11) * (east - west - 6);
      const z = (chance(i, 12) - 0.5) * half(x) * 1.4;
      const [rx, rz] = [0.8 + chance(i, 13) * 1.5, 0.4 + chance(i, 14) * 0.7];
      g.fillStyle = 'rgba(166,220,244,.34)';
      g.beginPath();
      g.ellipse(x, z, rx, rz, chance(i, 15), 0, PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(232,250,255,.5)';
      g.lineWidth = 0.05;
      crack(g, x - rx * 0.6, z, PI / 2, 3, rx * 0.4, 16 + i);
    }
    for (const f of map.floors as Box[]) {
      for (let i = 0; i < 90; i++) {
        const [k, side] = [chance(i, 21 + f.x), i % 2 ? 1 : -1];
        const [x, z] = [f.x + (k - 0.5) * f.w, f.z + side * (f.d / 2 - chance(i, 22) * 0.35)];
        g.fillStyle = 'rgba(238,247,252,.85)';
        g.beginPath();
        g.ellipse(x, z, 0.5 + chance(i, 23) * 0.9, 0.22 + chance(i, 24) * 0.42, 0, 0, PI * 2);
        // Solo contro un parapetto vero, non all'imbocco delle piazzole.
        if (!(map.floors as Box[]).some((o) => o !== f && Math.abs(x - o.x) < o.w / 2 + 0.6 && Math.abs(z + side * 0.5 - o.z) < o.d / 2)) g.fill();
      }
    }
    // Da dove arrivano gli spettri: rosoni di brina.
    for (const e of map.entries) {
      const mist = g.createRadialGradient(e.x, e.z, 0.1, e.x, e.z, 1.1);
      mist.addColorStop(0, 'rgba(120,255,240,.75)');
      mist.addColorStop(0.5, 'rgba(60,150,190,.4)');
      mist.addColorStop(1, 'rgba(60,150,190,0)');
      g.fillStyle = mist;
      g.beginPath();
      g.arc(e.x, e.z, 1.1, 0, PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(230,255,255,.9)';
      g.lineWidth = 0.07;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * PI * 2;
        g.beginPath();
        g.moveTo(e.x, e.z);
        g.lineTo(e.x + sin(a) * 0.85, e.z + cos(a) * 0.85);
        for (const s of [-0.5, 0.5]) {
          g.moveTo(e.x + sin(a) * 0.5, e.z + cos(a) * 0.5);
          g.lineTo(e.x + sin(a) * 0.5 + sin(a + s) * 0.26, e.z + cos(a) * 0.5 + cos(a + s) * 0.26);
        }
        g.stroke();
      }
    }
    shades(g, map);
  }, toon(0x55606c), 1.3);
  fence(scene, outline(map.floors as Box[]), toon(0x9fb0bd), () => 0.55, () => 0xf2f8fc);

  // Il fiume ghiacciato, molto più in basso.
  expanse(scene, -7.5, 5, (g, n) => {
    g.fillStyle = '#7fb4cc';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 70; i++) {
      const [x, y] = [chance(i, 1) * n, chance(i, 2) * n];
      g.fillStyle = ['#a9d3e4', '#c3e3ee', '#93c4d8'][i % 3];
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
        g.beginPath();
        for (let k = 0; k < 6; k++) g.lineTo(x + dx + cos((k / 6) * 6.28) * (40 + chance(i, 3 + k) * 70), y + dy + sin((k / 6) * 6.28) * (34 + chance(i, 12 + k) * 60));
        g.fill();
      }
    }
  });
  // Piloni sotto la strada, torri con i cavi solo dal lato lontano: davanti coprirebbero chi combatte.
  const steel = toon(0xb4543c);
  const piers = [-34, -20.5, 0, 20.5, 34];
  many(scene, cube(2.2, 8, 7.4), toon(0x6c7986), piers.length, (i) => ({ at: [piers[i], -5.2, 0], size: [1, 1, 1] }));
  const towers = [-29.5, 0, 29.5];
  /** I cavi passano dietro alle piazzole di sosta. */
  const back = -11.4;
  many(scene, cube(1, 1, 1), steel, towers.length * 5, (i) => {
    const [x, k] = [towers[Math.floor(i / 5)], i % 5];
    if (k < 2) return { at: [x + (k ? 1.5 : -1.5), 1.2, back], size: [0.7, 18.4, 0.8] };
    return { at: [x, [0, 0, 3.4, 6.6, 9.9][k], back], size: [k === 4 ? 4.6 : 2.6, k === 4 ? 0.8 : 0.45, 0.7] };
  });
  many(scene, cube(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff5a4a, fog: false }), towers.length, (i) => ({ at: [towers[i], 10.7, back], size: [0.4, 0.4, 0.4] }));
  // I cavi scendono a catenaria da una torre all'altra.
  const cable = (x: number) => {
    const k = Math.min(...towers.map((t) => Math.abs(x - t))) / 14.75;
    return 9.8 - 8.4 * (1 - (1 - Math.min(1, k)) ** 2);
  };
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 89 }, (_, i) => new THREE.Vector3(west + i, cable(west + i), back)));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 176, 0.13, 6), steel));
  many(scene, cube(0.06, 1, 0.06), steel, 43, (i) => { const x = west + 2 + i * 2; const h = cable(x) + 0.9; return { at: [x, h / 2 - 0.9, back], size: [1, h, 1] }; });
  // La trave a cui sono appesi, legata alla strada.
  many(scene, cube(1, 1, 1), steel, 12, (i) => (i ? { at: [west + i * 8 - 4, -0.95, -8.2], size: [0.4, 0.4, 6.4] } : { at: [0, -0.9, back], size: [east - west, 0.5, 0.6] }));
  // Lampioni dal lato lontano.
  many(scene, cylinder(0.06, 0.09, 3.4, 6), toon(0x39444f), 8, (i) => { const x = -38.5 + i * 11; return Math.abs(x) < 7 ? null : { at: [x, 1.7, -half(x) - 0.2], size: [1, 1, 1] }; });
  many(scene, new THREE.SphereGeometry(0.24, 8, 6), glow(0xffe2a0), 8, (i) => { const x = -38.5 + i * 11; return Math.abs(x) < 7 ? null : { at: [x, 3.45, -half(x) - 0.2], size: [1, 1, 1] }; });

  map.blocks.forEach((b, i) => {
    const add = prop(scene, covers, b, b.r, b.h);
    for (let k = 0; k < 6; k++) {
      const [a, far] = [k * 1.1 + i, k ? b.r * 0.5 : 0];
      const h = b.h * (k ? 0.45 + chance(k, 30 + i) * 0.4 : 1);
      add(cylinder(0.02, b.r * 0.42, h, 5), [0xbfeaff, 0x8fd0ee, 0xe4f8ff][k % 3], [sin(a) * far, h / 2, cos(a) * far], { tilt: [cos(a) * 0.22 * (k ? 1 : 0), a, -sin(a) * 0.22 * (k ? 1 : 0)] });
    }
    add(rock(40 + i), 0xf2f9fd, [0, 0.12, 0], { size: [b.r, 0.28, b.r] });
  });
  map.walls.forEach((w, i) => {
    const add = prop(scene, covers, w, w.w / 2, w.h);
    const paint = [0xc8503c, 0x3f7a9c, 0x7a9a4a, 0xd0a040, 0x5a6ab0, 0x9a5a8a][i % 6];
    const wheels = (xs: number[], r: number) => { for (const x of xs) for (const z of [-1, 1]) add(cylinder(r, r, 0.22, 12), 0x20242a, [x, r, z * (w.d / 2 - 0.05)], { tilt: [PI / 2, 0, 0] }); };
    if (w.look === 'car') {
      add(cube(w.w, 0.6, w.d - 0.1), paint, [0, 0.6, 0]);
      add(cube(w.w * 0.52, 0.5, w.d - 0.35), 0x23303c, [-0.15, 1.08, 0]);
      add(cube(w.w * 0.54, 0.14, w.d - 0.3), 0xf4fafd, [-0.15, 1.38, 0]);
      add(cube(1, 0.1, w.d - 0.3), 0xf4fafd, [w.w / 2 - 0.55, 0.94, 0]);
      wheels([-w.w * 0.31, w.w * 0.31], 0.34);
      for (const z of [-0.6, 0.6]) add(cube(0.06, 0.16, 0.32), 0xffc46a, [w.w / 2 + 0.01, 0.66, z], { glow: true });
    } else {
      add(cube(w.w * 0.68, w.h - 0.6, w.d), 0xdfe7ec, [-w.w * 0.16, (w.h + 0.5) / 2, 0]);
      add(cube(w.w * 0.68, 0.22, w.d + 0.02), paint, [-w.w * 0.16, w.h * 0.55, 0]);
      add(cube(w.w * 0.27, w.h * 0.68, w.d - 0.1), paint, [w.w * 0.35, w.h * 0.46, 0]);
      add(cube(0.08, 0.6, w.d - 0.5), 0x23303c, [w.w * 0.485, w.h * 0.62, 0]);
      add(cube(w.w * 0.7, 0.18, w.d + 0.05), 0xf4fafd, [-w.w * 0.16, w.h - 0.02, 0]);
      wheels([-w.w * 0.36, -w.w * 0.12, w.w * 0.33], 0.42);
    }
  });

  // Lastroni di ghiaccio sotto, dove combattono i compagni.
  const { asides } = map;
  many(scene, new THREE.CylinderGeometry(1, 0.86, 0.9, 8), toon(0x8cc6df), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.5, a.z], turn: i, size: [a.r * 1.03, 1, a.r * 1.03] }; });
  many(scene, new THREE.CylinderGeometry(1, 1, 0.1, 8), toon(0xeef8fc), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.05, a.z], turn: i, size: [a.r, 1, a.r] }; });
  many(scene, new THREE.ConeGeometry(0.7, 5, 6).rotateX(PI), toon(0x6aa8c6), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 3.3, a.z], turn: i, size: [a.r * 0.9, 1, a.r * 0.9] }; });
  // Le rive con gli abeti e le montagne.
  for (const s of [-1, 1]) {
    const bank = new THREE.Mesh(cube(30, 6, 150), toon(0xe6f1f6));
    bank.position.set(s * 62, -5.6, 0);
    scene.add(bank);
  }
  many(scene, new THREE.ConeGeometry(1.5, 4.4, 7), toon(0xffffff), 120, (i) => {
    const s = i % 2 ? 1 : -1;
    const k = 0.7 + chance(i, 61) * 0.9;
    return { at: [s * (49 + chance(i, 62) * 24), -2.6 + 2.2 * k, -48 + chance(i, 63) * 86], size: [k, k, k], color: [0x2f6a5c, 0x3f7d6c, 0xcfe6ea][i % 3] };
  });
  many(scene, new THREE.ConeGeometry(1, 1, 6), new THREE.MeshToonMaterial({ color: 0xffffff }), 15, (i) => { const h = 16 + chance(i, 71) * 16; return { at: [-78 + i * 11 + chance(i, 72) * 5, h / 2 - 12, -62 - chance(i, 73) * 12], turn: i, size: [h * 0.62, h, h * 0.62], color: i % 2 ? 0x9fbccc : 0xb9d3df }; });
  // Neve sospesa nell'aria.
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 420 * 3 }, (_, i) => (i % 3 === 0 ? (chance(i, 81) - 0.5) * 100 : i % 3 === 1 ? chance(i, 82) * 11 - 2 : (chance(i, 83) - 0.5) * 50)), 3));
  scene.add(new THREE.Points(flakes, new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.8 })));
}

// --- Luna park -------------------------------------------------------------------------------------------------------

const CANDY = [0xff5d8f, 0xffc94a, 0x4ad0e0, 0x9a7bff];

export function funfair(scene: THREE.Scene, map: ArenaMap, covers: Cover[]) {
  const [plaza, ...piers] = rooms(map) as Disc[];
  const open = crossing(map);
  ground(scene, map.floors, (g) => {
    // Assi di legno dappertutto, ognuna del suo tono.
    for (const f of [...links(map), ...rooms(map)]) {
      g.save();
      trace(g, f);
      g.clip();
      const reach = 'r' in f ? f.r : hypot(f.w, f.d) / 2;
      g.translate(f.x, f.z);
      if ('turn' in f) g.rotate(-(f.turn ?? 0));
      for (let z = -reach, i = 0; z < reach; z += 0.46, i++) {
        for (let x = -reach - chance(i, 1) * 3; x < reach; x += 3.4) {
          const v = chance(i, Math.floor(x * 3) + 2);
          g.fillStyle = v < 0.3 ? '#8a5f45' : v < 0.65 ? '#97694b' : v < 0.9 ? '#7f563f' : '#a5785a';
          g.fillRect(x, z, 3.36, 0.42);
        }
      }
      g.restore();
    }
    // Piazza: raggiera di spicchi colorati intorno alla giostra.
    const c = map.blocks[0];
    for (let i = 0; i < 24; i++) {
      g.beginPath();
      g.moveTo(c.x + sin((i / 24) * PI * 2) * 3.4, c.z + cos((i / 24) * PI * 2) * 3.4);
      g.arc(c.x, c.z, 7.4, PI / 2 - (i / 24) * PI * 2, PI / 2 - ((i + 1) / 24) * PI * 2, true);
      g.arc(c.x, c.z, 3.4, PI / 2 - ((i + 1) / 24) * PI * 2, PI / 2 - (i / 24) * PI * 2);
      g.fillStyle = i % 2 ? 'rgba(255,224,170,.42)' : `rgba(${['214,70,110', '60,150,170', '236,170,60'][(i / 2) % 3]},.4)`;
      g.fill();
    }
    const circle = (x: number, z: number, r: number, color: string, w: number) => {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.arc(x, z, r, 0, PI * 2);
      g.stroke();
    };
    circle(c.x, c.z, 7.5, 'rgba(255,214,120,.75)', 0.16);
    circle(c.x, c.z, 3.5, 'rgba(255,214,120,.75)', 0.12);
    circle(plaza.x, plaza.z, plaza.r - 0.55, 'rgba(255,240,210,.5)', 0.12);
    piers.forEach((p, i) => {
      circle(p.x, p.z, p.r - 0.55, 'rgba(255,240,210,.5)', 0.12);
      // Stella dipinta su ogni molo.
      g.fillStyle = ['rgba(74,208,224,.4)', 'rgba(154,123,255,.42)', 'rgba(255,201,74,.4)'][i];
      g.beginPath();
      for (let k = 0; k < 10; k++) g.lineTo(p.x + sin((k / 10) * PI * 2) * (k % 2 ? 1.3 : 3.1), p.z - cos((k / 10) * PI * 2) * (k % 2 ? 1.3 : 3.1));
      g.fill();
    });
    // Coriandoli e botole da cui escono i teppisti.
    for (let i = 0; i < 240; i++) {
      const [a, r] = [chance(i, 5) * PI * 2, 3.4 + chance(i, 6) * 10.2];
      g.save();
      g.translate(sin(a) * r, cos(a) * r);
      g.rotate(chance(i, 7) * 6);
      g.fillStyle = ['rgba(255,93,143,.8)', 'rgba(255,201,74,.8)', 'rgba(74,208,224,.8)', 'rgba(255,255,255,.7)'][i % 4];
      g.fillRect(0, 0, 0.18, 0.09);
      g.restore();
    }
    for (const e of map.entries) {
      g.fillStyle = '#24161c';
      g.fillRect(e.x - 0.8, e.z - 0.8, 1.6, 1.6);
      g.strokeStyle = '#ff7a1a';
      g.lineWidth = 0.1;
      g.strokeRect(e.x - 0.8, e.z - 0.8, 1.6, 1.6);
      for (const k of [-0.4, 0, 0.4]) g.strokeRect(e.x + k, e.z - 0.55, 0, 1.1);
    }
    shades(g, map);
  }, toon(0x5a3c30), 0.7);

  // Il mare al tramonto e i pali del molo.
  expanse(scene, -4.6, 6, (g, n) => {
    g.fillStyle = '#2e4473';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) {
      const [x, y, w] = [chance(i, 1) * n, chance(i, 2) * n, 20 + chance(i, 3) * 90];
      g.strokeStyle = i % 5 ? 'rgba(120,150,210,.28)' : 'rgba(255,190,150,.5)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + w / 2, y - 9, x + w, y);
      g.stroke();
    }
  });
  const pile = toon(0x4a3228);
  const discs = [plaza, ...piers];
  many(scene, cylinder(0.3, 0.3, 5, 7), pile, 64, (i) => { const o = discs[i % 4]; const a = (Math.floor(i / 4) / 16) * PI * 2; return { at: [o.x + sin(a) * (o.r - 0.7), -3, o.z + cos(a) * (o.r - 0.7)], size: [1, 1, 1] }; });
  // Ringhiera con le lampadine colorate, aperta dove partono i moli.
  const rim = discs.flatMap((o) => { const n = Math.round(o.r * 5); return Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2; return { x: o.x + sin(a) * (o.r + 0.05), z: o.z + cos(a) * (o.r + 0.05), a }; }); }).filter((p) => !open(p.x, p.z, 0.1));
  many(scene, cylinder(0.07, 0.09, 0.8, 6), toon(0xf0e2d0), rim.length, (i) => ({ at: [rim[i].x, 0.4, rim[i].z], size: [1, 1, 1] }));
  many(scene, cube(1.32, 0.08, 0.08), toon(0xf0e2d0), rim.length, (i) => ({ at: [rim[i].x, 0.62, rim[i].z], turn: rim[i].a, size: [1, 1, 1] }));
  many(scene, new THREE.IcosahedronGeometry(0.13, 1), glow(0xffffff), rim.length, (i) => ({ at: [rim[i].x, 0.92, rim[i].z], size: [1, 1, 1], color: CANDY[i % 4] }));
  const gangways = links(map);
  many(scene, cube(0.1, 0.45, 1), toon(0xf0e2d0), gangways.length * 2, (n) => { const [b, i] = [gangways[n >> 1], n % 2]; return { at: [b.x + cos(b.turn!) * (i ? 1 : -1) * b.w * 0.5, 0.22, b.z - sin(b.turn!) * (i ? 1 : -1) * b.w * 0.5], turn: b.turn!, size: [1, 1, b.d - 3.6] }; });

  /** Tetto a spicchi alternati. */
  const canopy = (add: ReturnType<typeof prop>, r: number, h: number, y: number, a: number, b: number, n = 12) => {
    for (let i = 0; i < n; i++) add(new THREE.ConeGeometry(r, h, 3, 1, true, (i / n) * PI * 2, (PI * 2) / n), i % 2 ? a : b, [0, y, 0]);
  };
  map.blocks.forEach((b, i) => {
    const add = prop(scene, covers, b, b.r, b.h);
    if (b.look === 'carousel') {
      add(cylinder(b.r, b.r, 0.3, 28), 0xb0405c, [0, 0.15, 0]);
      add(cylinder(b.r * 0.98, b.r * 0.98, 0.06, 28), 0xffdf9a, [0, 0.33, 0]);
      add(cylinder(0.62, 0.72, b.h - 1, 12), 0xffe9c8, [0, (b.h - 0.6) / 2, 0]);
      canopy(add, b.r * 1.04, 1.1, b.h - 0.3, 0xfff1dc, 0xe0486c, 16);
      add(new THREE.TorusGeometry(b.r * 1.02, 0.09, 6, 36), 0xffd24a, [0, b.h - 0.85, 0], { glow: true, tilt: [PI / 2, 0, 0] });
      add(new THREE.OctahedronGeometry(0.3, 0), 0xffd24a, [0, b.h + 0.5, 0], { glow: true });
      for (let k = 0; k < 7; k++) {
        // Cavallucci sui loro pali.
        const a = (k / 7) * PI * 2;
        const [x, z] = [sin(a) * b.r * 0.72, cos(a) * b.r * 0.72];
        const y = 1 + (k % 2) * 0.3;
        const at = (fwd: number, up: number): [number, number, number] => [x + cos(a) * fwd, y + up, z - sin(a) * fwd];
        add(cylinder(0.04, 0.04, b.h - 1.2, 5), 0xffe08a, [x, (b.h - 0.6) / 2, z]);
        add(cube(0.72, 0.32, 0.26), CANDY[k % 4], at(0, 0), { tilt: [0, a, 0] });
        add(cube(0.2, 0.46, 0.2), CANDY[k % 4], at(0.36, 0.26), { tilt: [0, a, -0.35] });
        add(cube(0.34, 0.17, 0.18), 0xfff4e4, at(0.52, 0.46), { tilt: [0, a, 0] });
      }
    } else {
      add(cylinder(b.r * 0.9, b.r * 0.96, 1.5, 14), 0xfff0dc, [0, 0.75, 0]);
      for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2; add(cube(0.42, 1.5, 0.06), i % 2 ? 0x3fb0c4 : 0xe0486c, [sin(a) * b.r * 0.94, 0.75, cos(a) * b.r * 0.94], { tilt: [0, a, 0] }); }
      canopy(add, b.r * 1.12, b.h - 1.4, 1.45 + (b.h - 1.4) / 2, 0xfff0dc, i % 2 ? 0x3fb0c4 : 0xe0486c);
      add(new THREE.IcosahedronGeometry(0.17, 1), 0xffd24a, [0, b.h + 0.12, 0], { glow: true });
    }
  });
  map.walls.forEach((w, i) => {
    // Bancarelle con la tenda a righe, i premi in mostra e l'insegna di lampadine.
    const add = prop(scene, covers, w, w.w / 2, w.h);
    const main = CANDY[i % 4];
    add(cube(w.w, 0.95, w.d), 0x7a4a3c, [0, 0.48, 0]);
    add(cube(w.w + 0.1, 0.1, w.d + 0.1), 0xffe2b0, [0, 0.98, 0]);
    add(cube(w.w, w.h - 1, 0.12), 0x5a3440, [0, (w.h + 1) / 2 - 0.1, -w.d / 2 + 0.1]);
    for (const x of [-1, 1]) add(cube(0.12, w.h - 0.9, 0.12), 0xffe2b0, [x * (w.w / 2 - 0.08), (w.h + 0.9) / 2 - 0.05, w.d / 2 - 0.08]);
    const stripes = 8;
    for (let k = 0; k < stripes; k++) add(cube(w.w / stripes, 0.09, w.d + 0.5), k % 2 ? 0xfff4e2 : main, [((k + 0.5) / stripes - 0.5) * w.w, w.h - 0.08, 0.1], { tilt: [0.2, 0, 0] });
    for (let k = 0; k < 5; k++) add(new THREE.IcosahedronGeometry(0.17, 1), CANDY[(k + i) % 4], [(k - 2) * w.w * 0.18, 1.2, -0.1]);
    for (let k = 0; k < 6; k++) add(new THREE.IcosahedronGeometry(0.08, 0), 0xffe9a0, [(k - 2.5) * w.w * 0.18, w.h - 0.3, w.d / 2 + 0.32], { glow: true });
  });

  // Zatteroni tondi, dove combattono i compagni.
  const { asides } = map;
  many(scene, new THREE.CylinderGeometry(1, 0.96, 0.5, 18), toon(0xffffff), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.26, a.z], size: [a.r * 1.03, 1, a.r * 1.03], color: [0xa06a4c, 0x8c5c44][i % 2] }; });
  many(scene, new THREE.TorusGeometry(1, 0.09, 6, 26).rotateX(PI / 2), toon(0xffffff), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.12, a.z], size: [a.r, 1.6, a.r], color: CANDY[i % 4] }; });

  // Lontano: la ruota panoramica, le montagne russe e le luci della costa.
  const wheel = new THREE.Group();
  wheel.position.set(-17, 7, -44);
  const [hoop, metal, ...cabins] = [0xff8ab0, 0xb05a8a, ...CANDY].map((color) => new THREE.MeshBasicMaterial({ color, fog: false }));
  for (const r of [12, 10.6]) wheel.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.2, 6, 56), hoop));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    const spoke = new THREE.Mesh(cube(0.12, 12, 0.12), metal);
    spoke.position.set(sin(a) * 6, cos(a) * 6, 0);
    spoke.rotation.z = -a;
    const cabin = new THREE.Mesh(cube(1.7, 1.5, 1.2), cabins[i % 4]);
    cabin.position.set(sin(a) * 12, cos(a) * 12 - 0.8, 0.2);
    wheel.add(spoke, cabin);
  }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(cube(0.6, 17, 0.6), metal);
    leg.position.set(s * 3.6, -7.4, -0.8);
    leg.rotation.z = s * 0.42;
    wheel.add(leg);
  }
  scene.add(wheel);
  const rail = (k: number): [number, number, number] => [6 + k * 46, 2 + Math.abs(sin(k * PI * 2.4)) * 11 * (1 - k * 0.35), -42 - sin(k * 5) * 5];
  many(scene, cube(1, 0.26, 0.5), new THREE.MeshBasicMaterial({ color: 0x6fd8e6, fog: false }), 150, (i) => { const [x, y, z] = rail(i / 150); return { at: [x, y, z], size: [0.5, 1, 1] }; });
  many(scene, cube(0.2, 1, 0.2), new THREE.MeshBasicMaterial({ color: 0x4a7a9a, fog: false }), 38, (i) => { const [x, y, z] = rail(i / 38); return { at: [x, (y - 5) / 2, z], size: [1, y + 5, 1] }; });
  many(scene, new THREE.IcosahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 90, (i) => ({ at: [-90 + i * 2, -3 + chance(i, 91) * 6, -70 - chance(i, 92) * 6], size: [1, 1, 1], color: [0xffd98a, 0xff9ab8, 0xfff0d0][i % 3] }));
}
