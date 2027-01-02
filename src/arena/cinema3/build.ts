/**
 * Montaggio di un personaggio di Cinema 3.0 (D-110): corpo, occhi e pezzi diventano una superficie sola, con quattro
 * livelli di dettaglio sugli stessi punti. I pezzi sono modellati sul corpo neutro e qui seguono la corporatura.
 */
import * as THREE from 'three';
import { normalsOf, type Body } from './body';
import type { Piece } from './glb';
import type { Library, Pieces } from './library';
import { MATTER3, weaveAt, type Matter } from './matter';
import { IRIS, type BodyMaps, type Painter } from './paint';
import { calm, TWIST } from './skeleton';
import { SLOTS, type Spec, type Tone, type Use } from './spec';

/** Osso in più di un pezzo mobile: mantello, capelli lunghi, code, ali. */
type Three = [number, number, number];
export type Link = { name: string; parent: string; at: THREE.Vector3; along?: THREE.Vector3; kind: string };
export type Shape = {
  spec: Spec;
  /** Dal più ricco al più semplice; `glass` è la parte trasparente. */
  lods: THREE.BufferGeometry[];
  glass: THREE.BufferGeometry[];
  triangles: number[];
  vertices: number;
  joints: Record<string, THREE.Vector3>;
  names: string[];
  links: Link[];
  /** Memoria della scheda grafica, in byte. */
  bytes: number;
  /** Altezza della figura senza oggetti, in metri. */
  top: number;
  /** Nomi delle espressioni pronte nella superficie. */
  moods: string[];
};
export type Model = Shape & { maps: BodyMaps };

/** Espressioni pronte: nel gioco servono le palpebre e il dolore, nel Character Lab tutte. */
export const MOODS: Record<string, Record<string, number>> = {
  occhiChiusi: { occhiChiusi: 1 },
  dolore: { occhiStretti: 0.8, cigliaDentroSu: 0.7, boccaAperta: 0.25, labbraTese: 0.7, nasoArricciato: 0.5 },
  rabbia: { cigliaGiu: 1, occhiStretti: 0.35, nasoArricciato: 0.7, labbraTese: 0.5, denti: 0.35 },
  determinazione: { cigliaGiu: 0.7, occhiStretti: 0.2, stretta: 0.4 },
  sorriso: { sorriso: 0.9, occhiStretti: 0.15 },
  sorpresa: { cigliaSu: 1, occhiSpalancati: 0.9, boccaAperta: 0.5 },
};
/** Libera la scheda grafica; la superficie resta in memoria e si può rimettere in scena, i disegni vanno rifatti. */
export function disposeModel(m: Model) {
  for (const g of new Set([...m.lods, ...m.glass])) g.dispose();
  m.maps.dispose();
}
const NONE = new Uint32Array();
const PLAIN: Tone = { color: 0x888888, matter: 'plastica' };
const byte = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255);

class Pile {
  readonly pos: number[][] = [];
  count = 0;
  readonly parts: { n: number; pos: Float32Array; nor: Float32Array; uv: Float32Array; tint: Uint8Array; surf: Uint8Array; si: Uint8Array; sw: Uint8Array; glass: boolean[] | null; lods: Uint32Array[]; body?: boolean }[] = [];
  add(p: Omit<Pile['parts'][number], 'n'>) { this.parts.push({ ...p, n: p.pos.length / 3 }); this.count += p.pos.length / 3; }
}

const COLOR = new THREE.Color();
/** Colore, superficie e trama di una voce, pronti per i punti. */
function ink(t: Tone) {
  const m: Matter = MATTER3[t.matter];
  COLOR.set(t.color);
  return { r: COLOR.r, g: COLOR.g, b: COLOR.b, glow: (t.glow ?? 0) + (m.glow ?? 0), rough: m.rough, metal: m.metal, weave: weaveAt(m), tile: m.tile, solid: m.solid ?? 1 };
}

/**
 * Monta la superficie di un personaggio. `from`: il livello più ricco che serve; in partita nessuno si vede abbastanza da
 * vicino per il primo, e senza i suoi punti il personaggio pesa meno della metà.
 */
export function assemble(lib: Library, stock: Pieces, spec: Spec, { from = 0, moods = ['occhiChiusi', 'dolore'] }: { from?: number; moods?: string[] } = {}): Shape {
  const L = lib.body;
  const body = L.make(spec.body);
  const mood = L.expression(spec.mood, body.scale);
  for (let i = 0; i < mood.length; i++) body.points[i] += mood[i];
  body.normals = L.normals(body.points);

  const links: Link[] = [];
  const names = [...L.bones];
  const pieces = spec.uses.map((use) => ({ use, piece: stock.get(use.piece) })).filter((x): x is { use: Use; piece: Piece } => !!x.piece);
  // Due pezzi possono avere catene con lo stesso nome (due mantelli, due cose che girano intorno): ognuna ha le sue ossa.
  const renamed = pieces.map(({ use, piece }) => {
    const own = new Map<string, string>();
    const chains = (piece.extras.catene ?? []) as { name: string; parent: string; at: Three; along?: Three; kind?: string }[];
    const k = body.scale * (use.size ?? 1);
    for (const c of chains) {
      let name = c.name;
      for (let i = 2; names.includes(name); i++) name = `${c.name}~${i}`;
      own.set(c.name, name);
      const parent = own.get(c.parent) ?? c.parent;
      const base = links.find((l) => l.name === parent);
      const origin = base ? base.at : body.joints[parent] ?? body.joints.pelvis;
      const before = base ? new THREE.Vector3(...chains.find((x) => x.name === c.parent)!.at) : L.rest[parent] ?? L.rest.pelvis;
      links.push({ name, parent, at: new THREE.Vector3(...c.at).sub(before).multiplyScalar(k).add(origin), along: c.along ? new THREE.Vector3(...c.along) : undefined, kind: c.kind ?? 'molla' });
      names.push(name);
    }
    return own;
  });
  const twistAt = names.length;
  names.push(...TWIST.map(calm));
  const untwist = twister(body, names, twistAt);

  const pile = new Pile();
  const covered = new Uint8Array(L.count);
  for (const { piece } of pieces) {
    const list = piece.parts.copre?.attrs._I?.data;
    if (list) for (const i of list) covered[i] = 1;
  }
  // Ogni indumento nasconde anche ciò che ha sotto: la camicia sotto la giacca non si disegna.
  const band = pieces.find(({ use }) => use.piece === 'copri-fascia')?.use.size ?? (pieces.some(({ use }) => use.piece === 'copri-fascia') ? 1 : 0);
  const under = pieces.map(({ use, piece }) => hiddenBy(lib, use, pieces, piece));
  bodyPart(lib, pile, body, spec, covered, untwist, from);
  if (!spec.bare.includes('testa')) eyesPart(lib, pile, body, spec, names);
  const flat = Math.max(pieces.some(({ use }) => use.piece === 'veste-cappuccio') ? 1.68 : 0, ...pieces.map(({ piece }) => (piece.extras.schiaccia as number | undefined) ?? 0));
  // Un elmo chiuso toglie i capelli.
  const bald = pieces.some(({ piece }) => piece.extras.calvo);
  pieces.forEach(({ use, piece }, i) => { if (!bald || !use.piece.startsWith('capelli')) addPiece(lib, pile, body, use, piece, names, renamed[i], untwist, flat, under[i], band, from); });

  // Tutto in una superficie. Restano solo i punti che servono ai livelli di dettaglio tenuti.
  const keep = [0, 1, 2, 3].map((l) => Math.max(l, from));
  const lodOf = (p: Pile['parts'][number], l: number) => p.lods[Math.min(l, p.lods.length - 1)];
  let n = 0;
  const places = pile.parts.map((p) => {
    const used = new Uint8Array(p.n);
    for (const l of new Set(keep)) for (const v of lodOf(p, l)) used[v] = 1;
    const to = new Int32Array(p.n).fill(-1);
    for (let v = 0; v < p.n; v++) if (used[v]) to[v] = n++;
    return to;
  });
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  const index: [number[], number[]][] = [[[], []], [[], []], [[], []], [[], []]];
  pile.parts.forEach((p, at) => {
    const to = places[at];
    for (let v = 0; v < p.n; v++) {
      const i = to[v];
      if (i < 0) continue;
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p.pos[v * 3 + k]; nor[i * 4 + k] = Math.round(p.nor[v * 3 + k] * 127); }
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = p.uv[v * 2 + k];
      for (let k = 0; k < 4; k++) { tint[i * 4 + k] = p.tint[v * 4 + k]; surf[i * 4 + k] = p.surf[v * 4 + k]; si[i * 4 + k] = p.si[v * 4 + k]; sw[i * 4 + k] = p.sw[v * 4 + k]; }
    }
    for (let l = from; l < 4; l++) {
      const list = lodOf(p, l);
      const [solid, glass] = index[l];
      for (let t = 0; t < list.length; t += 3) (p.glass?.[list[t]] ? glass : solid).push(to[list[t]], to[list[t + 1]], to[list[t + 2]]);
    }
  });
  for (let l = 0; l < from; l++) index[l] = index[from];
  const attrs: Record<string, THREE.BufferAttribute> = {
    position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), aUv: new THREE.BufferAttribute(uv, 2), aTint: new THREE.BufferAttribute(tint, 4, true), aSurf: new THREE.BufferAttribute(surf, 4),
    skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true),
  };
  const box = new THREE.Box3().setFromBufferAttribute(attrs.position);
  const sphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), Math.max(1.6, box.max.y - 0.4, box.max.x * 1.2));
  const make = (list: number[], morphs: THREE.BufferAttribute[] | null) => {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from(list) : Uint16Array.from(list), 1));
    g.boundingBox = box;
    g.boundingSphere = sphere;
    if (morphs?.length) { g.morphAttributes.position = morphs; g.morphTargetsRelative = true; }
    return g;
  };
  // Le espressioni muovono solo la pelle del viso, che è la prima parte.
  const face = spec.bare.includes('testa') || from > 1 ? [] : moods;
  const morphs = face.map((name) => {
    const d = L.expression(MOODS[name], body.scale);
    const out = new Float32Array(n * 3);
    places[0].forEach((i, v) => { if (i >= 0) { const a = L.base[v] * 3; out[i * 3] = d[a]; out[i * 3 + 1] = d[a + 1]; out[i * 3 + 2] = d[a + 2]; } });
    return Object.assign(new THREE.BufferAttribute(out, 3), { name });
  });
  const rich = morphs.length ? morphs : null;
  /** Un livello che non c'è è lo stesso del primo che c'è. */
  const levels = (lists: number[][], morphed: boolean) => {
    const own = lists.map((list, l) => (l < from ? null : make(list, morphed && l < 2 ? rich : null)));
    return own.map((g) => g ?? own[from]!);
  };
  const lods = levels(index.map(([list]) => list), true);
  const glass = index.some(([, list]) => list.length) ? levels(index.map(([, list]) => list), false) : [];
  let bytes = n * (12 + 4 + 8 + 4 + 4 + 4 + 4) + (rich ? n * 16 * rich.length * (2 - from) : 0);
  for (const g of new Set([...lods, ...glass])) bytes += g.index!.array.byteLength;
  let top = 0;
  for (let i = 1; i < L.skin * 3; i += 3) top = Math.max(top, body.points[i]);
  return { spec, lods, glass, triangles: index.map(([a, b]) => (a.length + b.length) / 3), vertices: n, joints: body.joints, names, links, bytes, top, moods: face };
}

/** Il personaggio con i suoi disegni: la superficie si può riusare, le immagini sono di una scheda grafica sola. */
export function paintModel(shape: Shape, painter: Painter, page: number): Model {
  const maps = painter.paint(shape.spec.paint, page);
  return { ...shape, maps, bytes: shape.bytes + maps.bytes };
}

// --- Torsione -----------------------------------------------------------------------------------------------------------

type Twister = (x: number, y: number, z: number, si: Uint8Array, sw: Uint8Array, at: number) => void;
/** Divide il peso degli arti fra l'osso e il suo compagno di piega, secondo quanto si è lontani dalla giuntura. */
function twister(body: Body, names: string[], first: number): Twister {
  const to: Record<string, string> = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf' };
  const limb = new Map(TWIST.map((name, i) => {
    const [a, s] = name.split('_');
    const from = body.joints[name], d = body.joints[`${to[a]}_${s}`].clone().sub(from);
    return [names.indexOf(name), { helper: first + i, from, d: d.divideScalar(d.lengthSq()) }];
  }));
  const slots: [number, number][] = [];
  return (x, y, z, si, sw, at) => {
    let any = false;
    for (let k = 0; k < 4; k++) if (sw[at + k] && limb.has(si[at + k])) any = true;
    if (!any) return;
    slots.length = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw[at + k];
      if (!w) continue;
      const l = limb.get(si[at + k]);
      if (!l) { slots.push([si[at + k], w]); continue; }
      const t = Math.min(1, Math.max(0, (x - l.from.x) * l.d.x + (y - l.from.y) * l.d.y + (z - l.from.z) * l.d.z));
      slots.push([si[at + k], w * t], [l.helper, w * (1 - t)]);
    }
    slots.sort((a, b) => b[1] - a[1]);
    const sum = slots.slice(0, 4).reduce((s, q) => s + q[1], 0);
    let left = 255;
    for (let k = 3; k >= 0; k--) {
      const q = slots[k];
      const w = k ? (q ? Math.round((q[1] / sum) * 255) : 0) : left;
      si[at + k] = q ? q[0] : 0;
      sw[at + k] = w;
      left -= w;
    }
  };
}

// --- Corpo e occhi -------------------------------------------------------------------------------------------------------

function bodyPart(lib: Library, pile: Pile, body: Body, spec: Spec, covered: Uint8Array, untwist: Twister, from: number) {
  const L = lib.body;
  const n = L.base.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  const lash = ink({ color: spec.lashes, matter: 'capelli' }), tooth = ink({ color: spec.teeth, matter: 'osso' });
  for (let v = 0; v < n; v++) {
    const a = L.base[v];
    for (let k = 0; k < 3; k++) { pos[v * 3 + k] = body.points[a * 3 + k]; nor[v * 3 + k] = body.normals[a * 3 + k]; }
    for (let k = 0; k < 4; k++) { si[v * 4 + k] = L.skinIndex[a * 4 + k]; sw[v * 4 + k] = L.skinWeight[a * 4 + k]; }
    untwist(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], si, sw, v * 4);
    if (a < L.skin) { tint.fill(255, v * 4, v * 4 + 3); surf.set([0, 0, 255, byte(L.fields[a * 4 + 3])], v * 4); }
    else {
      const t = a < L.teeth[1] ? tooth : lash;
      tint.set([byte(Math.sqrt(t.r)), byte(Math.sqrt(t.g)), byte(Math.sqrt(t.b)), 0], v * 4);
      // I denti stanno nell'ombra della bocca, un po' più indietro: a labbra chiuse non devono spuntare.
      if (t === tooth) pos[v * 3 + 2] -= 0.006 * body.scale;
      surf.set([byte(t.rough), 0, t.weave, t === tooth ? 110 : 210], v * 4);
    }
  }
  // Via ciò che sta sotto i vestiti e le parti sostituite da un pezzo.
  const gone = new Uint8Array(L.count);
  const f = L.fields, p = L.neutral;
  const bare = new Set(spec.bare);
  for (let i = 0; i < L.count; i++) {
    const y = p[i * 3 + 1], arm = f[i * 4], onArm = f[i * 4 + 2] > 0.5;
    // Le ciglia di sotto sono disegnate: in rilievo appesantiscono lo sguardo.
    const low = i >= L.teeth[1] && y < L.rest.occhio_l.y - 0.001;
    gone[i] = low || covered[i] || bare.has('corpo') && i < L.skin && y < 1.545 && !(bare.has('mani') ? false : onArm && arm > 0.5)
      || bare.has('testa') && (y > 1.522 && !onArm || i >= L.skin) || bare.has('mani') && onArm && arm > 0.53 || bare.has('piedi') && y < 0.1 || bare.has('gambe') && y < 0.9 && !onArm ? 1 : 0;
  }
  // Ciò che sta sotto i vestiti rientra un poco: da lontano, con meno triangoli, la pelle bucherebbe la stoffa.
  const sink = L.spread(covered, 3);
  for (let v = 0; v < n; v++) {
    const a = L.base[v];
    if (!sink[a] || a >= L.skin) continue;
    const d = sink[a] * (f[a * 4 + 2] > 0.5 ? 0.009 : 0.016) * body.scale;
    for (let k = 0; k < 3; k++) pos[v * 3 + k] -= nor[v * 3 + k] * d;
  }
  const lods = L.lods.map((list, l) => {
    const out: number[] = [];
    if (l >= from) for (let t = 0; t < list.length; t += 3) {
      const a = L.base[list[t]], b = L.base[list[t + 1]], c = L.base[list[t + 2]];
      if (gone[a] && gone[b] && gone[c] || a >= L.teeth[1] && (gone[a] || gone[b] || gone[c]) || l > 1 && a >= L.skin) continue;
      out.push(list[t], list[t + 1], list[t + 2]);
    }
    return Uint32Array.from(out);
  });
  pile.add({ pos, nor, uv: L.uv, tint, surf, si, sw, glass: null, lods, body: true });
}

/** Occhi: due sfere con l'iride dipinta nella mappa del corpo. */
function eyesPart(lib: Library, pile: Pile, body: Body, spec: Spec, names: string[]) {
  const L = lib.body;
  const head = names.indexOf('Head');
  for (const [e, side] of (['l', 'r'] as const).entries()) {
    const at = body.joints[`occhio_${side}`];
    // Il bulbo è grande quanto lo lasciano le palpebre di questo viso.
    let [sum, count] = [0, 0];
    const c = L.rest[`occhio_${side}`];
    for (let i = 0; i < L.skin; i++) {
      const d = Math.hypot(L.neutral[i * 3] - c.x, L.neutral[i * 3 + 1] - c.y, L.neutral[i * 3 + 2] - c.z);
      if (d > L.eyeRadius * 1.16 || L.neutral[i * 3 + 2] < c.z) continue;
      sum += Math.hypot(body.points[i * 3] - at.x, body.points[i * 3 + 1] - at.y, body.points[i * 3 + 2] - at.z) / d;
      count++;
    }
    const r = L.eyeRadius * (count ? sum / count : body.scale) * 0.985;
    const grid = (rings: number, turns: number) => {
      const idx: number[] = [];
      for (let i = 0; i < rings; i++) for (let j = 0; j < turns; j++) {
        const [a, b, c2, d] = [i * (turns + 1) + j, i * (turns + 1) + j + 1, (i + 1) * (turns + 1) + j + 1, (i + 1) * (turns + 1) + j];
        idx.push(a, d, b, b, d, c2);
      }
      return Uint32Array.from(idx);
    };
    const [rings, turns] = [10, 20];
    const n = (rings + 1) * (turns + 1);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4).fill(255), surf = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= turns; j++) {
      const v = i * (turns + 1) + j;
      const t = (i / rings) * 1.62, a = (j / turns) * Math.PI * 2;
      const d = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)];
      // La cornea sporge appena: il riflesso si muove da solo.
      const bulge = 1 + 0.045 * Math.max(0, 1 - (t / 0.42) ** 2);
      pos.set([at.x + d[0] * r * bulge, at.y + d[1] * r * bulge, at.z + d[2] * r * bulge], v * 3);
      nor.set(d, v * 3);
      const q = Math.min(1.1, t / 1.25);
      uv.set([IRIS.at[e][0] + Math.cos(a) * q * IRIS.r[0], IRIS.at[e][1] + Math.sin(a) * q * IRIS.r[1]], v * 2);
      surf.set([0, 0, 255, 235], v * 4);
      si[v * 4] = head; sw[v * 4] = 255;
    }
    const full = grid(rings, turns);
    pile.add({ pos, nor, uv, tint, surf, si, sw, glass: null, lods: [full, full, full, full.slice(0, 0)] });
  }
  void spec;
}

/** Strati del costume, da quello a contatto con la pelle a quello più esterno; chi non c'è non copre e non è coperto. */
const ORDER: [RegExp, number][] = [
  [/^veste-(camicia|maglietta|calzoni|calzoncini)/, 1], [/^veste-(panciotto|maglione|scarpe|anfibi|stivali|guanti)/, 2], [/^veste-(felpa|giacca|salopette|abito)/, 3], [/^veste-(tunica|cappotto)/, 4],
  [/^arma-(corazza|addome|schinieri|bracciali|cosciali|spallacci)/, 5], [/^veste-(mantellina|cappuccio$)/, 6],
];
export const layerOf = (piece: string): number => ORDER.find(([re]) => re.test(piece))?.[1] ?? 0;
/** Punti della pelle coperti dagli indumenti che stanno sopra a questo. */
function hiddenBy(lib: Library, use: Use, all: { use: Use; piece: Piece }[], piece: Piece): Uint8Array | null {
  // Pelo, piume e scaglie crescono sulla pelle: sotto un vestito non spuntano.
  const mine = /^sparsi-(pelo|piume|scaglie|placche)/.test(use.piece) ? 0.5 : layerOf(use.piece);
  if (!mine || !piece.parts.punti.attrs._LEGA) return null;
  let out: Uint8Array | null = null;
  for (const o of all) {
    const list = o.piece.parts.copre?.attrs._I?.data;
    if (!list || layerOf(o.use.piece) <= mine) continue;
    out ??= new Uint8Array(lib.body.count);
    // Sotto le falde di un cappotto i calzoni si vedono quando si muove.
    const skirt = /^veste-(tunica|cappotto|abito|mantellina)/.test(o.use.piece);
    for (const i of list) if (!skirt || lib.body.neutral[i * 3 + 1] > 1.0) out[i] = 1;
    // Della camicia, sotto un gilet o una giacca, restano solo collo, petto e maniche: schiena e orlo spunterebbero a strappi.
    if (mine && mine <= 2 && /^veste-(camicia|maglietta|maglione)/.test(use.piece) && /^veste-(panciotto|giacca|felpa|cappotto|tunica|salopette)/.test(o.use.piece)) {
      const N = lib.body.neutral, sleeves = /^veste-(giacca|felpa|cappotto|tunica)/.test(o.use.piece);
      for (let i = 0; i < lib.body.count; i++) { const [x, y, z] = [Math.abs(N[i * 3]), N[i * 3 + 1], N[i * 3 + 2]]; if (x < 0.24 && y < 1.09 && (!sleeves || z < 0 || x > 0.075) || z < 0 && x < 0.13 && y < 1.47 || sleeves && x > 0.075 && x < 0.455 && y < 1.53) out[i] = 1; }
    }
  }
  return out;
}
function visible(list: Uint32Array, base: ArrayLike<number>, tie: ArrayLike<number>, hidden: Uint8Array): Uint32Array {
  const off = (v: number) => { const a = base[v] * 3; return hidden[tie[a]] && hidden[tie[a + 1]] && hidden[tie[a + 2]]; };
  const out: number[] = [];
  for (let t = 0; t < list.length; t += 3) if (!(off(list[t]) && off(list[t + 1]) && off(list[t + 2]))) out.push(list[t], list[t + 1], list[t + 2]);
  return Uint32Array.from(out);
}

// --- Pezzi ----------------------------------------------------------------------------------------------------------------

function addPiece(lib: Library, pile: Pile, body: Body, use: Use, piece: Piece, names: string[], own: Map<string, string>, untwist: Twister, flat: number, hidden: Uint8Array | null, band: number, from: number) {
  const L = lib.body;
  const { punti, pelle } = piece.parts;
  const src = punti.attrs.POSITION.data as Float32Array;
  const m = src.length / 3;
  const P = new Float32Array(m * 3);
  const x = piece.extras as { ossa: string[]; segui?: string; osso?: string; morbido?: boolean };
  const tie = punti.attrs._LEGA?.data, how = punti.attrs._QUANTO?.data;
  if (tie && how) {
    // Le stoffe larghe seguono una versione ammorbidita del corpo, ma non ci entrano mai dentro.
    const { delta, soft } = body;
    const normal = lib.body.neutralNormals;
    const push = use.push ?? 0, loose = !!x.morbido;
    for (let i = 0; i < m; i++) {
      let sx = 0, sy = 0, sz = 0, nx = 0, ny = 0, nz = 0, rise = 0;
      for (let c = 0; c < 3; c++) {
        const a = tie[i * 3 + c] * 3, w = how[i * 3 + c] / 255;
        if (!w) continue;
        const ux = normal[a], uy = normal[a + 1], uz = normal[a + 2];
        if (loose) {
          sx += soft[a] * w; sy += soft[a + 1] * w; sz += soft[a + 2] * w;
          rise += ((delta[a] - soft[a]) * ux + (delta[a + 1] - soft[a + 1]) * uy + (delta[a + 2] - soft[a + 2]) * uz) * w;
        } else { sx += delta[a] * w; sy += delta[a + 1] * w; sz += delta[a + 2] * w; }
        nx += ux * w; ny += uy * w; nz += uz * w;
      }
      const d = Math.max(0, rise) + push;
      P[i * 3] = (src[i * 3] + sx + nx * d) * body.scale;
      P[i * 3 + 1] = (src[i * 3 + 1] + sy + ny * d) * body.scale + body.ground;
      P[i * 3 + 2] = (src[i * 3 + 2] + sz + nz * d) * body.scale;
    }
  } else {
    // Oggetti e teste intere: seguono un osso, grandi in proporzione al personaggio.
    const bone = x.osso ?? (x.segui === 'testa' ? 'Head' : 'pelvis');
    const from = L.rest[bone], to = body.joints[bone];
    const head = x.segui === 'testa';
    const k = (head ? headScale(lib, body) : body.scale) * (use.size ?? 1);
    const at = use.at ?? [0, 0, 0];
    for (let i = 0; i < m; i++) { P[i * 3] = (src[i * 3] - from.x + at[0]) * k + to.x; P[i * 3 + 1] = (src[i * 3 + 1] - from.y + at[1]) * k + to.y; P[i * 3 + 2] = (src[i * 3 + 2] - from.z + at[2]) * k + to.z; }
  }
  // Sotto un cappello i capelli si schiacciano contro la testa.
  if (flat && use.piece.startsWith('capelli')) {
    for (let i = 0; i < m; i++) {
      const [x0, y0, z0] = [src[i * 3], src[i * 3 + 1] - 1.72, src[i * 3 + 2] - 0.032];
      const over = Math.hypot(x0 / 0.092, y0 / 0.1, z0 / 0.114);
      const k = Math.min(1, Math.max(0, (src[i * 3 + 1] - flat + 0.045) / 0.04)) * (over > 1 ? 1 - 1 / over : 0) * body.scale;
      P[i * 3] -= x0 * k; P[i * 3 + 1] -= y0 * k; P[i * 3 + 2] -= z0 * k;
    }
  }
  // Una fascia stringe i capelli tutt'intorno alla fronte.
  if (band && use.piece.startsWith('capelli')) {
    for (let i = 0; i < m; i++) {
      const [x0, y0, z0] = [src[i * 3], src[i * 3 + 1] - 1.712, src[i * 3 + 2] - 0.034];
      const off = Math.abs(src[i * 3 + 1] - 1.744 - 0.1 * src[i * 3 + 2]);
      const over = Math.hypot(x0 / (0.084 * band), y0 / (0.115 * band), z0 / (0.11 * band));
      const k = Math.min(1, Math.max(0, (0.034 - off) / 0.016)) * (over > 1 ? 1 - 1 / over : 0) * body.scale;
      P[i * 3] -= x0 * k; P[i * 3 + 1] -= y0 * k; P[i * 3 + 2] -= z0 * k;
    }
  }
  const base = pelle.attrs._BASE.data, tone = pelle.attrs._TONO.data, uv0 = pelle.attrs.TEXCOORD_0?.data;
  const onto = (lod: Uint32Array) => { const out = new Uint32Array(lod.length); for (let i = 0; i < lod.length; i++) out[i] = base[lod[i]]; return out; };
  const N = normalsOf(P, onto(pelle.lods[0]));
  // Ogni livello di dettaglio è semplificato per conto suo e usa anche punti che gli altri non toccano.
  const blank = (i: number) => N[i] === 0 && N[i + 1] === 0 && N[i + 2] === 0;
  for (let l = Math.max(1, from); l < pelle.lods.length; l++) {
    const list = onto(pelle.lods[l]);
    let own: Float32Array | null = null;
    for (let t = 0; t < list.length; t++) {
      const i = list[t] * 3;
      if (!blank(i)) continue;
      own ??= normalsOf(P, list);
      N[i] = own[i]; N[i + 1] = own[i + 1]; N[i + 2] = own[i + 2];
    }
  }
  const n = pelle.attrs._BASE.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  const inks = SLOTS.map((s) => ink(use.tones[s] ?? use.tones.a ?? PLAIN));
  const bones = x.ossa.map((b) => Math.max(0, names.indexOf(own.get(b) ?? b)));
  const ji = punti.attrs.JOINTS_0.data, jw = punti.attrs.WEIGHTS_0.data;
  const roots = inks.map((t) => [Math.sqrt(t.r), Math.sqrt(t.g), Math.sqrt(t.b)]);
  const lods = pelle.lods.map((l, i) => (i < from ? NONE : hidden && tie ? visible(l, base, tie, hidden) : l));
  // I punti che nessun livello tenuto adopera non si preparano.
  const used = new Uint8Array(n);
  for (const l of lods) for (let i = 0; i < l.length; i++) used[l[i]] = 1;
  const glass: boolean[] = new Array(n).fill(false);
  let clear = false;
  for (let v = 0; v < n; v++) {
    if (!used[v]) continue;
    const a = base[v];
    for (let k = 0; k < 3; k++) { pos[v * 3 + k] = P[a * 3 + k]; nor[v * 3 + k] = N[a * 3 + k]; }
    for (let k = 0; k < 4; k++) { si[v * 4 + k] = bones[ji[a * 4 + k]] ?? 0; sw[v * 4 + k] = jw[a * 4 + k]; }
    untwist(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], si, sw, v * 4);
    const slot = tone[v * 4] < inks.length ? tone[v * 4] : 0, t = inks[slot], root = roots[slot];
    const vary = Math.sqrt(tone[v * 4 + 2] / 127);
    tint[v * 4] = byte(root[0] * vary); tint[v * 4 + 1] = byte(root[1] * vary); tint[v * 4 + 2] = byte(root[2] * vary); tint[v * 4 + 3] = byte((t.glow + tone[v * 4 + 3] / 64) / 4);
    const see = t.solid < 1;
    if (see) glass[v] = clear = true;
    surf[v * 4] = byte(t.rough); surf[v * 4 + 1] = byte(t.metal); surf[v * 4 + 2] = t.weave; surf[v * 4 + 3] = see ? byte(t.solid) : tone[v * 4 + 1];
    if (uv0) { uv[v * 2] = (uv0[v * 2] as number) * t.tile; uv[v * 2 + 1] = (uv0[v * 2 + 1] as number) * t.tile; }
  }
  pile.add({ pos, nor, uv, tint, surf, si, sw, glass: clear ? glass : null, lods });
}

/** Quanto la testa di questo corpo è più grande o più piccola di quella neutra. */
function headScale(lib: Library, body: Body): number {
  const r = lib.body.rest;
  const d = (j: Record<string, THREE.Vector3>) => j.cima.distanceTo(j.Head);
  return (d(body.joints) / d(r) + (body.joints.occhio_l.x - body.joints.occhio_r.x) / (r.occhio_l.x - r.occhio_r.x)) / 2;
}
