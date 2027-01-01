import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { createGameReducer, initialAppState } from '../application/gameReducer';
import { browserStorage, loadSave, recordDuel, recordField, recordResult, resetSave, startDailyAttempt, withCurrentRun, writeSave, type SaveData } from '../application/persistence';
import { refreshAchievements } from '../application/progress';
import { RAW_CATALOG } from '../data';
import { buildGameData, type GameData } from '../domain/catalog';
import { DEFAULT_RULESET, ENGINE_VERSION } from '../domain/config';
import { dailyMode, dailySeedFor, getMode, utcDay } from '../domain/modes';
import { makeSeedString } from '../domain/rng';
import { loadGameData } from '../domain/validation';
import { GameContext, type GameContextValue } from './context';
import { ArenaHost } from './screens/ArenaHost';
import { CatalogScreen } from './screens/CatalogScreen';
import { ConfirmationScreen } from './screens/ConfirmationScreen';
import { DraftScreen } from './screens/DraftScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { RulesScreen } from './screens/RulesScreen';
import { SimulationScreen } from './screens/SimulationScreen';
import { FEATURES } from './features';
import { APP_TITLE, T } from './strings';

type Loaded = { data: GameData } | { error: string };

function loadCatalog(): Loaded {
  try {
    // La validazione completa vale circa 3/4 del tempo di avvio e gira già in `npm run build` (validate:data), che
    // blocca la pubblicazione se il catalogo ha errori: nella versione pubblicata si costruiscono solo gli indici.
    // In sviluppo (`npm run dev`) resta, così un errore nei dati si vede subito nella pagina (D-039).
    const data = import.meta.env.DEV ? loadGameData(RAW_CATALOG, DEFAULT_RULESET) : buildGameData(RAW_CATALOG, DEFAULT_RULESET);
    return { data };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

const LOADED = loadCatalog();

export function App() {
  if ('error' in LOADED) {
    return (
      <main className="screen" id="main">
        <h1>{APP_TITLE}</h1>
        <p className="notice notice-error" role="alert">
          Il catalogo di gioco non è valido e la partita non può iniziare.
        </p>
        <pre className="share-text">{LOADED.error}</pre>
      </main>
    );
  }
  return <Game data={LOADED.data} />;
}

/** Entropia dal browser: usata solo per generare seed e ID, mai dentro il motore. */
function randomSeed(): string {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  return makeSeedString(buf[0] * 256 + (buf[1] & 0xff));
}

function newRunId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const buf = new Uint32Array(4);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => n.toString(16).padStart(8, '0')).join('-');
}

function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [v, setV] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia(query);
    const on = () => setV(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return v;
}

function Game({ data }: { data: GameData }) {
  const storage = useMemo(() => browserStorage(), []);
  const [initial] = useState(() => {
    const loaded = loadSave(storage, { dataVersion: data.dataVersion, rulesetVersion: data.ruleset.version, engineVersion: ENGINE_VERSION });
    // Obiettivi già raggiunti dalle partite salvate (salvataggi precedenti a D-078, obiettivi nuovi).
    return { ...loaded, save: refreshAchievements(loaded.save, data, new Date().toISOString()) };
  });
  const [save, setSave] = useState<SaveData>(initial.save);
  const [notices, setNotices] = useState<string[]>(initial.notices);
  const reducer = useMemo(() => createGameReducer(data), [data]);
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ ...initialAppState, run: initial.save.currentRun }));
  const systemReduced = usePrefersReducedMotion();
  const reducedMotion = save.prefs.reducedMotion === 'on' || (save.prefs.reducedMotion === 'system' && systemReduced);

  // Sincronizza partita in corso e risultati con il salvataggio (recordResult è idempotente).
  useEffect(() => {
    setSave((prev) => {
      const run = state.run;
      // La partita conclusa resta salvata: dopo un refresh i risultati si possono rivedere (ricalcolati dal seed).
      if (run && run.phase === 'simulated' && state.result) return withCurrentRun(recordResult(prev, state.result, new Date().toISOString(), data), run);
      return prev.currentRun === run ? prev : withCurrentRun(prev, run);
    });
  }, [state.run, state.result, data]);

  useEffect(() => {
    writeSave(storage, save);
  }, [storage, save]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion);
  }, [reducedMotion]);

  // Cambio schermata o round: torna in cima e porta il focus al titolo (lettori di schermo).
  const round = state.run?.currentOffer?.round ?? 0;
  const offerRerolls = state.run?.rerollsUsed ?? 0;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const h = document.querySelector<HTMLElement>('#main h1');
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }, [state.screen, round, offerRerolls]);

  // Salvataggio più recente, per i controlli fatti al tocco (startRun non cambia tra un render e l'altro).
  const saveRef = useRef(save);
  saveRef.current = save;

  const startRun = useCallback((modeId: string, seed?: string) => {
    const mode = getMode(modeId);
    const runId = newRunId();
    if (mode.dailySeed) {
      // Daily Challenge: seed del giorno UTC e al massimo `dailyAttempts` partite al giorno (D-047).
      const now = new Date().toISOString();
      const day = utcDay(now);
      if (!startDailyAttempt(saveRef.current, day, runId, mode.dailyAttempts)) return;
      setSave((prev) => startDailyAttempt(prev, day, runId, mode.dailyAttempts) ?? prev);
      dispatch({ type: 'NEW_RUN', runId, seed: dailySeedFor(now), modeId });
      return;
    }
    dispatch({ type: 'NEW_RUN', runId, seed: seed || randomSeed(), modeId });
  }, []);

  const value: GameContextValue = {
    data,
    state,
    dispatch,
    save,
    storageAvailable: initial.available,
    reducedMotion,
    startRun,
    // La Daily non si rigioca con lo stesso seed fuori dai tentativi: si inizia un nuovo tentativo del giorno.
    replaySeed: () => (state.run && dailyMode(state.run.modeId) ? startRun(state.run.modeId) : dispatch({ type: 'REPLAY_SEED', runId: newRunId() })),
    resetAll: () => {
      setSave(resetSave(storage));
      dispatch({ type: 'ABANDON_RUN' });
      setNotices([]);
    },
    winDuel: (missionId, seconds) => {
      const runId = state.result?.runId;
      if (runId) setSave((prev) => recordDuel(prev, { runId, missionId, seconds, dateIso: new Date().toISOString() }));
    },
    endField: (missionId, won, seconds) => {
      const runId = state.run?.runId;
      if (runId) setSave((prev) => recordField(prev, { runId, missionId, twist: state.field?.twist ?? null, won, seconds, dateIso: new Date().toISOString() }));
    },
    setReducedMotion: (v) => setSave((prev) => ({ ...prev, prefs: { ...prev.prefs, reducedMotion: v } })),
  };

  let screen;
  switch (state.screen) {
    case 'draft':
      screen = <DraftScreen />;
      break;
    case 'confirmation':
      screen = <ConfirmationScreen />;
      break;
    case 'simulating':
      screen = <SimulationScreen />;
      break;
    case 'results':
      screen = <ResultsScreen />;
      break;
    case 'catalog':
      screen = <CatalogScreen />;
      break;
    case 'rules':
      screen = <RulesScreen />;
      break;
    case 'progress':
      screen = <ProgressScreen />;
      break;
    case 'arena':
      screen = <ArenaHost key="arena" />;
      break;
    case 'lab':
      screen = <ArenaHost key="lab" lab />;
      break;
    default:
      screen = <HomeScreen />;
  }

  return (
    <GameContext.Provider value={value}>
      <a className="skip-link" href="#main">
        Vai al contenuto
      </a>
      {/* Sulla home l'app occupa esattamente lo schermo e la pagina non scorre (D-038). */}
      <div className={state.screen === 'home' ? 'app app-home' : 'app'}>
        {notices.length > 0 && (
          <div className="notice" role="status">
            {notices.map((n) => (
              <p key={n}>{n}</p>
            ))}
            <button type="button" className="btn btn-small" onClick={() => setNotices([])}>
              {T.close}
            </button>
          </div>
        )}
        {state.error && (
          <div className="notice notice-error" role="alert">
            <p>{state.error}</p>
            <button type="button" className="btn btn-small" onClick={() => dispatch({ type: 'DISMISS_ERROR' })}>
              {T.close}
            </button>
          </div>
        )}
        {screen}
        <footer className="app-footer small muted">
          {APP_TITLE} · personaggi originali e fittizi
          {FEATURES.versionInfo && ` · dati ${data.dataVersion} · regole ${data.ruleset.version} · motore ${ENGINE_VERSION}`}
        </footer>
      </div>
    </GameContext.Provider>
  );
}
