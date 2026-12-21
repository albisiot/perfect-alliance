import { useMemo, useState } from 'preact/hooks';
import { ACHIEVEMENTS, albumPages, progressFacts, streakNow } from '../../application/progress';
import { utcDay } from '../../domain/modes';
import { HeroAvatar } from '../components/HeroAvatar';
import { HeroDetail } from '../components/HeroDetail';
import { useGame } from '../context';
import { T } from '../strings';

type Tab = 'achievements' | 'album';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('it-IT');
const days = (n: number) => (n === 1 ? '1 giorno' : `${n} giorni`);

/**
 * Progressi (D-078): serie della Daily, obiettivi e album degli eroi schierati. Si apre dalla barra della home.
 */
export function ProgressScreen() {
  const { data, save, state, dispatch } = useGame();
  const finished = state.run && state.run.phase === 'simulated' ? state.run : null;
  const [tab, setTab] = useState<Tab>('achievements');
  const facts = progressFacts(save, data);
  const unlocked = ACHIEVEMENTS.filter((a) => save.achievements[a.id]).length;
  const streak = streakNow(save.streak, utcDay(new Date().toISOString()));
  return (
    <main className="screen progress" id="main">
      <header className="screen-header">
        <h1>{T.progress}</h1>
        <div className="header-actions">
          {finished && (
            <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'RESUME_RUN', run: finished })}>
              {T.results}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
            {T.home}
          </button>
        </div>
      </header>

      <dl className="kpi-grid progress-summary">
        <div className="kpi">
          <dt>{T.achievements}</dt>
          <dd>
            {unlocked}/{ACHIEVEMENTS.length}
          </dd>
        </div>
        <div className="kpi">
          <dt>{T.album}</dt>
          <dd>
            {facts.albumCount}/{facts.albumTotal}
          </dd>
        </div>
        <div className="kpi">
          <dt>{T.streak}</dt>
          <dd>
            {days(streak.days)}
            {save.streak.best > 0 && <span className="small muted kpi-note">record {days(save.streak.best)}</span>}
          </dd>
        </div>
      </dl>
      {streak.days > 0 && !streak.playedToday && <p className="small streak-hint">Gioca la Daily Challenge oggi per allungare la serie.</p>}

      <div className="tabs" role="tablist" aria-label="Sezioni dei progressi">
        {(
          [
            ['achievements', T.achievements],
            ['album', T.album],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} className={`tab${tab === id ? ' is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'achievements' ? <AchievementsPanel /> : <AlbumPanel />}
      </div>
    </main>
  );
}

function AchievementsPanel() {
  const { data, save } = useGame();
  const facts = progressFacts(save, data);
  return (
    <ul className="achievement-list">
      {ACHIEVEMENTS.map((a) => {
        const u = save.achievements[a.id];
        const goal = a.goal?.(facts);
        return (
          <li key={a.id} className={`achievement${u ? ' is-unlocked' : ''}`}>
            <span className="achievement-icon" aria-hidden="true">
              {u ? '★' : '☆'}
            </span>
            <span className="achievement-text">
              <span className="achievement-name">{a.name}</span>
              <span className="small muted">{a.description}</span>
              {u ? (
                <span className="small achievement-date">Sbloccato il {shortDate(u.dateIso)}</span>
              ) : (
                <span className="sr-only">{T.locked}</span>
              )}
              {!u && goal && goal.target > 1 && (
                <span className="achievement-progress">
                  <progress max={goal.target} value={Math.min(goal.value, goal.target)} aria-label={`${a.name}: ${goal.value} su ${goal.target}`} />
                  <span className="small muted num">
                    {Math.min(goal.value, goal.target)}/{goal.target}
                  </span>
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function AlbumPanel() {
  const { data, save } = useGame();
  const pages = useMemo(() => albumPages(save.album, data), [save.album, data]);
  const [onlyUsed, setOnlyUsed] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const used = pages.filter((p) => p.used).length;
  const shown = pages.map((p, i) => ({ ...p, number: i + 1 })).filter((p) => !onlyUsed || p.used);
  return (
    <>
      <div className="section-head">
        <p className="small album-count">
          Hai schierato <strong>{used}</strong> eroi su {pages.length}. Ognuno entra nell’album quando conclude una partita nella tua squadra.
        </p>
        <label className="toggle">
          <input type="checkbox" checked={onlyUsed} onChange={(e) => setOnlyUsed(e.currentTarget.checked)} /> Solo schierati ({used})
        </label>
      </div>
      <ul className="album-grid">
        {shown.map((p) => (
          <li key={p.hero.characterId} className={`album-slot${p.used ? ' is-used' : ' is-empty'}`}>
            {p.used ? (
              <button
                type="button"
                className="album-btn"
                onClick={() => setDetail(p.hero.id)}
                aria-label={`${p.number}. ${p.hero.name}: ${p.runs === 1 ? '1 partita' : `${p.runs} partite`}, al massimo ${p.bestWins} missioni vinte`}
              >
                <span className="album-number" aria-hidden="true">
                  {p.number}
                </span>
                <HeroAvatar hero={p.hero} size="tile" />
                <span className="album-name">{p.hero.name}</span>
                <span className="small muted" aria-hidden="true">
                  {p.runs}× · max {p.bestWins}
                </span>
              </button>
            ) : (
              <div className="album-empty">
                <span className="album-number">{p.number}</span>
                <span className="album-unknown" aria-hidden="true">
                  ?
                </span>
                <span className="sr-only">
                  {p.number}: {T.albumMissing}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {detail && <HeroDetail heroId={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
