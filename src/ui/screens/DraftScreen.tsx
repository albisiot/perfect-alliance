import { Fragment, type CSSProperties } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { categoryPreview, heroBonds, heroSpecial } from '../../application/selectors';
import { getDerived, getHero } from '../../domain/catalog';
import { canReroll, explainRoles, getValidRoles, type RoleExplanation } from '../../domain/draft';
import { runMissions } from '../../domain/missions';
import { getMode } from '../../domain/modes';
import { offerKey } from '../../domain/offers';
import type { Role, RosterSlot } from '../../domain/types';
import { ConditionRoll, wasRevealed } from '../components/ConditionRoll';
import { HeroCard } from '../components/HeroCard';
import { HeroDetail } from '../components/HeroDetail';
import { RosterBar, type RosterChoice } from '../components/RosterBar';
import { RunInfo } from '../components/RunInfo';
import { SynergyList } from '../components/SynergyList';
import { useGame } from '../context';
import { FEATURES } from '../features';
import { name, roleName } from '../format';
import { MISSION_TYPE_ICONS, ROLE_HINTS, ROLE_STATUS_TEXT, T } from '../strings';

export function DraftScreen() {
  const { data, state, dispatch, reducedMotion } = useGame();
  const run = state.run!;
  const offer = run.currentOffer;
  const mode = getMode(run.modeId);
  const hide = !!mode.hideStatsDuringDraft;
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirmReroll, setConfirmReroll] = useState(false);
  const selected = state.selectedHeroId;

  // Calcoli che dipendono solo dalla partita: una volta per round o cambio offerta, non a ogni tocco (D-039).
  // canReroll genera un'intera offerta alternativa e da solo valeva circa l'80% del tempo di ogni selezione.
  const rerollAvailable = useMemo(() => canReroll(run, data), [run, data]);
  const validRoles = useMemo(() => new Map((run.currentOffer?.candidates ?? []).map((id) => [id, getValidRoles(run, id, data)])), [run, data]);
  const explanations = useMemo(() => (selected ? explainRoles(run, selected, data) : []), [run, selected, data]);

  const previewRoster: RosterSlot[] = useMemo(
    () => (state.selectedHeroId && state.selectedRole ? [...run.picks, { heroId: state.selectedHeroId, role: state.selectedRole }] : run.picks),
    [run.picks, state.selectedHeroId, state.selectedRole],
  );
  const preview = useMemo(() => (hide ? [] : categoryPreview(previewRoster, data, runMissions(run.seed, data))), [hide, previewRoster, run.seed, data]);
  // Compagni di duo e rivali già in squadra, per ogni carta (D-086). In Hero IQ si scoprono nel risultato.
  const bonds = useMemo(() => new Map(hide ? [] : (run.currentOffer?.candidates ?? []).map((id) => [id, heroBonds(getHero(data, id).characterId, data, run.picks)])), [hide, run, data]);

  // Dove è più forte l'abilità speciale di ogni candidato, nel migliore dei ruoli che può ancora prendere (D-087).
  const specials = useMemo(() => new Map(hide ? [] : [...validRoles].map(([id, roles]) => [id, heroSpecial(id, roles, runMissions(run.seed, data), data)])), [hide, validRoles, run.seed, data]);

  // Prima si estraggono le condizioni (animazione), poi compaiono le carte. Con le animazioni ridotte tutto subito.
  const revealKey = offer ? `${run.runId}:${offer.round}:${offer.rerollIndex}:${offerKey(offer)}` : '';
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const revealed = reducedMotion || doneKey === revealKey || wasRevealed(revealKey);

  if (!offer) return null;
  // Eroe selezionato: i ruoli che può occupare si illuminano nella squadra in alto e nel pannello sotto la carta; un tocco conferma.
  const pickRole = (role: Role) => dispatch({ type: 'PICK_ROLE', role });
  const previewRole = (role: Role) => dispatch({ type: 'SELECT_ROLE', role });
  const choice: RosterChoice | null = selected ? { heroName: getHero(data, selected).name, explanations, hide, onPick: pickRole, onPreview: previewRole } : null;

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

      <div className="draft-main">
        <RosterBar picks={run.picks} onDetails={setDetailId} choice={choice} sticky />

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
                      onDetails={FEATURES.draftCardDetails ? () => setDetailId(id) : undefined}
                      hideStats={hide}
                      validRoles={validRoles.get(id) ?? []}
                      teamBonds={bonds.get(id)}
                      special={specials.get(id)}
                    />
                    {selected === id && (
                      <RolePanel
                        heroName={getHero(data, id).name}
                        explanations={explanations}
                        duoRoles={bonds.get(id)?.duos.some((d) => d.partnerSuited) ? getDerived(data, id).duoRoles : []}
                        hide={hide}
                        smooth={!reducedMotion}
                        onPick={pickRole}
                        onPreview={previewRole}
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
      </div>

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
        <SynergyList roster={previewRoster} hide={hide} />
      </aside>

      {detailId && <HeroDetail heroId={detailId} onClose={() => setDetailId(null)} hideStats={hide} />}
    </main>
  );
}

/**
 * Pannello compatto sotto la carta selezionata (D-034): i ruoli che l'eroe può occupare, illuminati come nella
 * squadra in alto, e un tocco conferma; sotto, in una riga, perché gli altri non sono disponibili. Occupa una riga
 * intera della griglia dei candidati (grid-auto-flow: dense riempie i posti accanto con le carte successive) e alla
 * comparsa porta in vista solo il necessario (block: 'nearest').
 */
function RolePanel({
  heroName,
  explanations,
  duoRoles,
  hide,
  smooth,
  onPick,
  onPreview,
  onCancel,
}: {
  heroName: string;
  explanations: RoleExplanation[];
  /** Ruoli in cui funzionerebbe il duo con un compagno già in squadra. */
  duoRoles: Role[];
  hide: boolean;
  smooth: boolean;
  onPick: (role: Role) => void;
  onPreview: (role: Role) => void;
  onCancel: () => void;
}) {
  const { data } = useGame();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  }, [smooth]);
  const available = explanations.filter((e) => e.status === 'ok');
  // I ruoli già occupati si vedono nella squadra: qui solo gli altri motivi.
  const blocked = explanations.filter((e) => e.status !== 'ok' && e.status !== 'taken');
  return (
    <section className="role-panel" ref={ref} aria-labelledby="role-title">
      <div className="role-panel-head">
        <p className="role-panel-title" id="role-title">
          <b>{heroName}</b> · {T.pickRoleHint}
        </p>
        <button type="button" className="btn btn-small btn-ghost" onClick={onCancel}>
          {T.cancel}
        </button>
      </div>
      <div className="role-chips" role="group" aria-labelledby="role-title">
        {available.map((e) => (
          <button
            type="button"
            key={e.role}
            className="role-chip"
            title={ROLE_HINTS[e.role]}
            onClick={() => onPick(e.role)}
            onMouseEnter={() => onPreview(e.role)}
            onFocus={() => onPreview(e.role)}
          >
            {roleName(data, e.role)}
            {!hide && <span className="role-chip-affinity">{e.affinity}</span>}
            {duoRoles.includes(e.role) && <span className="role-chip-duo">{T.duoTag}</span>}
          </button>
        ))}
      </div>
      {blocked.length > 0 && (
        <p className="role-blocked">
          {blocked.map((e, i) => (
            <Fragment key={e.role}>
              {i > 0 && ' · '}
              {roleName(data, e.role)}: {ROLE_STATUS_TEXT[e.status].toLowerCase()}
              {e.status === 'affinity' && !hide ? ` (${e.affinity})` : ''}
            </Fragment>
          ))}
        </p>
      )}
    </section>
  );
}
