/**
 * Personaggi di Cinema 3.0 montati davvero, senza scheda grafica (D-110): si leggono i pezzi pubblicati, si monta tutto il
 * catalogo e si prova lo scheletro con le animazioni del gioco. I disegni (`paint.ts`) hanno bisogno di WebGL e si
 * guardano nel browser.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { BodyLibrary } from '../src/arena/cinema3/body';
import { assemble, disposeModel, type Model, type Shape } from '../src/arena/cinema3/build';
import { Figure3 } from '../src/arena/cinema3/figure3';
import { parsePiece, type Piece } from '../src/arena/cinema3/glb';
import { Library, pieceNames } from '../src/arena/cinema3/library';
import { MATTER3, WEAVES } from '../src/arena/cinema3/matter';
import { CINEMA3_IDS, specOf } from '../src/arena/cinema3/scheda';
import type { Assets } from '../src/arena/figures';
import { flightOf } from '../src/arena/kits';
import { getHero } from '../src/domain/catalog';
import { realData } from './helpers';

const DIR = 'src/arena/assets';
const file = (path: string) => { const b = readFileSync(join(DIR, path)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const pieces = new Map<string, Piece>();
let lib: Library;
let assets: Assets;
const shapes = new Map<string, Shape>();
const shapeOf = (id: string, from = 0) => {
  const spec = specOf(id);
  return assemble(lib, pieces, spec, { from });
};
const figureOf = (id: string) => {
  const shape = shapes.get(id)!;
  const blank = new THREE.Texture();
  const model = { ...shape, maps: { color: blank, surf: blank, weave: blank, target: null, size: 16, bytes: 0, dispose() {} } } as unknown as Model;
  const hero = data.heroes.find((h) => h.id === id);
  return new Figure3(id, model, assets, lib.weave, hero && flightOf(getHero(data, id)));
};
const data = realData();

beforeAll(async () => {
  for (const name of pieceNames()) pieces.set(name, await parsePiece(file(`p3/${name}.glb`)));
  const weave = new THREE.DataArrayTexture(new Uint8Array(4 * WEAVES.length), 1, 1, WEAVES.length);
  lib = Reflect.construct(Library, [new BodyLibrary(await parsePiece(file('p3/corpo.glb'))), weave]) as Library;
  const gltf = await new GLTFLoader().parseAsync(file('personaggi.glb'), '');
  assets = { bodies: {} as Assets['bodies'], rig: gltf.scene, clips: new Map(gltf.animations.map((c) => [c.name, c])) };
  for (const id of CINEMA3_IDS) shapes.set(id, shapeOf(id));
}, 300_000);

describe('pezzi di Cinema 3.0', () => {
  it('ogni pezzo pubblicato è intero: quattro livelli, indici dentro ai punti, numeri veri', () => {
    const bad: string[] = [];
    for (const [name, { parts: { punti, pelle } }] of pieces) {
      const n = pelle.attrs._BASE.count, base = pelle.attrs._BASE.data;
      if (pelle.lods.length !== 4) bad.push(`${name}: ${pelle.lods.length} livelli`);
      if (n > 65_535) bad.push(`${name}: ${n} punti`);
      if (!pelle.lods[0].length) bad.push(`${name}: vuoto`);
      for (const [l, lod] of pelle.lods.entries()) {
        if (lod.length % 3) bad.push(`${name}: livello ${l} a metà di un triangolo`);
        if (lod.some((i) => i >= n)) bad.push(`${name}: livello ${l} fuori dai punti`);
        if (l && lod.length > pelle.lods[l - 1].length) bad.push(`${name}: il livello ${l} pesa più del precedente`);
      }
      if (base.some((b) => b >= punti.attrs.POSITION.count)) bad.push(`${name}: pelle senza punto`);
      if (punti.attrs.POSITION.data.some((x) => !Number.isFinite(x))) bad.push(`${name}: posizioni`);
    }
    expect(bad).toEqual([]);
  });

  it('le trame ci sono tutte e accanto ai pezzi non è rimasto altro', () => {
    for (const m of Object.values(MATTER3)) if (m.weave) expect(WEAVES).toContain(m.weave);
    expect(readdirSync(join(DIR, 'p3')).filter((f) => !/\.(glb|webp)$/.test(f))).toEqual([]);
  });
});

describe('personaggi montati', () => {
  it('tutto il catalogo si monta, con quattro livelli sempre più leggeri', () => {
    const bad: string[] = [];
    for (const [id, s] of shapes) {
      if (s.triangles.length !== 4) bad.push(`${id}: ${s.triangles.length} livelli`);
      for (let l = 1; l < 4; l++) if (!(s.triangles[l] > 0 && s.triangles[l] < s.triangles[l - 1])) bad.push(`${id}: livello ${l} con ${s.triangles[l]} triangoli`);
      // Tetti generosi: la maggior parte sta molto più in basso (docs/CINEMA_3.md).
      for (const [l, top] of [125_000, 62_000, 18_000, 5_000].entries()) if (s.triangles[l] > top) bad.push(`${id}: livello ${l} con ${s.triangles[l]} triangoli`);
      if (!(s.top > 1 && s.top < 3)) bad.push(`${id}: alto ${s.top}`);
    }
    expect(bad).toEqual([]);
    const middle = (l: number) => [...shapes.values()].map((s) => s.triangles[l]).sort((a, b) => a - b)[shapes.size >> 1];
    expect(middle(0)).toBeGreaterThan(40_000);
    expect(middle(0)).toBeLessThan(70_000);
    expect(middle(1)).toBeGreaterThan(15_000);
    expect(middle(1)).toBeLessThan(30_000);
    expect(middle(2)).toBeGreaterThan(5_000);
    expect(middle(2)).toBeLessThan(12_000);
    expect(middle(3)).toBeGreaterThan(1_000);
    expect(middle(3)).toBeLessThan(4_000);
  });

  it('ogni punto segue ossa che ci sono, con pesi che fanno uno', () => {
    const bad: string[] = [];
    for (const [id, s] of shapes) {
      const g = s.lods[0], si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array;
      let off = 0, far = 0;
      for (let v = 0; v < g.attributes.position.count; v++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) { sum += sw[v * 4 + k]; if (sw[v * 4 + k] && si[v * 4 + k] >= s.names.length) far++; }
        if (Math.abs(sum - 255) > 4) off++;
      }
      if (off || far) bad.push(`${id}: ${off} pesi, ${far} ossa`);
      if (new Set(s.names).size !== s.names.length) bad.push(`${id}: ossa doppie`);
      if (g.attributes.position.array.some((x) => !Number.isFinite(x))) bad.push(`${id}: posizioni`);
    }
    expect(bad).toEqual([]);
  });

  it('montato due volte è identico, punto per punto', () => {
    for (const id of ['voltaria-overload', 'golem-di-fonte', 'barbagianni']) {
      const a = shapes.get(id)!, b = shapeOf(id);
      expect(b.triangles).toEqual(a.triangles);
      expect(Object.keys(b.lods[0].attributes)).toEqual(Object.keys(a.lods[0].attributes));
      for (const name of Object.keys(a.lods[0].attributes)) expect(Buffer.compare(Buffer.from(a.lods[0].attributes[name].array.buffer), Buffer.from(b.lods[0].attributes[name].array.buffer)), `${id} ${name}`).toBe(0);
    }
  });
});

describe('scheletro e animazioni', () => {
  /** Il punto più lontano dal bacino, calcolato come farebbe la scheda grafica. */
  const reach = (f: Figure3) => {
    f.group.updateMatrixWorld(true);
    const mesh = f.mesh, p = new THREE.Vector3(), count = mesh.geometry.attributes.position.count;
    let most = 0, low = 9;
    const hips = f.rig.skeleton.getBoneByName('pelvis')!.getWorldPosition(new THREE.Vector3());
    for (let v = 0; v < count; v += 41) {
      mesh.getVertexPosition(v, p).applyMatrix4(mesh.matrixWorld);
      if (!Number.isFinite(p.x + p.y + p.z)) return { most: NaN, low: NaN };
      most = Math.max(most, p.distanceTo(hips));
      low = Math.min(low, p.y);
    }
    return { most, low };
  };
  const people = ['voltaria-overload', 'golem-di-fonte', 'lama-neon', 'barbagianni', 'lucerna', 'sgherro', 'boss', 'matrona'];

  it('tutte le animazioni reggono: nessun punto scappa via', () => {
    const bad: string[] = [];
    for (const id of people) {
      const f = figureOf(id);
      f.update(0);
      const still = reach(f).most;
      for (const [name, clip] of assets.clips) {
        f.play(name, { fade: 0, key: `${name}-prova` });
        for (let t = 0; t < 3; t++) f.update(clip.duration / 3);
        const { most } = reach(f);
        if (!(most < still * 1.9 + 0.6)) bad.push(`${id} ${name}: ${most.toFixed(2)} m (da fermo ${still.toFixed(2)})`);
      }
      f.dispose();
    }
    expect(assets.clips.size).toBeGreaterThan(20);
    expect(bad).toEqual([]);
  }, 60_000);

  it('appena entrano in scena non sono a braccia aperte e toccano terra', () => {
    for (const id of people.filter((p) => p !== 'matrona')) {
      const f = figureOf(id);
      f.update(0);
      f.group.updateMatrixWorld(true);
      const at = (n: string) => f.rig.skeleton.getBoneByName(n)!.getWorldPosition(new THREE.Vector3());
      const arm = at('hand_l').sub(at('upperarm_l')).normalize();
      expect(Math.abs(arm.x), id).toBeLessThan(0.95);
      f.play(f.idle, { fade: 0 });
      for (let t = 0; t < 30; t++) f.update(1 / 30);
      if (!data.heroes.some((h) => h.id === id && flightOf(h)) && !f.model.spec.hover) expect(Math.abs(reach(f).low), id).toBeLessThan(0.14 * f.model.spec.scale);
      f.dispose();
    }
  });

  it('chiusa la scena non restano forme né disegni nella scheda grafica', () => {
    const shape = shapes.get('sgherro')!;
    let maps = 0, geometries = 0;
    const model = { ...shape, maps: { dispose: () => maps++ } } as unknown as Model;
    for (const g of new Set([...shape.lods, ...shape.glass])) g.addEventListener('dispose', () => geometries++);
    disposeModel(model);
    expect(maps).toBe(1);
    expect(geometries).toBe(new Set([...shape.lods, ...shape.glass]).size);
  });
});

describe('estetica e regole separate', () => {
  it('le regole del gioco non leggono niente dai personaggi nuovi', () => {
    const files = ['src/domain', 'src/application', 'src/data'].flatMap((d) => readdirSync(d, { recursive: true }).map((f) => join(d, String(f)))).filter((f) => /\.tsx?$/.test(f));
    for (const f of [...files, ...['world', 'kits', 'missions', 'terrain'].map((n) => `src/arena/${n}.ts`)]) expect(readFileSync(f, 'utf8'), f).not.toMatch(/cinema3/);
  });
});
