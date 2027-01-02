/**
 * Prepara per il gioco i pezzi modellati in Blender (D-110): quattro livelli di dettaglio, numeri compatti, compressione
 * meshopt. Legge `modelli-3d/cinema3/*.glb` (fuori dal repository) e scrive `src/arena/assets/p3/*.glb`.
 *
 *     npm run personaggi:impacca            tutti
 *     npm run personaggi:impacca -- corpo   solo quelli nominati
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

type Arr = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array;
type Acc = { bufferView: number; componentType: number; count: number; type: string; normalized?: boolean; min?: number[]; max?: number[] };
type Mesh = { name: string; primitives: { attributes: Record<string, number>; indices?: number; mode: number }[]; extras?: Record<string, unknown> };
const KIND = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5122: Int16Array, 5121: Uint8Array, 5120: Int8Array } as Record<number, new (b: ArrayBuffer, o?: number, n?: number) => Arr>;
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>;

const SRC = 'modelli-3d/cinema3';
const OUT = 'src/arena/assets/p3';
/** Parte dei triangoli tenuta a ogni livello, se il pezzo non dice altro. */
const LODS = [1, 0.45, 0.16, 0.05];

function read(path: string) {
  const d = readFileSync(path);
  const n = d.readUInt32LE(12);
  const json = JSON.parse(d.subarray(20, 20 + n).toString('utf8')) as { meshes: Mesh[]; accessors: Acc[]; bufferViews: { byteOffset: number; byteLength: number }[]; extras?: Record<string, unknown> };
  const bin = d.subarray(28 + n);
  const get = (i: number): { data: Arr; size: number } => {
    const a = json.accessors[i];
    const v = json.bufferViews[a.bufferView];
    const size = v.byteLength / a.count / KIND[a.componentType].prototype.BYTES_PER_ELEMENT;
    const copy = new Uint8Array(v.byteLength);
    copy.set(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength));
    return { data: new KIND[a.componentType](copy.buffer), size };
  };
  return { json, get };
}

class Writer {
  private parts: Uint8Array[] = [];
  private bytes = 0;
  raw = 0;
  readonly accessors: Record<string, unknown>[] = [];
  readonly bufferViews: Record<string, unknown>[] = [];
  readonly meshes: Mesh[] = [];
  private push(b: Uint8Array) {
    const at = this.bytes;
    this.parts.push(b, new Uint8Array((4 - (b.length % 4)) % 4));
    this.bytes += Math.ceil(b.length / 4) * 4;
    return at;
  }
  put(data: Arr, size: number, kind: 'ATTRIBUTES' | 'TRIANGLES', extra: Record<string, unknown> = {}): number {
    const stride = data.BYTES_PER_ELEMENT * size;
    const count = data.length / size;
    const source = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const packed = MeshoptEncoder.encodeGltfBuffer(source, count, kind === 'TRIANGLES' ? data.BYTES_PER_ELEMENT : stride, kind);
    this.raw += source.length;
    this.bufferViews.push({ buffer: 1, byteOffset: 0, byteLength: source.length, ...(kind === 'ATTRIBUTES' ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: this.push(packed), byteLength: packed.length, byteStride: kind === 'TRIANGLES' ? data.BYTES_PER_ELEMENT : stride, count, mode: kind } } });
    const type = Object.entries(WIDTH).find(([, n]) => n === size)![0];
    const componentType = Number(Object.entries(KIND).find(([, k]) => data instanceof k)![0]);
    return this.accessors.push({ bufferView: this.bufferViews.length - 1, componentType, count, type, ...extra }) - 1;
  }
  save(path: string, extras: unknown) {
    const json = { asset: { version: '2.0', generator: 'Perfect Alliance' }, extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'], extras, meshes: this.meshes, accessors: this.accessors, bufferViews: this.bufferViews, buffers: [{ byteLength: this.bytes }, { byteLength: this.raw, extensions: { EXT_meshopt_compression: { fallback: true } } }] };
    const text = Buffer.from(JSON.stringify(json));
    const pad = Buffer.alloc((4 - (text.length % 4)) % 4, 0x20);
    const head = Buffer.alloc(20);
    head.write('glTF', 0);
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(28 + text.length + pad.length + this.bytes, 8);
    head.writeUInt32LE(text.length + pad.length, 12);
    head.write('JSON', 16);
    const bin = Buffer.alloc(8);
    bin.writeUInt32LE(this.bytes, 0);
    bin.write('BIN\0', 4);
    writeFileSync(path, Buffer.concat([head, text, pad, bin, ...this.parts]));
  }
}

/** Posizioni in sedicesimi: ogni pezzo ha la sua scala, scritta negli extra. */
function quantize(data: Float32Array, size: number) {
  let max = 1e-9;
  for (const x of data) max = Math.max(max, Math.abs(x));
  // Righe di quattro numeri: la compressione le vuole di otto byte.
  const wide = size === 3 ? 4 : size;
  const out = new Int16Array((data.length / size) * wide);
  for (let i = 0; i < data.length / size; i++) for (let k = 0; k < size; k++) out[i * wide + k] = Math.round((data[i * size + k] / max) * 32767);
  return { out, wide, max };
}

/** Livelli di dettaglio: elenchi di triangoli sugli stessi punti, così le deformazioni valgono per tutti. */
function levels(index: Uint32Array, points: Float32Array, base: Uint32Array, tone: Uint8Array | undefined, uv: Float32Array | undefined, targets: number[], upTo?: [number, number, number?][]): Uint32Array[] {
  const n = base.length;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = points[base[i] * 3 + k];
  const normal = new Float32Array(n * 3);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const [ux, uy, uz, vx, vy, vz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2], pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) normal[q + k] += f[k];
  }
  const width = 3 + (uv ? 2 : 0) + (tone ? 1 : 0);
  const attrs = new Float32Array(n * width);
  for (let i = 0; i < n; i++) {
    const l = Math.hypot(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) attrs[i * width + k] = normal[i * 3 + k] / l;
    if (uv) for (let k = 0; k < 2; k++) attrs[i * width + 3 + k] = uv[i * 2 + k];
    if (tone) attrs[i * width + width - 1] = tone[i * 4 + 1] / 255;
  }
  // Dove due colori si toccano il confine va tenuto (2 = `Protect`): altrimenti spariscono rune, occhi e bordi luminosi.
  const edge = new Uint8Array(n);
  if (tone) {
    const first = new Int16Array(points.length / 3).fill(-1), mixed = new Set<number>();
    for (let i = 0; i < n; i++) { const t = tone[i * 4]; if (first[base[i]] < 0) first[base[i]] = t; else if (first[base[i]] !== t) mixed.add(base[i]); }
    for (let i = 0; i < n; i++) if (mixed.has(base[i])) edge[i] = 2;
  }
  const weights = [0.5, 0.5, 0.5, ...(uv ? [0.2, 0.2] : []), ...(tone ? [0.1] : [])];
  /** Semplificazione a maglie, un colore per volta: altrimenti il muschio finisce sul viso. */
  const coarse = (list: Uint32Array, target: number) => {
    const groups = new Map<number, number[]>();
    for (let i = 0; i < list.length; i += 3) { const key = tone ? tone[list[i] * 4] : 0; (groups.get(key) ?? groups.set(key, []).get(key)!).push(list[i], list[i + 1], list[i + 2]); }
    return Uint32Array.from([...groups.values()].flatMap((g) => [...MeshoptSimplifier.simplifySloppy(Uint32Array.from(g), pos, 3, null, Math.max(24, Math.floor((target * g.length) / list.length / 3) * 3), 1)[0]]));
  };
  const area = (list: Uint32Array) => {
    let sum = 0;
    for (let t = 0; t < list.length; t += 3) {
      const [a, b, c] = [list[t] * 3, list[t + 1] * 3, list[t + 2] * 3];
      const [ux, uy, uz, vx, vy, vz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2], pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
      sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    }
    return sum;
  };
  /** Ogni parte al livello prima: quello dopo non pesa mai di più. */
  const before = new Map<number, Uint32Array | number[]>();
  /** Ogni parte ha la sua quota di triangoli, secondo la superficie: così non sparisce un occhio o una sfera intera. */
  const apart = (level: number, target: number) => {
    const parts: Uint32Array[] = [], keys: number[] = [];
    let at = 0;
    for (const [count, last, first = 0] of upTo ?? [[index.length / 3, 3] as [number, number]]) { if (last >= level && level >= first) { parts.push(index.slice(at, at + count * 3)); keys.push(at); } at += count * 3; }
    const room = level < 3 ? 2 : 1.3, sizes = parts.map((p) => area(p) ** 0.8), all = sizes.reduce((a, b) => a + b, 0);
    const simple = (p: Uint32Array, quota: number): Uint32Array | number[] => {
      if (quota >= p.length) return p;
      const whole = MeshoptSimplifier.simplifyWithAttributes(p, pos, 3, attrs, width, weights, null, quota, 1)[0];
      if (whole.length <= quota * room) return whole;
      const tidy = MeshoptSimplifier.simplifyWithAttributes(p, pos, 3, attrs, width, weights, null, quota, 1, ['Prune'])[0];
      if (tidy.length <= quota * room && area(tidy) > area(p) * 0.8) return tidy;
      // Dove le cuciture della trama fermano la semplificazione si scavalcano; se non basta, da lontano, si usa quella a maglie.
      const over = MeshoptSimplifier.simplifyWithAttributes(p, pos, 3, attrs, width, weights, edge, Math.floor((quota * (level < 2 ? 1.4 : 1)) / 3) * 3, 1, ['Permissive'])[0];
      const holds = area(over) > area(p) * (level < 3 ? 0.9 : 0.75);
      if (level < 2) return over.length < whole.length && holds ? over : whole;
      return over.length <= quota * 1.3 && holds ? over : coarse(p, quota);
    };
    return Uint32Array.from(parts.flatMap((p, i) => {
      const list = simple(p, Math.max(24, Math.floor((target * sizes[i]) / all / 3) * 3)), old = before.get(keys[i]);
      const best = old && old.length < list.length ? old : list;
      before.set(keys[i], best);
      return [...best];
    }));
  };
  return targets.map((n, level) => {
    const target = Math.max(3, Math.floor(n) * 3);
    // Le parti minute si vedono solo fino a un certo livello.
    let list = index;
    if (upTo) {
      const keep: number[] = [];
      let at = 0;
      for (const [count, last, first = 0] of upTo) { if (last >= level && level >= first) for (let i = at; i < at + count * 3; i++) keep.push(index[i]); at += count * 3; }
      if (keep.length && keep.length < index.length) list = Uint32Array.from(keep);
    }
    if (target >= list.length) return list;
    return apart(level, target);
  });
}

const as32 = (d: Arr) => (d instanceof Float32Array ? d : Float32Array.from(d));
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
let total = 0;
for (const file of readdirSync(SRC).filter((f) => f.endsWith('.glb'))) {
  const name = basename(file, '.glb');
  if (only.length && !only.some((o) => name === o || (o.endsWith('*') && name.startsWith(o.slice(0, -1))))) continue;
  const { json, get } = read(join(SRC, file));
  const extras = { ...json.extras } as Record<string, unknown>;
  const scales: Record<string, number> = {};
  const w = new Writer();
  const part = (n: string) => json.meshes.find((m) => m.name === n)?.primitives[0];
  const cols = (n: string) => Object.entries(part(n)!.attributes).map(([k, i]) => ({ k, ...get(i) }));
  // Le colonne di riempimento (righe di quattro byte) si tolgono e si rimettono dopo.
  const first = (c: { data: Arr; size: number }) => Uint32Array.from({ length: c.data.length / c.size }, (_, i) => c.data[i * c.size]);
  let pelle = cols('pelle');
  let punti = cols('punti');
  const index = Uint32Array.from(get(part('pelle')!.indices!).data);
  const find = (k: string) => pelle.find((c) => c.k === k);
  const full = index.length / 3;
  const targets = (extras.tri as number[] | undefined) ?? ((extras.lod as number[] | undefined) ?? LODS).map((k) => full * k);
  const lods = levels(index, as32(punti.find((c) => c.k === 'POSITION')!.data), first(find('_BASE')!), find('_TONO')?.data as Uint8Array | undefined, find('TEXCOORD_0') && as32(find('TEXCOORD_0')!.data), targets, extras.fino as [number, number][] | undefined);
  if (extras.tri) {
    // Il primo livello è già semplificato: restano solo i punti che usa.
    const pick = (list: typeof pelle, keep: Uint32Array) => list.map((c) => {
      const data = new (c.data.constructor as new (n: number) => Arr)(keep.length * c.size);
      keep.forEach((from, i) => data.set(c.data.subarray(from * c.size, (from + 1) * c.size), i * c.size));
      return { ...c, data };
    });
    const order = (ids: Iterable<number>) => { const at = new Map<number, number>(); for (const i of ids) if (!at.has(i)) at.set(i, at.size); return at; };
    const skins = order(lods[0]);
    for (const l of lods) if (l !== index) for (let i = 0; i < l.length; i++) { const to = skins.get(l[i]) ?? skins.size; skins.set(l[i], to); }
    const turned = lods.map((l) => l.map((i) => skins.get(i)!));
    lods.splice(0, lods.length, ...turned);
    pelle = pick(pelle, Uint32Array.from(skins.keys()));
    const points = order(first(find('_BASE')!));
    if (points.size > 65535) throw new Error(`${name}: ${points.size} punti, più dei 65535 che stanno negli indici corti. Usa un passo più largo.`);
    punti = pick(punti, Uint32Array.from(points.keys()));
    const base = find('_BASE')!;
    base.data = first(base).map((i) => points.get(i)!);
    base.size = 1;
  }
  const write = (mesh: string, list: typeof pelle) => Object.fromEntries(list.map(({ k, data, size }) => {
    if (data instanceof Float32Array && mesh !== 'giunte') {
      const q = quantize(data, size);
      scales[`${mesh}.${k}`] = q.max;
      return [k, w.put(q.out, q.wide, 'ATTRIBUTES', { normalized: true })];
    }
    let d: Arr = k === '_BASE' ? Uint16Array.from(size === 1 ? data : first({ data, size })) : data;
    const n = k === '_BASE' ? 1 : size;
    if ((d.BYTES_PER_ELEMENT * n) % 4) {
      const fill = 4 / d.BYTES_PER_ELEMENT;
      const wide = Math.ceil(n / fill) * fill;
      const out = new (d.constructor as new (n: number) => Arr)((d.length / n) * wide);
      for (let r = 0; r < d.length / n; r++) for (let c = 0; c < n; c++) out[r * wide + c] = d[r * n + c];
      return [k, w.put(out, wide, 'ATTRIBUTES')];
    }
    return [k, w.put(d, n, 'ATTRIBUTES')];
  }));
  if (punti[0].data.length / punti[0].size > 65535) throw new Error(`Troppi punti in ${name}`);
  const attributes = write('pelle', pelle);
  w.meshes.push({ name: 'pelle', primitives: lods.map((l) => ({ attributes, indices: w.put(l, 1, 'TRIANGLES'), mode: 4 })) });
  w.meshes.push({ name: 'punti', primitives: [{ attributes: write('punti', punti), mode: 0 }] });
  for (const mesh of json.meshes) if (mesh.name !== 'pelle' && mesh.name !== 'punti') w.meshes.push({ name: mesh.name, primitives: [{ attributes: write(mesh.name, cols(mesh.name)), mode: 0 }] });
  delete extras.tri;
  delete extras.fino;
  const path = join(OUT, file);
  w.save(path, { ...extras, scale: scales });
  const size = statSync(path).size;
  total += size;
  console.log(name.padEnd(22), `${(size / 1024).toFixed(0)} KB`.padStart(8), `da ${(w.raw / 1024).toFixed(0)}`.padStart(9), ' triangoli', lods.map((l) => l.length / 3).join(' / '));
}
console.log('totale', (total / 1024 / 1024).toFixed(2), 'MB');
