import { useState } from 'preact/hooks';
import { dailyAttemptNumber, dailyAttemptsLeft, dailyDay } from '../../application/persistence';
import { achievementsOfRun, albumPages, newInAlbum } from '../../application/progress';
import { dayLabel, shareText, specialReports } from '../../application/selectors';
import { getHero } from '../../domain/catalog';
import { dailyDayOfSeed, dailyMode, utcDay } from '../../domain/modes';
import type { MissionResult } from '../../domain/types';
import { FieldReport } from '../components/FieldReport';
import { HeroAvatar } from '../components/HeroAvatar';
import { HeroDetail } from '../components/HeroDetail';
import { MissionDetail } from '../components/MissionDetail';
import { Rematches } from '../components/Rematches';
import { RunInfo } from '../components/RunInfo';
import { ShareImage } from '../components/ShareImage';
import { TeamShowcase } from '../components/TeamShowcase';
import { useGame } from '../context';
import { DEFAULT_MODE_ID, FEATURES, isModeVisible } from '../features';
import { name, pct, roleName, roleNames, signed, tinyProbability } from '../format';
import { shareAddress, shareCard } from '../share-image';
import { APP_TITLE, MISSION_TYPE_ICONS, T } from '../strings';

export function ResultsScreen() {
  const { data, state, dispatch, save, startRun, replaySeed } = useGame();
  const result = state.result!;
  const a = result.analysis;
  // Daily Challenge (D-047): giorno della sfida, tentativo, migliore del giorno e tentativi rimasti oggi.
  const daily = dailyMode(result.modeId);
  const resultDay = daily ? dailyDayOfSeed(result.seed) : null;
  const today = utcDay(new Date().toISOString());
  const attempt = resultDay ? dailyAttemptNumber(save, resultDay, result.runId) : null;
  const dayBest = resultDay ? dailyDay(save, resultDay).best : undefined;
  const usedToday = dailyDay(save, today).runIds.length;
  const leftToday = daily ? dailyAttemptsLeft(save, today, daily.dailyAttempts) : Infinity;
  // Statistiche avanzate: aperte come sezioni normali, oppure raccolte in una sezione chiusa (features.ts).
  const advanced = FEATURES.advancedStats;
  // Con qualche sconfitta l'elenco parte da quelle: sono le missioni da capire, e la pagina resta corta.
  const [onlyFailures, setOnlyFailures] = useState(a.losses > 0);
  const [missionDetail, setMissionDetail] = useState<MissionResult | null>(null);
  const [heroDetail, setHeroDetail] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const text = shareText(result, data, roleNames(data), APP_TITLE, { seed: FEATURES.seeds, expected: advanced });
  const missions = onlyFailures ? result.missions.filter((m) => !m.success) : result.missions;
  const mvp = getHero(data, a.mvpId);
  const mvpSlot = result.roster.find((s) => s.heroId === mvp.id);
  const card = shareCard(result, data, { address: shareAddress(location), seed: FEATURES.seeds });
  // Progressi (D-078): obiettivi sbloccati e eroi entrati nell'album con questa partita, serie della Daily.
  const unlockedNow = achievementsOfRun(save, result.runId);
  const newIds = new Set(newInAlbum(save.album, data, result.runId).map((h) => h.characterId));
  const albumNew = result.roster.map((s) => getHero(data, s.heroId)).filter((h) => newIds.has(h.characterId));
  const album = albumNew.length > 0 ? albumPages(save.album, data) : [];
  const streakDays = resultDay && save.streak.lastDay === resultDay ? save.streak.current : 0;

  const specials = specialReports(result, data);

  const expectedKpis = (
    <>
      <div className="kpi">
        <dt>{T.expectedWins}</dt>
        <dd>{a.expectedWins.toFixed(1)}</dd>
      </div>
      <div className="kpi">
        <dt>{T.perfectRun}</dt>
        <dd>{tinyProbability(a.perfectRunProbability)}</dd>
      </div>
    </>
  );
  // MVP in evidenza (D-076): ritratto grande, nome, ruolo; un tocco apre la scheda.
  const mvpCard = (
    <section className="mvp" aria-label={T.mvp}>
      <button type="button" className="mvp-card" onClick={() => setHeroDetail(mvp.id)}>
        <HeroAvatar hero={mvp} size="xl" />
        <span className="mvp-text">
          <span className="mvp-label">{T.mvp}</span>
          <span className="mvp-name">{mvp.name}</span>
          <span className="small muted">
            {mvpSlot && roleName(data, mvpSlot.role)}
            {result.captainId === mvp.id && ` · ${T.captain} ★`}
          </span>
          {advanced && <span className="small muted">{signed(a.marginal[mvp.id] * 100, 1)} succ. attesi</span>}
        </span>
      </button>
    </section>
  );
  const weakestKpi = (
    <div className="kpi">
      <dt>{T.weakest}</dt>
      <dd>
        {MISSION_TYPE_ICONS[a.weakestCategory]} {name(data, 'missionTypes', a.weakestCategory)}
      </dd>
    </div>
  );
  const perfectMissionsKpi = (
    <div className="kpi">
      <dt>{T.perfectMissions}</dt>
      <dd>{a.perfectMissions}</dd>
    </div>
  );
  const contribList = (
    <ul className="contrib-list">
      {result.roster.map((s) => (
        <li key={s.heroId}>
          <span>{getHero(data, s.heroId).name}</span>
          <span className="small muted">contributo medio {a.averageContribution[s.heroId].toFixed(1)}</span>
          <span className="small num">marginale {signed(a.marginal[s.heroId] * 100, 1)}</span>
        </li>
      ))}
    </ul>
  );
  const categoryTable = (
    <table className="table">
      <thead>
        <tr>
          <th scope="col">Categoria</th>
          <th scope="col" className="num">Esito</th>
          <th scope="col" className="num">Attesi</th>
          <th scope="col" className="num">Prob. media</th>
        </tr>
      </thead>
      <tbody>
        {a.byCategory.map((c) => (
          <tr key={c.type} className={c.type === a.weakestCategory ? 'is-weak' : ''}>
            <td>
              {MISSION_TYPE_ICONS[c.type]} {name(data, 'missionTypes', c.type)}
            </td>
            <td className="num">
              {c.wins}/{c.count}
            </td>
            <td className="num">{c.expected.toFixed(1)}</td>
            <td className="num">{pct(c.avgProbability, 1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyState('ok');
    } catch {
      setCopyState('fail');
    }
  }

  return (
    <main className="screen results" id="main">
      <header className="results-header">
        <RunInfo modeId={result.modeId} seed={result.seed} />
        <h1 className="record">
          <span className="is-win">{a.wins}</span>
          <span aria-hidden="true">-</span>
          <span className="sr-only"> vittorie, </span>
          <span className="is-loss">{a.losses}</span>
          <span className="sr-only"> sconfitte</span>
        </h1>
        <p className={`rating rating-${a.rating}`} aria-label={`Rating ${a.rating}`}>
          {a.rating}
        </p>
        {a.wins === 100 && <p className="perfect-banner">Alleanza perfetta! 100-0</p>}
        {daily && resultDay && (
          <p className="daily-line small">
            Sfida del {dayLabel(resultDay)}
            {attempt !== null && ` · tentativo ${attempt}${daily.dailyAttempts ? `/${daily.dailyAttempts}` : ''}`}
            {dayBest && ` · migliore del giorno ${dayBest.wins}-${dayBest.losses}`}
            {streakDays > 1 && ` · serie di ${streakDays} giorni`}
          </p>
        )}
      </header>

      {mvpCard}

      <section aria-labelledby="team-title">
        <h2 id="team-title">{T.team}</h2>
        <TeamShowcase picks={result.roster} captainId={result.captainId} mvpId={mvp.id} onDetails={setHeroDetail} />
        {advanced && contribList}
      </section>

      {specials.length > 0 && (
        <section className="card" aria-labelledby="specials-title">
          <h2 id="specials-title">{T.specials}</h2>
          <ul className="special-report">
            {specials.map((s) => (
              <li key={s.heroId}>
                <span className="special-report-icon" aria-hidden="true">
                  {MISSION_TYPE_ICONS[s.type]}
                </span>
                <span>
                  <b>{getHero(data, s.heroId).specialName}</b>
                  <span className="table-sub">
                    {getHero(data, s.heroId).name}, {name(data, 'missionTypes', s.type)}
                  </span>
                </span>
                <span className="special-report-score">
                  <b>
                    {s.wins}/{s.used}
                  </b>
                  <span className="table-sub">{s.saved > 0 ? `${s.saved} grazie a lei` : 'nessuna in più'}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="help">Missioni vinte fra le {data.ruleset.special.missions} in cui è stata usata, e quante senza l’abilità sarebbero state perse.</p>
        </section>
      )}

      {(unlockedNow.length > 0 || albumNew.length > 0) && (
        <section className="card run-progress" aria-labelledby="run-progress-title">
          <h2 id="run-progress-title">{T.progress}</h2>
          {unlockedNow.length > 0 && (
            <>
              <h3>{T.newAchievements}</h3>
              <ul className="unlocked-list">
                {unlockedNow.map((x) => (
                  <li key={x.id}>
                    <span className="achievement-icon" aria-hidden="true">
                      ★
                    </span>
                    <span>
                      <b>{x.name}</b> <span className="small muted">{x.description}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {albumNew.length > 0 && (
            <p className="small">
              <b>
                {T.newInAlbum} (+{albumNew.length}):
              </b>{' '}
              {albumNew.map((h) => h.name).join(', ')} · album {album.filter((p) => p.used).length}/{album.length}
            </p>
          )}
          <button type="button" className="btn btn-small" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'progress' })}>
            Vedi i progressi
          </button>
        </section>
      )}

      {advanced ? (
        <dl className="kpi-grid">
          {expectedKpis}
          {weakestKpi}
          {perfectMissionsKpi}
        </dl>
      ) : (
        <dl className="kpi-grid kpi-grid-fit">{weakestKpi}</dl>
      )}

      {advanced && (
        <section aria-labelledby="cat-title">
          <h2 id="cat-title">{T.byCategory}</h2>
          {categoryTable}
        </section>
      )}

      {FEATURES.arena && <FieldReport />}
      {FEATURES.arena && <Rematches />}

      <section aria-labelledby="missions-title">
        <div className="section-head">
          <h2 id="missions-title">{T.missions}</h2>
          <label className="toggle">
            <input type="checkbox" checked={onlyFailures} onChange={(e) => setOnlyFailures(e.currentTarget.checked)} /> {T.onlyFailures} ({a.losses})
          </label>
        </div>
        <ul className="mission-list">
          {missions.map((m) => {
            const mission = data.missionsById.get(m.missionId)!;
            return (
              <li key={m.missionId}>
                <button type="button" className={`mission-row ${m.success ? 'is-win' : 'is-loss'}`} onClick={() => setMissionDetail(m)}>
                  <span className="mission-icon" aria-hidden="true">
                    {MISSION_TYPE_ICONS[m.type]}
                  </span>
                  <span className="mission-title">{mission.title}</span>
                  <span className="small muted num">D {mission.difficulty}</span>
                  <span className="small num">{m.teamScore.toFixed(1)}</span>
                  <span className="small num">{pct(m.probability)}</span>
                  <span className="mission-outcome">{m.success ? '✓' : '✗'}</span>
                  <span className="sr-only">{m.success ? T.success : T.failure}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {!advanced && (
        <details className="advanced-stats card">
          <summary>{T.advancedStats}</summary>
          <dl className="kpi-grid kpi-grid-fit">
            {expectedKpis}
            {perfectMissionsKpi}
          </dl>
          <h3>{T.contributions}</h3>
          {contribList}
          <h3>{T.byCategory}</h3>
          {categoryTable}
        </details>
      )}

      <section className="share card" aria-labelledby="share-title">
        <h2 id="share-title">{T.share}</h2>
        <ShareImage key={result.runId} card={card} text={text} />
        <pre className="share-text">{text}</pre>
        <button type="button" className="btn" onClick={copy}>
          {T.copyShare}
        </button>
        <span className="small" role="status">
          {copyState === 'ok' ? ` ${T.copied}` : copyState === 'fail' ? ` ${T.copyFailed}: seleziona il testo e copialo manualmente.` : ''}
        </span>
      </section>

      <div className="actions results-actions">
        {daily && isModeVisible(daily.id) ? (
          leftToday > 0 ? (
            <button type="button" className="btn btn-primary" onClick={() => startRun(daily.id)}>
              {resultDay === today ? T.newAttempt : T.playDaily}
              {daily.dailyAttempts !== undefined && ` (${usedToday + 1}/${daily.dailyAttempts})`}
            </button>
          ) : (
            <button type="button" className="btn btn-primary" disabled>
              {T.attemptsOver}
            </button>
          )
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => startRun(isModeVisible(result.modeId) ? result.modeId : DEFAULT_MODE_ID)}>
            {T.newDraft}
          </button>
        )}
        {FEATURES.arena && (
          <button type="button" className="btn" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'arena' })}>
            Porta la squadra nell'arena
          </button>
        )}
        {/* La Daily non si rigioca con lo stesso seed: ogni partita è uno dei tentativi del giorno. */}
        {FEATURES.seeds && !daily && (
          <button type="button" className="btn" onClick={replaySeed}>
            {T.replay}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
          {T.home}
        </button>
      </div>

      {missionDetail && <MissionDetail result={missionDetail} onClose={() => setMissionDetail(null)} />}
      {heroDetail && <HeroDetail heroId={heroDetail} onClose={() => setHeroDetail(null)} />}
    </main>
  );
}
