import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useGame } from '../context';

/**
 * Porta d'ingresso dell'arena 3D (D-091). Grafica 3D e modelli pesano più di tutto il resto del gioco, quindi si
 * scaricano solo quando si entra qui e chi non ci entra non scarica niente in più. `lab`: il Graphics Lab (D-109).
 */
export function ArenaHost({ lab }: { lab?: boolean }) {
  const { state, dispatch } = useGame();
  const [Screen, setScreen] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    (lab ? import('../../arena/GraphicsLab') : import('../../arena/ArenaScreen')).then(
      (m) => gone || setScreen(() => m.default),
      () => gone || setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [lab]);
  if (Screen) return <Screen />;
  return (
    <main className="screen" id="main">
      <h1>{lab ? 'Graphics Lab' : 'Arena'}</h1>
      {failed ? (
        <p className="notice notice-error" role="alert">
          Non riesco a caricare l'arena: controlla la connessione e riprova.
        </p>
      ) : (
        <p role="status">Carico l'arena…</p>
      )}
      <div className="actions">
        {/* Senza arena la partita va avanti lo stesso. */}
        {state.field && state.run?.phase === 'confirmation' && (
          <button type="button" className={failed ? 'btn btn-primary' : 'btn'} onClick={() => dispatch({ type: 'START_SIMULATION' })}>
            Passa alle 100 missioni
          </button>
        )}
        <button type="button" className="btn" onClick={() => dispatch({ type: 'NAVIGATE', screen: 'home' })}>
          Torna alla home
        </button>
      </div>
    </main>
  );
}
