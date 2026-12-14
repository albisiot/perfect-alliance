import { useEffect, useState } from 'react';
import { useGame } from '../context';
import { MISSION_TYPE_ICONS, T } from '../strings';

const STEP_MS = 45;

/** Animazione della simulazione: il risultato è già calcolato, qui si rivela soltanto. */
export function SimulationScreen() {
  const { data, state, dispatch, reducedMotion } = useGame();
  const result = state.result!;
  const total = result.missions.length;
  const [shown, setShown] = useState(reducedMotion ? total : 0);

  useEffect(() => {
    if (shown >= total) return;
    const t = window.setTimeout(() => setShown((s) => Math.min(total, s + 1)), STEP_MS);
    return () => window.clearTimeout(t);
  }, [shown, total]);

  const revealed = result.missions.slice(0, shown);
  const wins = revealed.filter((m) => m.success).length;
  const done = shown >= total;

  return (
    <main className="screen simulation" id="main">
      <header className="screen-header">
        <h1>{done ? 'Simulazione completata' : T.simulating}</h1>
      </header>
      <p className="sim-counter" aria-live="polite" aria-atomic="true">
        <span className="is-win">{wins}</span> – <span className="is-loss">{shown - wins}</span>
        <span className="muted small">
          {' '}
          ({shown}/{total})
        </span>
      </p>
      <ol className="mission-grid" aria-label="Esiti delle missioni in ordine di difficoltà">
        {result.missions.map((m, i) => {
          const mission = data.missionsById.get(m.missionId)!;
          const visible = i < shown;
          return (
            <li
              key={m.missionId}
              className={`mission-cell${visible ? (m.success ? ' is-win' : ' is-loss') : ''}`}
              title={visible ? `${mission.title}: ${m.success ? T.success : T.failure}` : mission.title}
            >
              <span aria-hidden="true">{visible ? MISSION_TYPE_ICONS[m.type] : ''}</span>
              <span className="sr-only">{visible ? `${mission.title}: ${m.success ? T.success : T.failure}` : ''}</span>
            </li>
          );
        })}
      </ol>
      <div className="actions sticky-actions">
        {!done ? (
          <button type="button" className="btn" onClick={() => setShown(total)}>
            {T.skip}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'SHOW_RESULTS' })} autoFocus>
            {T.seeResults}
          </button>
        )}
      </div>
    </main>
  );
}
