import { useState } from 'preact/hooks';
import type { HeroVariant } from '../../domain/types';
import { hueFor, initials } from '../format';
import { largePortraitUrl, portraitUrl } from '../portraits';

export type AvatarSize = 'sm' | 'card' | 'md' | 'lg' | 'xl' | 'tile';

/** Misure abbastanza grandi da meritare il ritratto a 256 px (D-076); le altre usano quello da 128 px. */
const LARGE_SIZES: ReadonlySet<AvatarSize> = new Set(['lg', 'xl', 'tile']);

/**
 * Ritratto dell'eroe: l'illustrazione se c'è (D-049), altrimenti iniziali su colore stabile. Il bordo indica lo
 * schieramento. È decorativo: il nome è sempre scritto accanto.
 *
 * Nelle misure grandi si usa il ritratto a 256 px (D-076), che si scarica quando serve: finché non arriva si vede
 * quello piccolo come sfondo, e se non si carica (per esempio senza connessione) si passa a quello piccolo. Se non
 * si carica nemmeno quello si torna alle iniziali.
 */
export function HeroAvatar({ hero, size = 'md' }: { hero: HeroVariant; size?: AvatarSize }) {
  const small = portraitUrl(hero);
  const large = LARGE_SIZES.has(size) ? largePortraitUrl(hero) : undefined;
  const [failed, setFailed] = useState<readonly string[]>([]);
  const src = [large, small].find((u): u is string => u !== undefined && !failed.includes(u));
  const className = `avatar avatar-${size} align-${hero.alignment}`;
  if (src) {
    return (
      <img
        className={`${className} avatar-img`}
        src={src}
        style={small && src !== small ? { backgroundImage: `url("${small}")` } : undefined}
        alt=""
        aria-hidden="true"
        decoding="async"
        onError={() => setFailed((f) => [...f, src])}
      />
    );
  }
  const h1 = hueFor(hero.characterId);
  const h2 = (hueFor(hero.universeId + hero.alignment) + 40) % 360;
  return (
    <span className={className} style={{ background: `linear-gradient(135deg, hsl(${h1} 70% 45%), hsl(${h2} 65% 28%))` }} aria-hidden="true">
      {initials(hero.name)}
    </span>
  );
}
