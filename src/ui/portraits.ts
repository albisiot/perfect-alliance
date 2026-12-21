/**
 * Ritratti illustrati degli eroi (D-049): file WebP 128×128 in src/ui/portraits, uno per identità
 * (`<characterId>.webp`); una variante può averne uno suo (`<id della variante>.webp`), che ha la precedenza.
 * Vite li pubblica in assets/ con l'impronta del contenuto nel nome, come gli altri file del gioco: il service
 * worker li salva per l'uso offline e, a ogni nuova versione, riscarica solo quelli cambiati.
 * Gli eroi senza ritratto usano le iniziali su colore stabile (HeroAvatar).
 *
 * Versioni grandi (D-076): gli stessi ritratti a 256×256 in src/ui/portraits-grandi, per la squadra nei risultati,
 * l'MVP, la scheda dell'eroe e l'immagine da condividere. Vite li mette in assets/grandi/ e il service worker non li
 * scarica tutti alla prima apertura: arrivano quando servono e da lì restano salvati. Finché non arrivano, o senza
 * connessione, si vede il ritratto piccolo.
 */
import type { HeroVariant } from '../domain/types';

// `no-inline`: anche i file sotto i 4 kB restano file a parte invece di finire nel codice del gioco.
const FILES = import.meta.glob<string>('./portraits/*.webp', { eager: true, query: '?no-inline', import: 'default' });
const LARGE_FILES = import.meta.glob<string>('./portraits-grandi/*.webp', { eager: true, query: '?no-inline', import: 'default' });

function byName(files: Record<string, string>, dir: string): Map<string, string> {
  return new Map(Object.entries(files).map(([path, url]) => [path.slice(dir.length, -'.webp'.length), url]));
}

const BY_NAME = byName(FILES, './portraits/');
const LARGE_BY_NAME = byName(LARGE_FILES, './portraits-grandi/');

/** Nomi dei ritratti disponibili (per i controlli sui dati). */
export const PORTRAIT_NAMES: readonly string[] = [...BY_NAME.keys()].sort();

/** Nomi dei ritratti grandi disponibili (per i controlli sui dati). */
export const LARGE_PORTRAIT_NAMES: readonly string[] = [...LARGE_BY_NAME.keys()].sort();

type PortraitHero = Pick<HeroVariant, 'id' | 'characterId' | 'imageUrl'>;

/** Indirizzo del ritratto dell'eroe, se c'è: quello indicato nei dati, poi quello della variante, poi quello dell'identità. */
export function portraitUrl(hero: PortraitHero): string | undefined {
  return hero.imageUrl ?? BY_NAME.get(hero.id) ?? BY_NAME.get(hero.characterId);
}

/**
 * Indirizzo del ritratto grande dello stesso disegno di `portraitUrl` (della variante se ne ha uno suo, altrimenti
 * dell'identità). Un indirizzo scritto nei dati vale per entrambe le misure; se manca il file grande il risultato è
 * undefined e si usa quello piccolo.
 */
export function largePortraitUrl(hero: PortraitHero): string | undefined {
  return hero.imageUrl ?? LARGE_BY_NAME.get(BY_NAME.has(hero.id) ? hero.id : hero.characterId);
}
