/**
 * Casualità deterministica.
 *
 * - Hash della seed: cyrb53 (53 bit, deterministico, nessuna dipendenza).
 * - Generatore: Mulberry32 (32 bit di stato, sufficiente per estrazioni di draft).
 * - Gli stream sono derivati in modo *stateless* da (seed, scopo, indici): aprire un tooltip,
 *   fare un reroll o ricaricare la pagina non consuma numeri di altri stream.
 * - Il roll di una missione dipende solo da (runSeed, missionId, engineVersion): squadre diverse
 *   con la stessa seed affrontano gli stessi numeri casuali.
 */

/** cyrb53: hash a 53 bit di una stringa. */
export function cyrb53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** Numero in [0,1) derivato in modo deterministico da una lista di parti. */
export function hashToUnit(...parts: (string | number)[]): number {
  return cyrb53(parts.join('|')) / 9007199254740992; // 2^53
}

export interface Rng {
  /** [0,1) */
  next(): number;
  /** Intero in [0, n) */
  int(n: number): number;
  pick<T>(items: readonly T[]): T;
  /** Scelta pesata; i pesi devono essere >= 0 e con somma > 0. */
  weighted<T>(items: readonly T[], weight: (item: T) => number): T;
  shuffle<T>(items: readonly T[]): T[];
}

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n: number) => {
    if (!Number.isInteger(n) || n <= 0) throw new Error(`rng.int: n non valido (${n})`);
    return Math.floor(next() * n);
  };
  return {
    next,
    int,
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error('rng.pick: lista vuota');
      return items[int(items.length)];
    },
    weighted<T>(items: readonly T[], weight: (item: T) => number): T {
      if (items.length === 0) throw new Error('rng.weighted: lista vuota');
      const ws = items.map((i) => Math.max(0, weight(i)));
      const total = ws.reduce((s, w) => s + w, 0);
      if (!(total > 0)) return items[int(items.length)];
      let r = next() * total;
      for (let i = 0; i < items.length; i++) {
        r -= ws[i];
        if (r < 0) return items[i];
      }
      return items[items.length - 1];
    },
    shuffle<T>(items: readonly T[]): T[] {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

/** Stream indipendente e riproducibile per uno scopo specifico. */
export function streamFor(...parts: (string | number)[]): Rng {
  return mulberry32(cyrb53(parts.join('|')) >>> 0);
}

/** Seed leggibile casuale (solo per avviare nuove partite: NON usare nel dominio). */
export function makeSeedString(entropy: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let n = Math.floor(Math.abs(entropy)) % 2 ** 40;
  let s = '';
  for (let i = 0; i < 8; i++) {
    s += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length);
  }
  return s;
}
