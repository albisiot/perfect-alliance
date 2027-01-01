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
type Bucket = { pos: Float32Array[]; nor: Int8Array[]; uv: Float32Array[]; tint: number[][]; mat: number[][]; sway: Float32Array[]; index: Uint32Array[]; count: number; corners: number; covers: boolean };

/** Lato delle zone in cui si divide il campo, in metri. */
const CELL = 18;
const HALF = new THREE.Vector3();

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
  constructor(readonly shared: Shared, readonly layers: Layers, readonly paint: Paint, readonly fine = true, private readonly first = 0) {}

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
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    const P = g.getAttribute('position');
    const U = uv && g.getAttribute('uv');
    const n = P.count;
    const coords = new Float32Array(n * 2);
    const swing = new Float32Array(sway === undefined ? 0 : n);
    const s = 1 / matter.size;
    // Ogni pezzo legge un'altra parte della texture: due assi vicine non sono mai uguali.
    const k = this.serial++;
    const [ou, ov] = [chance(k, 3), chance(k, 4)];
    g.computeBoundingBox();
    const long = g.boundingBox!.getSize(HALF).multiply(scale);
    const wide = [long.x, long.y, long.z];
    for (let i = 0; i < n; i += 3) {
      const a = [0, 1, 2].map((j) => [P.getX(i + j) * scale.x, P.getY(i + j) * scale.y, P.getZ(i + j) * scale.z]);
      // La faccia guarda soprattutto lungo un asse: la texture si stende sugli altri due.
      const e = [0, 1, 2].map((q) => a[1][q] - a[0][q]);
      const f = [0, 1, 2].map((q) => a[2][q] - a[0][q]);
      const normal = [Math.abs(e[1] * f[2] - e[2] * f[1]), Math.abs(e[2] * f[0] - e[0] * f[2]), Math.abs(e[0] * f[1] - e[1] * f[0])];
      const axis = normal[1] >= normal[0] && normal[1] >= normal[2] ? 1 : normal[0] >= normal[2] ? 0 : 2;
      let [u, v] = [[2, 1], [0, 2], [0, 1]][axis];
      if (matter.grain && wide[v] > wide[u]) [u, v] = [v, u];
      for (let j = 0; j < 3; j++) {
        coords[(i + j) * 2] = U ? U.getX(i + j) * uv[0] : a[j][u] * s + ou;
        coords[(i + j) * 2 + 1] = U ? U.getY(i + j) * uv[1] : (v === 1 ? -a[j][v] : a[j][v]) * s + ov;
        if (sway !== undefined) swing[i + j] = typeof sway === 'number' ? sway : sway(P.getX(i + j), P.getY(i + j), P.getZ(i + j));
      }
    }
    g.applyMatrix4(whole);
    g.computeBoundingBox();
    const centre = g.boundingBox!.getCenter(HALF);
    const zone = far ? 'lontano' : `${Math.floor(centre.x / CELL)},${Math.floor(centre.z / CELL)}`;
    const key = `${zone}|${sway === undefined ? '' : 'vento'}|${this.cover ? 'copre' : ''}|${tiny && !far ? 'minuto' : ''}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { pos: [], nor: [], uv: [], tint: [], mat: [], sway: [], index: [], count: 0, corners: 0, covers: !!this.cover }));
    const c = new THREE.Color(tint);
    const k2 = 127 * (glow > 0 ? 1 : this.gain);
    const shade = [c.r * k2, c.g * k2, c.b * k2].map((v) => Math.min(255, v)).concat(Math.min(255, glow * 25.5));
    const layer = this.layers.of(matter.tex) + (matter.coat === false || look.bare ? 32 : 0);
    const mat = [layer, Math.round((look.metal ?? matter.metal ?? 0) * 255), Math.min(255, Math.round((look.rough ?? matter.rough ?? 1) * 128)), this.cover];
    const pos = g.getAttribute('position').array;
    const nor = g.getAttribute('normal').array;
    // Un decimo di millimetro e un grado: sotto, due punti sono lo stesso.
    const fields = sway === undefined ? 8 : 9;
    const all = new Float32Array(n * fields);
    for (let i = 0, o = 0; i < n; i++, o += fields) {
      for (let q = 0; q < 3; q++) {
        all[o + q] = Math.round(pos[i * 3 + q] * 1e4) / 1e4 + 0;
        all[o + 3 + q] = Math.round(nor[i * 3 + q] * 127) + 0;
      }
      all[o + 6] = Math.round(coords[i * 2] * 1e4) / 1e4 + 0;
      all[o + 7] = Math.round(coords[i * 2 + 1] * 1e4) / 1e4 + 0;
      if (fields === 9) all[o + 8] = swing[i];
    }
    const { index, keep } = weld(all, fields);
    const m = keep.length;
    const [p, q, t] = [new Float32Array(m * 3), new Int8Array(m * 4), new Float32Array(m * 2)];
    const y = new Float32Array(fields === 9 ? m : 0);
    for (let i = 0; i < m; i++) {
      const o = keep[i] * fields;
      p.set(all.subarray(o, o + 3), i * 3);
      // Le normali stanno in quattro byte invece di dodici.
      q.set(all.subarray(o + 3, o + 6), i * 4);
      t.set(all.subarray(o + 6, o + 8), i * 2);
      if (fields === 9) y[i] = all[o + 8];
    }
    for (let i = 0; i < n; i++) index[i] += b.count;
    b.pos.push(p);
    b.nor.push(q);
    b.uv.push(t);
    b.index.push(index);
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
  scatter(shape: THREE.BufferGeometry, name: MatterName, count: number, place: (i: number) => { at: P3; turn?: number; tilt?: P3; size: number | P3; tint?: number } | null, { glow = 0, shadow = true, sway = false, green = false, rough, bare }: { glow?: number; shadow?: boolean; sway?: boolean; green?: boolean; rough?: number; bare?: boolean } = {}) {
    const list = Array.from({ length: count }, (_, i) => place(i)).filter((p) => p !== null);
    if (!list.length) return null;
    const small = new Workshop(this.shared, this.layers, this.paint, this.fine);
    small.gain = this.gain;
    small.add(shape, name, { glow, sway: sway ? 0.03 : undefined, tint: 0xffffff, rough, bare });
    const g = small.geometry([...small.buckets.values()][0]);
    const mesh = new THREE.InstancedMesh(g, sway ? this.paint.sway : this.paint.solid, list.length);
    const own = new THREE.Color(MATTER[name].tint ?? 0xffffff);
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    list.forEach((p, i) => {
      m.compose(new THREE.Vector3(...p.at), new THREE.Quaternion().setFromEuler(p.tilt ? new THREE.Euler(...p.tilt) : new THREE.Euler(0, p.turn ?? 0, 0)), typeof p.size === 'number' ? new THREE.Vector3(p.size, p.size, p.size) : new THREE.Vector3(...p.size));
      mesh.setMatrixAt(i, m.premultiply(this.stack.at(-1)!));
      mesh.setColorAt(i, c.set(p.tint ?? 0xffffff).multiply(own));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    if (green) this.green.push({ mesh, full: list.length });
    this.root.add(mesh);
    return mesh;
  }

  /**
   * Un pezzo che si muove per conto suo (ruota, giostra, elica): si costruisce intorno all'origine e si riceve il gruppo da
   * girare o spostare. Sta dove si sta costruendo, e svanisce con l'oggetto di cui fa parte.
   */
  part(build: (w: Workshop) => void, { shadow = true } = {}): THREE.Group {
    const small = new Workshop(this.shared, this.layers, this.paint, this.fine);
    small.cover = this.cover;
    small.gain = this.gain;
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
    const small = new Workshop(this.shared, this.layers, this.paint, this.fine);
    small.cover = this.cover;
    small.gain = this.gain;
    small.serial = this.serial + 900;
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
      frame.add(mesh);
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
      const all = new Uint8Array(b.count * 4);
      let at = 0;
      for (const [x, y, z, w, n] of lists) for (let i = 0; i < n; i++, at += 4) all.set([x, y, z, w], at);
      return all;
    };
    g.setAttribute('position', new THREE.BufferAttribute(join(b.pos, new Float32Array(b.count * 3)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(join(b.nor, new Int8Array(b.count * 4)), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(join(b.uv, new Float32Array(b.count * 2)), 2));
    g.setAttribute('aTint', new THREE.BufferAttribute(fill(b.tint), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(fill(b.mat), 4));
    if (b.sway.some((s) => s.length)) g.setAttribute('aSway', new THREE.BufferAttribute(join(b.sway, new Float32Array(b.count)), 1));
    const index = join(b.index, new Uint32Array(b.corners));
    g.setIndex(new THREE.BufferAttribute(b.count > 65535 ? index : Uint16Array.from(index), 1));
    return g;
  }

  /** Unisce tutto. Da chiamare una volta sola, a luogo finito. */
  finish() {
    for (const [key, b] of this.buckets) {
      const g = this.geometry(b);
      const sway = key.includes('vento');
      const mesh = new THREE.Mesh(g, sway ? this.paint.sway : this.paint.solid);
      const far = key.startsWith('lontano');
      // L'origine va in mezzo ai pezzi: così si disegna prima chi è più vicino, e ciò che copre non si calcola.
      g.computeBoundingSphere();
      const { center } = g.boundingSphere!;
      if (!far) {
        mesh.position.copy(center);
        g.translate(-center.x, -center.y, -center.z);
      } else mesh.renderOrder = 1;
      mesh.castShadow = !far;
      mesh.receiveShadow = true;
      mesh.userData.far = far;
      if (key.endsWith('minuto')) {
        const [x, z] = key.split('|')[0].split(',').map(Number);
        this.tinies.push({ mesh, x: (x + 0.5) * CELL, z: (z + 0.5) * CELL });
        mesh.castShadow = false;
      }
      this.root.add(mesh);
      if (!b.covers) continue;
      // Chi sta svanendo si disegna a parte, a puntini: gli altri restano nella superficie veloce.
      const ghost = new THREE.Mesh(g, sway ? this.paint.swayGhost : this.paint.ghost);
      ghost.visible = false;
      ghost.position.copy(mesh.position);
      ghost.receiveShadow = true;
      this.root.add(ghost);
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
    for (const t of this.tinies) t.mesh.visible = Math.hypot(t.x - eye.x, t.z - eye.z) < far + CELL * 0.6;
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
