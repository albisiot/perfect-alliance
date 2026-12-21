import { useState } from 'preact/hooks';
import type { HeroVariant } from '../../domain/types';
import { hueFor, initials } from '../format';
import { portraitUrl } from '../portraits';

/**
 * Ritratto dell'eroe: l'illustrazione se c'è (D-049), altrimenti iniziali su colore stabile. Il bordo indica lo
 * schieramento. Se l'immagine non si carica si torna alle iniziali. È decorativo: il nome è sempre scritto accanto.
 */
export function HeroAvatar({ hero, size = 'md' }: { hero: HeroVariant; size?: 'sm' | 'card' | 'md' | 'lg' }) {
  const url = portraitUrl(hero);
  const [failed, setFailed] = useState<string | null>(null);
  const className = `avatar avatar-${size} align-${hero.alignment}`;
  if (url && failed !== url) {
    return <img className={`${className} avatar-img`} src={url} alt="" aria-hidden="true" decoding="async" onError={() => setFailed(url)} />;
  }
  const h1 = hueFor(hero.characterId);
  const h2 = (hueFor(hero.universeId + hero.alignment) + 40) % 360;
  return (
    <span className={className} style={{ background: `linear-gradient(135deg, hsl(${h1} 70% 45%), hsl(${h2} 65% 28%))` }} aria-hidden="true">
      {initials(hero.name)}
    </span>
  );
}
