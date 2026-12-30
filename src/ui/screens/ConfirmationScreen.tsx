import { useMemo, useRef, useState } from 'preact/hooks';
import { fieldReport } from '../../application/field';
import { categoryPreview } from '../../application/selectors';
import { getDerived, getHero } from '../../domain/catalog';
import { specialsReady } from '../../domain/draft';
import { runMissions } from '../../domain/missions';
import { getMode } from '../../domain/modes';
import { HeroAvatar } from '../components/HeroAvatar';
import { HeroDetail } from '../components/HeroDetail';
import { RunInfo } from '../components/RunInfo';
import { SpecialBoard } from '../components/SpecialBoard';
import { SynergyList } from '../components/SynergyList';
import { useGame } from '../context';
import { FEATURES } from '../features';
import { name, roleName, signed } from '../format';
import { MISSION_TYPE_ICONS, T } from '../strings';

export function ConfirmationScreen() {
  const { data, state, dispatch, save, reducedMotion } = useGame();
  const run = state.run!;
  const mode = getMode(run.modeId);
  const hide = !!mode.hideStatsDuringDraft;
  const [detailId, setDetailId] = useState<string | null>(null);
  const specials = useRef<HTMLElement>(null);
  const ready = specialsReady(run);
  // Con l'arena la squadra scende prima in campo, in una missione a sorpresa (D-104); si può passare subito alle 100.
  const field = FEATURES.arena;
  const goToField = () => {
    const { missionId, twist } = fieldReport(run, save, data);
    dispatch({ type: 'START_FIELD', missionId, twist });
  };
  const preview = useMemo(() => (hide ? [] : categoryPreview(run.picks, data, runMissions(run.seed, data))), [hide, run.picks, run.seed, data]);

  return (
    <main className="screen confirmation" id="main">
      <header className="screen-header">
        <div>
          <h1>La tua squadra</h1>
          <RunInfo modeId={run.modeId} seed={run.seed} />
        </div>
      </header>

      <section aria-labelledby="captain-title">
        <h2 id="captain-title">{T.chooseCaptain}</h2>
        <p className="help">Il capitano aggiunge un bonus (o malus) in base alla sua attitudine al comando: Intelligenza, Volontà e Combattimento.</p>
        <div className="captain-list" role="radiogroup" aria-labelledby="captain-title">
          {run.picks.map((p) => {
            const hero = getHero(data, p.heroId);
            const fit = getDerived(data, p.heroId).captainFit;
            const checked = run.captainId === p.heroId;
            return (
              <div className={`captain-option${checked ? ' is-checked' : ''}`} key={p.heroId}>
                <button type="button" role="radio" aria-checked={checked} className="captain-main" onClick={() => dispatch({ type: 'SET_CAPTAIN', heroId: p.heroId })}>
                  <HeroAvatar hero={hero} size="sm" />
                  <span className="captain-text">
                    <b>{hero.name}</b>
                    <span className="small muted">{roleName(data, p.role)}</span>
                  </span>
                  {!hide && (
                    <span className="small num" title={T.captainFit}>
                      {Math.round(fit)} ({signed((fit - data.ruleset.captain.pivot) * data.ruleset.captain.factor, 1)})
                    </span>
                  )}
                  {checked && <span className="captain-star" aria-hidden="true">★</span>}
                </button>
                <button type="button" className="link-btn" onClick={() => setDetailId(p.heroId)}>
                  {T.details}
                  <span className="sr-only"> di {hero.name}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <SpecialBoard run={run} hide={hide} sectionRef={specials} />

      <section className="card" aria-labelledby="syn-title">
        <h2 id="syn-title">{T.synergies}</h2>
        <SynergyList roster={run.picks} hide={hide} />
        <p className="help">Le combinazioni di poteri complementari e le passive si attivano solo nelle missioni pertinenti.</p>
        {!hide && (
          <ul className="preview-list">
            {preview.map((c) => (
              <li key={c.type}>
                <span className="preview-label">
                  {MISSION_TYPE_ICONS[c.type]} {name(data, 'missionTypes', c.type)}
                </span>
                <span className="bar" aria-hidden="true">
                  <span className="bar-fill" style={{ width: `${Math.min(100, c.bestContribution)}%` }} />
                </span>
                <span className="num small">{c.bestContribution.toFixed(0)}</span>
                <span className="small muted">{c.missionsWithRequirements ? `${c.coveredMissions}/${c.missionsWithRequirements}` : '—'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {field && (
        <p className="help field-intro">
          Adesso scendi in campo tu: una missione a sorpresa nell'arena, con la squadra che hai scelto. Poi arrivano le 100 missioni, che non dipendono da come va la tua.
        </p>
      )}

      <div className="actions sticky-actions">
        {ready && field && (
          <button type="button" className="btn btn-primary btn-large" disabled={!run.captainId} onClick={goToField}>
            {T.startField}
          </button>
        )}
        {ready ? (
          <button type="button" className={field ? 'btn' : 'btn btn-primary btn-large'} disabled={!run.captainId} onClick={() => dispatch({ type: 'START_SIMULATION' })}>
            {T.simulate}
          </button>
        ) : (
          // Finché manca un'abilità il pulsante porta al punto in cui assegnarla.
          <button type="button" className="btn btn-large" onClick={() => specials.current?.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' })}>
            {T.assignSpecials} ({run.picks.filter((p) => p.special).length}/{run.picks.length})
          </button>
        )}
      </div>

      {detailId && <HeroDetail heroId={detailId} onClose={() => setDetailId(null)} hideStats={hide} />}
    </main>
  );
}
