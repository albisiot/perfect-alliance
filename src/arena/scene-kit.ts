/** Attrezzi con cui si costruiscono i campi dell'arena (D-094, D-095): pavimenti dipinti, oggetti ripetuti e oggetti alti che si fanno trasparenti. */
import * as THREE from 'three';
import type { ArenaMap, Box, Floor } from './maps';
import type { Vec } from './world';

/**
 * Luce che si somma allo sfondo. `forceSinglePass`: di norma three.js disegna due volte, prima dietro e poi davanti, ciò che
 * è trasparente e a due facce, ripreparando il materiale a ogni fotogramma; in una somma l'ordine non conta (D-107).
 */
export const additive = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });

/** Gli effetti sommano luce allo sfondo: un colore scuro non si vedrebbe, quindi si schiarisce. */
export function bright(color: number): number {
  const c = new THREE.Color(color);
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
  return c.setHSL(h, s, Math.max(l, 0.6)).getHex();
}

export function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Numero fra 0 e 1 sempre uguale per lo stesso oggetto: il campo è identico a ogni partita. */
export const chance = (i: number, k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
const UP = new THREE.Vector3(0, 1, 0);
type Triple = [number, number, number];

/** Tante copie della stessa forma, ognuna con posto, giro, misura e, se serve, colore suoi. */
export function many(scene: THREE.Scene, geometry: THREE.BufferGeometry, material: THREE.Material, count: number, place: (i: number) => { at: Triple; turn?: number; size: Triple; color?: number } | null) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const p = place(i);
    if (p) m.compose(new THREE.Vector3(...p.at), new THREE.Quaternion().setFromAxisAngle(UP, p.turn ?? 0), new THREE.Vector3(...p.size));
    else m.makeScale(0, 0, 0);
    mesh.setMatrixAt(i, m);
    if (p?.color !== undefined) mesh.setColorAt(i, new THREE.Color(p.color));
  }
  // Il volume calcolato sulla prima copia non vale per le altre.
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

/** Una superficie sola al posto di tante, con gli attributi chiesti. Consuma le forme ricevute. */
export function merge(shapes: THREE.BufferGeometry[], names: string[]): THREE.BufferGeometry {
  const loose = shapes.map((g) => (g.index ? g.toNonIndexed() : g));
  const whole = new THREE.BufferGeometry();
  for (const name of names) {
    const lists = loose.map((g) => g.getAttribute(name));
    const all = new Float32Array(lists.reduce((n, l) => n + l.array.length, 0));
    lists.reduce((at, l) => (all.set(l.array, at), at + l.array.length), 0);
    whole.setAttribute(name, new THREE.BufferAttribute(all, lists[0].itemSize));
  }
  for (const g of shapes) g.dispose();
  return whole;
}

/** Unisce i pezzi fermi di un gruppo che hanno lo stesso materiale, così la scheda grafica li disegna in una volta sola. */
export function fuse<T extends THREE.Object3D>(group: T): T {
  const sets = new Map<THREE.Material, THREE.Mesh[]>();
  for (const o of group.children) {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || (o.material as THREE.MeshBasicMaterial).map) continue;
    const material = o.material as THREE.Material;
    sets.set(material, [...(sets.get(material) ?? []), o]);
  }
  for (const [material, parts] of sets) {
    if (parts.length < 2) continue;
    const shapes = parts.map((o) => {
      o.updateMatrix();
      return o.geometry.clone().applyMatrix4(o.matrix);
    });
    for (const o of parts) o.geometry.dispose();
    group.remove(...parts);
    group.add(new THREE.Mesh(merge(shapes, ['position', 'normal']), material));
  }
  return group;
}

// --- Forme e scritte comuni ----------------------------------------------------------------------------------------------

export type G = CanvasRenderingContext2D;
export const cylinder = (top: number, bottom: number, h: number, sides = 14) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const cube = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** I pezzi di campo e i passaggi che li uniscono. */
export const rooms = (map: ArenaMap) => map.floors.slice(0, -map.links);
export const links = (map: ArenaMap) => map.floors.slice(-map.links) as Box[];

/** Scritta dipinta a terra, alta `size` metri. */
export function write(g: G, text: string, x: number, z: number, size: number, color: string, turn = 0) {
  g.save();
  g.translate(x, z);
  g.rotate(turn);
  g.fillStyle = color;
  g.font = `900 ${size}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 0, 0);
  g.restore();
}

// --- Pavimenti -------------------------------------------------------------------------------------------------------

/** Contorno di un pezzo di pavimento o di un oggetto, da riempire o tracciare. */
export function trace(g: CanvasRenderingContext2D, f: Floor, grow = 0) {
  g.beginPath();
  if ('r' in f) return g.arc(f.x, f.z, f.r + grow, 0, Math.PI * 2);
  const [w, d] = [f.w / 2 + grow, f.d / 2 + grow];
  const [c, s] = [Math.cos(f.turn ?? 0), Math.sin(f.turn ?? 0)];
  for (const [x, z] of [[-w, -d], [w, -d], [w, d], [-w, d]]) g.lineTo(f.x + x * c + z * s, f.z - x * s + z * c);
  g.closePath();
}

/**
 * Dipinge i pavimenti `floors` con un'unica immagine: `paint` disegna in metri, con le stesse coordinate dell'arena.
 * Ogni pezzo ha sotto un fianco alto `depth`, che nelle isole si stringe verso il basso. Piani e fianchi sono due sole
 * superfici (D-107). `userData.walk`: ci si cammina sopra, quindi con la grafica Cinema riceve le ombre.
 */
export function ground(scene: THREE.Scene, floors: Floor[], paint: (g: CanvasRenderingContext2D) => void, side: THREE.Material, depth: number) {
  const reach = (f: Floor) => ('r' in f ? [f.r, f.r] : [f.w / 2, f.d / 2]);
  const x0 = Math.min(...floors.map((f) => f.x - reach(f)[0])) - 0.5;
  const z0 = Math.min(...floors.map((f) => f.z - reach(f)[1])) - 0.5;
  const size = Math.max(Math.max(...floors.map((f) => f.x + reach(f)[0])) - x0, Math.max(...floors.map((f) => f.z + reach(f)[1])) - z0) + 0.5;
  const map = canvasTexture(2048, (g, n) => {
    const m = n / size;
    g.setTransform(m, 0, 0, m, -x0 * m, -z0 * m);
    paint(g);
  });
  map.anisotropy = 8;
  const top = new THREE.MeshBasicMaterial({ map });
  const [tops, flanks]: THREE.BufferGeometry[][] = [[], []];
  for (const f of floors) {
    const turn = 'r' in f ? 0 : (f.turn ?? 0);
    const shape = ('r' in f ? new THREE.CircleGeometry(f.r, 56) : new THREE.PlaneGeometry(f.w, f.d)).rotateX(-Math.PI / 2).rotateY(turn).translate(f.x, 0, f.z);
    const at = shape.getAttribute('position');
    const uv = shape.getAttribute('uv');
    for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) - x0) / size, 1 - (at.getZ(i) - z0) / size);
    tops.push(shape);
    flanks.push(('r' in f ? new THREE.CylinderGeometry(f.r, f.r * 0.82, depth, 40, 1, true) : new THREE.BoxGeometry(f.w - 0.02, depth, f.d - 0.02)).rotateY(turn).translate(f.x, -depth / 2 - 0.02, f.z));
  }
  const all = ['position', 'normal', 'uv'];
  const floor = new THREE.Mesh(merge(tops, all), top);
  floor.userData.walk = true;
  scene.add(floor, new THREE.Mesh(merge(flanks, all), side));
}

/** Ombra dipinta sotto gli ostacoli: senza, sembrano appoggiati per aria. */
export function shades(g: CanvasRenderingContext2D, map: ArenaMap) {
  g.save();
  g.filter = 'blur(8px)';
  g.fillStyle = 'rgba(0,0,0,.5)';
  for (const o of [...map.blocks, ...map.walls]) {
    trace(g, o, 0.22);
    g.fill();
  }
  g.restore();
}

export type Edge = { x: number; z: number; long: number; side: 'n' | 's' | 'w' | 'e' };

/** I lati esterni di più rettangoli dritti accostati: dove mettere muri e parapetti. `n` è il lato lontano dalla telecamera. */
export function outline(floors: Box[]): Edge[] {
  const cuts = (axis: 'x' | 'z', size: 'w' | 'd') => [...new Set(floors.flatMap((f) => [f[axis] - f[size] / 2, f[axis] + f[size] / 2]))].sort((a, b) => a - b);
  const [xs, zs] = [cuts('x', 'w'), cuts('z', 'd')];
  const inside = (i: number, j: number) => {
    if (i < 0 || j < 0 || i > xs.length - 2 || j > zs.length - 2) return false;
    const [x, z] = [(xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2];
    return floors.some((f) => Math.abs(x - f.x) < f.w / 2 && Math.abs(z - f.z) < f.d / 2);
  };
  const edges: Edge[] = [];
  /** Percorre una linea e unisce i tratti di fila; `cell(k, side)` dice se c'è pavimento da quella parte. */
  const run = (marks: number[], cell: (k: number, side: 0 | 1) => boolean, add: (from: number, to: number, side: 0 | 1) => void) => {
    for (const side of [0, 1] as const) {
      let from = -1;
      for (let k = 0; k <= marks.length; k++) {
        const wall = k < marks.length - 1 && cell(k, side) && !cell(k, side ? 0 : 1);
        if (wall && from < 0) from = k;
        if (wall || from < 0) continue;
        // Agli spigoli sporgenti il muro si allunga, così i due lati si toccano.
        add(marks[from] - (cell(from - 1, side) ? 0 : THICK), marks[k] + (cell(k, side) ? 0 : THICK), side);
        from = -1;
      }
    }
  };
  zs.forEach((z, j) => run(xs, (k, side) => inside(k, side ? j : j - 1), (a, b, side) => edges.push({ x: (a + b) / 2, z: z + (side ? -THICK : THICK) / 2, long: b - a, side: side ? 'n' : 's' })));
  xs.forEach((x, i) => run(zs, (k, side) => inside(side ? i : i - 1, k), (a, b, side) => edges.push({ x: x + (side ? -THICK : THICK) / 2, z: (a + b) / 2, long: b - a, side: side ? 'w' : 'e' })));
  return edges;
}
/** Spessore di muri e parapetti. */
export const THICK = 0.36;

/** Muri lungo i lati, alti quanto dice `height`, con una riga accesa in cima. */
export function fence(scene: THREE.Scene, edges: Edge[], wall: THREE.Material, height: (e: Edge) => number, light: (e: Edge) => number) {
  const size = (e: Edge, thick: number): [number, number] => (e.side === 'n' || e.side === 's' ? [e.long, thick] : [thick, e.long]);
  const box = new THREE.BoxGeometry(1, 1, 1);
  many(scene, box, wall, edges.length, (i) => { const e = edges[i]; const [w, d] = size(e, THICK); return { at: [e.x, height(e) / 2, e.z], size: [w, height(e), d] }; });
  many(scene, box, new THREE.MeshBasicMaterial({ color: 0xffffff }), edges.length, (i) => { const e = edges[i]; const [w, d] = size(e, 0.1); return { at: [e.x, height(e) + 0.03, e.z], size: [w, 0.06, d], color: light(e) }; });
}

// --- Oggetti alti ----------------------------------------------------------------------------------------------------

/** Oggetto che può coprire chi gli passa dietro: allora si fa trasparente. */
export type Cover = {
  at: Vec;
  half: number;
  h: number;
  parts: Set<THREE.Material>;
  shown: number;
  /** I suoi pezzi, se sta sempre fermo: con la grafica Cinema si disegnano insieme a quelli degli altri. */
  group?: THREE.Group;
  /** Materiali opachi, da rendere trasparenti solo quando serve. */
  solid?: true;
};
const GHOST = 0.25;
/** Con la telecamera bassa si toglie di mezzo anche ciò che le sta addosso, a meno di tanti metri. */
const CLOSE = 1.5;

type Add = (geometry: THREE.BufferGeometry, color: number, at: Triple, o?: { glow?: boolean; tilt?: Triple; size?: Triple }) => THREE.Mesh;
/** Oggetto fatto di più pezzi, posato in `at`; `half` e `h` sono quanto è largo e alto. */
export function prop(scene: THREE.Scene, covers: Cover[], at: Vec & { turn?: number }, half: number, h: number): Add {
  const group = new THREE.Group();
  group.position.set(at.x, 0, at.z);
  group.rotation.y = at.turn ?? 0;
  scene.add(group);
  const paints = new Map<string, THREE.Material>();
  const cover: Cover = { at, half, h, parts: new Set(), shown: 1, group };
  covers.push(cover);
  return (geometry, color, [x, y, z], { glow, tilt, size } = {}) => {
    const key = `${color}${glow}`;
    const paint = paints.get(key) ?? new (glow ? THREE.MeshBasicMaterial : THREE.MeshToonMaterial)({ color, transparent: true });
    paints.set(key, paint);
    cover.parts.add(paint);
    const mesh = new THREE.Mesh(geometry, paint);
    mesh.position.set(x, y, z);
    if (tilt) mesh.rotation.set(...tilt);
    if (size) mesh.scale.set(...size);
    group.add(mesh);
    return mesh;
  };
}

/** La linea dalla telecamera a `p` passa attraverso l'oggetto? */
export function hides(c: Pick<Cover, 'at' | 'half' | 'h'>, p: Vec, eye: THREE.Vector3): boolean {
  const [dx, dz] = [eye.x - p.x, eye.z - p.z];
  const k = ((c.at.x - p.x) * dx + (c.at.z - p.z) * dz) / (dx * dx + dz * dz);
  if (k <= 0 || k >= 1) return false;
  const aside = Math.hypot(p.x + dx * k - c.at.x, p.z + dz * k - c.at.z);
  // Dal lato vicino a chi è coperto la linea è più bassa che al centro.
  const low = Math.max(0, k - c.half / Math.hypot(dx, dz));
  return aside < c.half + 0.45 && 0.4 + (eye.y - 0.4) * low < c.h;
}

/** Fa trasparenti gli oggetti che coprono qualcuno e riporta pieni gli altri, un po' alla volta. `low`: la telecamera è bassa; `inside`: quanto resta di un oggetto che ce l'ha addosso. */
export function uncover(covers: Cover[], people: Vec[], eye: THREE.Vector3, dt: number, low = false, inside = GHOST) {
  for (const c of covers) {
    const gone = low && eye.y < c.h + 1 ? Math.hypot(c.at.x - eye.x, c.at.z - eye.z) - c.half : Infinity;
    const wanted = gone < CLOSE ? inside : people.some((p) => hides(c, p, eye)) ? GHOST : 1;
    if (c.shown === wanted) continue;
    const gap = wanted - c.shown;
    fade(c, Math.abs(gap) < 0.02 ? wanted : c.shown + gap * Math.min(1, dt * 9));
  }
}

export function fade(c: Cover, shown: number) {
  c.shown = shown;
  for (const m of c.parts) {
    if (c.solid && m.transparent !== shown < 1) {
      m.transparent = shown < 1;
      m.needsUpdate = true;
    }
    m.opacity = shown;
    m.depthWrite = shown > 0.9;
  }
}

/** Strato su cui si disegnano i segnali di gioco: zone rosse, cerchi, frecce. */
export const SIGNALS = 1;
