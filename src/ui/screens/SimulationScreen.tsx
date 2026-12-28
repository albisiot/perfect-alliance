import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { runStory } from '../../application/story';
import { getHero } from '../../domain/catalog';
import { ROLES } from '../../domain/types';
import { BossSigil } from '../components/BossSigil';
import { HeroAvatar } from '../components/HeroAvatar';
import { FinalScene, RunScene, StopScene, stopText } from '../components/StoryScene';
import { useGame } from '../context';
import { roleName } from '../format';
import { beatsFor, duration, frameAt, nextBreak, type Frame } from '../playback';
import { T } from '../strings';

const TICK_MS = 40;

const sameFrame = (a: Frame, b: Frame) => a.shown === b.shown && a.stop === b.stop && a.revealed === b.revealed && a.done === b.done;

/**
 * La simulazione raccontata (D-100). Il risultato è già calcolato: qui si rivela soltanto. Le missioni normali
 * scorrono veloci, ci si ferma su pochi momenti decisivi e i superboss arrivano uno alla volta. Un tocco o Invio va
 * alla tappa dopo; «Salta animazione» arriva in fondo. Con le animazioni ridotte niente si muove da solo.
 */
export function SimulationScreen() {
  const { data, state, dispatch, reducedMotion } = useGame();
  const result = state.result!;
  const { missions } = result;
  const total = missions.length;
  const { stops, marginals } = useMemo(() => runStory(result, data), [result, data]);
  const beats = useMemo(() => beatsFor(stops, missions), [stops, missions]);

  const clock = useRef<number | null>(null);
  clock.current ??= reducedMotion ? nextBreak(beats, 0, true) : 0;
  const [frame, setFrame] = useState(() => frameAt(beats, clock.current!));
  const goTo = useCallback(
    (time: number) => {
      clock.current = time;
      const next = frameAt(beats, time);
      setFrame((prev) => (sameFrame(prev, next) ? prev : next));
    },
    [beats],
  );
  const { shown, stop, revealed, done } = frame;

  useEffect(() => {
    if (done || reducedMotion) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      // Se la pagina finisce in secondo piano il racconto aspetta, invece di correre avanti da solo.
      goTo(clock.current! + Math.min(now - last, 5 * TICK_MS));
      last = now;
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [done, reducedMotion, goTo]);

  const advance = useCallback(() => goTo(nextBreak(beats, clock.current!, reducedMotion)), [beats, goTo, reducedMotion]);
  const onButton = (target: EventTarget | null) => target instanceof Element && target.closest('button, a') !== null;
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'Enter' && e.key !== ' ') || onButton(e.target)) return;
      e.preventDefault();
      advance();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, advance]);

  // A fine simulazione il pulsante dei risultati prende il fuoco (Invio per proseguire).
  const resultsButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (done) resultsButton.current?.focus({ preventScroll: true });
  }, [done]);

  const wins = missions.slice(0, shown).filter((m) => m.success).length;
  const bosses = missions.flatMap((m, i) => (m.type === 'superboss' ? [i] : []));
  // Missioni in più dovute a ogni eroe fin qui; alla fine sono il contributo marginale dei risultati.
  const worth = (heroId: string, upTo = total) => marginals[heroId].slice(0, upTo).reduce((s, v) => s + v, 0);
  const most = Math.max(1, ...result.roster.map((s) => worth(s.heroId)));
  const spotlight = stop && (stop.kind !== 'boss' || revealed) ? stop.heroIds : null;
  const outcomeOf = (i: number) => (i < shown ? (missions[i].success ? ' is-win' : ' is-loss') : '');
  const title = (i: number) => data.missionsById.get(missions[i].missionId)!.title;
  const spoken = (i: number) => (i < shown ? `${title(i)}: ${missions[i].success ? T.success : T.failure}` : '');

  let announcement = '';
  if (done) announcement = `Simulazione completata: ${wins} vinte, ${total - wins} perse. ${T.mvp}: ${getHero(data, result.analysis.mvpId).name}.`;
  else if (stop && revealed) announcement = `${spoken(stop.index)}. ${stopText(stop, missions[stop.index])}`;

  return (
    <main className={`screen simulation${done ? '' : ' is-playing'}`} id="main" onClick={done ? undefined : (e) => !onButton(e.target) && advance()}>
      <header className="screen-header">
        <h1>{done ? 'Simulazione completata' : T.simulating}</h1>
      </header>
      <p className="sim-counter">
        <span className="is-win">{wins}</span> – <span className="is-loss">{shown - wins}</span>
        <span className="muted small">
          {' '}
          ({shown}/{total})
        </span>
      </p>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <ol className="sim-team" aria-label={T.worthLabel}>
        {ROLES.flatMap((role) => {
          const slot = result.roster.find((s) => s.role === role);
          if (!slot) return [];
          const hero = getHero(data, slot.heroId);
          const value = worth(hero.id, shown);
          const look = done ? (hero.id === result.analysis.mvpId ? ' is-lit' : '') : spotlight ? (spotlight.includes(hero.id) ? ' is-lit' : ' is-dim') : '';
          return (
            <li key={role} className={`sim-hero${look}`}>
              <HeroAvatar hero={hero} size="tile" />
              <span className="sim-hero-name">{hero.name}</span>
              <span className="sr-only">{roleName(data, role)}</span>
              <span className="bar" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${Math.max(0, value / most) * 100}%` }} />
              </span>
              <b className="sim-hero-worth">{`${value < -0.5 ? '−' : '+'}${Math.abs(Math.round(value))}`}</b>
            </li>
          );
        })}
      </ol>
      <p className="sim-team-caption">{T.worthLabel}</p>

      <div className="sim-scene">
        {done ? (
          <FinalScene result={result} moments={stops.filter((s) => s.kind !== 'boss')} />
        ) : stop ? (
          <StopScene key={stop.index} stop={stop} result={result} revealed={revealed} tease={frame.tease} bossNumber={bosses.indexOf(stop.index) + 1} bossCount={bosses.length} />
        ) : (
          <RunScene result={result} shown={shown} />
        )}
      </div>

      <ol className="mission-grid" aria-label="Esiti delle missioni in ordine di difficoltà">
        {missions.map((m, i) => {
          const boss = m.type === 'superboss';
          return (
            <li
              key={m.missionId}
              className={`mission-cell${boss ? ' is-boss' : ''}${outcomeOf(i)}${stop?.index === i ? ' is-current' : ''}${m.breakdown.special.heroId ? ' has-special' : ''}`}
              title={spoken(i) || title(i)}
            >
              {boss && <BossSigil missionId={m.missionId} />}
              <span className="sr-only">{spoken(i)}</span>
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
          <span className="sim-key has-special" />
          {T.specialUsed}
        </li>
      </ul>

      <div className="actions sticky-actions sim-actions">
        {done ? (
          <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'SHOW_RESULTS' })} ref={resultsButton}>
            {T.seeResults}
          </button>
        ) : (
          <>
            {reducedMotion ? (
              <button type="button" className="btn" onClick={advance}>
                {T.next}
              </button>
            ) : (
              <span className="sim-hint" aria-hidden="true">
                {T.tapNext}
              </span>
            )}
            <button type="button" className="btn" onClick={() => goTo(duration(beats))}>
              {T.skip}
            </button>
          </>
        )}
      </div>
    </main>
  );
}
