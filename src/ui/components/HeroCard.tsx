import type { CSSProperties } from 'preact';
import type { HeroBonds, SpecialLevel } from '../../application/selectors';
import { getDerived } from '../../domain/catalog';
import { STAT_KEYS, type HeroVariant, type MissionType, type Role } from '../../domain/types';
import { useGame } from '../context';
import { name, roleName, shownVariant } from '../format';
import { STAT_LABELS, T } from '../strings';
import { HeroAvatar } from './HeroAvatar';
import { MissionTypeNames } from './SynergyList';

/**
 * Carta eroe compatta (D-033), per confrontare a colpo d'occhio i candidati anche su telefono:
 * intestazione (ritratto, nome, universo · livello · allineamento, overall), fazioni e origini con le tre
 * statistiche migliori sulla stessa riga, poteri di seguito invece che uno per riga, ruoli con «Dettagli» accanto.
 * Se in squadra c'è già un compagno di duo o un rivale, una riga lo dice con la mossa combinata (D-086).
 * Sotto i poteri, l'abilità speciale con le due categorie in cui è più forte (D-087).
 * Il contenuto è fatto di soli `span` perché sta dentro il pulsante di selezione.
 */
export function HeroCard({
  hero,
  selected,
  onSelect,
  onDetails,
  hideStats,
  validRoles,
  teamBonds,
  special,
  style,
}: {
  hero: HeroVariant;
  selected?: boolean;
  onSelect?: () => void;
  /** Senza, la carta non ha il pulsante «Dettagli» (vedi `draftCardDetails` in features.ts). */
  onDetails?: () => void;
  hideStats?: boolean;
  validRoles?: Role[];
  /** Duo e rivali già in squadra. */
  teamBonds?: HeroBonds;
  /** Categorie in cui la sua abilità speciale è più forte, in ordine. */
  special?: { type: MissionType; level: SpecialLevel }[];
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
      <span className="hero-head">
        <HeroAvatar hero={hero} size="card" />
        <span className="hero-title">
          <span className="hero-name-line">
            <strong className="hero-name">{hero.name}</strong>
            {variant && <span className="hero-variant"> {variant}</span>}
          </span>
          <span className="hero-meta">
            {name(data, 'universes', hero.universeId)} · {name(data, 'powerTiers', hero.powerTier)} · {name(data, 'alignments', hero.alignment)}
          </span>
        </span>
        {!hideStats && (
          <span className="overall" title={T.overall}>
            {Math.round(d.overall)}
          </span>
        )}
      </span>
      <span className="hero-tags">
        <span className="hero-chips">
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
        </span>
        {!hideStats && (
          <span className="top-stats">
            {top.map((k) => (
              <span key={k} title={STAT_LABELS[k].name}>
                {STAT_LABELS[k].short} <b>{hero.stats[k]}</b>
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="power-inline">
        {hero.powers.map((p) => {
          const def = data.powersById.get(p.powerId);
          return (
            <span className="power-item" key={p.powerId}>
              {def?.nameIt ?? p.powerId}
              {!hideStats && <span className="power-mastery"> {p.mastery}</span>}
            </span>
          );
        })}
      </span>
      <span className="hero-special">
        <span className="muted">Abilità</span> <b>{hero.specialName}</b>
        {!hideStats && special && special.length > 0 && (
          <span className="muted">
            <span className="sr-only">, forte in</span> <MissionTypeNames types={special.slice(0, 2).map((x) => x.type)} />
          </span>
        )}
      </span>
      {teamBonds?.duos.map((duo) => {
        // Il duo funziona solo se ognuno dei due è in uno dei suoi ruoli migliori: se non può più succedere, la carta dice perché.
        const off = !duo.partnerSuited ? `spento, ${duo.partner.name} non è in un suo ruolo migliore` : !validRoles?.some((r) => d.duoRoles.includes(r)) ? 'spento, i suoi ruoli migliori sono occupati' : null;
        return (
          <span className={`hero-bond ${off ? 'is-off' : 'is-duo'}`} key={duo.partner.id}>
            <b>
              {T.duoWith} {duo.partner.name}
            </b>{' '}
            <span className="hero-bond-move">{off ?? <>{duo.move}: <MissionTypeNames types={duo.missionTypes} /></>}</span>
          </span>
        );
      })}
      {teamBonds?.rivals.map((h) => (
        <span className="hero-bond is-rival" key={h.id}>
          <b>
            {T.rivalOf} {h.name}
          </b>
        </span>
      ))}
      {validRoles && (
        <span className="hero-roles" aria-label="Ruoli disponibili">
          {validRoles.map((r) => (
            <span className="chip chip-role" key={r}>
              {roleName(data, r)}
            </span>
          ))}
        </span>
      )}
    </>
  );
  return (
    <div className={`hero-card${selected ? ' is-selected' : ''}${validRoles ? ' has-roles' : ''}${onDetails ? ' has-details' : ''}`} style={style}>
      {onSelect ? (
        <button type="button" className="hero-card-main" aria-pressed={!!selected} onClick={onSelect}>
          {body}
        </button>
      ) : (
        <div className="hero-card-main">{body}</div>
      )}
      {onDetails && (
        <button type="button" className="link-btn hero-details-btn" onClick={onDetails}>
          {T.details}
          <span className="sr-only"> di {hero.name}</span>
        </button>
      )}
    </div>
  );
}
