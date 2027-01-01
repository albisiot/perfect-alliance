/** Forme di Cinema 2.0 (D-108): spigoli smussati, rocce stratificate, pareti di isole, tubi e cavi. Solo geometria. */
import * as THREE from 'three';
import { chance } from '../scene-kit';

export type P3 = [number, number, number];
const { PI, sin, cos, abs, floor, hypot, min, max } = Math;

/**
 * Quanto sono tonde le forme: 1 come sono scritte, meno per i dispositivi che non reggono tanti triangoli. Vale per tutto ciò
 * che si costruisce da lì in poi: lo decide chi monta il luogo.
 */
let roundness = 1;
export const setRoundness = (k: number) => { roundness = k; };
/** Lati di un cerchio. Gli ottagoni e gli esagoni larghi sono forme volute: restano come sono. */
const sidesOf = (n: number, r = 0) => (roundness === 1 || n < 6 || (n <= 8 && r > 0.2) ? n : max(r > 0.06 ? 6 : 4, Math.ceil(n * roundness)));
const stepsOf = (n: number) => (roundness === 1 || n < 4 ? n : max(3, Math.ceil(n * roundness)));

/** Rumore nello spazio, liscio, fra −1 e 1. */
function hash(x: number, y: number, z: number) {
  const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return (s - floor(s)) * 2 - 1;
}
export function noise3(x: number, y: number, z: number): number {
  const [i, j, k] = [floor(x), floor(y), floor(z)];
  const f = (t: number) => t * t * (3 - 2 * t);
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)];
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const row = (dj: number, dk: number) => mix(hash(i, j + dj, k + dk), hash(i + 1, j + dj, k + dk), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
/** Più strati di rumore; `ridge` dà creste affilate invece di dossi. */
export function fbm(x: number, y: number, z: number, steps = 4, ridge = false): number {
  let [sum, weight, total] = [0, 1, 0];
  for (let i = 0; i < steps; i++) {
    const n = noise3(x, y, z);
    sum += (ridge ? 1 - abs(n) * 2 : n) * weight;
    total += weight;
    weight *= 0.5;
    [x, y, z] = [x * 2.03 + 17.1, y * 2.03 - 3.7, z * 2.03 + 9.2];
  }
  return sum / total;
}

/** Parallelepipedo con gli spigoli smussati: la luce li accende, come su un oggetto vero. */
export function slab(w: number, h: number, d: number, bevel = 0.03): THREE.BufferGeometry {
  const b = min(bevel, w * 0.45, h * 0.45, d * 0.45);
  const half = [w / 2, h / 2, d / 2];
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  // Ogni spigolo del solido diventa tre punti, uno per faccia, ognuno con la normale della sua faccia.
  const at = new Map<string, number>();
  const vertex = (s: number[], axis: number) => {
    const key = `${s}${axis}`;
    if (!at.has(key)) {
      at.set(key, pos.length / 3);
      for (let i = 0; i < 3; i++) {
        pos.push(s[i] * (half[i] - (i === axis ? 0 : b)));
        nor.push(i === axis ? s[i] : 0);
      }
    }
    return at.get(key)!;
  };
  const face = (a: number, b2: number, c: number, out: number[]) => {
    const [p, q, r] = [a, b2, c].map((i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
    const n = q.clone().sub(p).cross(r.clone().sub(p));
    if (n.x * out[0] + n.y * out[1] + n.z * out[2] > 0) idx.push(a, b2, c);
    else idx.push(a, c, b2);
  };
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const corner = (s: number, a: number, c: number) => { const k = [0, 0, 0]; k[axis] = s; k[u] = a; k[v] = c; return k; };
    for (const s of [-1, 1]) {
      const out = [0, 0, 0];
      out[axis] = s;
      const [a, b2, c, e] = [corner(s, -1, -1), corner(s, 1, -1), corner(s, 1, 1), corner(s, -1, 1)].map((k) => vertex(k, axis));
      face(a, b2, c, out);
      face(a, c, e, out);
    }
    if (!b) continue;
    // Smussi lungo l'asse `axis`, fra le facce u e v.
    for (const su of [-1, 1]) {
      for (const sv of [-1, 1]) {
        const out = [0, 0, 0];
        out[u] = su;
        out[v] = sv;
        const [lo, hi] = [corner(-1, su, sv), corner(1, su, sv)];
        face(vertex(lo, u), vertex(hi, u), vertex(hi, v), out);
        face(vertex(lo, u), vertex(hi, v), vertex(lo, v), out);
      }
    }
  }
  if (b) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face(vertex([x, y, z], 0), vertex([x, y, z], 1), vertex([x, y, z], 2), [x, y, z]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Sfera di triangoli regolari con i punti in comune: le si può dare forma restando chiusa e liscia. */
function ball(detail: number): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(1, detail);
  const p = ico.getAttribute('position');
  const at = new Map<string, number>();
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    if (!at.has(key)) {
      at.set(key, pos.length / 3);
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    idx.push(at.get(key)!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
const balls = new Map<number, THREE.BufferGeometry>();

/** Masso di raggio 1: spaccature nette e strati orizzontali. `layers` alza gli strati, `sharp` le creste. */
export function boulder(seed: number, { detail = 6, rough = 0.34, layers = 0.1, sharp = 0.5, tall = 1 } = {}): THREE.BufferGeometry {
  if (detail > 2) detail = max(2, Math.round((detail + 1) * roundness ** 0.75) - 1);
  if (!balls.has(detail)) balls.set(detail, ball(detail));
  const g = balls.get(detail)!.clone();
  const p = g.getAttribute('position');
  const s = seed * 7.31;
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Facce piatte: il punto si ferma contro qualche piano, come una pietra scheggiata.
    let r = 1;
    for (let k = 0; k < 9; k++) {
      const [a, b] = [chance(k, s) * PI * 2, chance(k, s + 3) * 2 - 1];
      const c = Math.sqrt(1 - b * b);
      const d = x * cos(a) * c + y * b + z * sin(a) * c;
      if (d > 0) r = min(r, (0.7 + chance(k, s + 5) * 0.28) / d);
    }
    r += fbm(x * 1.6 + s, y * 1.6, z * 1.6 - s, 4, true) * rough * sharp + fbm(x * 2.4 - s, y * 2.4 + s, z * 2.4, 3) * rough * (1 - sharp);
    const ledge = (y * 4.2 + noise3(x * 1.4 + s, y, z * 1.4) * 0.6) % 1;
    r += (abs(ledge) < 0.5 ? abs(ledge) : 1 - abs(ledge)) * layers;
    [x, y, z] = [x * r, y * r * tall, z * r];
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Fianco di un'isola: parte dal bordo del prato, sporge un poco, poi scende a strati e si chiude in una punta.
 * `edge(a)` è il raggio del bordo; sopra la quota 0 non c'è niente, quindi non intralcia chi cammina.
 */
export function cliff(edge: (a: number) => number, depth: number, seed: number, { around = 72, down = 16, lip = 0.25, strata = 0.5, tip = 0.1 } = {}): THREE.BufferGeometry {
  [around, down] = [stepsOf(around), stepsOf(down)];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= down; j++) {
    const t = j / down;
    for (let i = 0; i < around; i++) {
      const a = (i / around) * PI * 2;
      const r0 = edge(a);
      const [cx, cz] = [sin(a), cos(a)];
      const y = -depth * t ** 1.25;
      // Largo in alto, poi si stringe a balze.
      const body = (1 - t ** 1.7) * (1 - tip) + tip * (1 - t);
      const wave = (y * 1.5 + noise3(cx * 2 + seed, y * 0.4, cz * 2) * 0.8) % 1;
      const ledge = (abs(wave) < 0.3 ? abs(wave) / 0.3 : 1 - (abs(wave) - 0.3) / 0.7) * strata * min(1, t * 6);
      const rough = fbm(cx * 2.2 + seed * 3, y * 0.55, cz * 2.2, 4, true) * r0 * 0.17 * min(1, t * 8);
      const r = max(0.02, r0 * body + (j === 0 ? 0 : lip * (1 - t)) + ledge * (1 - t * 0.6) + rough);
      pos.push(cx * r, j === 0 ? -0.015 : y, cz * r);
    }
  }
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < around; i++) {
      const [a, b] = [j * around + i, j * around + ((i + 1) % around)];
      idx.push(a, a + around, b, b, a + around, b + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Carrozzeria: sezioni lungo x, ognuna larga `w` per parte e alta da `y0` a `y1`; più `p` è grande, più è squadrata.
 * La pelle passa liscia da una sezione all'altra e si chiude in fondo.
 */
export function loft(sections: [x: number, w: number, y0: number, y1: number, p?: number][], sides = 24): THREE.BufferGeometry {
  sides = sidesOf(sides);
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [x, w, y0, y1, p = 4] of sections) {
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * PI * 2;
      const round = (v: number) => Math.sign(v) * abs(v) ** (2 / p);
      pos.push(x, (y0 + y1) / 2 + (round(sin(a)) * (y1 - y0)) / 2, round(cos(a)) * w);
    }
  }
  const last = sections.length - 1;
  for (let j = 0; j < last; j++) for (let i = 0; i < sides; i++) {
    const [a, b] = [j * sides + i, j * sides + ((i + 1) % sides)];
    idx.push(a, b, a + sides, b, b + sides, a + sides);
  }
  for (const j of [0, last]) {
    const [x, , y0, y1] = sections[j];
    const c = pos.length / 3;
    pos.push(x, (y0 + y1) / 2, 0);
    for (let i = 0; i < sides; i++) { const [a, b] = [j * sides + i, j * sides + ((i + 1) % sides)]; idx.push(...(j ? [a, b, c] : [b, a, c])); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Abete: falde a punte irregolari, una sopra l'altra. Alto 1, con la base a terra. */
export function fir(seed: number, { tiers = 6, points = 9 } = {}): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const c = (k: number) => noise3(k * 1.7, seed * 3.1, k * 0.37);
  for (let t = 0; t < tiers; t++) {
    const k = t / tiers;
    const [y, r, tall] = [0.1 + k * 0.78, 0.25 * (1 - k) ** 0.85 + 0.025, 0.3 * (1 - k * 0.5)];
    const top = pos.length / 3;
    pos.push(0, min(1, y + tall), 0);
    const n = points * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + t * 0.9;
      // Punte e rientri si alternano: i rami pendono, le rientranze restano su.
      const out = (i % 2 ? 0.58 : 1) * r * (0.84 + c(t * 31 + i) * 0.34);
      pos.push(sin(a) * out, y + (i % 2 ? 0.05 : -0.015) + c(t * 17 + i) * 0.025, cos(a) * out);
    }
    for (let i = 0; i < n; i++) idx.push(top, top + 1 + i, top + 1 + ((i + 1) % n));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Superficie ondulata su una griglia: montagne, dune, prati. `height(x, z)` in metri. */
export function hill(w: number, d: number, nx: number, nz: number, height: (x: number, z: number) => number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d, stepsOf(nx), stepsOf(nz)).rotateX(-PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** Tubo lungo una curva che passa per i punti dati. */
export function pipe(points: P3[], r: number, sides = 8, steps = points.length * 6, closed = false): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.5), stepsOf(steps), r, sidesOf(sides, r), closed);
}
/** Tubo che si assottiglia: tronchi, rami, radici, artigli. `r(t)` è il raggio lungo la curva, da 0 a 1. */
export function taper(points: P3[], r: (t: number) => number, sides = 8, steps = points.length * 5): THREE.BufferGeometry {
  [sides, steps] = [sidesOf(sides, r(0)), stepsOf(steps)];
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  const g = new THREE.TubeGeometry(path, steps, 1, sides, false);
  const p = g.getAttribute('position');
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = min(1, floor(i / (sides + 1)) / steps);
    path.getPointAt(t, q);
    const k = r(t);
    p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k);
  }
  g.computeVertexNormals();
  return g;
}
/** Cavo appeso fra due punti: `sag` è di quanto scende nel mezzo. */
export function cable(a: P3, b: P3, sag: number, r = 0.02, steps = 10, sides = 5): THREE.BufferGeometry {
  return pipe(Array.from({ length: steps + 1 }, (_, i): P3 => { const t = i / steps; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; }), r, sides, steps * 2);
}
/** Cilindro dritto da un punto all'altro. */
export function rod(a: P3, b: P3, r: number, r2 = r, sides = 8): THREE.BufferGeometry {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const g = new THREE.CylinderGeometry(r2, r, p.distanceTo(q), sidesOf(sides, max(r, r2)));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
  return g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
}
/** Profilo (raggio, quota) fatto girare intorno all'asse: colonne, vasi, campane, ruote. */
export const lathe = (profile: [number, number][], sides = 24) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sidesOf(sides, max(...profile.map(([r]) => r))));
export const cyl = (top: number, bottom: number, h: number, sides = 20) => new THREE.CylinderGeometry(top, bottom, h, sidesOf(sides, max(top, bottom)));
export const ring = (r: number, thick: number, around = 40, sides = 8) => new THREE.TorusGeometry(r, thick, sidesOf(sides, thick), sidesOf(around, r));
export const dome = (r: number, from = 0, to = PI / 2, around = 24, down = 10) => new THREE.SphereGeometry(r, sidesOf(around, r), stepsOf(down), 0, PI * 2, from, to);
/** Sagoma piatta con spessore e spigoli smussati. */
export function plate(points: [number, number][], thick: number, bevel = 0.02, holes: [number, number][][] = []): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, bevelEnabled: bevel > 0, curveSegments: 12 }).translate(0, 0, -thick / 2 + bevel);
}
export const around = (n: number, r: number, from = 0): { x: number; z: number; a: number }[] => Array.from({ length: n }, (_, i) => { const a = from + (i / n) * PI * 2; return { x: sin(a) * r, z: cos(a) * r, a }; });
export const gapTo = (a: { x: number; z: number }, x: number, z: number) => hypot(a.x - x, a.z - z);
