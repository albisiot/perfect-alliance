import type { HeroVariant } from '../../domain/types';
import { hueFor, initials } from '../format';

/** Ritratto generato (iniziali + colore stabile): nessuna immagine esterna o protetta. */
export function HeroAvatar({ hero, size = 'md' }: { hero: HeroVariant; size?: 'sm' | 'md' | 'lg' }) {
  const h1 = hueFor(hero.characterId);
  const h2 = (hueFor(hero.universeId + hero.alignment) + 40) % 360;
  if (hero.imageUrl) return <img className={`avatar avatar-${size}`} src={hero.imageUrl} alt="" />;
  return (
    <span
      className={`avatar avatar-${size} align-${hero.alignment}`}
      style={{ background: `linear-gradient(135deg, hsl(${h1} 70% 45%), hsl(${h2} 65% 28%))` }}
      aria-hidden="true"
    >
      {initials(hero.name)}
    </span>
  );
}
