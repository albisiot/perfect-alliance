import { getHero } from '../../domain/catalog';
import { ROLES, type RosterSlot } from '../../domain/types';
import { useGame } from '../context';
import { roleName } from '../format';
import { ROLE_SHORT, T } from '../strings';
import { HeroAvatar } from './HeroAvatar';

export function RosterBar({ picks, captainId, onDetails }: { picks: RosterSlot[]; captainId?: string | null; onDetails?: (heroId: string) => void }) {
  const { data } = useGame();
  return (
    <ol className="roster" aria-label={T.team}>
      {ROLES.map((role) => {
        const pick = picks.find((p) => p.role === role);
        const hero = pick ? getHero(data, pick.heroId) : null;
        return (
          <li key={role} className={`roster-slot${hero ? ' is-filled' : ''}`}>
            <span className="roster-role" title={roleName(data, role)}>
              <span className="role-full">{roleName(data, role)}</span>
              <span className="role-short" aria-hidden="true">
                {ROLE_SHORT[role]}
              </span>
            </span>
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
              <span className="roster-empty">{T.emptySlot}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
