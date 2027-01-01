/**
 * L'aspetto dei campi (D-091, D-094…D-096, D-106): isole sospese di Rift, stanze della stazione orbitale di Astral, tetti di
 * Eclipse. I tre di Prime sono in `scenery-prime.ts`. La pianta viene da `maps.ts`; qui c'è solo ciò che sta fermo: quello che
 * serve alla missione è in `goals.ts` e `goal-views.ts`.
 */
import * as THREE from 'three';
import { rock } from './costume';
import type { ArenaMap, Box, Disc } from './maps';
import type { Mission } from './missions';
import { additive, canvasTexture, chance, cube, cylinder, fence, fuse, ground, links, many, outline, prop, rooms, shades, trace, write, type Cover, type Edge, type G } from './scene-kit';
import { funfair, icebridge, volcano } from './scenery-prime';

// --- Eclipse: due tetti al neon con il vuoto in mezzo -------------------------------------------------------------------

function eclipse(scene: THREE.Scene, map: ArenaMap, covers: Cover[]) {
  const [first, second] = rooms(map) as Box[];
  const pad = { x: second.x + 1.2, z: second.z, r: 3.7 };
  const paint = (g: G) => {
    for (const [roof, dark, light, neon] of [[first, '#1d1240', '#33225f', '255,62,165'], [second, '#0f2038', '#1e3a5c', '46,230,255']] as const) {
      const [x0, z0] = [roof.x - roof.w / 2, roof.z - roof.d / 2];
      const bg = g.createRadialGradient(roof.x, roof.z, 1, roof.x, roof.z, roof.w * 0.7);
      bg.addColorStop(0, light);
      bg.addColorStop(1, dark);
      g.fillStyle = bg;
      g.fillRect(x0, z0, roof.w, roof.d);
      // Lastre da 2 metri, con qualche macchia e qualche lastra più lucida.
      for (let x = 0; x < roof.w / 2; x++) {
        for (let z = 0; z < roof.d / 2; z++) {
          const v = chance(x * 7 + z, roof.w);
          g.fillStyle = v < 0.2 ? 'rgba(4,2,14,.22)' : v > 0.9 ? `rgba(${neon},.12)` : 'rgba(255,255,255,.02)';
          g.fillRect(x0 + x * 2 + 0.04, z0 + z * 2 + 0.04, 1.92, 1.92);
        }
      }
      g.strokeStyle = 'rgba(170,150,255,.2)';
      g.lineWidth = 0.05;
      for (let x = 0; x <= roof.w; x += 2) g.strokeRect(x0 + x, z0, 0, roof.d);
      for (let z = 0; z <= roof.d; z += 2) g.strokeRect(x0, z0 + z, roof.w, 0);
      g.strokeStyle = `rgba(${neon},.55)`;
      g.lineWidth = 0.12;
      trace(g, roof, -0.7);
      g.stroke();
    }
    // Sul primo tetto l'emblema dell'eclisse, sul secondo la piazzola di atterraggio.
    const disc = (x: number, z: number, r: number, color: string, line = 0) => {
      g.beginPath();
      g.arc(x, z, r, 0, Math.PI * 2);
      g[line ? 'strokeStyle' : 'fillStyle'] = color;
      g.lineWidth = line;
      if (line) g.stroke();
      else g.fill();
    };
    disc(0, 0, 3.4, 'rgba(255,62,165,.7)', 0.14);
    disc(0, 0, 3.75, 'rgba(255,62,165,.35)', 0.06);
    disc(0, 0, 1.9, 'rgba(255,176,59,.6)');
    disc(0.6, -0.4, 1.8, '#2c1c56');
    disc(pad.x, pad.z, pad.r, 'rgba(10,20,40,.55)');
    disc(pad.x, pad.z, pad.r - 0.2, 'rgba(255,210,74,.85)', 0.2);
    disc(pad.x, pad.z, pad.r - 0.75, 'rgba(255,210,74,.35)', 0.07);
    write(g, 'H', pad.x, pad.z + 0.15, 3.6, 'rgba(255,255,255,.75)');
    // Passerelle di grata con i bordi gialli e neri.
    for (const w of links(map)) {
      const [x0, x1] = [first.x + first.w / 2, second.x - second.w / 2];
      const [z0, z1] = [w.z - w.d / 2, w.z + w.d / 2];
      g.fillStyle = '#232a3c';
      g.fillRect(x0 - 0.5, z0, x1 - x0 + 1, w.d);
      g.strokeStyle = 'rgba(150,180,220,.35)';
      g.lineWidth = 0.05;
      for (let x = x0 - 0.5; x < x1 + 0.5; x += 0.3) g.strokeRect(x, z0, 0, w.d);
      for (let z = z0; z < z1; z += 0.6) g.strokeRect(x0 - 0.5, z, x1 - x0 + 1, 0);
      for (const z of [z0 + 0.18, z1 - 0.18]) {
        for (let x = x0 - 0.5, i = 0; x < x1 + 0.45; x += 0.5, i++) {
          g.fillStyle = i % 2 ? '#14161f' : '#ffd24a';
          g.fillRect(x, z - 0.16, 0.5, 0.32);
        }
      }
    }
    // Botole da cui salgono i nemici.
    for (const e of map.entries) {
      g.fillStyle = '#0c0a18';
      g.fillRect(e.x - 0.8, e.z - 0.8, 1.6, 1.6);
      g.strokeStyle = '#ff7a1a';
      g.lineWidth = 0.1;
      g.strokeRect(e.x - 0.8, e.z - 0.8, 1.6, 1.6);
      for (const k of [-0.4, 0, 0.4]) g.strokeRect(e.x + k, e.z - 0.55, 0, 1.1);
    }
    shades(g, map);
  };
  const windows = canvasTexture(128, (g, n) => {
    g.fillStyle = '#150b30';
    g.fillRect(0, 0, n, n);
    for (let x = 0; x < 8; x++) {
      for (let y = 0; y < 16; y++) {
        const v = Math.abs(Math.sin(x * 41.3 + y * 17.7) * 9973) % 1;
        if (v < 0.52) continue;
        g.fillStyle = v > 0.9 ? '#ff3ea5' : v > 0.8 ? '#2ee6ff' : '#6d4fb8';
        g.fillRect(x * 16 + 4, y * 8 + 2, 8, 4);
      }
    }
  });
  windows.magFilter = THREE.NearestFilter;
  // Le finestre restano fioche: la città non deve distrarre da chi combatte.
  const glass = new THREE.MeshBasicMaterial({ map: windows, color: 0x6f6a94 });
  ground(scene, rooms(map), paint, glass, 30);
  ground(scene, links(map), paint, new THREE.MeshBasicMaterial({ color: 0x10131f }), 0.35);
  // Parapetti bassi intorno ai tetti, ringhiere più sottili sulle passerelle.
  const bridge = (e: Edge) => e.x > first.w / 2 && e.x < second.x - second.w / 2;
  fence(scene, outline(map.floors as Box[]), new THREE.MeshToonMaterial({ color: 0x3a2f66 }), (e) => (bridge(e) ? 0.3 : 0.5), (e) => (bridge(e) ? 0xffd24a : e.x < first.w / 2 + 1 ? 0xff3ea5 : 0x2ee6ff));

  for (const b of map.blocks) {
    // Serbatoi d'acqua sulle loro gambe, con il tetto a punta.
    const add = prop(scene, covers, b, b.r, b.h);
    add(cylinder(b.r * 0.95, b.r * 0.95, b.h - 1.2, 16), 0x7a5a4a, [0, (b.h + 0.4) / 2, 0]);
    for (const y of [1, 1.6, 2.2]) add(cylinder(b.r, b.r, 0.1, 16), 0x3b2c3a, [0, y, 0]);
    add(new THREE.ConeGeometry(b.r * 1.08, 0.7, 16), 0x4a3560, [0, b.h - 0.05, 0]);
    add(cylinder(b.r * 0.9, b.r, 0.5, 8), 0x2a2140, [0, 0.35, 0]);
    add(new THREE.TorusGeometry(b.r, 0.05, 6, 28), 0xffb03b, [0, 0.62, 0], { glow: true, tilt: [Math.PI / 2, 0, 0] });
  }
  for (const w of map.walls) {
    const add = prop(scene, covers, w, Math.max(w.w, w.d) / 2, w.h);
    if (w.look === 'cabin') {
      // Uscita delle scale: porta illuminata, insegna e condizionatore sul tetto.
      add(cube(w.w, w.h, w.d), 0x4a3f78, [0, w.h / 2, 0]);
      add(cube(w.w + 0.3, 0.2, w.d + 0.3), 0x2c2450, [0, w.h, 0]);
      add(cube(1.2, 1.8, 0.08), 0xffe2a0, [-w.w * 0.2, 0.9, w.d / 2 + 0.02], { glow: true });
      add(cube(1.5, 0.4, 0.1), 0xff3ea5, [w.w * 0.22, 1.9, w.d / 2 + 0.05], { glow: true });
      add(cube(1.2, 0.6, 1), 0x8b86a8, [w.w * 0.2, w.h + 0.4, -0.2]);
      add(cylinder(0.03, 0.05, 2.2, 5), 0x9a96b8, [-w.w * 0.35, w.h + 1.1, -w.d * 0.3]);
      add(new THREE.IcosahedronGeometry(0.1, 0), 0xff3048, [-w.w * 0.35, w.h + 2.25, -w.d * 0.3], { glow: true });
    } else {
      // Bocchettone dell'aria con le ventole.
      add(cube(w.w, w.h, w.d), 0x6c6890, [0, w.h / 2, 0]);
      const wide = w.w > w.d;
      for (const k of [-0.25, 0.25]) {
        add(cylinder(0.5, 0.5, 0.06, 14), 0x1b1730, [wide ? k * w.w : 0, w.h + 0.03, wide ? 0 : k * w.d]);
        for (const a of [0, Math.PI / 2]) add(cube(0.86, 0.04, 0.12), 0xb7b3d0, [wide ? k * w.w : 0, w.h + 0.08, wide ? 0 : k * w.d], { tilt: [0, a + 0.4, 0] });
      }
    }
  }

  // Insegne al neon oltre il bordo lontano: niente e nessuno ci passa dietro.
  const sign = (text: string, color: string, x: number, z: number, w: number) => {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({
      map: canvasTexture(512, (g, n) => {
        g.fillStyle = '#0d0820';
        g.fillRect(0, 0, n, n);
        g.setTransform(1, 0, 0, 4, 0, 0);
        g.strokeStyle = g.fillStyle = g.shadowColor = color;
        g.lineWidth = 5;
        g.shadowBlur = 16;
        g.strokeRect(10, 10, n - 20, n / 4 - 20);
        g.font = '900 78px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, n / 2, n / 8 + 4, n - 60);
      }),
    }));
    board.position.set(x, w / 8 + 0.9, z);
    board.rotation.x = -0.25;
    scene.add(board);
    for (const k of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(cube(0.16, 3, 0.16), new THREE.MeshToonMaterial({ color: 0x2c2450 }));
      leg.position.set(x + k * w, 0.2, z - 0.3);
      scene.add(leg);
    }
  };
  sign('ECLIPSE', '#ff5cb8', 2.6, first.z - first.d / 2 - 0.9, 9);
  sign('CARTELLO CROMO', '#55ecff', 24, second.z - second.d / 2 - 0.9, 9.5);

  // Città intorno: davanti e in mezzo palazzi bassi, sullo sfondo più alti dei tetti.
  const near = (x: number, z: number, gap: number) => (map.floors as Box[]).some((f) => Math.abs(x - f.x) < f.w / 2 + gap && Math.abs(z - f.z) < f.d / 2 + gap);
  many(scene, cube(1, 1, 1), glass, 190, (i) => {
    const [x, z] = [-42 + chance(i, 1) * 112, -58 + chance(i, 2) * 96];
    const w = 4 + chance(i, 3) * 5;
    if (near(x, z, w / 2 + 1.5)) return null;
    const top = z < second.z - second.d / 2 - 9 ? -7 + chance(i, 4) * 17 : -15 + chance(i, 4) * 8;
    return { at: [x, top - 20, z], turn: Math.round(chance(i, 5)) * 0.35, size: [w, 40, w * (0.8 + chance(i, 6) * 0.5)] };
  });
  // Terrazze dei palazzi vicini, dove combattono i compagni.
  many(scene, cube(1, 1, 1), glass, map.asides.length, (i) => { const a = map.asides[i]; return { at: [a.x, a.y - 20.1, a.z], size: [a.r * 2, 40, a.r * 2] }; });
  many(scene, cube(1, 1, 1), new THREE.MeshToonMaterial({ color: 0xffffff }), map.asides.length, (i) => { const a = map.asides[i]; return { at: [a.x, a.y - 0.1, a.z], size: [a.r * 2 + 0.1, 0.2, a.r * 2 + 0.1], color: i % 2 ? 0x191230 : 0x101d33 }; });
  many(scene, cube(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), map.asides.length * 4, (i) => {
    const a = map.asides[Math.floor(i / 4)];
    const [sx, sz] = [[0, -1], [0, 1], [-1, 0], [1, 0]][i % 4];
    return { at: [a.x + sx * a.r, a.y + 0.1, a.z + sz * a.r], size: [sx ? 0.1 : a.r * 2, 0.2, sz ? 0.1 : a.r * 2], color: Math.floor(i / 4) % 2 ? 0x7a2a5c : 0x1f6a80 };
  });
  // Traffico in fondo al vuoto fra i due tetti.
  many(scene, cube(1, 1, 1), additive(0xffffff, 0.8), 46, (i) => {
    const lane = i % 4;
    return { at: [first.w / 2 + 1 + lane * 1.2, -24 + (lane % 2) * 3, -46 + chance(i, 7) * 84], size: [0.35, 0.12, 1.6 + chance(i, 8) * 2.4], color: lane < 2 ? 0xffd9a0 : 0xff3048 };
  });
}

// --- Rift: cinque isole, i ponti e il tempio in rovina --------------------------------------------------------------------

function rift(scene: THREE.Scene, map: ArenaMap, covers: Cover[]) {
  const islands = rooms(map) as Disc[];
  const [south, islet, west, east, temple] = islands;
  const crossings = links(map);
  /** Qui arriva un ponte: il bordo resta libero. */
  const landing = (x: number, z: number) => crossings.some((b) => { const [c, s] = [Math.cos(b.turn!), Math.sin(b.turn!)]; const [dx, dz] = [x - b.x, z - b.z]; return Math.abs(dx * c - dz * s) < b.w / 2 + 0.5 && Math.abs(dx * s + dz * c) < b.d / 2 + 0.6; });
  const slab = (g: G, x: number, z: number, w: number, d: number, turn: number, tone: number) => {
    trace(g, { x, z, w, d, turn });
    g.fillStyle = `rgb(${100 + tone * 30},${108 + tone * 26},${100 + tone * 22})`;
    g.fill();
    g.strokeStyle = 'rgba(16,28,22,.55)';
    g.lineWidth = 0.07;
    g.stroke();
  };
  ground(scene, islands, (g) => {
    islands.forEach((o, k) => {
      g.save();
      trace(g, o);
      g.clip();
      const bg = g.createRadialGradient(o.x, o.z, 0, o.x, o.z, o.r);
      const [inner, outer] = [['#5c7d3f', '#33552f'], ['#55794a', '#2f5138'], ['#3f7a4a', '#1f4a38'], ['#7f8a4a', '#4a5a30'], ['#5a7355', '#33503f']][k];
      bg.addColorStop(0, inner);
      bg.addColorStop(0.8, outer);
      bg.addColorStop(1, '#4a3d2a');
      g.fillStyle = bg;
      g.fillRect(o.x - o.r, o.z - o.r, o.r * 2, o.r * 2);
      // Chiazze d'erba e di terra.
      for (let i = 0; i < 70; i++) {
        const v = chance(i, 3 + k);
        g.fillStyle = v < 0.25 ? 'rgba(92,74,46,.22)' : v < 0.6 ? 'rgba(16,34,22,.2)' : 'rgba(170,200,90,.12)';
        g.beginPath();
        g.ellipse(o.x + (chance(i, 1 + k) - 0.5) * o.r * 2, o.z + (chance(i, 20 + k) - 0.5) * o.r * 2, 0.3 + chance(i, 4) * 1.3, 0.25 + chance(i, 5) * 0.8, chance(i, 6) * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    });
    // Sentieri di lastre dal centro di ogni isola ai suoi ponti.
    for (const b of crossings) {
      const [ux, uz] = [Math.sin(b.turn!), Math.cos(b.turn!)];
      for (const way of [-1, 1]) {
        const o = islands.find((f) => Math.hypot(b.x + (ux * way * b.d) / 2 - f.x, b.z + (uz * way * b.d) / 2 - f.z) < f.r)!;
        for (let t = 1.7, i = 0; t < o.r - 0.4; t += 1.05, i++) for (const k of [-0.6, 0.6]) slab(g, o.x - ux * way * t + uz * k, o.z - uz * way * t - ux * k, 1.05, 0.9, b.turn! + (chance(i, 8 + k) - 0.5) * 0.2, chance(i, 9 + k));
      }
    }
    // Piazza del tempio, a cerchi di pietra, e cerchio di rune da cui si parte.
    for (const [r, count, w] of [[6.4, 34, 1.1], [5.3, 28, 1.1], [4.2, 22, 1.1], [3.1, 16, 1.1], [2, 10, 1.1], [0.9, 5, 1]] as const) for (let i = 0; i < count; i++) if (chance(i, r) > 0.1) slab(g, temple.x + Math.sin((i / count) * Math.PI * 2) * r, temple.z + Math.cos((i / count) * Math.PI * 2) * r, w, 0.95, (i / count) * Math.PI * 2, chance(i, 12 + r) * 0.9);
    g.strokeStyle = 'rgba(110,240,220,.6)';
    g.lineWidth = 0.08;
    for (const o of [south, islet]) {
      const size = o === south ? 1 : 0.62;
      for (const r of [2.7, 2.2]) {
        g.beginPath();
        g.arc(o.x, o.z, r * size, 0, Math.PI * 2);
        g.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        trace(g, { x: o.x + Math.sin(a) * 2.45 * size, z: o.z + Math.cos(a) * 2.45 * size, w: 0.16, d: i % 2 ? 0.3 : 0.14, turn: a });
        g.stroke();
      }
    }
    // Fratture da cui escono i nemici: crepe di luce viola.
    map.entries.forEach((e, k) => {
      for (const [w, color] of [[0.75, 'rgba(190,90,255,.16)'], [0.34, 'rgba(20,6,34,.92)'], [0.12, 'rgba(230,170,255,.95)']] as const) {
        g.strokeStyle = color;
        g.lineWidth = w;
        for (let arm = 0; arm < 4; arm++) {
          let a = arm * 1.57 + chance(k, 40);
          let [x, z] = [e.x, e.z];
          g.beginPath();
          g.moveTo(x, z);
          for (let i = 0; i < 4; i++) {
            a += (chance(i + arm * 5, 41 + k) - 0.5) * 1.1;
            x += Math.sin(a) * 0.38;
            z += Math.cos(a) * 0.38;
            g.lineTo(x, z);
          }
          g.stroke();
        }
      }
    });
    shades(g, map);
  }, new THREE.MeshToonMaterial({ color: 0x4d4236 }), 1.6);

  const stone = new THREE.MeshToonMaterial({ color: 0x7d877c });
  // Ogni isola finisce sotto in una punta di roccia e ha i sassi lungo il bordo.
  many(scene, new THREE.ConeGeometry(1, 1, 12).rotateX(Math.PI), new THREE.MeshToonMaterial({ color: 0x3f372e }), islands.length, (i) => ({ at: [islands[i].x, -1.5 - islands[i].r * 0.8, islands[i].z], turn: i, size: [islands[i].r * 0.84, islands[i].r * 1.6, islands[i].r * 0.84] }));
  many(scene, rock(3), stone, 150, (i) => {
    const o = islands[i % 5];
    const a = (Math.floor(i / 5) / 30) * Math.PI * 2 + chance(i, 2) * 0.1;
    const s = 0.24 + chance(i, 1) * 0.34;
    const [x, z] = [o.x + Math.sin(a) * o.r, o.z + Math.cos(a) * o.r];
    return landing(x, z) ? null : { at: [x, 0.05, z], turn: chance(i, 3) * 6, size: [s * 1.35, s, s] };
  });
  // Ciuffi d'erba e fiori, più fitti a ovest; nessuno sui sentieri.
  const tuft = (i: number, k: number) => {
    const o = i % 3 ? [south, islet, west, east][i % 4] : west;
    const a = chance(i, k) * Math.PI * 2;
    const far = (0.35 + chance(i, k + 1) * 0.6) * o.r;
    const [x, z] = [o.x + Math.sin(a) * far, o.z + Math.cos(a) * far];
    return landing(x, z) || map.blocks.some((b) => Math.hypot(b.x - x, b.z - z) < b.r) ? null : { x, z };
  };
  many(scene, new THREE.ConeGeometry(0.07, 0.42, 4), new THREE.MeshToonMaterial({ color: 0xffffff }), 420, (i) => { const p = tuft(Math.floor(i / 3), 90); return p && { at: [p.x + (i % 3) * 0.13 - 0.13, 0.19, p.z + ((i * 7) % 3) * 0.1 - 0.1], turn: i, size: [1, 0.7 + chance(i, 92) * 0.7, 1], color: i % 2 ? 0x8fbf4a : 0x5f9a45 }; });
  many(scene, new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 80, (i) => { const p = tuft(i, 95); return p && { at: [p.x, 0.22, p.z], size: [1, 0.7, 1], color: [0xffd9f2, 0x9ff5ff, 0xffe9a0][i % 3] }; });

  // Ponti di assi con le corde. Le assi stanno a filo del prato: ombre e avvisi a terra devono vedersi anche qui sopra.
  const plank = new THREE.MeshToonMaterial({ color: 0xffffff });
  const rope = new THREE.MeshToonMaterial({ color: 0x6b4f30 });
  type Piece = NonNullable<ReturnType<Parameters<typeof many>[4]>>;
  const [planks, poles, ropes]: Piece[][] = [[], [], []];
  const add = (list: Piece[], count: number, place: (i: number) => Piece) => { for (let i = 0; i < count; i++) list.push(place(i)); };
  for (const [k, b] of crossings.entries()) {
    const [ux, uz] = [Math.sin(b.turn!), Math.cos(b.turn!)];
    // Le assi coprono solo il vuoto, più un passo per parte.
    const long = b.d - 2.6;
    const count = Math.round(long / 0.48);
    const at = (t: number, aside: number, y: number): [number, number, number] => [b.x + ux * t + uz * aside, y, b.z + uz * t - ux * aside];
    add(planks, count, (i) => ({ at: at((i / (count - 1) - 0.5) * long, (chance(i, 50 + k) - 0.5) * 0.12, -0.052 + chance(i, 51) * 0.01), turn: b.turn! + (chance(i, 52 + k) - 0.5) * 0.07, size: [b.w - 0.1 - chance(i, 53) * 0.25, 1, 0.43], color: [0x9a6b3e, 0x8a5e36, 0xa87a4a][Math.floor(chance(i, 54 + k) * 3)] }));
    const posts = Math.max(2, Math.round(long / 1.9)) + 1;
    add(poles, posts * 2, (i) => ({ at: at((Math.floor(i / 2) / (posts - 1) - 0.5) * long, (i % 2 ? 1 : -1) * (b.w / 2), 0.36), turn: b.turn!, size: [1, 1, 1] }));
    add(ropes, 4, (i) => ({ at: at(0, (i % 2 ? 1 : -1) * (b.w / 2), i < 2 ? 0.66 : 0.36), turn: b.turn!, size: [1, 1, long] }));
  }
  many(scene, cube(1, 0.14, 1), plank, planks.length, (i) => planks[i]).userData.walk = true;
  many(scene, cube(0.16, 0.75, 0.16), rope, poles.length, (i) => poles[i]);
  many(scene, cube(0.07, 0.07, 1), rope, ropes.length, (i) => ropes[i]);

  map.blocks.forEach((b, i) => {
    const add = prop(scene, covers, b, b.r, b.h);
    if (b.look === 'rock') {
      add(rock(10 + i), 0x7d877c, [0, b.h * 0.42, 0], { size: [b.r, b.h * 0.62, b.r * 0.92], tilt: [0, i, 0] });
      add(rock(30 + i), 0x6f9a35, [0, b.h * 0.86, 0], { size: [b.r * 0.72, 0.22, b.r * 0.66] });
    } else if (b.look === 'tree') {
      add(cylinder(0.32, 0.62, b.h * 0.7, 8), 0x5a4030, [0, b.h * 0.35, 0], { tilt: [0, 0, 0.06] });
      for (const [x, y, z, r] of [[0, 0.86, 0, 1.5], [-1.1, 0.72, 0.3, 1], [1, 0.76, -0.2, 1.1], [0.1, 0.7, 1, 0.9]]) add(rock(60 + Math.round(r * 10)), y > 0.8 ? 0x4fa05a : 0x3b8450, [x, b.h * y, z], { size: [r, r * 0.72, r] });
    } else if (b.look === 'obelisk') {
      add(cube(1.2, 0.35, 1.2), 0x6b746c, [0, 0.17, 0]);
      add(cylinder(0.3, 0.52, b.h - 0.6, 4), 0x8a9488, [0, b.h / 2, 0], { tilt: [0, Math.PI / 4, 0] });
      add(new THREE.OctahedronGeometry(0.34, 0), 0x7dfbe8, [0, b.h + 0.05, 0], { glow: true });
      for (const y of [0.9, 1.35, 1.8]) add(cube(0.34 - y * 0.08, 0.08, 0.08), 0x7dfbe8, [0, y, 0.4 - y * 0.07], { glow: true });
    } else {
      // Colonna scanalata: quella intera regge un capitello, quella spezzata finisce di sbieco.
      const whole = b.h > 2.5;
      add(cube(b.r * 2.1, 0.28, b.r * 2.1), 0x808a80, [0, 0.14, 0]);
      add(cylinder(b.r * 0.72, b.r * 0.82, b.h - 0.4, 9), 0xa3aca0, [0, b.h / 2, 0]);
      if (whole) add(cube(b.r * 2, 0.26, b.r * 2), 0x8f998e, [0, b.h - 0.1, 0]);
      else add(rock(80 + i), 0x8f998e, [0.05, b.h - 0.2, 0], { size: [b.r * 0.78, 0.35, b.r * 0.78] });
      if (i % 2) add(rock(90 + i), 0x6f9a35, [0, whole ? b.h + 0.06 : b.h * 0.5, b.r * 0.4], { size: [b.r * 0.8, 0.16, b.r * 0.6] });
    }
  });
  // Muri in rovina: file di blocchi, sempre più corte verso l'alto.
  map.walls.forEach((w, k) => {
    const add = prop(scene, covers, w, w.w / 2, w.h);
    const rows = Math.max(2, Math.round(w.h / 0.5));
    for (let y = 0; y < rows; y++) {
      const parts = 4;
      for (let i = 0; i < parts; i++) {
        if (y > 1 && chance(i + y * 4, 70 + k) < (y / rows) * 0.62) continue;
        const wide = w.w / parts;
        add(cube(wide - 0.05, w.h / rows - 0.04, w.d - chance(i + y * 7, 71) * 0.16), (i + y) % 2 ? 0x939d92 : 0x858f85, [(i + 0.5) * wide - w.w / 2 + (y % 2 ? 0.08 : -0.08), (y + 0.5) * (w.h / rows), 0]);
      }
    }
  });
  // Pezzi di colonna caduti lungo il bordo del tempio.
  many(scene, cylinder(0.42, 0.42, 1.1, 9).rotateZ(Math.PI / 2), stone, 7, (i) => { const a = 2.2 + i * 0.33; return { at: [temple.x + Math.sin(a) * 7.7, 0.3, temple.z + Math.cos(a) * 7.7], turn: a + chance(i, 77), size: [0.7 + chance(i, 78) * 0.8, 1, 1] }; });

  // Isolotti più in basso, dove combattono i compagni.
  const { asides } = map;
  many(scene, new THREE.ConeGeometry(1, 1.7, 10).rotateX(Math.PI), new THREE.MeshToonMaterial({ color: 0x4a4036 }), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.2 - a.r * 0.85, a.z], turn: i, size: [a.r, a.r, a.r] }; });
  many(scene, new THREE.CylinderGeometry(1, 0.95, 0.26, 14), new THREE.MeshToonMaterial({ color: 0xffffff }), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.13, a.z], turn: i, size: [a.r * 1.04, 1, a.r * 1.04], color: [0x3f6a3a, 0x4a7042, 0x35603f][i % 3] }; });
  many(scene, rock(5), stone, asides.length * 7, (i) => {
    const a = asides[Math.floor(i / 7)];
    const t = chance(i, 90) * 6.3;
    const s = 0.16 + chance(i, 91) * 0.24;
    return { at: [a.x + Math.sin(t) * a.r, a.y + 0.05, a.z + Math.cos(t) * a.r], turn: chance(i, 92) * 6, size: [s * 1.3, s, s] };
  });
  // Isole più piccole tutto intorno, con il loro prato e qualche albero.
  const island = (i: number) => {
    const a = (i / 34) * Math.PI * 2 * 3 + chance(i, 50);
    const far = 33 + chance(i, 51) * 34;
    return { x: Math.sin(a) * far, y: -17 + chance(i, 52) * 12, z: Math.cos(a) * far, r: 2 + chance(i, 53) * 4 };
  };
  many(scene, new THREE.ConeGeometry(1, 1.9, 9).rotateX(Math.PI), new THREE.MeshToonMaterial({ color: 0x5a5248 }), 34, (i) => { const o = island(i); return { at: [o.x, o.y - o.r * 0.95, o.z], turn: i, size: [o.r, o.r, o.r] }; });
  many(scene, new THREE.CylinderGeometry(1, 0.96, 0.24, 9), new THREE.MeshToonMaterial({ color: 0x55803f }), 34, (i) => { const o = island(i); return { at: [o.x, o.y + 0.1, o.z], turn: i, size: [o.r * 1.04, 2, o.r * 1.04] }; });
  many(scene, new THREE.ConeGeometry(0.7, 2.4, 7), new THREE.MeshToonMaterial({ color: 0x2f6a4a }), 68, (i) => {
    const o = island(i % 34);
    const a = chance(i, 60) * 6;
    return { at: [o.x + Math.sin(a) * o.r * 0.5, o.y + 1.4, o.z + Math.cos(a) * o.r * 0.5], size: [1, 0.8 + chance(i, 61) * 0.7, 1] };
  });
  // Le fratture nel cielo.
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i - 2.5) * 0.55;
    const shape = new THREE.Shape();
    const h = 16 + chance(i, 70) * 12;
    const side = (k: number, s: number) => shape.lineTo(s * (0.2 + chance(k, 71 + i) * 1.1) * Math.sin((k / 7) * Math.PI) + (chance(k, 80 + i) - 0.5) * 1.6, (k / 7 - 0.5) * h);
    shape.moveTo(0, -h / 2);
    for (let k = 1; k < 7; k++) side(k, 1);
    shape.lineTo(0, h / 2);
    for (let k = 6; k > 0; k--) side(k, -1);
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff9ad5 : 0x8dfff0, side: THREE.DoubleSide, forceSinglePass: true, fog: false, transparent: true, opacity: 0.75 }));
    mesh.position.set(Math.sin(a) * 52, -9 + chance(i, 72) * 5, Math.cos(a) * 52);
    mesh.rotation.y = a + Math.PI;
    scene.add(mesh);
  }
}

// --- Astral: le stanze della stazione orbitale ---------------------------------------------------------------------------

/** Sala, reattore, plancia, serra e stiva, nell'ordine dei pavimenti: colori, luce dei muri, scritta a terra e quanto sta sotto il centro. */
const ROOMS = [
  { name: 'K7', from: '#5b6b82', to: '#38465c', light: 0x6fd8ff, ink: '111,216,255', at: 0 },
  { name: 'REATTORE', from: '#6e5444', to: '#3d2f30', light: 0xff8a3a, ink: '255,150,70', at: 4.5 },
  { name: 'PLANCIA', from: '#3f5286', to: '#232f58', light: 0x7aa2ff, ink: '140,170,255', at: 3.4 },
  { name: 'SERRA', from: '#4c7a62', to: '#28483f', light: 0x6dff9e, ink: '130,255,170', at: 4.6 },
  { name: 'STIVA', from: '#7a6a48', to: '#463c2c', light: 0xffd24a, ink: '255,215,100', at: 0.3 },
];

function astral(scene: THREE.Scene, map: ArenaMap, covers: Cover[]) {
  const list = rooms(map) as Box[];
  const [hub, , , , hold] = list;
  const [table, reactor] = map.blocks;
  ground(scene, map.floors, (g) => {
    const plates = (f: Box, size: number, k: number) => {
      const [nx, nz] = [Math.round(f.w / size), Math.round(f.d / size)];
      const [w, d] = [f.w / nx, f.d / nz];
      for (let x = 0; x < nx; x++) {
        for (let z = 0; z < nz; z++) {
          const [px, pz] = [f.x - f.w / 2 + x * w, f.z - f.d / 2 + z * d];
          const v = chance(x * 31 + z, k);
          g.fillStyle = v < 0.2 ? 'rgba(8,14,24,.2)' : v > 0.88 ? 'rgba(210,230,255,.1)' : 'rgba(0,0,0,0)';
          g.fillRect(px, pz, w, d);
          g.strokeStyle = 'rgba(10,16,26,.55)';
          g.lineWidth = 0.06;
          g.strokeRect(px, pz, w, d);
          g.fillStyle = 'rgba(10,16,26,.55)';
          for (const [i, j] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]]) g.fillRect(px + i * w - 0.04, pz + j * d - 0.04, 0.08, 0.08);
        }
      }
    };
    // Corridoi: lamiera scura con una linea guida accesa.
    for (const f of links(map)) {
      g.fillStyle = '#2b3444';
      g.fillRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d);
      plates(f, 1.33, 7);
    }
    for (const f of links(map)) {
      const across = f.w > f.d;
      g.strokeStyle = 'rgba(111,216,255,.6)';
      g.lineWidth = 0.1;
      g.setLineDash([0.55, 0.4]);
      for (const k of [-1.35, 1.35]) {
        g.beginPath();
        g.moveTo(across ? f.x - f.w / 2 + 0.65 : f.x + k, across ? f.z + k : f.z - f.d / 2 + 0.65);
        g.lineTo(across ? f.x + f.w / 2 - 0.65 : f.x + k, across ? f.z + k : f.z + f.d / 2 - 0.65);
        g.stroke();
      }
      g.setLineDash([]);
    }
    list.forEach((f, k) => {
      const { from, to, ink, name, at } = ROOMS[k];
      const bg = g.createRadialGradient(f.x, f.z, 0, f.x, f.z, f.w * 0.75);
      bg.addColorStop(0, from);
      bg.addColorStop(1, to);
      g.fillStyle = bg;
      g.fillRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d);
      plates(f, k === 2 ? 1.6 : 2.2, k);
      g.strokeStyle = `rgba(${ink},.55)`;
      g.lineWidth = 0.12;
      trace(g, f, -0.45);
      g.stroke();
      if (k) write(g, name, f.x, f.z + at, 1.15, `rgba(${ink},.5)`);
    });
    // Sulle soglie strisce gialle e nere, e a terra il nome della stanza a cui si va.
    for (const [x, z, w, d] of [[-7.4, 0, 0.5, 4], [7.4, 0, 0.5, 4], [-11.6, 0, 0.5, 4], [11.6, 0, 0.5, 4], [0, -6.4, 4, 0.5], [0, 6.4, 4, 0.5], [0, -10.1, 4, 0.5], [0, 10.1, 4, 0.5], [-17.5, -6.4, 4, 0.5], [17.5, 6.4, 4, 0.5], [-6.9, -15.5, 0.5, 4], [6.9, 15.5, 0.5, 4]]) {
      const count = 10;
      for (let i = 0; i < count; i++) {
        g.fillStyle = i % 2 ? '#e0b23a' : '#1f2530';
        if (w > d) g.fillRect(x - w / 2 + (i * w) / count, z - d / 2, w / count, d);
        else g.fillRect(x - w / 2, z - d / 2 + (i * d) / count, w, d / count);
      }
    }
    for (const [k, x, z, turn] of [[1, -5.6, 0, -Math.PI / 2], [3, 5.6, 0, Math.PI / 2], [2, 0, -5, 0], [4, 0, 5, 0]]) write(g, ROOMS[k].name, x, z, 0.72, `rgba(${ROOMS[k].ink},.95)`, turn);
    // Piazzola della sala, alone caldo del reattore, corsie della stiva.
    g.strokeStyle = 'rgba(235,244,255,.55)';
    g.lineWidth = 0.16;
    for (const r of [2.5, 2.9]) {
      g.beginPath();
      g.arc(table.x, table.z, r, 0, Math.PI * 2);
      g.stroke();
    }
    const heat = g.createRadialGradient(reactor.x, reactor.z, 1, reactor.x, reactor.z, 4.4);
    heat.addColorStop(0, 'rgba(255,160,60,.75)');
    heat.addColorStop(1, 'rgba(255,110,30,0)');
    g.fillStyle = heat;
    g.fillRect(reactor.x - 4.4, reactor.z - 4.4, 8.8, 8.8);
    for (let i = 0; i < 28; i++) {
      g.beginPath();
      g.strokeStyle = i % 2 ? '#e0b23a' : '#1f2530';
      g.lineWidth = 0.3;
      g.arc(reactor.x, reactor.z, 2.1, (i / 28) * Math.PI * 2, ((i + 1) / 28) * Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,215,100,.4)';
    g.lineWidth = 0.12;
    for (const x of [-3, 0, 3]) g.strokeRect(hold.x + x - 1.3, hold.z + 1.6, 2.6, 2.8);
    // Portelli da cui entrano i nemici.
    for (const e of map.entries) {
      g.beginPath();
      g.arc(e.x, e.z, 0.95, 0, Math.PI * 2);
      g.fillStyle = '#141a26';
      g.fill();
      g.strokeStyle = '#ff5a3a';
      g.lineWidth = 0.12;
      g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath();
        g.moveTo(e.x + Math.sin(a) * 0.2, e.z + Math.cos(a) * 0.2);
        g.lineTo(e.x + Math.sin(a + 0.7) * 0.9, e.z + Math.cos(a + 0.7) * 0.9);
        g.stroke();
      }
    }
    shades(g, map);
  }, new THREE.MeshToonMaterial({ color: 0x39455a }), 1.4);

  // Muri alti sul fondo e bassi davanti: dall'alto si vede sempre dentro le stanze.
  const near = (e: Edge) => list.reduce((a, f, i) => (Math.hypot(e.x - f.x, e.z - f.z) < Math.hypot(e.x - list[a].x, e.z - list[a].z) ? i : a), 0);
  const HEIGHT = { n: 2.1, w: 1.15, e: 1.15, s: 0.4 };
  const edges = outline(map.floors as Box[]);
  fence(scene, edges, new THREE.MeshToonMaterial({ color: 0x93a1b6 }), (e) => HEIGHT[e.side], (e) => ROOMS[near(e)].light);
  // Sui muri di fondo pannelli, finestre e una fascia colorata.
  const panels = edges.filter((e) => e.side === 'n').flatMap((e) => Array.from({ length: Math.floor(e.long / 1.7) }, (_, i, all = Math.floor(e.long / 1.7)) => ({ x: e.x + (i - (all - 1) / 2) * 1.7, z: e.z, light: ROOMS[near(e)].light, i })));
  many(scene, cube(1.35, 0.7, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }), panels.length, (i) => { const p = panels[i]; return { at: [p.x, 1.4, p.z + 0.19], size: [1, 1, 1], color: chance(i, 5) < 0.35 ? 0x18243a : new THREE.Color(p.light).lerp(new THREE.Color(0xffffff), 0.35).getHex() }; });
  many(scene, cube(1.35, 0.5, 0.08), new THREE.MeshToonMaterial({ color: 0x66758a }), panels.length, (i) => ({ at: [panels[i].x, 0.45, panels[i].z + 0.19], size: [1, 1, 1] }));

  for (const b of map.blocks) {
    const add = prop(scene, covers, b, b.r, b.h);
    if (b.look === 'table') {
      // Tavolo con il pianeta in rilievo di luce.
      add(cylinder(b.r, b.r * 0.72, b.h, 18), 0x4a586c, [0, b.h / 2, 0]);
      add(cylinder(b.r * 0.86, b.r * 0.86, 0.05, 24), 0x123a55, [0, b.h + 0.02, 0], { glow: true });
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 10), additive(0x6fd8ff, 0.4));
      const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 1), new THREE.MeshBasicMaterial({ color: 0xbff0ff, wireframe: true, transparent: true, opacity: 0.55 }));
      for (const m of [globe, wire]) {
        m.position.set(b.x, b.h + 0.85, b.z);
        scene.add(m);
      }
    } else {
      // Reattore: nucleo acceso fra due corone.
      add(cylinder(b.r, b.r * 1.02, 0.7, 16), 0x5a4a48, [0, 0.35, 0]);
      add(cylinder(b.r * 0.62, b.r * 0.62, b.h - 0.9, 16), 0xffb060, [0, b.h / 2, 0], { glow: true });
      add(cylinder(b.r * 0.96, b.r, 0.5, 16), 0x5a4a48, [0, b.h - 0.25, 0]);
      for (let i = 0; i < 6; i++) add(cube(0.2, b.h - 0.9, 0.3), 0x3a2f32, [Math.sin((i / 6) * Math.PI * 2) * b.r * 0.84, b.h / 2, Math.cos((i / 6) * Math.PI * 2) * b.r * 0.84], { tilt: [0, (i / 6) * Math.PI * 2, 0] });
      for (const y of [0.72, b.h - 0.52]) add(new THREE.TorusGeometry(b.r * 0.98, 0.05, 6, 30), 0xff8a3a, [0, y, 0], { glow: true, tilt: [Math.PI / 2, 0, 0] });
    }
  }
  map.walls.forEach((w, k) => {
    const add = prop(scene, covers, w, Math.max(w.w, w.d) / 2, w.h);
    const wide = w.w > w.d;
    if (w.look === 'console') {
      add(cube(w.w, w.h * 0.8, w.d), 0x3c4a6a, [0, w.h * 0.4, 0]);
      const count = Math.round(Math.max(w.w, w.d) / 0.85);
      for (let i = 0; i < count; i++) {
        const at = ((i + 0.5) / count - 0.5) * Math.max(w.w, w.d);
        add(cube(0.7, 0.06, 0.62), [0x7aa2ff, 0x6fffd0, 0xff8ab0][(i + k) % 3], [wide ? at : 0, w.h * 0.86, wide ? 0 : at], { glow: true, tilt: [0.32, 0, 0] });
      }
    } else if (w.look === 'planter') {
      // Vasca con le piante della serra.
      add(cube(w.w, w.h * 0.7, w.d), 0xb9c6cf, [0, w.h * 0.35, 0]);
      add(cube(w.w - 0.2, 0.06, w.d - 0.2), 0x3a2a20, [0, w.h * 0.72, 0]);
      const count = Math.round(Math.max(w.w, w.d) / 0.62);
      for (let i = 0; i < count; i++) {
        const at = ((i + 0.5) / count - 0.5) * (Math.max(w.w, w.d) - 0.2);
        const s = 0.36 + chance(i, 60 + k) * 0.2;
        add(rock(20 + (i % 3)), [0x4fb06a, 0x7ac74f, 0x2f8f6a][(i + k) % 3], [wide ? at : 0, w.h * 0.72 + s * 0.6, wide ? 0 : at], { size: [s, s * 1.2, s] });
      }
    } else {
      // Casse legate, una sopra l'altra.
      add(cube(w.w, w.h * 0.62, w.d), 0xb0803a, [0, w.h * 0.31, 0]);
      add(cube(w.w * 0.6, w.h * 0.36, w.d * 0.7), 0x7d8a99, [w.w * 0.12, w.h * 0.81, 0], { tilt: [0, 0.2, 0] });
      for (const x of [-0.3, 0.3]) add(cube(0.12, w.h * 0.63, w.d + 0.04), 0x4a3a22, [x * w.w, w.h * 0.315, 0]);
      add(cube(0.5, 0.3, 0.05), 0xffd24a, [0, w.h * 0.34, w.d / 2 + 0.02], { glow: true });
    }
  });
  // Cupola di vetro accennata sopra la sala, fuori dalla vista del gioco: solo l'anello a terra che la regge.
  const rim = new THREE.Mesh(new THREE.TorusGeometry(Math.hypot(hub.w, hub.d) / 2 + 0.6, 0.35, 8, 64), new THREE.MeshToonMaterial({ color: 0x5a6880 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.9;
  scene.add(rim);

  // Piattaforme di attracco, dove combattono i compagni: un braccio le tiene dal basso.
  const { asides } = map;
  many(scene, new THREE.CylinderGeometry(1, 0.86, 0.5, 8), new THREE.MeshToonMaterial({ color: 0x4d5b74 }), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 0.25, a.z], turn: Math.PI / 8, size: [a.r * 1.08, 1, a.r * 1.08] }; });
  many(scene, new THREE.CylinderGeometry(0.35, 0.6, 5, 7), new THREE.MeshToonMaterial({ color: 0x39455a }), asides.length, (i) => { const a = asides[i]; return { at: [a.x, a.y - 2.8, a.z], size: [1, 1, 1] }; });
  many(scene, new THREE.RingGeometry(0.93, 1, 8, 1, Math.PI / 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), asides.length * 2, (i) => { const a = asides[i >> 1]; const s = i % 2 ? a.r * 0.5 : a.r * 1.05; return { at: [a.x, a.y + 0.02, a.z], size: [s, 1, s], color: i % 2 ? 0x5d6f8e : 0xe0b23a }; });

  // L'anello della stazione, i bracci che lo reggono e le finestre accese.
  const hull = new THREE.MeshToonMaterial({ color: 0x66758a });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(34, 2.1, 10, 72), hull);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -7;
  scene.add(ring);
  many(scene, new THREE.BoxGeometry(1, 1, 1), hull, 6, (i) => { const a = (i / 6) * Math.PI * 2 + 0.3; return { at: [Math.sin(a) * 25, -5, Math.cos(a) * 25], turn: a, size: [1.8, 1.3, 20] }; });
  many(scene, new THREE.BoxGeometry(0.7, 0.16, 0.5), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), 110, (i) => {
    const a = (i / 110) * Math.PI * 2;
    return chance(i, 5) < 0.3 ? null : { at: [Math.sin(a) * 33.4, -4.98, Math.cos(a) * 33.4], turn: a, size: [1, 1, 1] };
  });
  many(scene, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshToonMaterial({ color: 0x2f5fa8 }), 8, (i) => { const a = (Math.floor(i / 2) / 4) * Math.PI * 2 + 0.8 + (i % 2) * 0.24; return { at: [Math.sin(a) * 45, -7, Math.cos(a) * 45], turn: a, size: [7, 0.2, 14] }; });

  // Il pianeta sotto la stazione, con il mare di nubi, e le stelle.
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(46, 40, 28),
    new THREE.MeshBasicMaterial({
      fog: false,
      map: canvasTexture(512, (g, n) => {
        for (let y = 0; y < n; y++) {
          const v = Math.sin(y * 0.055) + Math.sin(y * 0.021 + 1) * 1.4 + Math.sin(y * 0.14) * 0.35;
          g.fillStyle = `hsl(${198 + v * 9} ${48 + v * 5}% ${27 + v * 5}%)`;
          g.fillRect(0, y, n, 1);
        }
        for (let i = 0; i < 90; i++) {
          g.fillStyle = `rgba(205,236,255,${0.04 + chance(i, 1) * 0.1})`;
          g.beginPath();
          g.ellipse(chance(i, 2) * n, chance(i, 3) * n, 20 + chance(i, 4) * 60, 2 + chance(i, 5) * 6, 0, 0, Math.PI * 2);
          g.fill();
        }
      }),
    }),
  );
  planet.position.set(-26, -74, -44);
  planet.rotation.z = 0.4;
  scene.add(planet);
  const spots: number[] = [];
  for (let i = 0; i < 700; i++) {
    const a = chance(i, 1) * Math.PI * 2;
    const y = -1 + chance(i, 2) * 1.15;
    const flat = Math.sqrt(Math.max(0, 1 - y * y));
    spots.push(Math.sin(a) * flat * 105, y * 105, Math.cos(a) * flat * 105);
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xdfeaff, size: 0.55, fog: false })));
}

type Light = { sky: number; hemisphere: [sky: number, ground: number, strength: number]; key: number };
const LIGHTS: Record<Mission['place'], Light> = {
  eclipse: { sky: 0x0b0620, hemisphere: [0xb3a6ff, 0x2c1544, 2.1], key: 0xfff0dd },
  rift: { sky: 0x1d4a50, hemisphere: [0xd6f5e4, 0x33402c, 2.2], key: 0xffe2b0 },
  astral: { sky: 0x04060d, hemisphere: [0xcfe0ff, 0x222c3c, 2.1], key: 0xffffff },
  volcano: { sky: 0x3a1410, hemisphere: [0xffd9c0, 0x7a2a14, 2.2], key: 0xffc890 },
  bridge: { sky: 0x86abc2, hemisphere: [0xeaf6ff, 0x6a8296, 2.3], key: 0xfff4e6 },
  park: { sky: 0x4a2a56, hemisphere: [0xffdcea, 0x4a3458, 2.2], key: 0xffd6a4 },
};

/** Costruisce il campo della missione con le sue luci. Restituisce gli oggetti che possono coprire qualcuno. */
export function buildScenery(scene: THREE.Scene, { place, map, sky: mood }: Mission): Cover[] {
  const { hemisphere, key: color, ...light } = LIGHTS[place];
  const sky = mood ?? light.sky;
  const covers: Cover[] = [];
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 30, 75);
  scene.add(new THREE.HemisphereLight(...hemisphere));
  const key = new THREE.DirectionalLight(color, 2.3);
  key.position.set(5, 10, 6);
  scene.add(key);
  ({ eclipse, rift, astral, volcano, bridge: icebridge, park: funfair })[place](scene, map, covers);
  for (const o of scene.children) if (o instanceof THREE.Group) fuse(o);
  return covers;
}
