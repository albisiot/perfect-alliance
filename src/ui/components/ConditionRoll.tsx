import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DraftCondition } from '../../domain/types';
import { useGame } from '../context';
import { conditionText, dimensionValueNames } from '../format';
import { reelValue, ROLL_TIMING, rollDuration } from '../reel';

/** Round già estratti in questa sessione: tornando al draft (es. dopo la home) non si rifà l'animazione. */
const revealed = new Set<string>();
export const wasRevealed = (key: string) => revealed.has(key);

/**
 * Estrazione animata delle condizioni di un round (D-032): i valori scorrono come i rulli di una slot machine
 * e si fermano uno dopo l'altro; solo alla fine il draft mostra le carte (tempi e rullo in `reel.ts`).
 */
export function ConditionRoll({ revealKey, conditions, animate, onDone, children }: { revealKey: string; conditions: DraftCondition[]; animate: boolean; onDone: () => void; children?: ReactNode }) {
  const { data } = useGame();
  const total = rollDuration(conditions.length);
  const [clock, setClock] = useState(animate ? 0 : Infinity);
  const t = animate ? clock : Infinity;
  const done = useRef(onDone);
  done.current = onDone;

  // Il componente è montato con key = revealKey: il timer parte una volta per round (e per reroll).
  useEffect(() => {
    if (!animate) return;
    const start = performance.now();
    const id = setInterval(() => {
      const elapsed = performance.now() - start;
      if (elapsed >= total) {
        clearInterval(id);
        revealed.add(revealKey);
        setClock(Infinity);
        done.current();
      } else setClock(elapsed);
    }, ROLL_TIMING.tick);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="conditions" aria-live="polite">
      {conditions.length === 0 ? (
        <span className="condition reveal">Scelta libera</span>
      ) : (
        conditions.map((c, i) => {
          const { label, value } = conditionText(data, c);
          const pool = dimensionValueNames(data, c.dimension);
          const stop = ROLL_TIMING.firstStop + i * ROLL_TIMING.gap;
          const locked = t >= stop;
          const shown = locked ? value : reelValue(pool, value, t / stop, ROLL_TIMING.flips + i * ROLL_TIMING.extraFlipsPerCondition);
          return (
            <span className={`condition ${locked ? 'is-locked' : 'is-rolling'}`} key={`${c.dimension}:${c.value}`}>
              <span className="condition-label">{label}</span>
              <span className="condition-value" aria-hidden="true">
                {/* Tutti i valori possibili, invisibili e sovrapposti: la casella ha la larghezza del più lungo e non cambia mentre i valori scorrono. */}
                {pool.map((n) => (
                  <span className="reel-sizer" key={n}>
                    {n}
                  </span>
                ))}
                <span className="reel-current" key={locked ? '=final' : shown}>
                  {shown}
                </span>
              </span>
              {locked && (
                <span className="sr-only">
                  {label}: {value}
                </span>
              )}
            </span>
          );
        })
      )}
      {children}
    </div>
  );
}
