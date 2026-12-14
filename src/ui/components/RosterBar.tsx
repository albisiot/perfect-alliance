import { getHero } from '../../domain/catalog';
import type { RoleExplanation } from '../../domain/draft';
import { ROLES, type Role, type RosterSlot } from '../../domain/types';
import { useGame } from '../context';
import { roleName } from '../format';
import { ROLE_SHORT, ROLE_STATUS_TEXT, T } from '../strings';
import { HeroAvatar } from './HeroAvatar';

/**
 * Scelta del ruolo direttamente nella squadra (D-034): con un eroe selezionato nel draft, i posti liberi che può
 * occupare si illuminano e un tocco lo mette lì (scelta definitiva); gli altri si spengono.
 */
export type RosterChoice = {
  heroName: string;
  explanations: RoleExplanation[];
  /** Hero IQ: niente affinità numeriche. */
  hide: boolean;
  onPick: (role: Role) => void;
  /** Passaggio del mouse o fuoco: aggiorna l'anteprima della squadra con quel ruolo. */
  onPreview?: (role: Role) => void;
};

export function RosterBar({
  picks,
  captainId,
  onDetails,
  choice,
  sticky,
}: {
  picks: RosterSlot[];
  captainId?: string | null;
  onDetails?: (heroId: string) => void;
  choice?: RosterChoice | null;
  /** Resta in cima allo schermo mentre si scorrono le carte (draft). */
  sticky?: boolean;
}) {
  const { data } = useGame();
  return (
    <ol className={`roster${sticky ? ' is-sticky' : ''}${choice ? ' is-choosing' : ''}`} aria-label={T.team}>
      {ROLES.map((role) => {
        const pick = picks.find((p) => p.role === role);
        const hero = pick ? getHero(data, pick.heroId) : null;
        const label = (
          <span className="roster-role" title={roleName(data, role)}>
            <span className="role-full">{roleName(data, role)}</span>
            <span className="role-short" aria-hidden="true">
              {ROLE_SHORT[role]}
            </span>
          </span>
        );
        const exp = choice && !hero ? choice.explanations.find((e) => e.role === role) : undefined;
        if (choice && exp?.status === 'ok') {
          return (
            <li key={role} className="roster-slot is-pickable">
              <button
                type="button"
                className="roster-pick"
                onClick={() => choice.onPick(role)}
                onMouseEnter={() => choice.onPreview?.(role)}
                onFocus={() => choice.onPreview?.(role)}
                aria-label={`${choice.heroName} come ${roleName(data, role)}${choice.hide ? '' : `, affinità ${exp.affinity}`}`}
              >
                {label}
                <span className="roster-affinity">{choice.hide ? '✓' : exp.affinity}</span>
              </button>
            </li>
          );
        }
        return (
          <li key={role} className={`roster-slot${hero ? ' is-filled' : ''}${choice ? ' is-off' : ''}`} title={exp ? ROLE_STATUS_TEXT[exp.status] : undefined}>
            {label}
            {hero ? (
              <button type="button" className="roster-hero" onClick={() => onDetails?.(hero.id)} disabled={!onDetails}>
                <HeroAvatar hero={hero} size="sm" />
                <span className="roster-name">
                  {hero.name}
                  {captainId === hero.id && (
                    <span className="captain-star" title={T.captain} aria-label={T.captain}>
                      {' '}
                      ★
                    </span>
                  )}
                </span>
              </button>
            ) : (
              <span className="roster-empty">{exp ? '—' : T.emptySlot}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
