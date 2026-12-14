import type { CSSProperties } from 'react';
import { getDerived } from '../../domain/catalog';
import { STAT_KEYS, type HeroVariant, type Role } from '../../domain/types';
import { useGame } from '../context';
import { name, roleName, shownVariant } from '../format';
import { STAT_LABELS, T } from '../strings';
import { HeroAvatar } from './HeroAvatar';

export function HeroCard({
  hero,
  selected,
  onSelect,
  onDetails,
  hideStats,
  validRoles,
  style,
}: {
  hero: HeroVariant;
  selected?: boolean;
  onSelect?: () => void;
  onDetails: () => void;
  hideStats?: boolean;
  validRoles?: Role[];
  style?: CSSProperties;
}) {
  const { data } = useGame();
  const d = getDerived(data, hero.id);
  const variant = shownVariant(data, hero);
  const top = STAT_KEYS.slice()
    .sort((a, b) => hero.stats[b] - hero.stats[a] || a.localeCompare(b))
    .slice(0, 3);
  const body = (
    <>
      <div className="hero-head">
        <HeroAvatar hero={hero} />
        <div className="hero-title">
          <strong className="hero-name">{hero.name}</strong>
          {variant && <span className="hero-variant">{variant}</span>}
          <span className="hero-meta">
            {name(data, 'universes', hero.universeId)} · {name(data, 'powerTiers', hero.powerTier)} · {name(data, 'alignments', hero.alignment)}
          </span>
        </div>
        {!hideStats && (
          <span className="overall" title={T.overall}>
            {Math.round(d.overall)}
          </span>
        )}
      </div>
      <div className="chips">
        {hero.factionIds.map((f) => (
          <span className="chip chip-faction" key={f}>
            {name(data, 'factions', f)}
          </span>
        ))}
        {hero.originIds.map((o) => (
          <span className="chip chip-origin" key={o}>
            {name(data, 'origins', o)}
          </span>
        ))}
      </div>
      {!hideStats && (
        <p className="top-stats">
          {top.map((k) => (
            <span key={k} title={STAT_LABELS[k].name}>
              {STAT_LABELS[k].short} <b>{hero.stats[k]}</b>
            </span>
          ))}
        </p>
      )}
      <ul className="power-list">
        {hero.powers.map((p) => {
          const def = data.powersById.get(p.powerId);
          return (
            <li key={p.powerId}>
              <span>{def?.nameIt ?? p.powerId}</span>
              {!hideStats && <span className="muted"> · {p.mastery}</span>}
            </li>
          );
        })}
      </ul>
      {validRoles && (
        <div className="chips" aria-label="Ruoli disponibili">
          {validRoles.map((r) => (
            <span className="chip chip-role" key={r}>
              {roleName(data, r)}
            </span>
          ))}
        </div>
      )}
    </>
  );
  return (
    <div className={`hero-card${selected ? ' is-selected' : ''}`} style={style}>
      {onSelect ? (
        <button type="button" className="hero-card-main" aria-pressed={!!selected} onClick={onSelect}>
          {body}
        </button>
      ) : (
        <div className="hero-card-main">{body}</div>
      )}
      <button type="button" className="link-btn hero-details-btn" onClick={onDetails}>
        {T.details}
        <span className="sr-only"> di {hero.name}</span>
      </button>
    </div>
  );
}
