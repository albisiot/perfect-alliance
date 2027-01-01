/** Impianti che tornano in più luoghi (D-108): ventole, condizionatori, parabole, antenne, scatole elettriche. */
import * as THREE from 'three';
import { chance, merge } from '../scene-kit';
import type { Signs } from './glow';
import { cable, cyl, lathe, plate, ring, rod, slab, type P3 } from './shapes';
import type { Workshop } from './workshop';

const { PI, sin, cos } = Math;

/** Una pala svergolata, ripetuta intorno al mozzo: raggio 1, asse verticale. */
function rotor(blades: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [cyl(0.2, 0.2, 0.16, 12).toNonIndexed()];
  for (let i = 0; i < blades; i++) {
    const g = slab(0.78, 0.02, 0.34, 0.005).toNonIndexed();
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const [x, y, z] = [p.getX(k) + 0.55, p.getY(k), p.getZ(k) * (0.75 + p.getX(k) * 0.5)];
      const a = 0.62 - x * 0.24;
      p.setXYZ(k, x, y * cos(a) + z * sin(a), z * cos(a) - y * sin(a));
    }
    g.computeVertexNormals();
    parts.push(g.rotateY((i / blades) * PI * 2));
  }
  return merge(parts, ['position', 'normal', 'uv'].filter((n) => parts.every((g) => g.getAttribute(n))));
}

/** Tutte le ventole di un luogo in un solo disegno. Si aggiungono dove si sta costruendo; l'asse guarda in su, salvo `tilt`. */
export class Fans {
  private readonly list: { frame: THREE.Matrix4; r: number; speed: number }[] = [];
  constructor(private readonly w: Workshop) {}

  add(at: P3, r: number, { tilt = [0, 0, 0] as P3, speed = 7 } = {}) {
    this.list.push({ frame: this.w.frame.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt)), new THREE.Vector3(r, r, r))), r, speed });
  }

  finish({ blades = 5, tint = 0x9aa0aa } = {}) {
    if (!this.list.length) return;
    const mesh = this.w.scatter(rotor(blades), 'lamiera', this.list.length, () => ({ at: [0, 0, 0], size: 1, tint }), { shadow: false, apart: true })!;
    const m = new THREE.Matrix4();
    const turn = (t: number) => {
      this.list.forEach((f, i) => mesh.setMatrixAt(i, m.makeRotationY(t * f.speed + i * 1.7).premultiply(f.frame)));
      mesh.instanceMatrix.needsUpdate = true;
    };
    turn(0);
    mesh.computeBoundingSphere();
    this.w.moving.push(turn);
  }
}

/** Cassone dell'aria: telaio, alette sui fianchi, ventole sotto la griglia, piedini e tubi coibentati. */
export function cooler(w: Workshop, fans: Fans, [wide, h, deep]: P3, { tint = 0x8d90a2, count = 2, glow = 0 } = {}) {
  const long = wide >= deep;
  const base = 0.1;
  const body = h - base;
  // Vernice opaca sulla lamiera: al buio il metallo nudo sarebbe nero.
  const coat = { metal: 0.12, rough: 1.1 };
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    w.box('gomma', [0.16, base, 0.16], [x * (wide / 2 - 0.16), base / 2, z * (deep / 2 - 0.16)]);
    w.box('lamiera', [0.07, body, 0.07], [x * (wide / 2 - 0.035), base + body / 2, z * (deep / 2 - 0.035)], { tint, ...coat });
  }
  w.box('lamiera', [wide - 0.06, body - 0.04, deep - 0.06], [0, base + body / 2, 0], { tint: new THREE.Color(tint).multiplyScalar(0.5).getHex(), ...coat });
  // Alette: strisce inclinate su tutti e quattro i lati.
  const rows = Math.round(body / 0.085);
  for (let i = 0; i < rows; i++) {
    const y = base + 0.07 + (i * (body - 0.14)) / (rows - 1);
    for (const s of [-1, 1]) {
      w.add(slab(wide - 0.16, 0.014, 0.075, 0.002), 'lamiera', { at: [0, y, s * (deep / 2 - 0.02)], tilt: [s * 0.55, 0, 0], tint, tiny: true, ...coat });
      w.add(slab(0.075, 0.014, deep - 0.16, 0.002), 'lamiera', { at: [s * (wide / 2 - 0.02), y, 0], tilt: [0, 0, -s * 0.55], tint, tiny: true, ...coat });
    }
  }
  w.box('lamiera', [wide + 0.02, 0.05, deep + 0.02], [0, h - 0.045, 0], { tint, ...coat });
  const r = Math.min((long ? wide : deep) / (count * 2) - 0.07, (long ? deep : wide) / 2 - 0.1);
  for (let i = 0; i < count; i++) {
    const off = ((i + 0.5) / count - 0.5) * (long ? wide : deep);
    const [x, z] = long ? [off, 0] : [0, off];
    w.add(lathe([[r * 0.98, h - 0.03], [r * 1.02, h + 0.05], [r * 1.08, h + 0.05], [r * 1.1, h - 0.03]], 26), 'lamiera', { at: [x, 0, z], tint, ...coat });
    w.add(new THREE.CircleGeometry(r, 24).rotateX(-PI / 2), 'gomma', { at: [x, h - 0.015, z], glow });
    fans.add([x, h + 0.01, z], r * 0.94);
    for (const k of [0.34, 0.67, 1]) w.add(ring(r * k, 0.008, 24, 4), 'acciaio', { at: [x, h + 0.062, z], tilt: [PI / 2, 0, 0], tint: 0xb8bcc8 });
    for (const a of [0, PI / 3, (2 * PI) / 3]) w.add(rod([sin(a) * r, h + 0.062, cos(a) * r], [-sin(a) * r, h + 0.062, -cos(a) * r], 0.008, 0.008, 4), 'acciaio', { at: [x, 0, z], tint: 0xb8bcc8 });
  }
}

/** Parabola su un palo, rivolta verso `turn` e in su. */
export function dish(w: Workshop, r: number, h: number, turn: number, tint = 0xc8ccd8) {
  w.add(rod([0, 0, 0], [0, h, 0], 0.05), 'acciaio');
  w.box('lamiera', [0.3, 0.06, 0.3], [0, 0.03, 0]);
  w.within({ at: [0, h, 0], tilt: [-0.75, turn, 0] }, () => {
    w.add(lathe([[0.001, 0], [r * 0.4, 0.05 * r], [r * 0.75, 0.2 * r], [r, 0.4 * r], [r * 1.02, 0.4 * r], [r * 0.75, 0.16 * r], [r * 0.4, 0], [0.001, -0.05 * r]], 28), 'verniciato', { tilt: [PI / 2, 0, 0], tint });
    for (const a of [0.5, 2.6, 4.7]) w.add(rod([sin(a) * r * 0.9, cos(a) * r * 0.9, r * 0.36], [0, 0, r * 0.9], 0.012, 0.012, 5), 'acciaio');
    w.add(cyl(0.05, 0.07, 0.16, 10), 'plastica', { at: [0, 0, r * 0.92], tilt: [PI / 2, 0, 0], tint: 0x2a2d38 });
  });
}

/** Antenna a stilo con tiranti e traverse; `signs` deve avere la casella «faro», che lampeggia in cima. */
export function mast(w: Workshop, signs: Signs | null, h: number, { arms = 3, tint = 0xff3040, guy = 0.7 } = {}) {
  w.add(rod([0, 0, 0], [0, h, 0], 0.045, 0.018, 6), 'acciaio');
  for (let i = 0; i < arms; i++) {
    const y = h * (0.52 + i * 0.13);
    const long = 0.42 - i * 0.09;
    w.add(rod([-long, y, 0], [long, y, 0], 0.011, 0.011, 4), 'acciaio');
    for (const k of [-1, -0.4, 0.4, 1]) w.add(rod([k * long, y - 0.09, 0], [k * long, y + 0.09, 0], 0.007, 0.007, 4), 'acciaio', { tiny: true });
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; w.add(rod([sin(a) * guy, 0, cos(a) * guy], [0, h * 0.5, 0], 0.006, 0.006, 3), 'acciaio', { tiny: true }); }
  w.add(new THREE.SphereGeometry(0.06, 10, 8), 'energia', { at: [0, h + 0.04, 0], tint, glow: 2 });
  signs?.put('faro', { at: [0, h + 0.04, 0.02], w: 0.9, h: 0.9, tint, power: 2.6, flicker: 6 });
}

/** Scatola elettrica con cavi che ne escono. */
export function fuse(w: Workshop, [wide, h, deep]: P3, tint = 0x5a6478) {
  w.box('verniciato', [wide, h, deep], [0, h / 2, 0], { tint });
  w.box('verniciato', [wide - 0.06, h - 0.08, 0.02], [0, h / 2, deep / 2 + 0.008], { tint });
  w.box('gomma', [0.03, 0.12, 0.02], [wide * 0.36, h * 0.5, deep / 2 + 0.025]);
  w.add(plate([[-0.07, 0], [0.07, 0], [0, 0.12]], 0.004, 0), 'verniciato', { at: [-wide * 0.1, h * 0.62, deep / 2 + 0.02], tint: 0xffc53a });
}

/** Fascio di cavi fra due punti, ognuno con la sua pancia. */
export function wires(w: Workshop, a: P3, b: P3, n = 3, sag = 0.8, r = 0.018, seed = 1) {
  for (let i = 0; i < n; i++) {
    const off = (k: number) => (chance(i * 3 + k, seed) - 0.5) * 0.16;
    w.add(cable([a[0] + off(0), a[1] + off(1), a[2] + off(2)], [b[0] + off(0), b[1] + off(1), b[2] + off(2)], sag * (0.7 + chance(i, seed + 9) * 0.6), r, 12, 4), 'gomma');
  }
}

/** Tubo con gomiti e fascette ogni tanto. */
export function duct(w: Workshop, points: P3[], r: number, tint = 0x8a8ea0, matter: 'lamiera' | 'arrugginito' | 'verniciato' | 'acciaio' = 'lamiera') {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    w.add(rod(a, b, r, r, 10), matter, { tint });
    if (i < points.length - 1) w.add(new THREE.SphereGeometry(r * 1.06, 10, 8), matter, { at: b, tint });
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let d = 0.5; d < long - 0.2; d += 1.2) { const k = d / long; const c = [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * k) as P3; const e = [0, 1, 2].map((q) => c[q] + ((b[q] - a[q]) / long) * 0.06) as P3; w.add(rod(c, e, r * 1.13, r * 1.13, 10), 'acciaio', { tiny: true }); }
  }
}
