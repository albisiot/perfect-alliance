import { useMemo } from 'preact/hooks';
import { teamMoves, teamSynergies } from '../../application/selectors';
import type { MissionType, RosterSlot } from '../../domain/types';
import { useGame } from '../context';
import { name, signed } from '../format';
import { MISSION_TYPE_ICONS, T } from '../strings';

/** Categorie di missioni con la loro icona, es. «⚔ Combattimento · ⛑ Salvataggio». */
export function MissionTypeNames({ types }: { types: readonly MissionType[] }) {
  const { data } = useGame();
  return (
    <>
      {types.map((t, i) => (
        <span key={t}>
          {i > 0 && ' · '}
          <span className="nowrap">
            <span aria-hidden="true">{MISSION_TYPE_ICONS[t]} </span>
            {name(data, 'missionTypes', t)}
          </span>
        </span>
      ))}
    </>
  );
}

/** Sinergie della squadra e mosse combinate dei suoi duo (draft e conferma). In Hero IQ si scoprono nel risultato. */
export function SynergyList({ roster, hide }: { roster: RosterSlot[]; hide: boolean }) {
  const { data } = useGame();
  const synergies = useMemo(() => teamSynergies(roster, data), [roster, data]);
  const moves = useMemo(() => teamMoves(roster, data), [roster, data]);
  if (hide) return <p className="muted small">{T.hiddenSynergies}</p>;
  if (synergies.length === 0 && moves.length === 0) return <p className="muted small">{T.noSynergies}</p>;
  return (
    <ul className="modifier-list">
      {synergies.map((m) => (
        <li key={m.id} className={m.delta < 0 ? 'is-neg' : 'is-pos'}>
          <span>{m.label}</span>
          <span className="num">{signed(m.delta, 0)}</span>
        </li>
      ))}
      {moves.map((m) => (
        <li key={m.id} className={m.active ? 'is-pos' : 'muted'}>
          <span>
            {T.duoMove}: <b>{m.move}</b>
            <span className="table-sub">
              {m.names.join(' e ')}
              {m.active ? (
                <>
                  , solo in <MissionTypeNames types={m.missionTypes} />
                </>
              ) : (
                ': duo spento, uno dei due non è in un suo ruolo migliore'
              )}
            </span>
          </span>
          <span className="num">{m.active ? signed(m.delta, 0) : '—'}</span>
        </li>
      ))}
    </ul>
  );
}
