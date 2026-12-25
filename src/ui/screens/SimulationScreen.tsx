import { useEffect, useRef, useState } from 'preact/hooks';
import { useGame } from '../context';
import { name, pct } from '../format';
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
  // A fine simulazione il pulsante dei risultati prende il fuoco (Invio per proseguire), come faceva autoFocus.
  const resultsButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (done) resultsButton.current?.focus();
  }, [done]);
  const last = shown > 0 ? result.missions[shown - 1] : undefined;
  const lastMission = last ? data.missionsById.get(last.missionId) : undefined;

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
      {/* Avanzamento a blocchi (tocco arcade): il numero è già nel contatore sopra. */}
      <span className="bar sim-progress" aria-hidden="true">
        <span className="bar-fill" style={{ width: `${(shown / total) * 100}%` }} />
      </span>
      <ol className="mission-grid" aria-label="Esiti delle missioni in ordine di difficoltà">
        {result.missions.map((m, i) => {
          const mission = data.missionsById.get(m.missionId)!;
          const visible = i < shown;
          return (
            <li
              key={m.missionId}
              className={`mission-cell${visible ? (m.success ? ' is-win' : ' is-loss') : ''}${m.breakdown.special.heroId ? ' has-special' : ''}`}
              title={visible ? `${mission.title}: ${m.success ? T.success : T.failure}` : mission.title}
            >
              <span aria-hidden="true">{visible ? MISSION_TYPE_ICONS[m.type] : ''}</span>
              <span className="sr-only">{visible ? `${mission.title}: ${m.success ? T.success : T.failure}` : ''}</span>
            </li>
          );
        })}
      </ol>
      {/* Legenda solo visiva: ogni cella ha già il suo esito per i lettori di schermo. */}
      <ul className="sim-legend" aria-hidden="true">
        <li>
          <span className="sim-key is-win" />
          {T.success}
        </li>
        <li>
          <span className="sim-key is-loss" />
          {T.failure}
        </li>
        <li>
          <span className="sim-key" />
          {T.toPlay}
        </li>
        <li>
          <span className="sim-key has-special" />
          {T.specialUsed}
        </li>
      </ul>
      {/* Ultima missione rivelata: cambia a ogni passo, quindi non è una regione annunciata (lo è già il contatore). */}
      {last && lastMission && (
        <div className={`sim-last ${last.success ? 'is-win' : 'is-loss'}`}>
          <span className="sim-last-label">
            {T.mission} {shown} · {name(data, 'missionTypes', last.type)}
          </span>
          <strong className="sim-last-title">
            {lastMission.title} <span className="sim-last-outcome">— {last.success ? T.missionWon : T.missionLost}</span>
          </strong>
          <span className="small muted">
            {T.difficulty} {lastMission.difficulty} · {T.teamScore.toLowerCase()} {last.teamScore.toFixed(1)} · {T.probability.toLowerCase()} {pct(last.probability)}
          </span>
        </div>
      )}
      <div className="actions sticky-actions">
        {!done ? (
          <button type="button" className="btn" onClick={() => setShown(total)}>
            {T.skip}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'SHOW_RESULTS' })} ref={resultsButton}>
            {T.seeResults}
          </button>
        )}
      </div>
    </main>
  );
}
