/**
 * Officina di Cinema 2.0 (D-108): chi costruisce un luogo posa qui i pezzi, uno per uno, dicendo di che materiale sono. Alla
 * fine l'officina li unisce in poche superfici, divise per zona così quelle fuori vista non si disegnano.
 */
import * as THREE from 'three';
import { chance, type Cover } from '../scene-kit';
import type { Vec } from '../world';
import type { Lamp, Shared } from './light';
import { MATTER, type MatterName, type Paint } from './materials';
import { slab, type P3 } from './shapes';
import type { Layers } from './textures';

export type Look = {
  at?: P3;
  /** Giro intorno all'asse verticale, oppure tutti e tre gli angoli. */
  turn?: number;
  tilt?: P3;
  size?: number | P3;
  /** Colore che moltiplica la texture. */
  tint?: number;
  /** Luce propria, in multipli del bianco. */
  glow?: number;
  rough?: number;
  metal?: number;
  /** Di quanti metri si muove al vento; se è una funzione, punto per punto (coordinate del pezzo). */
  sway?: number | ((x: number, y: number, z: number) => number);
  /** Coordinate della texture: calcolate sul pezzo (di serie) o quelle della forma, da 0 a 1, ripetute tante volte. */
  uv?: [number, number];
  /** Scenario lontano: niente ombre e sempre visibile. */
  far?: boolean;
  /** Senza la neve, il muschio o la cenere che nel luogo si posano su tutto. */
  bare?: boolean;
  /** Dettaglio minuto (bulloni, cavi, rifiuti): oltre una certa distanza non si disegna. */
  tiny?: boolean;
};
type Bucket = { pos: Float32Array[]; nor: Int8Array[]; uv: Float32Array[]; tint: number[][]; mat: number[][]; sway: Float32Array[]; index: Uint32Array[]; /** Distanza di ogni pezzo dal campo di gioco. */ away: number[]; count: number; corners: number; covers: boolean };

/** Lato delle zone in cui si divide il campo, in metri: con zone piccole si scarta di più, con zone grandi si disegna in meno volte. */
const CELL = { fine: 18, plain: 27 };
/** Lo sfondo si disegna dopo il campo e i pavimenti, che ne coprono una buona parte. */
export const BACKDROP = 6;
/** Le cose ripetute con meno triangoli di così, in tutto, si uniscono al resto: un disegno a parte costerebbe di più. */
const FEW = 5000;

/** Una superficie che non si sposta: il suo posto si calcola una volta sola, non a ogni fotogramma. */
function fixed<T extends THREE.Object3D>(o: T): T {
  o.updateMatrix();
  o.matrixAutoUpdate = false;
  return o;
}

/** Punti uguali in tutto contati una volta sola: la scheda grafica ne calcola un terzo. `data`: `size` numeri per punto. */
let table = new Int32Array(1 << 12);
function weld(data: Float32Array, size: number): { index: Uint32Array; keep: Uint32Array } {
  const n = data.length / size;
  const index = new Uint32Array(n);
  const keep = new Uint32Array(n);
  let room = 1 << 6;
  while (room < n * 2) room *= 2;
  if (table.length < room) table = new Int32Array(room);
  const slots = table.subarray(0, room).fill(-1);
  const bits = new Int32Array(data.buffer, data.byteOffset, data.length);
  let count = 0;
  for (let i = 0; i < n; i++) {
    let h = 17;
    for (let k = 0; k < size; k++) h = Math.imul(h ^ bits[i * size + k], 0x9e3779b1) ^ (h >>> 13);
    h = (h ^ (h >>> 15)) & (room - 1);
    for (;;) {
      const at = slots[h];
      if (at < 0) {
        slots[h] = count;
        keep[count] = i;
        index[i] = count++;
        break;
      }
      let same = true;
      for (let k = 0; k < size && same; k++) same = bits[keep[at] * size + k] === bits[i * size + k];
      if (same) {
        index[i] = at;
        break;
      }
      h = (h + 1) & (room - 1);
    }
  }
  return { index, keep: keep.subarray(0, count) };
}

/**
 * Semplifica una forma: i punti più vicini di `tol` diventano uno solo, e i triangoli che si chiudono spariscono. Restituisce
 * per ogni punto quello che lo sostituisce, o niente se la forma ci rimetterebbe (un cavo sottile che si appiattisce).
 */
const cells = new Map<number, number>();
function melt(pos: Float32Array, index: ArrayLike<number> | null, corners: number, tol: number, least: number): Uint32Array | null {
  const n = pos.length / 3;
  const area = (to: Uint32Array | null) => {
    let sum = 0;
    for (let i = 0; i < corners; i += 3) {
      let [a, b, c] = index ? [index[i], index[i + 1], index[i + 2]] : [i, i + 1, i + 2];
      if (to) [a, b, c] = [to[a], to[b], to[c]];
      if (a === b || b === c || a === c) continue;
      [a, b, c] = [a * 3, b * 3, c * 3];
      const [ux, uy, uz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
      const [vx, vy, vz] = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
      sum += Math.sqrt((uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2);
    }
    return sum;
  };
  const whole = area(null);
  const to = new Uint32Array(n);
  const next = new Int32Array(n);
  for (let tries = 0; tries < 3; tries++, tol *= 0.5) {
    cells.clear();
    const [side, near] = [1 / tol, tol * tol];
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      const [cx, cy, cz] = [Math.floor(x * side), Math.floor(y * side), Math.floor(z * side)];
      let found = -1;
      // Solo le celle che il punto può toccare: di solito due o quattro su ventisette.
      for (let q = 0; q < 27 && found < 0; q++) {
        const [dx, dy, dz] = [(q % 3) - 1, (((q / 3) | 0) % 3) - 1, ((q / 9) | 0) - 1];
        const key = ((cx + dx + 4096) * 8192 + (cy + dy + 4096)) * 8192 + (cz + dz + 4096);
        for (let j = cells.get(key) ?? -1; j >= 0; j = next[j]) {
          if ((pos[j * 3] - x) ** 2 + (pos[j * 3 + 1] - y) ** 2 + (pos[j * 3 + 2] - z) ** 2 >= near) continue;
          found = j;
          break;
        }
      }
      to[i] = found < 0 ? i : found;
      if (found >= 0) continue;
      const key = ((cx + 4096) * 8192 + (cy + 4096)) * 8192 + (cz + 4096);
      next[i] = cells.get(key) ?? -1;
      cells.set(key, i);
    }
    const left = area(to);
    if (left > whole * least && left < whole * 1.1) return to;
  }
  return null;
}

export class Workshop {
  readonly root = new THREE.Group();
  readonly covers: Cover[] = [];
  readonly lamps: Lamp[] = [];
  /** Pezzi da aggiornare a ogni fotogramma. */
  readonly moving: ((t: number, dt: number) => void)[] = [];
  /** Cose ripetute la cui quantità dipende dalla qualità scelta. */
  readonly green: { mesh: THREE.InstancedMesh; full: number }[] = [];
  private readonly buckets = new Map<string, Bucket>();
  private readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  /** Quanto schiarire le tinte: di notte le texture, da sole, assorbono troppo. Non tocca ciò che fa luce. */
  gain = 1;
  private cover = 0;
  private serial = 0;
  private readonly fades: { solid: THREE.Mesh; ghost: THREE.Mesh }[] = [];

  /** I dettagli minuti di ogni zona, e dove sta la zona. */
  readonly tinies: { mesh: THREE.Mesh; x: number; z: number }[] = [];

  /** `fine`: immagini grandi, per chi le regge. `first`: quanti oggetti che possono svanire ci sono già in altre officine. */
  constructor(readonly shared: Shared, readonly layers: Layers, readonly paint: Paint, readonly fine = true, private readonly first = 0) {
    this.kind = paint.one;
    this.cell = fine ? CELL.fine : CELL.plain;
  }

  /** Quanti metri c'è dal campo di gioco a un punto della pianta: lo dice chi conosce la mappa. */
  gap: (x: number, z: number) => number = () => 0;
  /** Nelle officine dei pezzi ripetuti e di quelli che si muovono: dove sta l'origine, e quanto ingrandisce. */
  private base = new THREE.Vector3();
  private zoom = 1;
  private readonly cell: number;
  /** Tolleranza già decisa, per le copie. */
  private loose?: number;
  private kind: Paint['one'];

  /** Di quanto si può sbagliare in un punto, in metri, senza che si veda: un pixel o due, secondo la qualità. */
  private slack(x: number, y: number, z: number, r = 0): number {
    const [wx, wy, wz] = [x + this.base.x, y + this.base.y, z + this.base.z];
    const away = Math.hypot(Math.max(0, this.gap(wx, wz) - r), Math.max(0, wy - r - 8, -wy - r - 4));
    return (away + 6) * (this.fine ? 0.0011 : 0.0042);
  }

  /** Un'officina per un pezzo che va altrove: conosce la mappa e il posto in cui finirà. */
  private helper(): Workshop {
    const small = new Workshop(this.shared, this.layers, this.paint, this.fine);
    const frame = this.stack.at(-1)!;
    small.gain = this.gain;
    small.gap = this.gap;
    small.base.setFromMatrixPosition(frame).add(this.base);
    small.zoom = this.zoom * frame.getMaxScaleOnAxis();
    return small;
  }

  /** Tutto ciò che si posa dentro `build` è spostato, girato e ingrandito insieme. */
  within({ at = [0, 0, 0], turn = 0, tilt, size = 1 }: Pick<Look, 'at' | 'turn' | 'tilt' | 'size'>, build: () => void) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(tilt ? new THREE.Euler(...tilt) : new THREE.Euler(0, turn, 0)), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size));
    this.stack.push(this.stack.at(-1)!.clone().multiply(m));
    build();
    this.stack.pop();
  }

  /** Un oggetto che può coprire chi gli passa dietro: i suoi pezzi svaniscono insieme. Nella pianta è `at`, largo `half` e alto `h`. */
  prop(at: Vec & { turn?: number }, half: number, h: number, build: () => void) {
    this.hide(at, half, h, () => this.within({ at: [at.x, 0, at.z], turn: at.turn }, build));
  }
  /** Lo stesso per ciò che si muove: i pezzi si posano intorno all'origine, e `at` si legge a ogni fotogramma. */
  hide(at: Vec, half: number, h: number, build: () => void) {
    this.covers.push({ at, half, h, parts: new Set(), shown: 1 });
    this.cover = this.first + this.covers.length;
    build();
    this.cover = 0;
  }

  /** Posa una forma. La forma si può riusare: viene copiata. */
  add(shape: THREE.BufferGeometry, name: MatterName, look: Look = {}) {
    const matter = MATTER[name];
    const { at = [0, 0, 0], turn = 0, tilt, size = 1, tint = matter.tint ?? 0xffffff, glow = matter.glow ?? 0, sway, uv, far, tiny } = look;
    const scale = typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(tilt ? new THREE.Euler(...tilt) : new THREE.Euler(0, turn, 0)), scale);
    const whole = this.stack.at(-1)!.clone().multiply(local);
    const P = shape.getAttribute('position').array;
    const N = shape.getAttribute('normal').array;
    const U = uv && shape.hasAttribute('uv') ? shape.getAttribute('uv').array : null;
    const I = shape.index?.array ?? null;
    const points = P.length / 3;
    const corners = I ? I.length : points;
    const S = new Float32Array(points * 3);
    const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (let i = 0; i < points; i++) {
      for (let q = 0; q < 3; q++) {
        const v = (S[i * 3 + q] = P[i * 3 + q] * (q === 0 ? scale.x : q === 1 ? scale.y : scale.z));
        if (v < lo[q]) lo[q] = v;
        if (v > hi[q]) hi[q] = v;
      }
    }
    const wide = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
    const M = whole.elements;
    const world = (x: number, y: number, z: number, q: number) => M[q] * x + M[4 + q] * y + M[8 + q] * z + M[12 + q];
    const middle = [0, 1, 2].map((q) => world((lo[0] + hi[0]) / 2 / (scale.x || 1), (lo[1] + hi[1]) / 2 / (scale.y || 1), (lo[2] + hi[2]) / 2 / (scale.z || 1), q));
    // Più è lontano, meno punti servono; ma lo spessore di ciò che è sottile non si tocca.
    const thin = Math.min(...wide.filter((v) => v > 1e-4));
    const allowed = (this.loose ?? this.slack(middle[0], middle[1], middle[2], Math.hypot(...wide) / 2) / this.zoom) * (matter.wild && !U ? 5 : 1);
    const tol = corners > 36 ? Math.min(allowed, thin * 0.35) : 0;
    const to = tol > 0.002 ? melt(S, I, corners, tol, matter.wild ? 0.72 : this.fine ? 0.94 : 0.86) : null;
    const s = 1 / matter.size;
    // Ogni pezzo legge un'altra parte della texture: due assi vicine non sono mai uguali.
    const k = this.serial++;
    const [ou, ov] = [chance(k, 3), chance(k, 4)];
    const R = new THREE.Matrix3().getNormalMatrix(whole).elements;
    // Un decimo di millimetro e un grado: sotto, due punti sono lo stesso.
    const fields = sway === undefined ? 8 : 9;
    const all = new Float32Array(corners * fields);
    let n = 0;
    const [pa, pb, pc] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const tri = [pa, pb, pc];
    for (let i = 0; i < corners; i += 3) {
      const own = I ? [I[i], I[i + 1], I[i + 2]] : [i, i + 1, i + 2];
      const at3 = to ? [to[own[0]], to[own[1]], to[own[2]]] : own;
      if (at3[0] === at3[1] || at3[1] === at3[2] || at3[0] === at3[2]) continue;
      for (let j = 0; j < 3; j++) for (let q = 0; q < 3; q++) tri[j][q] = S[at3[j] * 3 + q];
      // La faccia guarda soprattutto lungo un asse: la texture si stende sugli altri due.
      const [ex, ey, ez] = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
      const [fx, fy, fz] = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
      const [nx, ny, nz] = [Math.abs(ey * fz - ez * fy), Math.abs(ez * fx - ex * fz), Math.abs(ex * fy - ey * fx)];
      const axis = ny >= nx && ny >= nz ? 1 : nx >= nz ? 0 : 2;
      let [u, v] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1];
      if (matter.grain && wide[v] > wide[u]) [u, v] = [v, u];
      for (let j = 0; j < 3; j++) {
        const [o, a, r, c] = [n * fields, tri[j], own[j] * 3, at3[j] * 3];
        const [x, y, z] = [P[c], P[c + 1], P[c + 2]];
        const [mx, my, mz] = [N[r], N[r + 1], N[r + 2]];
        const normal = [R[0] * mx + R[3] * my + R[6] * mz, R[1] * mx + R[4] * my + R[7] * mz, R[2] * mx + R[5] * my + R[8] * mz];
        const length = 127 / (Math.hypot(normal[0], normal[1], normal[2]) || 1);
        for (let q = 0; q < 3; q++) {
          all[o + q] = Math.round(world(x, y, z, q) * 1e4) / 1e4 + 0;
          all[o + 3 + q] = Math.round(normal[q] * length) + 0;
        }
        all[o + 6] = Math.round((U ? U[own[j] * 2] * uv![0] : a[u] * s + ou) * 1e4) / 1e4 + 0;
        all[o + 7] = Math.round((U ? U[own[j] * 2 + 1] * uv![1] : (v === 1 ? -a[v] : a[v]) * s + ov) * 1e4) / 1e4 + 0;
        if (fields === 9) all[o + 8] = typeof sway === 'number' ? sway : sway!(x, y, z);
        n++;
      }
    }
    if (!n) return this;
    const zone = far ? 'lontano' : `${Math.floor(middle[0] / this.cell)},${Math.floor(middle[2] / this.cell)}`;
    const key = `${zone}|${sway === undefined ? '' : 'vento'}|${this.cover ? 'copre' : ''}|${tiny && !far ? 'minuto' : ''}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { pos: [], nor: [], uv: [], tint: [], mat: [], sway: [], index: [], away: [], count: 0, corners: 0, covers: !!this.cover }));
    const c = new THREE.Color(tint);
    const k2 = 127 * (glow > 0 ? 1 : this.gain);
    const shade = [c.r * k2, c.g * k2, c.b * k2].map((v) => Math.min(255, v)).concat(Math.min(255, glow * 25.5));
    const layer = this.layers.of(matter.tex) + (matter.coat === false || look.bare ? 32 : 0);
    const mat = [layer, Math.round((look.metal ?? matter.metal ?? 0) * 255), Math.min(255, Math.round((look.rough ?? matter.rough ?? 1) * 128)), this.cover];
    const { index, keep } = weld(all.subarray(0, n * fields), fields);
    const m = keep.length;
    const [p, q, t] = [new Float32Array(m * 3), new Int8Array(m * 4), new Float32Array(m * 2)];
    const y = new Float32Array(fields === 9 ? m : 0);
    for (let i = 0; i < m; i++) {
      const o = keep[i] * fields;
      // Le normali stanno in quattro byte invece di dodici.
      for (let j = 0; j < 3; j++) {
        p[i * 3 + j] = all[o + j];
        q[i * 4 + j] = all[o + 3 + j];
      }
      t[i * 2] = all[o + 6];
      t[i * 2 + 1] = all[o + 7];
      if (fields === 9) y[i] = all[o + 8];
    }
    for (let i = 0; i < n; i++) index[i] += b.count;
    b.pos.push(p);
    b.nor.push(q);
    b.uv.push(t);
    b.index.push(index);
    b.away.push(far ? this.gap(middle[0] + this.base.x, middle[2] + this.base.z) : 0);
    b.tint.push([...shade, m]);
    b.mat.push([...mat, m]);
    b.sway.push(y);
    b.count += m;
    b.corners += n;
    return this;
  }

  /** Parallelepipedo smussato, il pezzo più usato. */
  box(name: MatterName, [w, h, d]: P3, at: P3, look: Omit<Look, 'at'> & { bevel?: number } = {}) {
    return this.add(slab(w, h, d, look.bevel ?? Math.min(0.03, Math.min(w, h, d) * 0.2)), name, { ...look, at });
  }

  /** Una lampada, un'insegna, una crepa di lava: illumina ciò che ha intorno senza costare. */
  lamp(l: Lamp) {
    const p = new THREE.Vector3(l.x, l.y ?? 1.5, l.z).applyMatrix4(this.stack.at(-1)!);
    this.lamps.push({ ...l, x: p.x, y: p.y, z: p.z });
  }

  /** Dove si sta costruendo adesso, e il posto dell'oggetto che può svanire (0: nessuno). */
  get frame(): THREE.Matrix4 {
    return this.stack.at(-1)!;
  }
  get slot(): number {
    return this.cover;
  }

  /** Punto del pezzo che si sta costruendo, in coordinate del campo. */
  spot(x: number, y: number, z: number): P3 {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(this.stack.at(-1)!);
    return [p.x, p.y, p.z];
  }

  /** Tante copie della stessa forma. `place` dà posto, giro, misura e colore, o niente se lì non ci va. */
  scatter(shape: THREE.BufferGeometry, name: MatterName, count: number, place: (i: number) => { at: P3; turn?: number; tilt?: P3; size: number | P3; tint?: number } | null, { glow = 0, shadow = true, sway = false, green = false, apart = false, rough, bare }: { glow?: number; shadow?: boolean; sway?: boolean; green?: boolean; /** Chi chiama deve poterle muovere. */ apart?: boolean; rough?: number; bare?: boolean } = {}) {
    const list = Array.from({ length: count }, (_, i) => place(i)).filter((p) => p !== null);
    if (!list.length) return null;
    const own = new THREE.Color(MATTER[name].tint ?? 0xffffff);
    const c = new THREE.Color();
    const corners = shape.index?.count ?? shape.getAttribute('position').count;
    if (!green && !apart && (corners / 3) * list.length < FEW) {
      const at = new THREE.Vector3();
      for (const p of list) {
        at.set(...p.at).applyMatrix4(this.stack.at(-1)!).add(this.base);
        c.set(p.tint ?? 0xffffff).multiply(own).multiplyScalar(glow ? 1 : Math.min(1, 2 / this.gain));
        this.add(shape, name, { ...p, glow, rough, bare, sway: sway ? 0.03 : undefined, tint: c.getHex(), far: !shadow && this.gap(at.x, at.z) > 12 });
      }
      return null;
    }
    const away = (p: { at: P3 }) => {
      const { x, z } = new THREE.Vector3(...p.at).applyMatrix4(this.stack.at(-1)!).add(this.base);
      return this.gap(x, z);
    };
    const gaps = new Map(list.map((p) => [p, away(p)]));
    // Dal più vicino al più lontano, come i pezzi uniti; il verde no: se ne disegna solo l'inizio, che deve essere sparso.
    if (!green && !apart) list.sort((a, b) => gaps.get(a)! - gaps.get(b)!);
    const small = this.helper();
    // La copia più vicina decide quanto si può semplificare.
    const spot = new THREE.Vector3();
    small.loose = Math.min(...list.map((p) => this.slack(...spot.set(...p.at).applyMatrix4(this.stack.at(-1)!).toArray()) / (small.zoom * (typeof p.size === 'number' ? Math.abs(p.size) : Math.max(...p.size.map(Math.abs))) || 1)));
    small.add(shape, name, { glow, sway: sway ? 0.03 : undefined, tint: 0xffffff, rough, bare });
    const g = small.geometry([...small.buckets.values()][0]);
    const mesh = new THREE.InstancedMesh(g, sway ? this.paint.many.sway : this.paint.many.solid, list.length);
    const m = new THREE.Matrix4();
    list.forEach((p, i) => {
      m.compose(new THREE.Vector3(...p.at), new THREE.Quaternion().setFromEuler(p.tilt ? new THREE.Euler(...p.tilt) : new THREE.Euler(0, p.turn ?? 0, 0)), typeof p.size === 'number' ? new THREE.Vector3(p.size, p.size, p.size) : new THREE.Vector3(...p.size));
      mesh.setMatrixAt(i, m.premultiply(this.stack.at(-1)!));
      mesh.setColorAt(i, c.set(p.tint ?? 0xffffff).multiply(own));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    if (!shadow && [...gaps.values()].sort((a, b) => a - b)[list.length >> 1] > 3) mesh.renderOrder = BACKDROP - 1;
    if (green) this.green.push({ mesh, full: list.length });
    this.root.add(fixed(mesh));
    return mesh;
  }

  /**
   * Un pezzo che si muove per conto suo (ruota, giostra, elica): si costruisce intorno all'origine e si riceve il gruppo da
   * girare o spostare. Sta dove si sta costruendo, e svanisce con l'oggetto di cui fa parte.
   */
  part(build: (w: Workshop) => void, { shadow = true } = {}): THREE.Group {
    const small = this.helper();
    small.cover = this.cover;
    small.serial = this.serial + 500;
    build(small);
    small.finish();
    const frame = new THREE.Group();
    frame.applyMatrix4(this.stack.at(-1)!);
    small.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow &&= shadow; });
    frame.add(small.root);
    this.root.add(frame);
    this.fades.push(...small.fades);
    this.moving.push(...small.moving);
    for (const l of small.lamps) this.lamp(l);
    return small.root;
  }

  /**
   * Tante copie di un pezzo fatto di più parti, che si muovono una per una: cavallucci, vagoni, cabine. Si costruisce intorno
   * all'origine; a ogni fotogramma si dà il posto di ognuna e poi si chiama `done`. Tutte insieme costano un disegno.
   */
  copies(count: number, build: (w: Workshop) => void, { shadow = true, tint }: { shadow?: boolean; tint?: (i: number) => number } = {}): { set(i: number, at: THREE.Matrix4): void; done(): void } {
    const small = this.helper();
    small.cover = this.cover;
    small.serial = this.serial + 900;
    small.kind = this.paint.many;
    build(small);
    small.finish();
    const moved = new Set<THREE.BufferGeometry>();
    const frame = new THREE.Group();
    frame.applyMatrix4(this.stack.at(-1)!);
    const c = new THREE.Color();
    const twin = new Map<THREE.Mesh, THREE.InstancedMesh>();
    for (const o of small.root.children as THREE.Mesh[]) {
      // Chi svanisce ha due superfici con la stessa forma: si rimette al suo posto una volta sola.
      if (!moved.has(o.geometry)) o.geometry.translate(o.position.x, o.position.y, o.position.z);
      moved.add(o.geometry);
      const mesh = new THREE.InstancedMesh(o.geometry, o.material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (tint) for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(tint(i)));
      mesh.visible = o.visible;
      mesh.castShadow = o.castShadow && shadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      twin.set(o, mesh);
      frame.add(fixed(mesh));
    }
    for (const f of small.fades) this.fades.push({ solid: twin.get(f.solid)!, ghost: twin.get(f.ghost)! });
    this.root.add(frame);
    const all = [...twin.values()];
    return { set: (i, at) => { for (const m of all) m.setMatrixAt(i, at); }, done: () => { for (const m of all) m.instanceMatrix.needsUpdate = true; } };
  }

  private geometry(b: Bucket): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const join = <T extends Float32Array | Int8Array | Uint32Array>(lists: T[], all: T): T => {
      let at = 0;
      for (const l of lists) {
        all.set(l, at);
        at += l.length;
      }
      return all;
    };
    const fill = (lists: number[][]) => {
      const all = new Uint32Array(b.count);
      const one = new Uint8Array(4);
      let at = 0;
      for (const [x, y, z, w, n] of lists) {
        one.set([x, y, z, w]);
        all.fill(new Uint32Array(one.buffer)[0], at, (at += n));
      }
      return new Uint8Array(all.buffer);
    };
    g.setAttribute('position', new THREE.BufferAttribute(join(b.pos, new Float32Array(b.count * 3)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(join(b.nor, new Int8Array(b.count * 4)), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(join(b.uv, new Float32Array(b.count * 2)), 2));
    g.setAttribute('aTint', new THREE.BufferAttribute(fill(b.tint), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(fill(b.mat), 4));
    if (b.sway.some((s) => s.length)) g.setAttribute('aSway', new THREE.BufferAttribute(join(b.sway, new Float32Array(b.count)), 1));
    // Prima i pezzi più vicini a chi gioca: quelli che restano coperti non si colorano nemmeno.
    const order = b.away.map((_, i) => i).sort((i, j) => b.away[i] - b.away[j]);
    const index = join(order.map((i) => b.index[i]), new Uint32Array(b.corners));
    g.setIndex(new THREE.BufferAttribute(b.count > 65535 ? index : Uint16Array.from(index), 1));
    return g;
  }

  /** Unisce tutto. Da chiamare una volta sola, a luogo finito. */
  finish() {
    for (const [key, b] of this.buckets) {
      const g = this.geometry(b);
      const sway = key.includes('vento');
      const mesh = new THREE.Mesh(g, this.kind[sway ? 'sway' : 'solid']);
      const far = key.startsWith('lontano');
      // L'origine va in mezzo ai pezzi: così si disegna prima chi è più vicino, e ciò che copre non si calcola.
      g.computeBoundingSphere();
      const { center } = g.boundingSphere!;
      if (!far) {
        mesh.position.copy(center);
        g.translate(-center.x, -center.y, -center.z);
      } else mesh.renderOrder = BACKDROP;
      mesh.castShadow = !far;
      mesh.receiveShadow = true;
      mesh.userData.far = far;
      if (key.endsWith('minuto')) {
        const [x, z] = key.split('|')[0].split(',').map(Number);
        this.tinies.push({ mesh, x: (x + 0.5) * this.cell, z: (z + 0.5) * this.cell });
        mesh.castShadow = false;
      }
      this.root.add(fixed(mesh));
      if (!b.covers) continue;
      // Chi sta svanendo si disegna a parte, a puntini: gli altri restano nella superficie veloce.
      const ghost = new THREE.Mesh(g, this.kind[sway ? 'swayGhost' : 'ghost']);
      ghost.visible = false;
      ghost.position.copy(mesh.position);
      ghost.receiveShadow = true;
      this.root.add(fixed(ghost));
      this.fades.push({ solid: mesh, ghost });
    }
    this.buckets.clear();
  }

  /** Quanto verde e fin dove i dettagli. */
  density(green: number) {
    for (const g of this.green) {
      g.mesh.count = Math.round(g.full * green);
      g.mesh.visible = g.mesh.count > 0;
    }
  }
  near(eye: THREE.Vector3, far: number) {
    for (const t of this.tinies) t.mesh.visible = Math.hypot(t.x - eye.x, t.z - eye.z) < far + this.cell * 0.6;
  }

  /** Aggiorna chi è in dissolvenza. */
  sync() {
    let any = false;
    const { value } = this.shared.uShown;
    this.covers.forEach((c, i) => {
      if (this.first + i >= value.length) return;
      value[this.first + i] = c.shown;
      any ||= c.shown < 1;
    });
    for (const f of this.fades) f.ghost.visible = any;
  }

  dispose() {
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
      mesh.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      for (const t of (o.userData.textures ?? []) as THREE.Texture[]) t.dispose();
      if (!o.userData.own) return;
      (mesh.material as THREE.Material).dispose();
      (mesh.customDepthMaterial as THREE.Material | undefined)?.dispose();
    });
  }
}
