/**
 * Estrazione animata delle condizioni di un round (D-032): i valori scorrono come i rulli di una slot machine
 * e si fermano uno dopo l'altro; solo alla fine il draft mostra le carte. Tempi in millisecondi.
 */
export const ROLL_TIMING = {
  /** Quando si ferma la prima condizione. */
  firstStop: 900,
  /** Distanza tra l'arresto di una condizione e della successiva. */
  gap: 500,
  /** Pausa tra l'ultima condizione ferma e la comparsa delle carte. */
  pause: 250,
  /** Valori che scorrono prima di fermarsi (la seconda condizione ne fa qualcuno in più). */
  flips: 12,
  extraFlipsPerCondition: 5,
  tick: 40,
};

export function rollDuration(conditionCount: number): number {
  return conditionCount === 0 ? 0 : ROLL_TIMING.firstStop + (conditionCount - 1) * ROLL_TIMING.gap + ROLL_TIMING.pause;
}

/** Valore mostrato da un rullo all'avanzamento `u` (0–1): rallenta verso la fine e atterra sul valore estratto. */
export function reelValue(pool: string[], final: string, u: number, flips: number): string {
  const len = pool.length;
  if (len <= 1 || u >= 1) return final;
  const p = Math.max(0, u);
  const steps = Math.floor(flips * (1 - (1 - p) * (1 - p)));
  if (steps >= flips) return final;
  const fi = pool.indexOf(final);
  if (fi < 0) return pool[steps % len];
  return pool[(((fi - flips + steps) % len) + len) % len];
}
