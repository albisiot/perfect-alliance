/** Biblioteca dei pezzi di Cinema 3.0 (D-110): si scaricano solo quelli dei personaggi che servono. */
import * as THREE from 'three';
import weaveUrl from '../assets/p3/trame.webp?url';
import { BodyLibrary } from './body';
import { parsePiece, type Piece } from './glb';
import { WEAVES } from './matter';
import { Painter } from './paint';

const URLS = import.meta.glob<string>('../assets/p3/*.glb', { query: '?url', import: 'default', eager: true });
const urlOf = (name: string) => URLS[`../assets/p3/${name}.glb`];
export const pieceNames = (): string[] => Object.keys(URLS).map((k) => k.slice(k.lastIndexOf('/') + 1, -4)).filter((n) => n !== 'corpo');
export const hasPiece = (name: string) => !!urlOf(name);

export class Library {
  /** Byte scaricati fin qui. */
  bytes = 0;
  private readonly pieces = new Map<string, Piece>();
  private readonly coming = new Map<string, Promise<void>>();
  readonly painter: Painter;
  private constructor(readonly renderer: THREE.WebGLRenderer, readonly body: BodyLibrary, readonly weave: THREE.DataArrayTexture) {
    this.painter = new Painter(renderer, body);
  }

  static async open(renderer: THREE.WebGLRenderer): Promise<Library> {
    const [file, weave] = await Promise.all([fetchPiece('corpo'), loadWeaves()]);
    const lib = new Library(renderer, new BodyLibrary(file), weave.texture);
    lib.bodyBytes = file.bytes;
    lib.bytes = file.bytes + weave.bytes;
    await lib.painter.ready();
    return lib;
  }

  /** Peso del file di un pezzo già scaricato. */
  sizeOf(name: string): number {
    return name === 'corpo' ? this.bodyBytes : (this.pieces.get(name)?.bytes ?? 0);
  }
  private bodyBytes = 0;

  get(name: string): Piece | undefined {
    return this.pieces.get(name);
  }

  /** Scarica i pezzi che mancano; uno sconosciuto è un errore. */
  async load(names: Iterable<string>): Promise<void> {
    await Promise.all([...new Set(names)].map((name) => {
      if (this.pieces.has(name)) return undefined;
      let job = this.coming.get(name);
      if (!job) {
        job = fetchPiece(name).then((p) => { this.pieces.set(name, p); this.bytes += p.bytes; }).finally(() => this.coming.delete(name));
        this.coming.set(name, job);
      }
      return job;
    }));
  }

  /** Lascia andare i pezzi che nessuno usa più. */
  keep(names: Set<string>) {
    for (const name of [...this.pieces.keys()]) if (!names.has(name)) this.pieces.delete(name);
  }

  dispose() {
    this.painter.dispose();
    this.weave.dispose();
    this.pieces.clear();
  }
}

async function fetchPiece(name: string): Promise<Piece> {
  const url = urlOf(name);
  if (!url) throw new Error(`Pezzo sconosciuto: ${name}`);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Pezzo ${name} non scaricato (${r.status})`);
  return parsePiece(await r.arrayBuffer());
}

async function loadWeaves() {
  const r = await fetch(weaveUrl);
  const blob = await r.blob();
  const image = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const n = image.width;
  const canvas = document.createElement('canvas');
  canvas.width = n;
  canvas.height = image.height;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const texture = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, n, image.height).data.buffer), n, n, WEAVES.length);
  image.close();
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { texture, bytes: blob.size };
}
