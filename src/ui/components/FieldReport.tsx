import { fieldKind, fieldReport, TWISTS } from '../../application/field';
import { inSentence } from '../../application/selectors';
import { useGame } from '../context';
import { clock } from '../format';
import { T } from '../strings';
import { BossSigil } from './BossSigil';

/**
 * Nei risultati, com'è andata la missione giocata di persona dopo il draft (D-104). Chi l'ha saltata o persa può andarci
 * da qui; il risultato della partita non cambia mai.
 */
export function FieldReport() {
  const { data, state, save, dispatch } = useGame();
  const { missionId, twist, title, played } = fieldReport(state.run!, save, data);
  const boss = played && fieldKind(missionId) === 'superboss';
  return (
    <section className="card field-report" aria-labelledby="field-title">
      <h2 id="field-title">{T.fieldMission}</h2>
      <div className={`field-row${!played ? '' : played.won ? ' is-won' : ' is-lost'}`}>
        {boss && (
          <span className="rematch-sigil">
            <BossSigil missionId={missionId} />
          </span>
        )}
        <span className="rematch-text">
          <b>{played ? title : 'Una missione a sorpresa'}</b>
          {played && twist && <span className="small muted">Imprevisto: {inSentence(TWISTS[twist].name)}</span>}
          <span className="small">{!played ? 'Non ancora giocata' : played.won ? `✓ Riuscita in ${clock(played.seconds)}` : 'Non riuscita'}</span>
        </span>
        <button type="button" className={`btn btn-small${played?.won ? '' : ' btn-primary'}`} onClick={() => dispatch({ type: 'START_FIELD', missionId, twist })}>
          {!played ? 'Gioca la missione' : played.won ? 'Rigioca la missione' : 'Riprova la missione'}
        </button>
      </div>
    </section>
  );
}
