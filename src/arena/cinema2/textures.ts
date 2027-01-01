/**
 * Texture fotografiche di Cinema 2.0 (D-108): per ogni luogo si scaricano solo i materiali che usa, in una pila di strati
 * (`DataArrayTexture`), così oggetti di materiali diversi si disegnano insieme. Le prepara `scripts/arena-textures.py`.
 */
import * as THREE from 'three';

const FILES = import.meta.glob<string>('../assets/tex/*.webp', { query: '?url', import: 'default', eager: true });
export type TexName =
  | 'erba' | 'muschio' | 'terra' | 'ghiaia' | 'roccia' | 'basalto' | 'lava-fredda' | 'lastre' | 'assi' | 'tavolato' | 'corteccia' | 'asfalto' | 'rattoppi' | 'neve' | 'ghiaccio'
  | 'cemento' | 'intonaco' | 'acciaio' | 'ferro' | 'ruggine' | 'lamiera' | 'ondulata' | 'mandorlata' | 'vernice' | 'pannelli' | 'griglia' | 'telo';
/** Lato delle texture: 1024 per chi può, 512 per telefoni e schede deboli (un quarto della memoria). */
export type Side = 512 | 1024;

const urlOf = (name: TexName, kind: 'c' | 's', side: Side) => FILES[`../assets/tex/${name}-${kind}-${side}.webp`];
/** I file già scaricati restano in memoria, compressi: la partita dopo non aspetta la rete. */
const blobs = new Map<string, Promise<Blob>>();
function blobOf(url: string): Promise<Blob> {
  let blob = blobs.get(url);
  if (!blob) {
    blob = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Texture non scaricata: ${url}`);
      return r.blob();
    });
    blobs.set(url, blob);
    blob.catch(() => blobs.delete(url));
  }
  return blob;
}

/** Scarica in anticipo ciò che servirà, senza aspettare. */
export const fetchLayers = (names: readonly TexName[], side: Side) => Promise.all(names.flatMap((n) => (['c', 's'] as const).map((k) => blobOf(urlOf(n, k, side)))));

export type Images = { names: readonly TexName[]; side: Side; color: ImageBitmap[]; surface: ImageBitmap[] };
/** Scarica e apre le immagini: la parte lenta si fa fuori dal filo principale. */
export async function openLayers(names: readonly TexName[], side: Side): Promise<Images> {
  const open = async (kind: 'c' | 's') => Promise.all(names.map(async (n) => createImageBitmap(await blobOf(urlOf(n, kind, side)), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })));
  const [color, surface] = await Promise.all([open('c'), open('s')]);
  return { names, side, color, surface };
}

function stack(renderer: THREE.WebGLRenderer, images: ImageBitmap[], side: number, srgb: boolean, anisotropy: number): THREE.DataArrayTexture {
  const t = new THREE.DataArrayTexture(null, side, side, images.length);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  // Si prepara il posto vuoto; gli strati arrivano uno per volta e le versioni ridotte si fanno alla fine.
  t.source.dataReady = false;
  t.needsUpdate = true;
  renderer.initTexture(t);
  images.forEach((image, i) => {
    t.generateMipmaps = i === images.length - 1;
    const layer = new THREE.Texture(image);
    renderer.copyTextureToTexture(layer, t, null, new THREE.Vector3(0, 0, i));
    image.close();
  });
  return t;
}

/** Le due pile sulla scheda grafica: colore, e superficie (normale e ruvidità). */
export class Layers {
  readonly color: THREE.DataArrayTexture;
  readonly surface: THREE.DataArrayTexture;
  private readonly index: Map<TexName, number>;
  readonly bytes: number;

  constructor(renderer: THREE.WebGLRenderer, { names, side, color, surface }: Images, anisotropy: number) {
    const most = Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy());
    this.index = new Map(names.map((n, i) => [n, i]));
    this.color = stack(renderer, color, side, true, most);
    this.surface = stack(renderer, surface, side, false, most);
    this.bytes = Math.round(side * side * 4 * 1.333 * names.length * 2);
  }

  of(name: TexName): number {
    const i = this.index.get(name);
    if (i === undefined) throw new Error(`Texture non prevista in questo luogo: ${name}`);
    return i;
  }

  dispose() {
    this.color.dispose();
    this.surface.dispose();
  }
}
