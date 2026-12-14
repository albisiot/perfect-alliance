import { useMemo, useState } from 'react';
import { categoryPreview, teamSynergies } from '../../application/selectors';
import { getHero } from '../../domain/catalog';
import { canReroll, explainRoles, getValidRoles } from '../../domain/draft';
import { getMode } from '../../domain/modes';
import { offerKey } from '../../domain/offers';
import type { RosterSlot } from '../../domain/types';
import { HeroCard } from '../components/HeroCard';
import { HeroDetail } from '../components/HeroDetail';
import { RosterBar } from '../components/RosterBar';
import { useGame } from '../context';
import { conditionText, name, roleName, signed } from '../format';
import { MISSION_TYPE_ICONS, ROLE_HINTS, ROLE_STATUS_TEXT, T } from '../strings';

export function DraftScreen() {
  const { data, state, dispatch } = useGame();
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
          <p className="muted small">
            {mode.name} · seed <code>{run.seed}</code>
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
          {T.home}
        </button>
      </header>

      <RosterBar picks={run.picks} onDetails={setDetailId} />

      <section className="offer" aria-labelledby="offer-title" key={offerKey(offer)}>
        <h2 id="offer-title" className="sr-only">
          {T.conditions}
        </h2>
        <div className="conditions" aria-live="polite">
          {offer.conditions.length === 0 ? (
            <span className="condition reveal">Scelta libera</span>
          ) : (
            offer.conditions.map((c, i) => {
              const t = conditionText(data, c);
              return (
                <span className="condition reveal" style={{ animationDelay: `${i * 220}ms` }} key={`${c.dimension}:${c.value}`}>
                  <span className="condition-label">{t.label}</span>
                  <span className="condition-value">{t.value}</span>
                </span>
              );
            })
          )}
          {offer.strategyId === 'randomPack' && <span className="badge">{T.experimental}</span>}
        </div>
        {offer.fallback && <p className="notice small">{T.fallbackOffer}</p>}

        <h2 className="section-title">{T.chooseHero}</h2>
        <div className="candidate-grid">
          {offer.candidates.map((id) => (
            <HeroCard
              key={id}
              hero={getHero(data, id)}
              selected={selected === id}
              onSelect={() => dispatch({ type: 'SELECT_CANDIDATE', heroId: selected === id ? null : id })}
              onDetails={() => setDetailId(id)}
              hideStats={hide}
              validRoles={getValidRoles(run, id, data)}
            />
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
      </section>

      {selected && (
        <section className="role-picker" aria-labelledby="role-title">
          <div className="role-picker-head">
            <h2 id="role-title">
              {T.chooseRole} per {getHero(data, selected).name}
            </h2>
            <button type="button" className="icon-btn" aria-label="Annulla la selezione" onClick={() => dispatch({ type: 'SELECT_CANDIDATE', heroId: null })}>
              ×
            </button>
          </div>
          <div className="role-options" role="radiogroup" aria-labelledby="role-title">
            {explanations.map((e) => {
              const ok = e.status === 'ok';
              const checked = state.selectedRole === e.role;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  key={e.role}
                  className={`role-option${checked ? ' is-checked' : ''}${ok ? '' : ' is-disabled'}`}
                  disabled={!ok}
                  onClick={() => dispatch({ type: 'SELECT_ROLE', role: e.role })}
                >
                  <span className="role-name">{roleName(data, e.role)}</span>
                  <span className="role-hint small">{ROLE_HINTS[e.role]}</span>
                  <span className="role-status small">
                    {ok ? (hide ? ROLE_STATUS_TEXT.ok : `Affinità ${e.affinity}`) : ROLE_STATUS_TEXT[e.status]}
                    {!ok && e.status === 'affinity' && !hide ? ` (${e.affinity})` : ''}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="actions">
            <button type="button" className="btn btn-primary btn-large" disabled={!state.selectedRole} onClick={() => dispatch({ type: 'CONFIRM_PICK' })}>
              {T.confirmPick}
              {state.selectedRole && ` · ${roleName(data, state.selectedRole)}`}
            </button>
          </div>
        </section>
      )}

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
