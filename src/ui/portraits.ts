/**
 * Ritratti illustrati degli eroi (D-049): file WebP 128×128 in src/ui/portraits, uno per identità
 * (`<characterId>.webp`); una variante può averne uno suo (`<id della variante>.webp`), che ha la precedenza.
 * Vite li pubblica in assets/ con l'impronta del contenuto nel nome, come gli altri file del gioco: il service
 * worker li salva per l'uso offline e, a ogni nuova versione, riscarica solo quelli cambiati.
 * Gli eroi senza ritratto usano le iniziali su colore stabile (HeroAvatar).
 */
import type { HeroVariant } from '../domain/types';

// `no-inline`: anche i file sotto i 4 kB restano file a parte invece di finire nel codice del gioco.
const FILES = import.meta.glob<string>('./portraits/*.webp', { eager: true, query: '?no-inline', import: 'default' });

const BY_NAME = new Map(Object.entries(FILES).map(([path, url]) => [path.slice('./portraits/'.length, -'.webp'.length), url]));

/** Nomi dei ritratti disponibili (per i controlli sui dati). */
export const PORTRAIT_NAMES: readonly string[] = [...BY_NAME.keys()].sort();

/** Indirizzo del ritratto dell'eroe, se c'è: quello indicato nei dati, poi quello della variante, poi quello dell'identità. */
export function portraitUrl(hero: Pick<HeroVariant, 'id' | 'characterId' | 'imageUrl'>): string | undefined {
  return hero.imageUrl ?? BY_NAME.get(hero.id) ?? BY_NAME.get(hero.characterId);
}
