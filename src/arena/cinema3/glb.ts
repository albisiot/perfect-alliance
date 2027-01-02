/**
 * Lettura dei pezzi di Cinema 3.0 (D-110): file glTF con i punti (`punti`), la superficie a quattro livelli di dettaglio
 * (`pelle`) e, per il corpo, le deformazioni. Li scrive `scripts/personaggi-impacca.ts`.
 */
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

type Arr = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array;
export type Col<T extends Arr = Arr> = { data: T; size: number; count: number };
export type Part = { attrs: Record<string, Col>; lods: Uint32Array[] };
export type Piece = { parts: Record<string, Part>; extras: Record<string, unknown>; bytes: number };

const KIND = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5122: Int16Array, 5121: Uint8Array, 5120: Int8Array } as Record<number, new (b: ArrayBuffer) => Arr>;
const WIDTH: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** Con `size` si leggono solo le prime colonne: le altre riempiono la riga fino a quattro byte. */
function narrow(col: Col, size: number): Col {
  if (col.size === size) return col;
  const data = new (col.data.constructor as new (n: number) => Arr)(col.count * size);
  for (let i = 0; i < col.count; i++) for (let k = 0; k < size; k++) data[i * size + k] = col.data[i * col.size + k];
  return { data, size, count: col.count };
}
const SIZES: Record<string, number> = { POSITION: 3, NORMAL: 3, _ORIGINE: 3, TEXCOORD_0: 2, _BASE: 1, _SPECCHIO: 1, _I: 1, _LEGA: 3, _QUANTO: 3 };

export async function parsePiece(buffer: ArrayBuffer): Promise<Piece> {
  await MeshoptDecoder.ready;
  const head = new DataView(buffer);
  const length = head.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const bin = new Uint8Array(buffer, 28 + length);
  const cache = new Map<number, Col>();
  const col = (i: number): Col => {
    let c = cache.get(i);
    if (c) return c;
    const a = json.accessors[i];
    const e = json.bufferViews[a.bufferView].extensions.EXT_meshopt_compression;
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, 'NONE');
    c = { data: new KIND[a.componentType](out.buffer), size: WIDTH[a.type], count: a.count };
    cache.set(i, c);
    return c;
  };
  const extras = json.extras ?? {};
  const parts: Record<string, Part> = {};
  for (const mesh of json.meshes) {
    const attrs: Record<string, Col> = {};
    for (const [name, i] of Object.entries(mesh.primitives[0].attributes as Record<string, number>)) {
      let c = narrow(col(i), SIZES[name] ?? 4);
      const scale = extras.scale?.[`${mesh.name}.${name}`];
      if (scale) c = { ...c, data: Float32Array.from(c.data, (x) => (x / 32767) * scale) };
      attrs[name] = c;
    }
    parts[mesh.name] = { attrs, lods: mesh.primitives.flatMap((p: { indices?: number }) => (p.indices === undefined ? [] : [col(p.indices).data as Uint32Array])) };
  }
  return { parts, extras, bytes: buffer.byteLength };
}
