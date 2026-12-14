import { useState } from 'react';
import { bestKey } from '../../application/persistence';
import { getHero } from '../../domain/catalog';
import { GAME_MODES, getMode } from '../../domain/modes';
import { useGame } from '../context';
import { APP_TAGLINE, APP_TITLE, T } from '../strings';

export function HomeScreen() {
  const { data, state, dispatch, save, startRun, resetAll, storageAvailable, reducedMotion, setReducedMotion } = useGame();
  const [seed, setSeed] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const current = state.run && state.run.phase !== 'simulated' ? state.run : null;
  const finished = state.run && state.run.phase === 'simulated' ? state.run : null;
  const finishedSummary = finished ? save.history.find((h) => h.runId === finished.runId) : undefined;
  const modes = GAME_MODES.filter((m) => m.available);
  const upcoming = GAME_MODES.filter((m) => !m.available);
  const cleanSeed = seed.trim().toUpperCase().replace(/\s+/g, '-').slice(0, 40);

  return (
    <main className="screen home" id="main">
      <header className="hero-banner">
        <h1>{APP_TITLE}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <p className="lead">
          Componi una squadra di cinque supereroi originali in cinque estrazioni e affronta 100 missioni. Ogni scelta è definitiva: punta al 100‑0.
        </p>
      </header>

      {!storageAvailable && <p className="notice">{T.storageUnavailable}</p>}

      {current && (
        <section className="card resume-card" aria-labelledby="resume-title">
          <h2 id="resume-title">Partita in corso</h2>
          <p>
            {getMode(current.modeId).name} · seed <code>{current.seed}</code> · {current.picks.length}/{data.ruleset.draft.rounds} eroi scelti
          </p>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'RESUME_RUN', run: current })}>
              {T.resume}
            </button>
            <button type="button" className="btn" onClick={() => dispatch({ type: 'ABANDON_RUN' })}>
              {T.abandon}
            </button>
          </div>
        </section>
      )}

      {finished && (
        <section className="card resume-card" aria-labelledby="last-run-title">
          <h2 id="last-run-title">{T.lastRun}</h2>
          <p>
            {getMode(finished.modeId).name} · seed <code>{finished.seed}</code>
            {finishedSummary && (
              <>
                {' '}
                · <strong>{finishedSummary.wins}‑{finishedSummary.losses}</strong>
              </>
            )}
          </p>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'RESUME_RUN', run: finished })}>
              {T.reviewResults}
            </button>
            <button type="button" className="btn" onClick={() => dispatch({ type: 'ABANDON_RUN' })}>
              {T.dismiss}
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="modes-title">
        <h2 id="modes-title">{T.newGame}</h2>
        <div className="field">
          <label htmlFor="seed-input">{T.seedLabel}</label>
          <input id="seed-input" type="text" inputMode="text" autoComplete="off" spellCheck={false} value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="es. ALBA-42" maxLength={40} />
          <p className="help">{T.seedHelp} La Daily Challenge usa sempre il seed del giorno.</p>
        </div>
        <div className="mode-grid">
          {modes.map((m) => {
            const best = save.bests[bestKey(m.id, data.ruleset.version)];
            const totals = save.totals[bestKey(m.id, data.ruleset.version)];
            return (
              <article className="card mode-card" key={m.id}>
                <h3>
                  {m.name} {m.experimental && <span className="badge">{T.experimental}</span>}
                </h3>
                <p className="small">{m.description}</p>
                {best && (
                  <p className="small muted">
                    {T.best}: {best.wins}-{100 - best.wins} · partite {totals?.games ?? 0}
                  </p>
                )}
                <button type="button" className="btn btn-primary" onClick={() => startRun(m.id, m.dailySeed ? undefined : cleanSeed || undefined)}>
                  {T.play}
                </button>
              </article>
            );
          })}
        </div>
        <details className="upcoming">
          <summary>Modalità future ({upcoming.length})</summary>
          <ul>
            {upcoming.map((m) => (
              <li key={m.id}>
                <b>{m.name}</b> — {m.description} <span className="badge badge-muted">{T.comingSoon}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section aria-labelledby="history-title">
        <h2 id="history-title">{T.history}</h2>
        {save.history.length === 0 ? (
          <p className="muted">{T.noHistory}</p>
        ) : (
          <ul className="history-list">
            {save.history.slice(0, 10).map((h) => (
              <li key={h.runId}>
                <span className="history-record">
                  {h.wins}-{h.losses}
                </span>
                <span className="badge">{h.rating}</span>
                <span className="small">
                  {getModeName(h.modeId)} · {new Date(h.dateIso).toLocaleDateString('it-IT')} · seed <code>{h.seed}</code>
                  <br />
                  <span className="muted">{h.roster.map((r) => safeHeroName(data, r.heroId)).join(', ')}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav className="home-links" aria-label="Altre pagine">
        <button type="button" className="btn" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'catalog' })}>
          {T.catalog}
        </button>
        <button type="button" className="btn" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'rules' })}>
          {T.rules}
        </button>
      </nav>

      <section className="settings" aria-labelledby="settings-title">
        <h2 id="settings-title">Impostazioni</h2>
        <div className="field">
          <label htmlFor="motion-select">{T.reducedMotion}</label>
          <select id="motion-select" value={save.prefs.reducedMotion} onChange={(e) => setReducedMotion(e.target.value as 'system' | 'on' | 'off')}>
            <option value="system">Come il sistema ({reducedMotion ? 'attive' : 'disattive'})</option>
            <option value="on">Sempre ridotte</option>
            <option value="off">Animazioni complete</option>
          </select>
        </div>
        {!confirmReset ? (
          <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>
            {T.resetData}
          </button>
        ) : (
          <div className="confirm-box" role="alertdialog" aria-labelledby="reset-q">
            <p id="reset-q">{T.resetConfirm}</p>
            <div className="actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  resetAll();
                  setConfirmReset(false);
                }}
              >
                Sì, cancella
              </button>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
                Annulla
              </button>
            </div>
          </div>
        )}
        <p className="small muted">
          Dati {data.dataVersion} · regole {data.ruleset.version} · {data.heroes.length} varianti, {data.powers.length} poteri, {data.missions.length} missioni.
        </p>
      </section>
    </main>
  );
}

function getModeName(id: string): string {
  try {
    return getMode(id).name;
  } catch {
    return id;
  }
}

function safeHeroName(data: Parameters<typeof getHero>[0], id: string): string {
  try {
    return getHero(data, id).name;
  } catch {
    return id;
  }
}
