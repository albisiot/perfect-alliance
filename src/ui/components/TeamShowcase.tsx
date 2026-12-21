import { getHero } from '../../domain/catalog';
import { ROLES, type RosterSlot } from '../../domain/types';
import { useGame } from '../context';
import { roleName } from '../format';
import { ROLE_SHORT, T } from '../strings';
import { HeroAvatar } from './HeroAvatar';

/**
 * Squadra nei risultati (D-076): i cinque ritratti grandi in fila, con ruolo, nome, stella del capitano e MVP in
 * evidenza. Un tocco apre la scheda dell'eroe.
 */
export function TeamShowcase({ picks, captainId, mvpId, onDetails }: { picks: RosterSlot[]; captainId: string; mvpId: string; onDetails: (heroId: string) => void }) {
  const { data } = useGame();
  return (
    <ol className="team-showcase" aria-label={T.team}>
      {ROLES.map((role) => {
        const pick = picks.find((p) => p.role === role);
        if (!pick) return null;
        const hero = getHero(data, pick.heroId);
        const captain = captainId === hero.id;
        const mvp = mvpId === hero.id;
        return (
          <li key={role} className={`team-tile${mvp ? ' is-mvp' : ''}`}>
            <button
              type="button"
              className="team-tile-btn"
              onClick={() => onDetails(hero.id)}
              aria-label={`${hero.name}, ${roleName(data, role)}${captain ? `, ${T.captain}` : ''}${mvp ? `, ${T.mvp}` : ''}`}
            >
              <span className="roster-role team-tile-role">
                <span className="role-full">{roleName(data, role)}</span>
                <span className="role-short">{ROLE_SHORT[role]}</span>
              </span>
              <span className="team-tile-portrait">
                <HeroAvatar hero={hero} size="tile" />
                {captain && <span className="team-badge team-badge-captain">★</span>}
                {mvp && <span className="team-badge team-badge-mvp">{T.mvp}</span>}
              </span>
              <span className="team-tile-name">{hero.name}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
