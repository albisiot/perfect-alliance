import { describe, expect, it } from 'vitest';
import { reelValue, ROLL_TIMING, rollDuration } from '../src/ui/reel.ts';

describe('estrazione animata delle condizioni (D-032)', () => {
  const pool = ['Prime', 'Rift', 'Eclipse', 'Astral'];

  it('il rullo atterra sempre sul valore estratto', () => {
    for (const final of pool) {
      expect(reelValue(pool, final, 1, 12)).toBe(final);
      expect(reelValue(pool, final, 1.5, 12)).toBe(final);
    }
  });

  it('scorre i valori in ordine, rallentando, e mostra solo valori della dimensione', () => {
    const shown: string[] = [];
    for (let u = 0; u < 1; u += 0.01) {
      const v = reelValue(pool, 'Eclipse', u, 12);
      expect(pool).toContain(v);
      if (shown[shown.length - 1] !== v) shown.push(v);
    }
    // Ogni cambio passa al valore successivo del rullo.
    for (let i = 1; i < shown.length; i++) expect(pool.indexOf(shown[i])).toBe((pool.indexOf(shown[i - 1]) + 1) % pool.length);
    expect(shown.length).toBeGreaterThan(8);
    // L'ultimo valore prima dell'arresto precede quello estratto.
    expect(reelValue(pool, 'Eclipse', 0.99, 12)).toBe('Rift');
  });

  it('con un solo valore possibile o un valore fuori elenco non si blocca', () => {
    expect(reelValue(['Solo'], 'Solo', 0.3, 12)).toBe('Solo');
    expect(pool).toContain(reelValue(pool, 'Sconosciuto', 0.3, 12));
    expect(reelValue(pool, 'Sconosciuto', 1, 12)).toBe('Sconosciuto');
  });

  it('durata: le carte compaiono dopo l’arresto dell’ultima condizione', () => {
    expect(rollDuration(0)).toBe(0);
    expect(rollDuration(1)).toBe(ROLL_TIMING.firstStop + ROLL_TIMING.pause);
    expect(rollDuration(2)).toBe(ROLL_TIMING.firstStop + ROLL_TIMING.gap + ROLL_TIMING.pause);
  });
});
