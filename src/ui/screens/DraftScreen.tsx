import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { categoryPreview, teamSynergies } from '../../application/selectors';
import { getHero } from '../../domain/catalog';
import { canReroll, explainRoles, getValidRoles, type RoleExplanation } from '../../domain/draft';
import { getMode } from '../../domain/modes';
import { offerKey } from '../../domain/offers';
import type { Role, RosterSlot } from '../../domain/types';
import { ConditionRoll, wasRevealed } from '../components/ConditionRoll';
import { HeroCard } from '../components/HeroCard';
import { HeroDetail } from '../components/HeroDetail';
import { RosterBar } from '../components/RosterBar';
import { RunInfo } from '../components/RunInfo';
import { useGame } from '../context';
import { name, roleName, signed } from '../format';
import { MISSION_TYPE_ICONS, ROLE_HINTS, ROLE_STATUS_TEXT, T } from '../strings';

export function DraftScreen() {
  const { data, state, dispatch, reducedMotion } = useGame();
  const run = state.run!;
  const offer = run.currentOffer;
  const mode = getMode(run.modeId);
  const hide = !!mode.hideStatsDuringDraft;
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirmReroll, setConfirmReroll] = useState(false);
  const rerollAvailable = canReroll(run, data);

  const previewRoster: RosterSlot[] = useMemo(
    () => (state.selectedHeroId && state.selectedRole ? [...run.picks, { heroId: state.selectedHeroId, role: state.selectedRole }] : run.picks),
    [run.picks, state.selectedHeroId, state.selectedRole],
  );
  const preview = useMemo(() => (hide ? [] : categoryPreview(previewRoster, data)), [hide, previewRoster, data]);
  const synergies = useMemo(() => teamSynergies(previewRoster, data), [previewRoster, data]);

  // Prima si estraggono le condizioni (animazione), poi compaiono le carte. Con le animazioni ridotte tutto subito.
  const revealKey = offer ? `${run.runId}:${offer.round}:${offer.rerollIndex}:${offerKey(offer)}` : '';
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const revealed = reducedMotion || doneKey === revealKey || wasRevealed(revealKey);

  if (!offer) return null;
  const selected = state.selectedHeroId;
  const explanations = selected ? explainRoles(run, selected, data) : [];

  return (
    <main className="screen draft" id="main">
      <header className="screen-header">
        <div>
          <h1>
            {T.round} {offer.round}/{data.ruleset.draft.rounds}
          </h1>
          <RunInfo modeId={run.modeId} seed={run.seed} />
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
          {T.home}
        </button>
      </header>

      <RosterBar picks={run.picks} onDetails={setDetailId} />

      <section className="offer" aria-labelledby="offer-title" key={revealKey}>
        <h2 id="offer-title" className="sr-only">
          {T.conditions}
        </h2>
        <ConditionRoll revealKey={revealKey} conditions={offer.conditions} animate={!revealed} onDone={() => setDoneKey(revealKey)}>
          {offer.strategyId === 'randomPack' && <span className="badge">{T.experimental}</span>}
        </ConditionRoll>
        {!revealed && (
          <p className="sr-only" role="status">
            {T.rollingConditions}
          </p>
        )}
        {revealed && (
          <>
            {offer.fallback && <p className="notice small">{T.fallbackOffer}</p>}

            <h2 className="section-title">{T.chooseHero}</h2>
            <div className="candidate-grid appear">
              {offer.candidates.map((id, i) => (
                <Fragment key={id}>
                  <HeroCard
                    style={{ '--i': i } as CSSProperties}
                    hero={getHero(data, id)}
                    selected={selected === id}
                    onSelect={() => dispatch({ type: 'SELECT_CANDIDATE', heroId: selected === id ? null : id })}
                    onDetails={() => setDetailId(id)}
                    hideStats={hide}
                    validRoles={getValidRoles(run, id, data)}
                  />
                  {selected === id && (
                    <RolePanel
                      heroName={getHero(data, id).name}
                      explanations={explanations}
                      selectedRole={state.selectedRole}
                      hide={hide}
                      smooth={!reducedMotion}
                      onRole={(role) => dispatch({ type: 'SELECT_ROLE', role })}
                      onConfirm={() => dispatch({ type: 'CONFIRM_PICK' })}
                      onCancel={() => dispatch({ type: 'SELECT_CANDIDATE', heroId: null })}
                    />
                  )}
                </Fragment>
              ))}
            </div>

            <div className="reroll">
              {!confirmReroll ? (
                <button type="button" className="btn btn-ghost" disabled={!rerollAvailable} onClick={() => setConfirmReroll(true)}>
                  {rerollAvailable ? T.reroll : run.rerollsUsed >= data.ruleset.draft.maxRerolls ? T.rerollUsed : T.rerollNone}
                </button>
              ) : (
                <span className="confirm-inline">
                  Cambiare le condizioni di questo round? Puoi farlo una sola volta.
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => {
                      dispatch({ type: 'REROLL' });
                      setConfirmReroll(false);
                    }}
                  >
                    Sì
                  </button>
                  <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmReroll(false)}>
                    No
                  </button>
                </span>
              )}
            </div>
          </>
        )}
      </section>

      <aside className="preview card" aria-labelledby="preview-title">
        <h2 id="preview-title">{T.preview}</h2>
        {hide ? (
          <p className="muted small">In Hero IQ l'anteprima numerica resta nascosta fino al risultato.</p>
        ) : previewRoster.length === 0 ? (
          <p className="muted small">Scegli il primo eroe per vedere l'anteprima.</p>
        ) : (
          <>
            <p className="help">{T.previewHelp}</p>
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
                  <span className="small muted" title="Missioni con poteri utili coperte">
                    {c.missionsWithRequirements ? `${c.coveredMissions}/${c.missionsWithRequirements}` : '—'}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3>{T.synergies}</h3>
        {hide ? (
          <p className="muted small">{T.hiddenSynergies}</p>
        ) : synergies.length === 0 ? (
          <p className="muted small">{T.noSynergies}</p>
        ) : (
          <ul className="modifier-list">
            {synergies.map((m) => (
              <li key={m.id} className={m.delta < 0 ? 'is-neg' : 'is-pos'}>
                <span>{m.label}</span>
                <span className="num">{signed(m.delta, 0)}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {detailId && <HeroDetail heroId={detailId} onClose={() => setDetailId(null)} hideStats={hide} />}
    </main>
  );
}

/**
 * Scelta del ruolo: una riga a tutta larghezza nella griglia dei candidati, subito sotto la riga della carta
 * selezionata (grid-auto-flow: dense riempie i posti accanto con le carte successive, l'ordine visivo non cambia).
 * Niente pannelli sovrapposti agli altri candidati e niente scorrimenti interni; alla comparsa porta in vista
 * solo il necessario (block: 'nearest').
 */
function RolePanel({
  heroName,
  explanations,
  selectedRole,
  hide,
  smooth,
  onRole,
  onConfirm,
  onCancel,
}: {
  heroName: string;
  explanations: RoleExplanation[];
  selectedRole: Role | null;
  hide: boolean;
  smooth: boolean;
  onRole: (role: Role) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { data } = useGame();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  }, [smooth]);
  return (
    <section className="role-panel" ref={ref} aria-labelledby="role-title">
      <p className="role-panel-title" id="role-title">
        {T.chooseRole} per {heroName}
      </p>
      <div className="role-options" role="radiogroup" aria-labelledby="role-title">
        {explanations.map((e) => {
          const ok = e.status === 'ok';
          const checked = selectedRole === e.role;
          return (
            <button
              type="button"
              role="radio"
              aria-checked={checked}
              key={e.role}
              className={`role-option${checked ? ' is-checked' : ''}${ok ? '' : ' is-disabled'}`}
              disabled={!ok}
              title={ROLE_HINTS[e.role]}
              onClick={() => onRole(e.role)}
            >
              <span className="role-name">{roleName(data, e.role)}</span>
              <span className="role-status small">
                {ok ? (hide ? ROLE_STATUS_TEXT.ok : `Affinità ${e.affinity}`) : ROLE_STATUS_TEXT[e.status]}
                {!ok && e.status === 'affinity' && !hide ? ` (${e.affinity})` : ''}
              </span>
            </button>
          );
        })}
      </div>
      <div className="role-panel-actions">
        <button type="button" className="btn btn-primary" disabled={!selectedRole} onClick={onConfirm}>
          {T.confirmPick}
          {selectedRole && ` · ${roleName(data, selectedRole)}`}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          {T.cancel}
        </button>
      </div>
    </section>
  );
}
