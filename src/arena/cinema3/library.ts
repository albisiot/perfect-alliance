/**
 * Biblioteca dei pezzi di Cinema 3.0 (D-110): si scaricano solo quelli dei personaggi che servono. È una sola per tutta la
 * pagina (partita, scheda dell'eroe, Character Lab) e non dipende dalla scheda grafica: dipingere è compito di `paint.ts`.
 */
import * as THREE from 'three';
import weaveUrl from '../assets/p3/trame.webp?url';
import { BodyLibrary } from './body';
import { parsePiece, type Piece } from './glb';
import { WEAVES } from './matter';

const URLS = import.meta.glob<string>('../assets/p3/*.glb', { query: '?url', import: 'default', eager: true });
const urlOf = (name: string) => URLS[`../assets/p3/${name}.glb`];
export const pieceNames = (): string[] => Object.keys(URLS).map((k) => k.slice(k.lastIndexOf('/') + 1, -4)).filter((n) => n !== 'corpo');
export const hasPiece = (name: string) => !!urlOf(name);

export type Pieces = Map<string, Piece>;

export class Library {
  /** Byte scaricati fin qui. */
  bytes = 0;
  private readonly pieces = new Map<string, Piece>();
  private readonly coming = new Map<string, Promise<Piece>>();
  private constructor(readonly body: BodyLibrary, readonly weave: THREE.DataArrayTexture) {}

  static async open(): Promise<Library> {
    const [file, weave] = await Promise.all([fetchPiece('corpo'), loadWeaves()]);
    const lib = new Library(new BodyLibrary(file), weave.texture);
    lib.bodyBytes = file.bytes;
    lib.bytes = file.bytes + weave.bytes;
    return lib;
  }

  /** Peso del file di un pezzo già scaricato. */
  sizeOf(name: string): number {
    return name === 'corpo' ? this.bodyBytes : (this.pieces.get(name)?.bytes ?? 0);
  }
  private bodyBytes = 0;

  /** Scarica i pezzi che mancano e li dà tutti; uno sconosciuto è un errore. */
  async load(names: Iterable<string>): Promise<Pieces> {
    const out: Pieces = new Map();
    await Promise.all([...new Set(names)].map(async (name) => {
      let piece = this.pieces.get(name);
      if (!piece) {
        let job = this.coming.get(name);
        if (!job) this.coming.set(name, (job = fetchPiece(name).finally(() => this.coming.delete(name))));
        piece = await job;
        if (!this.pieces.has(name)) this.bytes += piece.bytes;
        this.pieces.set(name, piece);
      }
      out.set(name, piece);
    }));
    return out;
  }

  /** Lascia andare i pezzi: un personaggio montato non ne ha più bisogno, e per un altro si riprendono dal browser. */
  forget() {
    this.pieces.clear();
  }
}

let shared: Promise<Library> | undefined;
export const openLibrary = (): Promise<Library> => (shared ??= Library.open().catch((e: unknown) => {
  shared = undefined;
  throw e;
}));
/** Uscendo dall'arena si libera tutto. */
export function closeLibrary() {
  void shared?.then((lib) => lib.weave.dispose(), () => undefined);
  shared = undefined;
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
