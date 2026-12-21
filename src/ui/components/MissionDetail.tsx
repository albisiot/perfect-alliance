import { getHero } from '../../domain/catalog';
import type { MissionResult } from '../../domain/types';
import { useGame } from '../context';
import { name, pct, roleName, signed, tagLabel } from '../format';
import { MISSION_TYPE_ICONS, T } from '../strings';
import { Modal } from './Modal';

/** Dettaglio riconciliato di una missione: contributi → Core → modificatori → TeamScore → probabilità → roll. */
export function MissionDetail({ result, onClose }: { result: MissionResult; onClose: () => void }) {
  const { data } = useGame();
  const mission = data.missionsById.get(result.missionId)!;
  const b = result.breakdown;
  const ordered = b.contributions.slice().sort((x, y) => y.value - x.value);
  return (
    <Modal
      onClose={onClose}
      wide
      title={
        <span>
          {MISSION_TYPE_ICONS[mission.type]} {mission.title}
        </span>
      }
    >
      <p className="muted">
        {name(data, 'missionTypes', mission.type)} · {T.difficulty} {mission.difficulty}
        {mission.tags.length > 0 && <> · {mission.tags.map((t) => data.taxonomy.missionTags[t] ?? t).join(', ')}</>}
      </p>
      {mission.description && <p className="small">{mission.description}</p>}
      <p className={`outcome ${result.success ? 'is-win' : 'is-loss'}`}>
        <strong>{result.success ? T.success : T.failure}</strong> — {T.teamScore} {result.teamScore.toFixed(1)} vs {T.difficulty.toLowerCase()} {mission.difficulty} · {T.probability} {pct(result.probability, 1)} · {T.roll}{' '}
        {result.roll.toFixed(3)} {result.success ? '<' : '≥'} {result.probability.toFixed(3)}
      </p>

      <h3>{T.contributions}</h3>
      <table className="table table-compact">
        <thead>
          <tr>
            <th scope="col">Eroe · ruolo</th>
            <th scope="col" className="num">
              <abbr title="Media delle statistiche pesate dalla missione, con la specializzazione">Base</abbr>
            </th>
            <th scope="col" className="num">
              <abbr title="Moltiplicatore del ruolo">× Ruolo</abbr>
            </th>
            <th scope="col" className="num">
              <abbr title="Moltiplicatore del ruolo primario della missione">× Prim.</abbr>
            </th>
            <th scope="col" className="num">Valore</th>
            <th scope="col" className="num">Peso</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((c, i) => (
            <tr key={c.heroId ?? c.role}>
              <td>
                {c.heroId ? getHero(data, c.heroId).name : '—'}
                <span className="table-sub">{roleName(data, c.role)}</span>
              </td>
              <td className="num">{c.base.toFixed(1)}</td>
              <td className="num">{c.roleFit.toFixed(3)}</td>
              <td className="num">{c.primaryFactor.toFixed(2)}</td>
              <td className="num">{c.value.toFixed(1)}</td>
              <td className="num">{data.ruleset.coreWeights[i]?.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>{T.modifiers}</h3>
      <ul className="modifier-list">
        <li>
          <span>{T.core}</span>
          <span className="num">{b.core.toFixed(2)}</span>
        </li>
        {result.modifiers.map((m) => (
          <li key={m.id} className={m.delta < 0 ? 'is-neg' : m.delta > 0 ? 'is-pos' : ''}>
            <span>{m.label}</span>
            <span className="num">{signed(m.delta, 2)}</span>
          </li>
        ))}
        <li className="is-total">
          <span>{T.teamScore}</span>
          <span className="num">{b.total.toFixed(2)}</span>
        </li>
      </ul>
      {b.coverage.required.length > 0 && (
        <p className="small">
          {T.requiredPowers}: {b.coverage.required.map((t) => tagLabel(data, t)).join(', ')}.{' '}
          {b.coverage.best ? (
            <>
              {T.coveredBy} <b>{getHero(data, b.coverage.best.heroId).name}</b> con <b>{data.powersById.get(b.coverage.best.powerId)?.nameIt}</b> ({T.mastery.toLowerCase()} {b.coverage.best.mastery}, utilità {pct(b.coverage.best.utility)}).
            </>
          ) : (
            T.notCovered
          )}
        </p>
      )}
    </Modal>
  );
}
