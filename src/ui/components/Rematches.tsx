import { inSentence, rematches } from '../../application/selectors';
import { useGame } from '../context';
import { clock } from '../format';
import { T } from '../strings';
import { BossSigil } from './BossSigil';

/**
 * I superboss della partita, da affrontare di persona nell'arena 3D (D-101). Il risultato non si tocca: quello che succede
 * nell'arena si legge solo qui.
 */
export function Rematches() {
  const { data, state, save, dispatch } = useGame();
  const foes = rematches(state.result!, save, data);
  const lost = foes.filter((f) => f.lost).length;
  if (foes.length === 0) return null;
  return (
    <section className="card rematches" aria-labelledby="rematches-title">
      <h2 id="rematches-title">{T.rematches}</h2>
      <p className="small">
        {lost === 0
          ? 'La squadra li ha battuti tutti. Vuoi provarci di persona?'
          : `La squadra ha perso contro ${lost === 1 ? 'un superboss' : `${lost} superboss`}: scendi nell'arena e battil${lost === 1 ? 'o' : 'i'} di persona, con i tuoi eroi.`}
      </p>
      <ul>
        {foes.map((f) => (
          <li key={f.missionId} className={f.seconds !== null ? 'is-beaten' : f.lost ? 'is-lost' : undefined}>
            <span className="rematch-sigil">
              <BossSigil missionId={f.missionId} />
            </span>
            <span className="rematch-text">
              <b>{f.title}</b>
              <span className="small">{f.seconds !== null ? `✓ Rivincita in ${clock(f.seconds)}` : f.lost ? 'Missione persa' : 'Missione vinta'}</span>
            </span>
            <button
              type="button"
              className={`btn btn-small${f.lost && f.seconds === null ? ' btn-primary' : ''}`}
              onClick={() => dispatch({ type: 'START_DUEL', missionId: f.missionId })}
              aria-label={`Affronta ${inSentence(f.title)}`}
            >
              Affronta
            </button>
          </li>
        ))}
      </ul>
      <p className="help">Il risultato della partita, i record e la Daily non cambiano.</p>
    </section>
  );
}
