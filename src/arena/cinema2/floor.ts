/** Pavimenti di Cinema 2.0 (D-108): due materiali veri che si mescolano secondo ciò che si dipinge in metri, più segni, bagnato e righe di luce. */
import * as THREE from 'three';
import type { ArenaMap, Floor } from '../maps';
import { merge, trace, type G } from '../scene-kit';
import { floorMaterial, type FloorLook } from './materials';
import type { Workshop } from './workshop';

export type Brush = {
  /** Segni colorati con la loro trasparenza: vernice, strisce, scritte. */
  paint?: (g: G) => void;
  /** Dove affiora il secondo materiale, e dove è bagnato o ghiacciato: più è chiaro, di più. */
  over?: (g: G) => void;
  wet?: (g: G) => void;
  /** Righe accese. */
  glow?: (g: G) => void;
  /** Dove il pavimento è più buio, oltre che sotto gli ostacoli. */
  dark?: (g: G) => void;
};

/**
 * Macchia sfumata: la forma si disegna fuori dall'immagine e se ne tiene solo l'ombra, che sanno fare tutti i browser (Safari
 * non ha `filter`). `blur` in metri.
 */
export function soft(g: G, color: string, blur: number, draw: () => void) {
  const m = g.getTransform();
  const far = 9000;
  g.save();
  g.shadowColor = color;
  g.shadowBlur = blur * m.a * 2;
  g.shadowOffsetX = far;
  g.setTransform(m.a, m.b, m.c, m.d, m.e - far, m.f);
  g.fillStyle = g.strokeStyle = '#000';
  draw();
  g.restore();
}

/** `sharp`: pixel per metro del disegno, se ci stanno. `shape`: false se il piano lo fa chi chiama. */
export function floor(w: Workshop, map: ArenaMap, floors: Floor[], look: FloorLook, brush: Brush, { sharp = 46, grow = 0 } = {}): THREE.Mesh {
  const reach = (f: Floor) => {
    if ('r' in f) return [f.r, f.r];
    const [c, s] = [Math.abs(Math.cos(f.turn ?? 0)), Math.abs(Math.sin(f.turn ?? 0))];
    return [(f.w * c + f.d * s) / 2, (f.w * s + f.d * c) / 2];
  };
  const x0 = Math.min(...floors.map((f) => f.x - reach(f)[0])) - 0.6;
  const z0 = Math.min(...floors.map((f) => f.z - reach(f)[1])) - 0.6;
  const wide = Math.max(...floors.map((f) => f.x + reach(f)[0])) + 0.6 - x0;
  const deep = Math.max(...floors.map((f) => f.z + reach(f)[1])) + 0.6 - z0;
  const most = w.fine ? 2048 : 1024;
  // Chi è lungo e stretto può avere un lato doppio: la memoria è la stessa di un quadrato.
  const side = Math.max(wide, deep) > Math.min(wide, deep) * 2.5 ? most * 2 : most;
  const m = Math.min(sharp, side / Math.max(wide, deep));
  const sheet = (k: number, back: string | null, srgb: boolean, draw: (g: G) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(wide * m * k);
    canvas.height = Math.round(deep * m * k);
    const g = canvas.getContext('2d')!;
    if (back) {
      g.fillStyle = back;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    g.setTransform(m * k, 0, 0, m * k, -x0 * m * k, -z0 * m * k);
    draw(g);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = w.fine ? 8 : 4;
    t.onUpdate = () => { canvas.width = canvas.height = 1; t.onUpdate = null; };
    return t;
  };
  const paint = sheet(1, null, true, (g) => brush.paint?.(g));
  // Tre disegni in un'immagine sola: rosso il secondo materiale, verde la luce, blu il bagnato.
  const mask = sheet(0.5, '#00ff00', false, (g) => {
    g.globalCompositeOperation = 'lighter';
    const layer = (color: string, draw?: (g: G) => void) => {
      if (!draw) return;
      g.save();
      g.fillStyle = g.strokeStyle = color;
      draw(g);
      g.restore();
    };
    layer('#f00', brush.over);
    layer('#00f', brush.wet);
    g.globalCompositeOperation = 'multiply';
    for (const o of [...map.blocks, ...map.walls]) {
      soft(g, 'rgba(255,40,255,.6)', 0.5, () => { trace(g, o, 0.22); g.fill(); });
      soft(g, 'rgba(255,20,255,.55)', 0.12, () => { trace(g, o, 0.02); g.fill(); });
    }
    layer('rgba(255,0,255,.5)', brush.dark);
  });
  const glow = brush.glow ? sheet(1, '#000', true, (g) => { g.globalCompositeOperation = 'lighter'; brush.glow!(g); }) : null;
  const shapes = floors.map((f) => {
    const g = 'r' in f ? new THREE.CircleGeometry(f.r + grow, 72) : new THREE.PlaneGeometry(f.w, f.d);
    return g.rotateX(-Math.PI / 2).rotateY('r' in f ? 0 : (f.turn ?? 0)).translate(f.x, 0, f.z);
  });
  const mesh = new THREE.Mesh(merge(shapes, ['position', 'normal']), floorMaterial(w.shared, w.layers, look, { x: x0, z: z0, w: wide, d: deep }, { paint, mask, glow }));
  mesh.receiveShadow = true;
  // Dopo gli oggetti: dove qualcosa lo copre non si calcola.
  mesh.renderOrder = 2;
  mesh.userData.own = true;
  mesh.userData.textures = [paint, mask, ...(glow ? [glow] : [])];
  w.root.add(mesh);
  return mesh;
}
