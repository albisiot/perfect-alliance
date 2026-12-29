/**
 * Aspetto 3D dei superboss e dei loro servitori (D-101). Come per gli eroi, una riga di parole di `parts.ts` dà il corpo;
 * i superboss aggiungono a mano ciò che li rende riconoscibili dall'alto, ripreso dai loro emblemi (`BossSigil.tsx`):
 * elmo con le punte, occhio incoronato, corna, tre teste, disco nero, insetto, corona, testa liscia, cervello, orologio.
 * Nessuno ha un volto umano. Coordinate e ossa sono quelle di `parts.ts`.
 */
import * as THREE from 'three';
import { ball, box, noise, rock, type Costume } from './costume';
import { cone, cyl, octa, plate, ring, SIDES } from './parts';

type V3 = [number, number, number];
const PI = Math.PI;

export type FoeLook = {
  scale: number;
  rim: number;
  /** Metri da terra per chi sta sospeso. */
  hover?: number;
  idle?: 'Idle_Loop' | 'Sword_Idle';
  line: string;
  more?: (c: Costume) => void;
};

/** Cilindro da un punto a un altro: zampe, colli e punte che non stanno dritti. */
function limb(c: Costume, bone: string, color: number, from: V3, to: V3, r0: number, r1: number, glow = 0) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const d = b.clone().sub(a);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  c.piece(cyl(r1, r0, d.length(), 7), bone, color, { at: a.add(b).multiplyScalar(0.5).toArray() as V3, turn: [turn.x, turn.y, turn.z], glow });
}
/** Fila di palle lungo una curva: code, tentacoli, colli. */
function chain(c: Costume, bone: string, colors: number[], n: number, at: (k: number) => V3, r: (k: number) => number, glow = 0) {
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const s = r(k);
    c.piece(ball(1, 1), bone, colors[i % colors.length], { at: at(k), size: [s, s, s], glow });
  }
}
/** Tubo continuo che si assottiglia lungo una curva: tentacoli e nervi. */
function tube(c: Costume, bone: string, color: number, n: number, at: (k: number) => V3, r0: number, r1: number, glow = 0) {
  const r = (k: number) => r0 + (r1 - r0) * k;
  for (let i = 0; i < n; i++) limb(c, bone, color, at(i / n), at((i + 1) / n), r(i / n) * 1.06, r((i + 1) / n), glow);
}
const around = (n: number, r: number, i: number): [number, number] => [Math.sin((i / n) * PI * 2) * r, Math.cos((i / n) * PI * 2) * r];

/** Elmo chiuso con le punte, spallacci chiodati e la fornace accesa nel petto. */
function tiranno(c: Costume) {
  const [iron, dark, fire] = [0x5a6070, 0x2c303c, 0xff6a1a];
  c.piece(cyl(0.17, 0.2, 0.34, 8), 'Head', iron, { at: [0, 1.79, 0.01], vary: 0.1 });
  c.piece(cone(0.19, 0.2, 8), 'Head', iron, { at: [0, 2.05, 0.01], vary: 0.1 });
  c.piece(box(0.3, 0.045, 0.06), 'Head', fire, { at: [0, 1.83, 0.17], glow: 1.8 });
  for (const x of [-0.08, 0, 0.08]) c.piece(box(0.025, 0.13, 0.03), 'Head', dark, { at: [x, 1.71, 0.19] });
  c.piece(cone(0.05, 0.42, 5), 'Head', dark, { at: [0, 2.24, -0.02], turn: [-0.2, 0, 0] });
  for (const [s, x] of SIDES) {
    limb(c, 'Head', dark, [x * 0.15, 1.88, 0], [x * 0.36, 2.02, 0.02], 0.055, 0.045);
    limb(c, 'Head', dark, [x * 0.36, 2.02, 0.02], [x * 0.4, 2.36, 0.08], 0.045, 0.004);
    const shoulder = `clavicle_${s}`;
    c.piece(ball(1, 1), shoulder, iron, { at: [x * 0.36, 1.58, -0.03], size: [0.25, 0.19, 0.25], vary: 0.1 });
    c.piece(ring(0.24, 0.025, 18), shoulder, fire, { at: [x * 0.36, 1.53, -0.03], turn: [PI / 2, 0, 0], glow: 1.2 });
    for (const [px, pz] of [[0.28, 0.1], [0.42, 0.06], [0.36, -0.16]]) c.piece(cone(0.05, 0.26, 5), shoulder, dark, { at: [x * px, 1.82, pz], turn: [pz, 0, -x * (px - 0.3) * 3] });
    c.piece(box(0.24, 0.24, 0.26), `hand_${s}`, iron, { at: [x * 0.84, 1.42, -0.03], vary: 0.12 });
    for (const y of [-0.07, 0.07]) c.piece(cone(0.035, 0.14, 5), `hand_${s}`, fire, { at: [x * 1.0, 1.42 + y, -0.03], turn: [0, 0, -x * (PI / 2)], glow: 0.9 });
  }
  for (const y of [1.28, 1.36, 1.44]) c.piece(box(0.22, 0.03, 0.05), 'spine_03', fire, { at: [0, y, 0.18], glow: 1.7 });
}

/** Un occhio enorme al posto della testa, corona di punte, colletto a raggiera e capelli d'ombra. */
function regina(c: Costume) {
  const [night, violet, pale] = [0x1c0c30, 0x5a2a90, 0xf6ecff];
  c.piece(ball(1, 2), 'Head', pale, { at: [0, 1.82, 0.02], size: [0.24, 0.2, 0.2], glow: 0.35 });
  c.piece(ball(1, 2), 'Head', 0xc22bff, { at: [0, 1.82, 0.17], size: [0.115, 0.115, 0.07], glow: 1.5 });
  c.piece(ball(1, 1), 'Head', 0x08000e, { at: [0, 1.82, 0.225], size: [0.03, 0.095, 0.03] });
  for (const s of [1, -1]) c.piece(new THREE.SphereGeometry(1, 18, 6, 0, PI * 2, 0, 1.05), 'Head', night, { at: [0, 1.82, 0.01], size: [0.265, 0.225 * s, 0.235], turn: [-0.25 * s, 0, 0] });
  for (let i = 0; i < 9; i++) {
    const [x, z] = around(9, 0.17, i);
    limb(c, 'Head', violet, [x, 1.96, z], [x * 1.55, 2.28 + (i % 2 ? 0 : 0.12), z * 1.55], 0.035, 0.004, 0.5);
  }
  for (let i = 0; i < 9; i++) {
    const a = ((i - 4) / 4) * 1.75;
    c.piece(plate([[-0.05, 0], [0.05, 0], [0, 0.5]]), 'spine_03', i % 2 ? violet : night, { at: [Math.sin(a) * 0.16, 1.52 + Math.cos(a) * 0.1, -0.12], turn: [-0.3, 0, -a], glow: i % 2 ? 0.35 : 0 });
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.06;
    limb(c, 'hair', night, [x, 1.86, -0.16], [x * 2.1, 0.95 + noise(i) * 0.2, -0.28], 0.07, 0.01);
  }
  // Occhi più piccoli che le girano intorno.
  for (let i = 0; i < 6; i++) {
    const [x, z] = around(6, 0.72, i);
    const y = 1 + noise(i + 5) * 0.8;
    c.piece(ball(1, 1), 'orbit', pale, { at: [x, y, z], size: [0.075, 0.075, 0.075], glow: 0.4 });
    c.piece(ball(1, 1), 'orbit', 0xc22bff, { at: [x * 1.07, y, z * 1.07], size: [0.045, 0.045, 0.045], glow: 1.6 });
  }
}

/** Teschio con corna enormi, petto spaccato dalla lava e ali di pipistrello. */
function sovrano(c: Costume) {
  const [hide, ember] = [0x4a1210, 0xff4a14];
  c.piece(ball(1, 1), 'spine_03', hide, { at: [0, 1.38, 0], size: [0.31, 0.22, 0.2], vary: 0.14 });
  for (const [s, x] of SIDES) {
    // Le corna escono di lato, risalgono e finiscono accese.
    const horn: V3[] = [[x * 0.1, 1.86, -0.02], [x * 0.3, 1.93, -0.04], [x * 0.46, 2.08, 0], [x * 0.48, 2.3, 0.08], [x * 0.38, 2.5, 0.16]];
    for (let i = 0; i < 4; i++) limb(c, 'Head', i === 3 ? ember : 0x2a2022, horn[i], horn[i + 1], 0.085 - i * 0.02, 0.065 - i * 0.02, i === 3 ? 1.2 : 0);
    c.piece(rock(4), `clavicle_${s}`, hide, { at: [x * 0.33, 1.54, -0.03], size: [0.2, 0.17, 0.19], vary: 0.18 });
    for (let i = 0; i < 3; i++) c.piece(cone(0.04, 0.2, 5), `clavicle_${s}`, 0x2a2022, { at: [x * (0.26 + i * 0.09), 1.74 - i * 0.03, -0.04], turn: [0, 0, -x * i * 0.3] });
    c.piece(rock(6), `lowerarm_${s}`, hide, { at: [x * 0.62, 1.43, -0.06], size: [0.17, 0.12, 0.13], vary: 0.18 });
    c.piece(rock(7), `hand_${s}`, 0x2a2022, { at: [x * 0.84, 1.42, -0.04], size: [0.13, 0.11, 0.13], vary: 0.18 });
    // Ali: membrana tesa fra tre dita.
    const bone = `wing_${s}`;
    const wing = (points: [number, number][], color: number, glow = 0) => c.piece(plate(points), bone, color, { at: [x * 0.08, 1.45, -0.2], turn: [0, x * 0.35, 0], size: [x, 1, 1], glow });
    wing([[0, 0.05], [0.5, 0.62], [1.05, 0.5], [0.86, 0.12], [0.9, -0.38], [0.55, -0.12], [0.42, -0.6], [0.2, -0.2], [0, -0.3]], 0x6a1410);
    limb(c, bone, 0x2a2022, [x * 0.1, 1.5, -0.21], [x * 0.55, 2.07, -0.38], 0.04, 0.03);
    limb(c, bone, 0x2a2022, [x * 0.55, 2.07, -0.38], [x * 1.05, 1.95, -0.56], 0.03, 0.008);
  }
  for (const [x, y, w, r] of [[0, 1.42, 0.22, 0.9], [0.04, 1.33, 0.2, -0.7], [-0.05, 1.25, 0.16, 0.5], [0.09, 1.46, 0.12, -1.2]]) c.piece(box(w, 0.022, 0.02), 'spine_03', ember, { at: [x, y, 0.2], turn: [0, 0, r], glow: 1.9 });
  for (let i = 0; i < 12; i++) c.piece(cone(0.05, 0.24 + noise(i) * 0.14, 5), 'Head', i % 2 ? ember : 0xffa42a, { at: [(noise(i + 3) - 0.5) * 0.18, 1.98 + noise(i + 7) * 0.08, -0.12 - noise(i + 9) * 0.1], turn: [-0.7, 0, (noise(i + 2) - 0.5) * 0.9], glow: 1.4 });
}

/** Tre colli lunghi con le fauci aperte su un corpo massiccio; le teste di lato si muovono da sole. */
function idra(c: Costume) {
  const [green, dark, belly, fang] = [0x3f9a4a, 0x256a3a, 0xc6d878, 0xfff6d8];
  c.piece(ball(1, 2), 'spine_02', green, { at: [0, 1.22, -0.04], size: [0.34, 0.36, 0.3] });
  c.piece(ball(1, 2), 'spine_02', belly, { at: [0, 1.2, 0.09], size: [0.24, 0.32, 0.22] });
  const head = (bone: string, from: V3, mid: V3, to: V3, turn: number) => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...from), new THREE.Vector3(...mid), new THREE.Vector3(...to));
    chain(c, bone, [green, green, dark], 11, (k) => curve.getPoint(k).toArray() as V3, (k) => 0.15 - k * 0.055);
    const [x, y, z] = to;
    const [sx, cz] = [Math.sin(turn), Math.cos(turn)];
    const put = (g: THREE.BufferGeometry, color: number, [a, b, d]: V3, size: V3 = [1, 1, 1], lean: V3 = [0, 0, 0], glow = 0) =>
      c.piece(g, bone, color, { at: [x + a * cz + d * sx, y + b, z - a * sx + d * cz], size, turn: [lean[0], lean[1] + turn, lean[2]], glow });
    put(ball(1, 1), green, [0, 0.03, 0.05], [0.13, 0.11, 0.15]);
    // Muso sopra e mandibola aperta.
    put(box(0.17, 0.07, 0.24), green, [0, 0.04, 0.24]);
    put(box(0.15, 0.045, 0.22), dark, [0, -0.1, 0.2], [1, 1, 1], [0.35, 0, 0]);
    put(box(0.11, 0.02, 0.18), 0xd8304a, [0, -0.065, 0.2], [1, 1, 1], [0.3, 0, 0], 0.4);
    for (const s of [-1, 1]) {
      put(ball(1, 1), 0xffe04a, [s * 0.085, 0.1, 0.13], [0.032, 0.026, 0.026], [0, 0, 0], 1.8);
      put(cone(0.018, 0.09, 4), fang, [s * 0.06, -0.03, 0.33], [1, 1, 1], [PI, 0, 0]);
      put(cone(0.03, 0.2, 4), dark, [s * 0.09, 0.16, -0.05], [1, 1, 1], [-0.8, 0, -s * 0.4]);
    }
    for (let i = 0; i < 4; i++) {
      const p = curve.getPoint(0.25 + i * 0.2);
      c.piece(cone(0.03, 0.16, 4), bone, 0xe86a3a, { at: [p.x, p.y + 0.06, p.z - 0.13], turn: [-1, 0, 0], glow: 0.2 });
    }
  };
  head('Head', [0, 1.42, 0], [0, 1.85, -0.18], [0, 2.12, 0.14], 0);
  head('wing_l', [0.16, 1.44, -0.02], [0.52, 1.7, -0.2], [0.62, 2.0, 0.1], 0.45);
  head('wing_r', [-0.16, 1.44, -0.02], [-0.52, 1.7, -0.2], [-0.62, 1.94, 0.1], -0.45);
}

/** Disco nero con la corona di luce al posto della testa; il corpo è cielo notturno. */
function eclissi(c: Costume) {
  const [black, sun, pale] = [0x06030c, 0xffa020, 0xfff0c0];
  const y = 1.92;
  c.piece(ball(1, 3), 'Head', black, { at: [0, y, 0], size: [0.3, 0.3, 0.3] });
  c.piece(ring(0.33, 0.035, 40), 'Head', sun, { at: [0, y, 0], glow: 2 });
  c.piece(ring(0.36, 0.014, 40), 'Head', pale, { at: [0, y, 0], glow: 2 });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * PI * 2;
    const long = i % 2 ? 0.16 : 0.34;
    c.piece(cone(0.035, long, 4), 'Head', i % 2 ? pale : sun, { at: [Math.sin(a) * (0.37 + long / 2), y + Math.cos(a) * (0.37 + long / 2), 0], turn: [0, 0, -a], glow: 1.7 });
  }
  // L'ultimo spicchio di sole ancora scoperto.
  c.piece(new THREE.TorusGeometry(0.29, 0.03, 6, 16, 1.9), 'Head', pale, { at: [0, y, 0.09], turn: [0, 0.25, -0.5], glow: 2 });
  for (const [s, x] of SIDES) {
    c.piece(ring(0.12, 0.02, 18), `clavicle_${s}`, sun, { at: [x * 0.24, 1.5, -0.04], turn: [0, PI / 2, 0], glow: 1.4 });
    c.piece(ball(1, 2), `hand_${s}`, sun, { at: [x * 0.86, 1.42, 0], size: [0.1, 0.1, 0.1], glow: 1.5 });
  }
  // Pianeti in orbita.
  for (const [i, color, r] of [[0, 0x7a4ac8, 0.12], [1, 0xc85a3a, 0.09], [2, 0x4a8ac8, 0.1]] as const) {
    const [x, z] = around(3, 0.95, i);
    c.piece(ball(1, 2), 'orbit', color, { at: [x, 1.1 + i * 0.25, z], size: [r, r, r], glow: 0.3 });
  }
  c.piece(ring(0.95, 0.008, 48), 'orbit', sun, { at: [0, 1.3, 0], turn: [PI / 2 - 0.25, 0, 0], glow: 1 });
}

/** Regina insetto: addome a strisce pieno di uova, sei arti e una raggiera di antenne. */
function matrona(c: Costume) {
  const [shell, lime] = [0x5a2f78, 0xc8f04a];
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const s = 0.17 + Math.sin(k * PI * 0.85) * 0.19;
    c.piece(ball(1, 1), 'tail', i % 2 ? lime : shell, { at: [0, 0.98 - k * 0.42, -0.14 - k * 0.95], size: [s, s * 0.85, 0.14], glow: i % 2 ? 0.55 : 0, vary: i % 2 ? 0 : 0.1 });
  }
  c.piece(cone(0.05, 0.3, 6), 'tail', 0x2a1238, { at: [0, 0.52, -1.24], turn: [-1.9, 0, 0] });
  c.piece(ball(1, 1), 'spine_03', shell, { at: [0, 1.4, -0.03], size: [0.25, 0.2, 0.19], vary: 0.12 });
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.15;
    limb(c, 'Head', i % 2 ? lime : shell, [Math.sin(a) * 0.1, 1.84, -0.03], [Math.sin(a) * 0.42, 1.84 + Math.cos(a) * 0.48, -0.1], 0.028, 0.004, i % 2 ? 0.9 : 0);
  }
  for (const [s, x] of SIDES) {
    c.piece(cone(0.13, 0.36, 5), `clavicle_${s}`, shell, { at: [x * 0.36, 1.62, -0.04], turn: [0, 0, -x * 0.9], vary: 0.12 });
    // Falci sugli avambracci.
    c.piece(plate([[0, 0], [0.34, 0.05], [0.5, 0.26], [0.26, 0.17], [0, 0.1]], 0.03), `lowerarm_${s}`, lime, { at: [x * 0.52, 1.46, -0.07], size: [x, 1, 1], glow: 0.5 });
    // Zampe in più, a terra.
    for (const [z, far] of [[0.1, 0.5], [-0.16, 0.56]]) {
      limb(c, 'pelvis', shell, [x * 0.1, 0.96, z * 0.5], [x * far, 1.08, z * 2.2], 0.045, 0.035);
      limb(c, 'pelvis', shell, [x * far, 1.08, z * 2.2], [x * (far + 0.18), 0.12, z * 2.8], 0.035, 0.01);
    }
  }
}

/** Cappuccio vuoto con due occhi, corona altissima e manto che finisce in nebbia. */
function spettrale(c: Costume) {
  const [cloth, teal, gold] = [0x1c4a52, 0x7dffe0, 0xe8c45a];
  c.piece(ball(1, 2), 'Head', 0x020a0c, { at: [0, 1.77, 0.03], size: [0.14, 0.17, 0.13] });
  c.piece(new THREE.SphereGeometry(1, 18, 12, PI * 0.8, PI * 1.4), 'Head', cloth, { at: [0, 1.77, -0.01], size: [0.2, 0.23, 0.2] });
  for (const s of [-1, 1]) c.piece(ball(1, 1), 'Head', teal, { at: [s * 0.055, 1.79, 0.145], size: [0.03, 0.048, 0.02], turn: [0, 0, s * 0.25], glow: 2.2 });
  // Mandibola d'osso.
  c.piece(box(0.13, 0.03, 0.04), 'Head', 0xcfe8dc, { at: [0, 1.655, 0.13], glow: 0.2 });
  for (let i = 0; i < 5; i++) c.piece(box(0.014, 0.035, 0.014), 'Head', 0xeafff4, { at: [(i - 2) * 0.026, 1.685, 0.15], glow: 0.3 });
  c.piece(new THREE.CylinderGeometry(0.2, 0.185, 0.08, 16, 1, true), 'Head', gold, { at: [0, 1.96, -0.01], glow: 0.35 });
  for (let i = 0; i < 9; i++) {
    const [x, z] = around(9, 0.195, i);
    limb(c, 'Head', gold, [x, 1.98, z - 0.01], [x * 1.25, 2.22 + (i % 3 ? 0 : 0.16), z * 1.25 - 0.01], 0.03, 0.004, 0.35);
    if (i % 3 === 0) c.piece(octa(), 'Head', teal, { at: [x * 1.05, 1.97, z * 1.05], size: [0.03, 0.04, 0.03], glow: 1.8 });
  }
  c.piece(new THREE.CylinderGeometry(0.13, 0.34, 0.3, 14, 1, true), 'spine_03', cloth, { at: [0, 1.46, -0.03], size: [1, 1, 0.8] });
  for (const [s, x] of SIDES) {
    c.piece(new THREE.CylinderGeometry(0.06, 0.17, 0.4, 10, 1, true), `lowerarm_${s}`, cloth, { at: [x * 0.6, 1.41, -0.06], turn: [0, 0, x * (PI / 2)] });
    for (let i = 0; i < 4; i++) limb(c, `hand_${s}`, 0xcfe8dc, [x * 0.8, 1.42, -0.09 + i * 0.035], [x * 1.02, 1.4 - i * 0.012, -0.12 + i * 0.055], 0.016, 0.006, 0.3);
  }
  for (let i = 0; i < 14; i++) {
    const [x, z] = around(14, 0.3 + noise(i) * 0.2, i);
    limb(c, 'tail', i % 2 ? teal : 0x2f7a80, [x, 0.42 + noise(i + 4) * 0.3, z * 0.8], [x * 1.3, 0.02 + noise(i) * 0.15, z - 0.3], 0.07, 0.004, i % 2 ? 0.6 : 0.2);
  }
}

/** Spalle immense di cemento e ferro, testa piccola, liscia e senza volto. */
function colosso(c: Costume) {
  const [stone, dark, core] = [0x9a9ca4, 0x5a5c66, 0xff8a2a];
  c.piece(ball(1, 3), 'Head', 0xd4d7e0, { at: [0, 1.82, 0.02], size: [0.135, 0.19, 0.145] });
  c.piece(cyl(0.12, 0.17, 0.12, 9), 'neck_01', dark, { at: [0, 1.62, 0] });
  c.piece(rock(11), 'spine_03', stone, { at: [0, 1.42, -0.02], size: [0.44, 0.3, 0.32], vary: 0.14 });
  for (const [x, y, w, r] of [[0.02, 1.48, 0.3, 0.5], [-0.1, 1.38, 0.24, -0.9], [0.12, 1.34, 0.2, 1.1], [0, 1.24, 0.18, -0.2]]) c.piece(box(w, 0.03, 0.05), 'spine_03', core, { at: [x, y, 0.28], turn: [0, 0, r], glow: 1.8 });
  for (const [s, x] of SIDES) {
    c.piece(rock(12), `clavicle_${s}`, stone, { at: [x * 0.44, 1.62, -0.03], size: [0.34, 0.27, 0.32], vary: 0.14 });
    c.piece(box(0.36, 0.05, 0.36), `clavicle_${s}`, dark, { at: [x * 0.44, 1.84, -0.03], turn: [0, 0.3, -x * 0.18], vary: 0.1 });
    // Tondini di ferro che spuntano dal cemento.
    for (let i = 0; i < 4; i++) limb(c, `clavicle_${s}`, 0xa8563a, [x * (0.32 + i * 0.08), 1.82, (noise(i) - 0.5) * 0.3], [x * (0.34 + i * 0.12), 2.06 + noise(i + 3) * 0.16, (noise(i) - 0.5) * 0.44], 0.014, 0.012);
    c.piece(rock(13), `lowerarm_${s}`, stone, { at: [x * 0.63, 1.43, -0.06], size: [0.23, 0.22, 0.23], vary: 0.14 });
    c.piece(rock(14), `hand_${s}`, dark, { at: [x * 0.88, 1.42, -0.04], size: [0.22, 0.21, 0.22], vary: 0.16 });
    c.piece(box(0.03, 0.2, 0.04), `lowerarm_${s}`, core, { at: [x * 0.62, 1.48, 0.15], turn: [0, 0, 0.5], glow: 1.6 });
  }
}

/** Un cervello enorme sospeso, con un solo occhio e tentacoli di nervi al posto del corpo. */
function mente(c: Costume) {
  const [pink, deep, nerve] = [0xf09ac0, 0xb8558a, 0xf6d8e6];
  for (let i = 0; i < 60; i++) {
    // Pieghe sparse su due emisferi, con il solco in mezzo e il posto libero per l'occhio.
    const a = i * 2.4;
    const h = 1 - (i / 59) * 1.72;
    const f = Math.sqrt(1 - h * h);
    const x = Math.sin(a) * f * 0.37;
    const z = Math.cos(a) * f * 0.36;
    if (z > 0.2 && Math.abs(x) < 0.17 && h < 0.42) continue;
    const s = 0.105 + noise(i) * 0.035;
    c.piece(ball(1, 1), 'Head', i % 3 ? pink : deep, { at: [x + Math.sign(x) * 0.045, 1.9 + h * 0.27, z - 0.02], size: [s * 1.25, s, s], turn: [0, a, noise(i + 2)], glow: 0.12 });
  }
  c.piece(ball(1, 2), 'Head', deep, { at: [0, 1.83, 0.2], size: [0.25, 0.22, 0.17] });
  c.piece(ball(1, 2), 'Head', 0xfff6fb, { at: [0, 1.83, 0.29], size: [0.19, 0.17, 0.13], glow: 0.35 });
  c.piece(ball(1, 2), 'Head', 0x38d8ff, { at: [0, 1.83, 0.385], size: [0.1, 0.1, 0.05], glow: 1.8 });
  c.piece(ball(1, 1), 'Head', 0x04101a, { at: [0, 1.83, 0.43], size: [0.04, 0.052, 0.02] });
  // Palpebra pesante: è sempre accigliata.
  c.piece(new THREE.SphereGeometry(1, 16, 6, 0, PI * 2, 0, 1.05), 'Head', deep, { at: [0, 1.835, 0.285], size: [0.205, 0.185, 0.15], turn: [0.22, 0, 0] });
  c.piece(ring(0.56, 0.012, 40), 'Head', 0x38d8ff, { at: [0, 2.02, -0.02], turn: [PI / 2 - 0.3, 0, 0], glow: 1.6 });
  // Il tronco è un fascio di nervi, i tentacoli pendono tutt'intorno.
  tube(c, 'spine_03', deep, 3, (k) => [0, 1.66 - k * 0.4, -0.02], 0.15, 0.12);
  tube(c, 'pelvis', deep, 4, (k) => [0, 1.28 - k * 0.75, -0.02 - k * 0.14], 0.12, 0.015);
  for (let i = 0; i < 8; i++) {
    const [x, z] = around(8, 1, i + 0.5);
    tube(c, i % 2 ? 'tail' : 'cape', i % 2 ? pink : nerve, 6, (k) => [x * (0.13 + k * 0.32 + Math.sin(k * 6 + i) * 0.07), 1.66 - k * (1.05 + noise(i) * 0.35), z * (0.13 + k * 0.28)], 0.055, 0.008, 0.2);
  }
  for (const [s, x] of SIDES) {
    tube(c, `upperarm_${s}`, pink, 3, (k) => [x * (0.12 + k * 0.38), 1.46 - k * 0.02, -0.05], 0.085, 0.065, 0.15);
    tube(c, `lowerarm_${s}`, pink, 3, (k) => [x * (0.48 + k * 0.32), 1.44 - k * 0.02, -0.05], 0.068, 0.04, 0.15);
    for (let i = 0; i < 3; i++) limb(c, `hand_${s}`, 0x38d8ff, [x * 0.8, 1.42, -0.05], [x * 1.02, 1.36 + i * 0.06, -0.1 + i * 0.05], 0.025, 0.004, 1.2);
  }
}

/** Quadrante d'orologio al posto della testa, clessidra nel petto e sei zampe da ragno che filano il tempo. */
function tessitore(c: Costume) {
  const [gold, ivory, blue, ink] = [0xe0b050, 0xf6ecd0, 0x7ac4ff, 0x1a1c30];
  const y = 1.86;
  const flat: V3 = [PI / 2, 0, 0];
  c.piece(cyl(0.27, 0.27, 0.07, 28), 'Head', gold, { at: [0, y, 0.02], turn: flat });
  c.piece(cyl(0.235, 0.235, 0.075, 28), 'Head', ivory, { at: [0, y, 0.03], turn: flat, glow: 0.35 });
  for (let i = 0; i < 12; i++) {
    const [x, h] = around(12, 0.195, i);
    c.piece(box(0.016, i % 3 ? 0.035 : 0.06, 0.012), 'Head', ink, { at: [x, y + h, 0.07], turn: [0, 0, -(i / 12) * PI * 2] });
  }
  c.piece(box(0.024, 0.13, 0.014), 'Head', ink, { at: [-0.04, y + 0.045, 0.078], turn: [0, 0, 0.75] });
  c.piece(box(0.018, 0.18, 0.014), 'Head', ink, { at: [0.055, y + 0.065, 0.082], turn: [0, 0, -0.7] });
  c.piece(ball(1, 1), 'Head', blue, { at: [0, y, 0.085], size: [0.035, 0.035, 0.025], glow: 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    c.piece(box(0.07, 0.06, 0.06), 'Head', gold, { at: [Math.sin(a) * 0.29, y + Math.cos(a) * 0.29, 0.02], turn: [0, 0, -a] });
  }
  // Clessidra nel petto.
  for (const s of [1, -1]) c.piece(cone(0.1, 0.16, 12), 'spine_03', blue, { at: [0, 1.32 + s * 0.08, 0.17], turn: [s > 0 ? PI : 0, 0, 0], glow: 1.1 });
  for (const h of [1.14, 1.5]) c.piece(cyl(0.12, 0.12, 0.03, 14), 'spine_03', gold, { at: [0, h, 0.16] });
  for (const [s, x] of SIDES) {
    for (const [i, up] of [0.62, 0.3, -0.05].entries()) {
      const bone = `wing_${s}`;
      const knee: V3 = [x * (0.6 + i * 0.05), 1.5 + up, -0.25];
      const foot: V3 = [x * (1.02 + i * 0.05), 1.3 + up - 0.35 - i * 0.12, 0.12 + i * 0.05];
      limb(c, bone, ink, [x * 0.08, 1.4, -0.15], knee, 0.045, 0.035);
      c.piece(ball(1, 1), bone, gold, { at: knee, size: [0.05, 0.05, 0.05] });
      limb(c, bone, gold, knee, foot, 0.035, 0.006);
    }
  }
  // Fili di tempo che gli girano intorno.
  for (const [r, h, t] of [[0.75, 0.7, 0.2], [0.9, 1.05, -0.25], [0.7, 1.45, 0.35]]) c.piece(ring(r, 0.009, 44), 'orbit', blue, { at: [0, h, 0], turn: [PI / 2 + t, 0, 0], glow: 1.4 });
}

/** Un cervello con un occhio solo, piccolo: la Mente Prima li ha fatti a sua immagine. */
function servo(c: Costume) {
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const h = 1 - (i / 12) * 1.3;
    const f = Math.sqrt(1 - h * h);
    c.piece(ball(1, 1), 'Head', i % 3 ? 0xf09ac0 : 0xb8558a, { at: [Math.sin(a) * f * 0.12, 1.77 + h * 0.09, Math.cos(a) * f * 0.12 - 0.02], size: [0.095, 0.08, 0.08], turn: [0, a, noise(i)] });
  }
  c.piece(ball(1, 1), 'Head', 0xfff6fb, { at: [0, 1.735, 0.12], size: [0.085, 0.075, 0.06], glow: 0.3 });
  c.piece(ball(1, 1), 'Head', 0x38d8ff, { at: [0, 1.735, 0.17], size: [0.042, 0.042, 0.022], glow: 1.8 });
}

export const FOE_LOOKS: Record<string, FoeLook> = {
  tiranno: { scale: 1.75, rim: 0xff6a2a, idle: 'Sword_Idle', line: 'x robot:556,334,f62 cape:611,300', more: tiranno },
  'regina-incubi': { scale: 1.8, rim: 0xd56bff, hover: 0.25, line: 'f s:cad nohead robe:214,a4f wisp:214,417 claws:f8f mist:528,316', more: regina },
  sovrano: { scale: 1.75, rim: 0xff3b1f, line: 'm s:411 nude:411 head:skull,ed9,ca8,f62 claws:221 tail:300,411', more: sovrano },
  idra: { scale: 1.7, rim: 0x8be04a, line: 'x trunk:3a5,263,3a5 tail:3a5,263 scales:5c7 claws:eed', more: idra },
  eclissi: { scale: 1.8, rim: 0xffb340, hover: 0.35, line: 'm s:112 nohead nude:112 wisp:112,214 stars:fc6 claws:fb4', more: eclissi },
  matrona: { scale: 1.65, rim: 0xc8f04a, line: 'f s:536 nude:536 head:mantis,647,324,cf4 wings:insect,cf8 arms4:536,324', more: matrona },
  're-spettrale': { scale: 1.8, rim: 0x6fffd8, hover: 0.25, line: 'm s:8cc nohead robe:145,7fe wisp:145,267 cape:134,256 scythe:edc,7fe', more: spettrale },
  colosso: { scale: 2, rim: 0xffa050, line: 'x golem:99a,667,889', more: colosso },
  mente: { scale: 1.75, rim: 0xff7ac8, hover: 0.55, line: 'x', more: mente },
  tessitore: { scale: 1.7, rim: 0x7ac4ff, line: 'm s:235 nohead robe:235,db4', more: tessitore },

  // Servitori: ne arrivano tanti insieme, quindi pochi pezzi e una sagoma chiara.
  automa: { scale: 0.98, rim: 0xff6a2a, idle: 'Sword_Idle', line: 'x robot:667,334,f62 head:block,667,445,f62' },
  ombra: { scale: 1.02, rim: 0xd56bff, hover: 0.1, line: 'm s:425 robe:324,a4f head:shadow,425,213,f7f wisp:324,213 claws:f8f' },
  demone: { scale: 1.02, rim: 0xff3b1f, line: 'm s:a32 bare:322,fa3 head:gargoyle,a32,611,fd3 claws:221 tail:611,a32' },
  rettile: { scale: 1.02, rim: 0x8be04a, line: 'm s:5a4 bare:643,db5 head:dragon,5a4,373,fe4 claws:eed tail:373,5a4' },
  frammento: { scale: 1.02, rim: 0xffb340, line: 'm s:113 nude:113 head:jewel,fb4,fc6,fff cracks:fb4 claws:fb4' },
  larva: { scale: 0.98, rim: 0xc8f04a, line: 'm s:647 armor:435,9b4 head:mantis,758,435,cf4 wings:insect,cf8' },
  spettro: { scale: 1.02, rim: 0x6fffd8, hover: 0.15, line: 'm s:9dc nude:4aa head:skull,dfe,acb,7fe wisp:4aa,288 claws:dfe' },
  maceria: { scale: 1.05, rim: 0xffa050, line: 'x golem:99a,667,889 head:block,99a,667,f93' },
  servo: { scale: 1, rim: 0xff7ac8, line: 'm s:dbc nohead suit:535,324,f7c', more: servo },
  ingranaggio: { scale: 0.98, rim: 0x7ac4ff, idle: 'Sword_Idle', line: 'x robot:db5,752,7cf head:prism,db5,fec,7cf' },
};
