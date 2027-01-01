/**
 * Grafica dell'arena scelta dal giocatore (D-107): Cinema, di serie, o Classica, quella di prima. Sta in un file a parte
 * e senza three.js perché la usano anche le impostazioni della home, che non devono scaricare la grafica 3D.
 */
import type { StorageLike } from '../application/persistence';

export const GRAPHICS = ['cinema', 'classic'] as const;
export type Graphics = (typeof GRAPHICS)[number];
export const GRAPHICS_NAMES: Record<Graphics, string> = { cinema: 'Cinema', classic: 'Classica' };

/** A parte dal salvataggio della partita, come i tasti: è del dispositivo, e «Cancella dati salvati» non la tocca. */
export const GRAPHICS_STORAGE = 'perfect-alliance/graphics';

export function loadGraphics(storage: StorageLike | null): Graphics {
  try {
    return storage?.getItem(GRAPHICS_STORAGE) === 'classic' ? 'classic' : 'cinema';
  } catch {
    return 'cinema'; // memoria vietata alla pagina: vale quella di serie
  }
}

export function saveGraphics(storage: StorageLike | null, graphics: Graphics) {
  try {
    storage?.setItem(GRAPHICS_STORAGE, graphics);
  } catch {
    /* resta valida finché l'arena è aperta */
  }
}
