import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { bestKey, browserStorage, dailyAttemptNumber, dailyAttemptsLeft, dailyDay } from '../../application/persistence';
import { streakNow } from '../../application/progress';
import { dayLabel } from '../../application/selectors';
import { loadGraphics, loadOptions, saveGraphics, saveOptions } from '../../arena/graphics';
import { GraphicsPanel } from '../../arena/GraphicsPanel';
import { getHero } from '../../domain/catalog';
import { dailyDayOfSeed, dailyMode, utcDay, type GameModeDefinition } from '../../domain/modes';
import { Modal } from '../components/Modal';
import { modeName, runInfoParts } from '../components/RunInfo';
import { useGame } from '../context';
import { DEV_MODE, FEATURES, roadmap, visibleModes, type RoadmapEntry } from '../features';
import { APP_TAGLINE, APP_TITLE, T } from '../strings';

/** Finestre apribili dalla barra in basso della home. */
type Panel = 'history' | 'settings' | 'upcoming';

/**
 * Home fissa (D-038): occupa esattamente lo schermo e la pagina non scorre. In vista restano titolo,
 * partita in corso o ultima partita e il pulsante «Gioca»; storico, impostazioni e «In arrivo» si
 * aprono in una finestra dalla barra in basso.
 */
export function HomeScreen() {
  const { data, state, dispatch, save, startRun, storageAvailable } = useGame();
  const [seed, setSeed] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const current = state.run && state.run.phase !== 'simulated' ? state.run : null;
  const finished = state.run && state.run.phase === 'simulated' ? state.run : null;
  const finishedSummary = finished ? save.history.find((h) => h.runId === finished.runId) : undefined;
  const modes = visibleModes();
  // La Daily Challenge ha una scheda sua sotto il pulsante «Gioca», con il risultato di oggi (D-047).
  const regular = modes.filter((m) => !m.dailySeed);
  const daily = modes.find((m) => m.dailySeed);
  const cleanSeed = seed.trim().toUpperCase().replace(/\s+/g, '-').slice(0, 40);
  const upcoming = roadmap();
  const upcomingTotal = upcoming.ready.length + upcoming.modes.length + upcoming.ideas.length;
  const close = () => setPanel(null);
  // Con una partita in corso, «Gioca» chiede prima conferma: iniziarne una nuova abbandona quella in corso (D-048).
  const [pendingStart, setPendingStart] = useState<{ modeId: string; seed?: string } | null>(null);
  const requestStart = (modeId: string, seed?: string) => (current ? setPendingStart({ modeId, seed }) : startRun(modeId, seed));

  return (
    <main className="screen home" id="main">
      <header className="hero-banner">
        <h1>{APP_TITLE}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <p className="lead">
          Componi una squadra di cinque supereroi originali in cinque estrazioni e affronta 100 missioni. Ogni scelta è definitiva: punta al 100‑0.
        </p>
      </header>

      <div className="home-play">
        <div className="home-stack">
          {DEV_MODE && (
            <p className="notice small" role="status">
              {T.devMode}
            </p>
          )}

          {!storageAvailable && <p className="notice">{T.storageUnavailable}</p>}

          {current && (
            <section className="card resume-card" aria-labelledby="resume-title">
              <h2 id="resume-title">Partita in corso</h2>
              <p>{runInfoParts(current.modeId, current.seed, `${current.picks.length}/${data.ruleset.draft.rounds} eroi scelti`)}</p>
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
                {runInfoParts(
                  finished.modeId,
                  finished.seed,
                  finishedSummary && (
                    <strong>
                      {finishedSummary.wins}‑{finishedSummary.losses}
                    </strong>
                  ),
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

          <section className="home-new" aria-labelledby="modes-title">
            <h2 id="modes-title">{T.newGame}</h2>
            {FEATURES.seeds && (
              <div className="field">
                <label htmlFor="seed-input">{T.seedLabel}</label>
                <input id="seed-input" type="text" inputMode="text" autoComplete="off" spellcheck={false} value={seed} onInput={(e) => setSeed(e.currentTarget.value)} placeholder="es. ALBA-42" maxLength={40} />
                <p className="help">
                  {T.seedHelp}
                  {modes.some((m) => m.dailySeed) && ' La Daily Challenge usa sempre il seed del giorno.'}
                </p>
              </div>
            )}
            {regular.length === 1 ? (
              <div className="quick-start">
                <button type="button" className="btn btn-primary btn-large" onClick={() => requestStart(regular[0].id, cleanSeed || undefined)}>
                  {T.play}
                </button>
                <BestLine mode={regular[0]} />
              </div>
            ) : (
              <div className="mode-grid">
                {regular.map((m) => (
                  <article className="card mode-card" key={m.id}>
                    <h3>
                      {m.name} {m.experimental && <span className="badge">{T.experimental}</span>}
                    </h3>
                    <p className="small">{m.description}</p>
                    <BestLine mode={m} />
                    <button type="button" className="btn btn-primary" onClick={() => requestStart(m.id, m.dailySeed ? undefined : cleanSeed || undefined)}>
                      {T.play}
                    </button>
                  </article>
                ))}
              </div>
            )}
            {daily && <DailyCard mode={daily} onPlay={() => requestStart(daily.id)} />}
            {FEATURES.arena && (
              <section className="card daily-card" aria-labelledby="arena-title">
                <div className="daily-head">
                  <h3 id="arena-title">Arena 3D</h3>
                  <span className="badge">{T.experimental}</span>
                </div>
                <p className="small daily-status">Prototipo: guida {finished ? 'la squadra della tua ultima partita' : 'cinque eroi'} in otto missioni: scappa dalla lava, scorta uno scuolabus, conquista il luna park e altre cinque.</p>
                <button type="button" className="btn" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'arena' })}>
                  Entra nell'arena
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'lab' })}>
                  Graphics Lab
                </button>
              </section>
            )}
          </section>
        </div>
      </div>

      <nav className="home-menu" aria-label="Altre pagine">
        <MenuButton label={T.historyShort} icon={<IconHistory />} onClick={() => setPanel('history')} opensDialog />
        <MenuButton label={T.progress} icon={<IconProgress />} onClick={() => dispatch({ type: 'NAVIGATE', screen: 'progress' })} />
        <MenuButton label={T.rules} icon={<IconRules />} onClick={() => dispatch({ type: 'NAVIGATE', screen: 'rules' })} />
        {FEATURES.catalog && <MenuButton label={T.catalog} icon={<IconCatalog />} onClick={() => dispatch({ type: 'NAVIGATE', screen: 'catalog' })} />}
        <MenuButton label={T.settings} icon={<IconSettings />} onClick={() => setPanel('settings')} opensDialog />
        {upcomingTotal > 0 && <MenuButton label={T.comingSoon} icon={<IconUpcoming />} count={upcomingTotal} onClick={() => setPanel('upcoming')} opensDialog />}
      </nav>

      {pendingStart && current && (
        <Modal title={T.newGameConfirm} onClose={() => setPendingStart(null)}>
          <p>
            La partita in corso ({runInfoParts(current.modeId, current.seed, `${current.picks.length}/${data.ruleset.draft.rounds} eroi scelti`)}) verrà abbandonata.
            {dailyMode(current.modeId) && ` È un tentativo della ${modeName(current.modeId)}: anche abbandonandola resta usato.`}
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPendingStart(null);
                dispatch({ type: 'RESUME_RUN', run: current });
              }}
            >
              {T.resumeCurrent}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setPendingStart(null);
                startRun(pendingStart.modeId, pendingStart.seed);
              }}
            >
              {T.startAnyway}
            </button>
          </div>
        </Modal>
      )}
      {panel === 'history' && (
        <Modal title={T.history} onClose={close}>
          <HistoryList />
          {daily && <DailyHistory mode={daily} />}
        </Modal>
      )}
      {panel === 'settings' && (
        <Modal title={T.settings} onClose={close}>
          <Settings />
        </Modal>
      )}
      {panel === 'upcoming' && (
        <Modal title={`${T.comingSoon} (${upcomingTotal})`} onClose={close}>
          <RoadmapGroup title="Già pronte, arrivano presto" entries={upcoming.ready} />
          <RoadmapGroup title="Nuove modalità" entries={upcoming.modes} />
          <RoadmapGroup title="Idee in cantiere" entries={upcoming.ideas} />
        </Modal>
      )}
    </main>
  );
}

function MenuButton({ label, icon, count, onClick, opensDialog }: { label: string; icon: ComponentChildren; count?: number; onClick: () => void; opensDialog?: boolean }) {
  return (
    <button type="button" className="menu-btn" onClick={onClick} aria-haspopup={opensDialog ? 'dialog' : undefined}>
      {icon}
      <span className="menu-label">
        {label}
        {count !== undefined && <span className="sr-only"> ({count})</span>}
      </span>
      {count !== undefined && (
        <span className="menu-count" aria-hidden="true">
          {count}
        </span>
      )}
    </button>
  );
}

function HistoryList() {
  const { data, save } = useGame();
  if (save.history.length === 0) return <p className="muted">{T.noHistory}</p>;
  return (
    <ul className="history-list">
      {save.history.slice(0, 10).map((h) => (
        <li key={h.runId}>
          <span className="history-record">
            {h.wins}-{h.losses}
          </span>
          <span className="badge">{h.rating}</span>
          <span className="small">
            {runInfoParts(h.modeId, h.seed, new Date(h.dateIso).toLocaleDateString('it-IT'))}
            <br />
            <span className="muted">{h.roster.map((r) => safeHeroName(data, r.heroId)).join(', ')}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Daily Challenge in home: risultato migliore di oggi, tentativi usati, record e pulsante per giocare o riprendere. */
function DailyCard({ mode, onPlay }: { mode: GameModeDefinition; onPlay: () => void }) {
  const { data, state, dispatch, save } = useGame();
  const now = new Date();
  const day = utcDay(now.toISOString());
  const today = dailyDay(save, day);
  const used = today.runIds.length;
  const max = mode.dailyAttempts;
  const left = dailyAttemptsLeft(save, day, max);
  const run = state.run;
  const inProgress = run && run.modeId === mode.id && run.phase !== 'simulated' && dailyDayOfSeed(run.seed) === day ? run : null;
  const record = save.bests[bestKey(mode.id, data.ruleset.version)];
  const streak = streakNow(save.streak, day);
  return (
    <section className="card daily-card" aria-labelledby="daily-title">
      <div className="daily-head">
        <h3 id="daily-title">{mode.name}</h3>
        <span className="daily-date">{dayLabel(day)}</span>
      </div>
      <p className="small daily-status">
        {today.best ? (
          <>
            Oggi{' '}
            <strong>
              {today.best.wins}-{today.best.losses}
            </strong>
          </>
        ) : (
          'Oggi non ancora giocata'
        )}
        {' · '}
        {max === undefined ? `partite ${used}` : `tentativi ${used}/${max}`}
        {record && ` · record ${record.wins}-${100 - record.wins}`}
      </p>
      {streak.days > 0 && (
        <p className="small daily-streak">
          Serie: <strong>{streak.days === 1 ? '1 giorno' : `${streak.days} giorni`} di fila</strong>
          {!streak.playedToday && ' · gioca oggi per allungarla'}
        </p>
      )}
      {inProgress ? (
        <button type="button" className="btn" onClick={() => dispatch({ type: 'RESUME_RUN', run: inProgress })}>
          {T.resumeAttempt}
          {max !== undefined && ` ${dailyAttemptNumber(save, day, inProgress.runId) ?? used}/${max}`}
        </button>
      ) : left > 0 ? (
        <button type="button" className="btn" onClick={onPlay}>
          {T.playDaily}
          {max !== undefined && ` (${used + 1}/${max})`}
        </button>
      ) : (
        <p className="small muted daily-over">
          {T.attemptsOver}: nuova sfida domani alle {nextDailyTime(now)}.
        </p>
      )}
    </section>
  );
}

/** Ora locale in cui inizia la prossima Daily (mezzanotte UTC), es. «01:00» in Italia d'inverno. */
function nextDailyTime(now: Date): string {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return next.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

/** Storico della Daily: il miglior risultato di ogni giorno giocato (record per giorno). */
function DailyHistory({ mode }: { mode: GameModeDefinition }) {
  const { save } = useGame();
  const days = Object.keys(save.daily).sort().reverse().slice(0, 10);
  if (days.length === 0) return null;
  return (
    <section className="daily-history" aria-labelledby="daily-history-title">
      <h3 id="daily-history-title">
        {mode.name}: {T.dailyByDay}
      </h3>
      <ul className="history-list">
        {days.map((day) => {
          const d = save.daily[day];
          const n = d.runIds.length;
          return (
            <li key={day}>
              <span className="history-record">{d.best ? `${d.best.wins}-${d.best.losses}` : '—'}</span>
              <span className="small">
                {dayLabel(day)}
                <br />
                <span className="muted">{n === 1 ? '1 tentativo' : `${n} tentativi`}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Settings() {
  const { data, save, resetAll, reducedMotion, setReducedMotion } = useGame();
  const [confirmReset, setConfirmReset] = useState(false);
  const [graphics, setGraphics] = useState(() => loadGraphics(browserStorage()));
  const [options, setOptions] = useState(() => loadOptions(browserStorage()));
  return (
    <div className="settings">
      <div className="field">
        <label htmlFor="motion-select">{T.reducedMotion}</label>
        <select id="motion-select" value={save.prefs.reducedMotion} onChange={(e) => setReducedMotion(e.currentTarget.value as 'system' | 'on' | 'off')}>
          <option value="system">Come il sistema ({reducedMotion ? 'attive' : 'disattive'})</option>
          <option value="on">Sempre ridotte</option>
          <option value="off">Animazioni complete</option>
        </select>
      </div>
      {FEATURES.arena && (
        <GraphicsPanel
          graphics={graphics}
          options={options}
          onGraphics={(g) => {
            saveGraphics(browserStorage(), g);
            setGraphics(g);
          }}
          onOptions={(o) => {
            saveOptions(browserStorage(), o);
            setOptions(o);
          }}
        />
      )}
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
      {FEATURES.versionInfo && (
        <p className="small muted settings-version">
          Dati {data.dataVersion} · regole {data.ruleset.version} · {data.heroes.length} varianti, {data.powers.length} poteri, {data.missions.length} missioni.
        </p>
      )}
    </div>
  );
}

function BestLine({ mode }: { mode: GameModeDefinition }) {
  const { data, save } = useGame();
  const key = bestKey(mode.id, data.ruleset.version);
  const best = save.bests[key];
  if (!best) return null;
  return (
    <p className="small muted">
      {T.best}: {best.wins}-{100 - best.wins} · partite {save.totals[key]?.games ?? 0}
    </p>
  );
}

/** Gruppo della finestra «In arrivo»: si aggiorna da solo quando cambia `PLAYER_FEATURES` o il registro delle modalità (vedi `features.ts`). */
function RoadmapGroup({ title, entries }: { title: string; entries: RoadmapEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <section className="roadmap-group">
      <h3>{title}</h3>
      <ul>
        {entries.map((e) => (
          <li key={e.id}>
            <b>{e.name}</b> — {e.description}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Icone della barra in basso: tratti semplici nel colore del testo, solo decorative. */
function Icon({ children }: { children: ComponentChildren }) {
  return (
    <svg className="menu-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

function IconHistory() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </Icon>
  );
}

function IconProgress() {
  return (
    <Icon>
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
    </Icon>
  );
}

function IconRules() {
  return (
    <Icon>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h3.5" />
    </Icon>
  );
}

function IconCatalog() {
  return (
    <Icon>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </Icon>
  );
}

function IconSettings() {
  return (
    <Icon>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </Icon>
  );
}

function IconUpcoming() {
  return (
    <Icon>
      <path d="M12 3l2 6.5L20.5 12 14 14l-2 7-2-7-6.5-2L10 9.5z" />
    </Icon>
  );
}

function safeHeroName(data: Parameters<typeof getHero>[0], id: string): string {
  try {
    return getHero(data, id).name;
  } catch {
    return id;
  }
}
