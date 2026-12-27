/**
 * Prepara i corpi e le animazioni dell'arena 3D (D-091): `npm run arena:assets`.
 *
 * Legge i file originali di Quaternius (licenza CC0) dalla cartella locale `modelli-3d/`, esclusa dal repository, e
 * scrive `src/arena/assets/personaggi.glb` con solo ciò che il gioco usa: uno scheletro, il corpo maschile e quello
 * femminile (un pezzo solo ciascuno) e le animazioni elencate in CLIPS. Originali:
 * - ual1.glb: Universal Animation Library, versione Godot (https://quaternius.com/packs/universalanimationlibrary.html)
 * - ual2.glb: Universal Animation Library 2, versione Unreal-Godot (https://quaternius.com/packs/universalanimationlibrary2.html)
 * - corpo-femminile.glb: Mannequin_F.glb della seconda libreria
 *
 * I tre file hanno lo stesso scheletro nella stessa posa, ma il primo usa altri nomi per le ossa (RENAME).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Matrix4, Vector3 } from 'three';

const SOURCE_DIR = 'modelli-3d';
const OUTPUT = 'src/arena/assets/personaggi.glb';

/** Animazioni usate dal gioco, per file di origine. */
const CLIPS: Record<string, string[]> = {
  'ual1.glb': [
    'Idle_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Punch_Jab', 'Punch_Cross', 'Hit_Chest', 'Death01', 'Spell_Simple_Enter', 'Spell_Simple_Shoot',
    'Sword_Idle', 'Sword_Attack', 'Dance_Loop',
  ],
  'ual2.glb': [
    'Melee_Hook', 'Sword_Regular_A', 'Sword_Regular_B', 'Hit_Knockback', 'Chest_Open', 'OverhandThrow', 'LayToIdle', 'Sword_Block', 'NinjaJump_Land',
  ],
};

/**
 * Parti del corpo, per colorare i costumi: ogni punto della superficie prende la parte dell'osso che lo muove di più.
 * Lo stesso elenco è in `src/arena/figures.ts` (PART). Le giunture del manichino hanno 16 in più.
 */
const PARTS: [RegExp, number][] = [
  [/^head$/i, 0], [/^neck/, 1], [/^(spine_0[23]|clavicle)/, 2], [/^(spine_01|pelvis|root)/, 3], [/^upperarm/, 4], [/^lowerarm/, 5],
  [/^(hand|index|middle|pinky|ring|thumb)/, 6], [/^thigh/, 7], [/^calf/, 8], [/^(foot|ball)/, 9],
];
const JOINT_FLAG = 16;

const SIDES = { L: 'l', R: 'r' } as const;
/** Nomi delle ossa della prima libreria → nomi della seconda. */
function rename(name: string): string {
  const side = /\.([LR])$/.exec(name)?.[1] as 'L' | 'R' | undefined;
  const base = name.replace(/^DEF-/, '').replace(/\.[LR]$/, '');
  const map: Record<string, string> = {
    hips: 'pelvis', 'spine.001': 'spine_01', 'spine.002': 'spine_02', 'spine.003': 'spine_03', neck: 'neck_01', head: 'Head',
    shoulder: 'clavicle', upper_arm: 'upperarm', forearm: 'lowerarm', thigh: 'thigh', shin: 'calf', foot: 'foot', toe: 'ball',
  };
  const finger = /^(?:f_)?(index|middle|ring|pinky|thumb)\.(0\d)$/.exec(base);
  const out = finger ? `${finger[1]}_${finger[2]}` : (map[base] ?? base);
  return side ? `${out}_${SIDES[side]}` : out;
}

type Accessor = { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean; min?: number[]; max?: number[] };
type Node = { name: string; children?: number[]; mesh?: number; skin?: number; translation?: number[]; rotation?: number[]; scale?: number[] };
type Primitive = { attributes: Record<string, number>; indices: number; material?: number };
type Gltf = {
  nodes: Node[];
  scenes: { nodes: number[] }[];
  meshes: { name: string; primitives: Primitive[] }[];
  skins: { joints: number[]; inverseBindMatrices: number }[];
  materials: { name: string }[];
  accessors: Accessor[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  animations?: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }[];
};

const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READ: Record<number, { bytes: number; get: (v: DataView, o: number) => number; max: number }> = {
  5120: { bytes: 1, get: (v, o) => v.getInt8(o), max: 127 },
  5121: { bytes: 1, get: (v, o) => v.getUint8(o), max: 255 },
  5122: { bytes: 2, get: (v, o) => v.getInt16(o, true), max: 32767 },
  5123: { bytes: 2, get: (v, o) => v.getUint16(o, true), max: 65535 },
  5125: { bytes: 4, get: (v, o) => v.getUint32(o, true), max: 1 },
  5126: { bytes: 4, get: (v, o) => v.getFloat32(o, true), max: 1 },
};

class Source {
  readonly json: Gltf;
  private readonly bin: DataView;
  constructor(readonly file: string) {
    const raw = readFileSync(join(SOURCE_DIR, file));
    if (raw.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${file}: non è un file GLB`);
    const jsonLength = raw.readUInt32LE(12);
    this.json = JSON.parse(raw.toString('utf8', 20, 20 + jsonLength)) as Gltf;
    const start = 20 + jsonLength + 8;
    this.bin = new DataView(raw.buffer, raw.byteOffset + start, raw.readUInt32LE(20 + jsonLength));
  }
  /** Valori di un accessor, uno dopo l'altro; quelli normalizzati tornano fra 0 e 1. */
  read(index: number): number[] {
    const a = this.json.accessors[index];
    const view = this.json.bufferViews[a.bufferView!];
    const n = SIZE[a.type];
    const type = READ[a.componentType];
    const stride = view.byteStride ?? n * type.bytes;
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const out: number[] = [];
    for (let i = 0; i < a.count; i++) {
      for (let k = 0; k < n; k++) {
        const v = type.get(this.bin, start + i * stride + k * type.bytes);
        out.push(a.normalized ? v / type.max : v);
      }
    }
    return out;
  }
  boneName(node: number): string {
    return rename(this.json.nodes[node].name);
  }
}

/** Scrittura del GLB: ogni blocco di dati è un accessor con la sua vista. */
class Writer {
  readonly accessors: Accessor[] = [];
  readonly views: { buffer: 0; byteOffset: number; byteLength: number; byteStride?: number }[] = [];
  private readonly chunks: Buffer[] = [];
  private length = 0;
  add(data: Float32Array | Int16Array | Uint16Array | Int8Array | Uint8Array, type: string, extra: Partial<Accessor> = {}, byteStride?: number): number {
    const componentType = data instanceof Float32Array ? 5126 : data instanceof Int16Array ? 5122 : data instanceof Uint16Array ? 5123 : data instanceof Int8Array ? 5120 : 5121;
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    this.views.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length, ...(byteStride && { byteStride }) });
    this.chunks.push(bytes);
    this.length += bytes.length;
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) this.chunks.push(Buffer.alloc(pad));
    this.length += pad;
    this.accessors.push({ bufferView: this.views.length - 1, componentType, count: data.length / SIZE[type], type, ...extra });
    return this.accessors.length - 1;
  }
  glb(json: object): Buffer {
    const bin = Buffer.concat(this.chunks);
    let text = Buffer.from(JSON.stringify({ ...json, accessors: this.accessors, bufferViews: this.views, buffers: [{ byteLength: bin.length }] }));
    text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
    const head = Buffer.alloc(20);
    head.write('glTF', 0, 'latin1');
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(20 + text.length + 8 + bin.length, 8);
    head.writeUInt32LE(text.length, 12);
    head.write('JSON', 16, 'latin1');
    const binHead = Buffer.alloc(8);
    binHead.writeUInt32LE(bin.length, 0);
    binHead.write('BIN\0', 4, 'latin1');
    return Buffer.concat([head, text, binHead, bin]);
  }
}

/** Inversa della posa di riposo di ogni osso, per nome. */
function bindPose(src: Source): Map<string, Matrix4> {
  const { joints, inverseBindMatrices } = src.json.skins[0];
  const m = src.read(inverseBindMatrices);
  return new Map(joints.map((n, i) => [src.boneName(n), new Matrix4().fromArray(m, i * 16)]));
}

/**
 * Un corpo in un pezzo solo, con i punti uguali uniti e la parte del corpo per ogni punto. `rest` è la posa di riposo
 * dello scheletro del gioco: il corpo femminile ha le ossa in punti un po' diversi e si riadatta a quelle comuni,
 * altrimenti le animazioni gli deformerebbero mani e spalle.
 */
function writeBody(src: Source, joints: string[], rest: Map<string, Matrix4>, out: Writer): Primitive & { triangles: number; vertices: number } {
  // I punti legati alle punte tolte dallo scheletro seguono l'osso prima (index_04_leaf_l → index_03_l, ball_leaf_l → ball_l).
  const boneOf = src.json.skins[0].joints.map((n) => joints.indexOf(src.boneName(n).replace('04_leaf', '03').replace('_leaf', '')));
  const own = bindPose(src);
  const fit = joints.map((name) => new Matrix4().copy(rest.get(name)!).invert().multiply(own.get(name)!));
  const v3 = new Vector3();
  const seen = new Map<string, number>();
  const pos: number[] = [], nor: number[] = [], joi: number[] = [], wei: number[] = [], part: number[] = [], index: number[] = [];
  for (const p of src.json.meshes[0].primitives) {
    const flag = src.json.materials[p.material!].name === 'M_Joints' ? JOINT_FLAG : 0;
    const P = src.read(p.attributes.POSITION), N = src.read(p.attributes.NORMAL), J = src.read(p.attributes.JOINTS_0), W = src.read(p.attributes.WEIGHTS_0);
    for (const v of src.read(p.indices)) {
      const key = [flag, ...P.slice(v * 3, v * 3 + 3).map((x) => x.toFixed(5)), ...N.slice(v * 3, v * 3 + 3).map((x) => x.toFixed(2))].join();
      let id = seen.get(key);
      if (id === undefined) {
        id = part.length / 4;
        seen.set(key, id);
        const w = W.slice(v * 4, v * 4 + 4);
        const total = w.reduce((a, b) => a + b, 0) || 1;
        const bytes = w.map((x) => Math.round((x / total) * 255));
        const top = bytes.indexOf(Math.max(...bytes));
        bytes[top] += 255 - bytes.reduce((a, b) => a + b, 0);
        const bones = J.slice(v * 4, v * 4 + 4).map((j, k) => (bytes[k] ? boneOf[j] : 0));
        if (bones.some((b) => b < 0)) throw new Error(`${src.file}: osso sconosciuto`);
        const moved = new Vector3(), normal = new Vector3();
        bones.forEach((b, k) => {
          moved.addScaledVector(v3.fromArray(P, v * 3).applyMatrix4(fit[b]), bytes[k] / 255);
          normal.addScaledVector(v3.fromArray(N, v * 3).transformDirection(fit[b]), bytes[k] / 255);
        });
        pos.push(...moved.toArray());
        nor.push(...normal.normalize().toArray().map((x) => Math.round(x * 127)), 0);
        joi.push(...bones);
        wei.push(...bytes);
        part.push(PARTS.find(([re]) => re.test(joints[bones[top]]))![1] + flag, 0, 0, 0);
      }
      index.push(id);
    }
  }
  const min = [0, 1, 2].map((k) => pos.reduce((m, x, i) => (i % 3 === k ? Math.min(m, x) : m), Infinity));
  const max = [0, 1, 2].map((k) => pos.reduce((m, x, i) => (i % 3 === k ? Math.max(m, x) : m), -Infinity));
  const f32 = new Float32Array(pos);
  return {
    attributes: {
      POSITION: out.add(f32, 'VEC3', { min: min.map(Math.fround), max: max.map(Math.fround) }),
      NORMAL: out.add(new Int8Array(nor), 'VEC4', { type: 'VEC3', normalized: true, count: nor.length / 4 }, 4),
      JOINTS_0: out.add(new Uint8Array(joi), 'VEC4'),
      WEIGHTS_0: out.add(new Uint8Array(wei), 'VEC4', { normalized: true }),
      _PART: out.add(new Uint8Array(part), 'VEC4', { type: 'SCALAR', count: part.length / 4 }, 4),
    },
    indices: out.add(new Uint16Array(index), 'SCALAR'),
    triangles: index.length / 3,
    vertices: pos.length / 3,
  };
}

/** Toglie i fotogrammi che si ottengono comunque per interpolazione fra i vicini rimasti. */
function reduce(times: number[], values: number[], n: number, tolerance: number): { times: number[]; values: number[] } {
  const at = (i: number) => values.slice(i * n, i * n + n);
  const keep = [0];
  let from = 0;
  for (let to = 2; to < times.length; to++) {
    const a = at(from), b = at(to);
    let ok = true;
    for (let i = from + 1; i < to && ok; i++) {
      const t = (times[i] - times[from]) / (times[to] - times[from]);
      ok = at(i).every((v, k) => Math.abs(a[k] + (b[k] - a[k]) * t - v) <= tolerance);
    }
    if (!ok) keep.push((from = to - 1));
  }
  if (times.length > 1) keep.push(times.length - 1);
  const constant = keep.every((i) => at(i).every((v, k) => Math.abs(v - values[k]) <= tolerance));
  const used = constant ? [0] : keep;
  return { times: used.map((i) => times[i]), values: used.flatMap(at) };
}

function main() {
  const ual1 = new Source('ual1.glb');
  const ual2 = new Source('ual2.glb');
  const female = new Source('corpo-femminile.glb');
  const out = new Writer();

  // Scheletro della seconda libreria, senza le punte delle dita (non muovono niente).
  const base = ual2.json;
  const joints = base.skins[0].joints.map((n) => ual2.boneName(n)).filter((n) => !n.includes('leaf'));
  const inverse = ual2.read(base.skins[0].inverseBindMatrices);
  const ibm = base.skins[0].joints.flatMap((n, i) => (joints.includes(ual2.boneName(n)) ? inverse.slice(i * 16, i * 16 + 16) : []));
  const nodes: Node[] = joints.map((name) => {
    const { translation, rotation } = base.nodes.find((n) => n.name === name)!;
    return { name, ...(translation && { translation }), ...(rotation && { rotation }) };
  });
  base.nodes.forEach((n) => {
    const children = (n.children ?? []).map((c) => joints.indexOf(base.nodes[c].name)).filter((c) => c >= 0);
    const self = joints.indexOf(n.name);
    if (self >= 0 && children.length) nodes[self].children = children;
  });

  // Animazioni: rotazioni delle ossa e spostamento del bacino (gli spostamenti in avanti li decide il gioco).
  const animations = [ual1, ual2].flatMap((src) =>
    CLIPS[src.file].map((name) => {
      const anim = src.json.animations!.find((a) => a.name === name);
      if (!anim) throw new Error(`${src.file}: manca l'animazione ${name}`);
      const samplers: { input: number; output: number }[] = [];
      const channels: { sampler: number; target: { node: number; path: string } }[] = [];
      const inputs = new Map<string, number>();
      for (const c of anim.channels) {
        const bone = src.boneName(c.target.node);
        const node = joints.indexOf(bone);
        const rotation = c.target.path === 'rotation';
        if (node < 0 || !(rotation || (c.target.path === 'translation' && bone === 'pelvis'))) continue;
        const s = anim.samplers[c.sampler];
        if (s.interpolation === 'CUBICSPLINE') throw new Error(`${name}: interpolazione non gestita`);
        const n = rotation ? 4 : 3;
        const values = src.read(s.output);
        // Quaternioni consecutivi dalla stessa parte, altrimenti l'interpolazione farebbe il giro lungo.
        if (rotation) for (let i = 4; i < values.length; i += 4) if (values.slice(i, i + 4).reduce((d, v, k) => d + v * values[i - 4 + k], 0) < 0) for (let k = 0; k < 4; k++) values[i + k] *= -1;
        const r = reduce(src.read(s.input), values, n, rotation ? 0.004 : 0.002);
        const key = r.times.join();
        if (!inputs.has(key)) inputs.set(key, out.add(new Float32Array(r.times), 'SCALAR', { min: [Math.fround(r.times[0])], max: [Math.fround(r.times.at(-1)!)] }));
        const data = rotation ? new Int16Array(r.values.map((v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767))) : new Float32Array(r.values);
        samplers.push({ input: inputs.get(key)!, output: out.add(data, rotation ? 'VEC4' : 'VEC3', rotation ? { normalized: true } : {}) });
        channels.push({ sampler: samplers.length - 1, target: { node, path: c.target.path } });
      }
      // Durata vera anche se tutte le ossa si fermano prima della fine.
      return { name, samplers, channels, extras: { duration: Math.max(...anim.samplers.map((s) => src.json.accessors[s.input].max![0])) } };
    }),
  );

  const skin = { joints: joints.map((_, i) => i), inverseBindMatrices: out.add(new Float32Array(ibm), 'MAT4') };
  const rest = bindPose(ual2);
  const bodies = [ual2, female].map((src, i) => {
    const { triangles, vertices, ...primitive } = writeBody(src, joints, rest, out);
    console.log(`corpo ${i ? 'femminile' : 'maschile'}: ${triangles} triangoli, ${vertices} punti`);
    return { name: i ? 'corpo-f' : 'corpo-m', primitives: [primitive] };
  });
  nodes.push({ name: 'corpo-m', mesh: 0, skin: 0 }, { name: 'corpo-f', mesh: 1, skin: 0 });
  const glb = out.glb({
    asset: { version: '2.0', generator: 'Perfect Alliance scripts/arena-assets.ts', copyright: 'CC0 — Quaternius, quaternius.com' },
    extensionsUsed: ['KHR_mesh_quantization'],
    extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ nodes: [joints.indexOf('root'), joints.length, joints.length + 1] }],
    nodes,
    skins: [skin],
    meshes: bodies,
    animations,
  });
  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, glb);
  console.log(`${OUTPUT}: ${animations.length} animazioni, ${(glb.length / 1000).toFixed(0)} kB`);
}

main();
