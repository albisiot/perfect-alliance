/**
 * Ritmo della simulazione (D-100): le missioni normali scorrono veloci, le pause del racconto (`story.ts`) hanno
 * un'attesa e poi l'esito. Il tempo è un numero solo, in millisecondi: toccare lo schermo lo porta alla tappa dopo.
 */
import type { Stop } from '../application/story';

export const PLAYBACK = {
  perMission: 30,
  moment: { tease: 900, hold: 2100 },
  boss: { tease: 1100, hold: 1300 },
  /** Esito quasi scontato: niente falsa attesa. */
  foregone: { tease: 450, hold: 1100 },
  foregoneChance: 0.03,
};

export type Beat = { kind: 'run'; from: number; to: number; ms: number } | { kind: 'stop'; stop: Stop; tease: number; hold: number };

export type Frame = {
  /** Missioni di cui si vede l'esito. */
  shown: number;
  /** Pausa in corso, con l'esito già visibile o no. */
  stop: Stop | null;
  revealed: boolean;
  /** Durata dell'attesa della pausa in corso. */
  tease: number;
  done: boolean;
};

export function beatsFor(stops: readonly Stop[], missions: readonly { probability: number }[]): Beat[] {
  const out: Beat[] = [];
  let at = 0;
  const run = (to: number) => {
    if (to > at) out.push({ kind: 'run', from: at, to, ms: (to - at) * PLAYBACK.perMission });
  };
  for (const stop of stops) {
    run(stop.index);
    const p = missions[stop.index].probability;
    const foregone = p < PLAYBACK.foregoneChance || p > 1 - PLAYBACK.foregoneChance;
    out.push({ kind: 'stop', stop, ...(stop.kind !== 'boss' ? PLAYBACK.moment : foregone ? PLAYBACK.foregone : PLAYBACK.boss) });
    at = stop.index + 1;
  }
  run(missions.length);
  return out;
}

const length = (b: Beat) => (b.kind === 'run' ? b.ms : b.tease + b.hold);

export const duration = (beats: readonly Beat[]) => beats.reduce((s, b) => s + length(b), 0);

export function frameAt(beats: readonly Beat[], time: number): Frame {
  let start = 0;
  let shown = 0;
  for (const b of beats) {
    const t = time - start;
    if (t < length(b)) {
      if (b.kind === 'run') return { shown: b.from + Math.floor((t / b.ms) * (b.to - b.from)), stop: null, revealed: false, tease: 0, done: false };
      const revealed = t >= b.tease;
      return { shown: b.stop.index + (revealed ? 1 : 0), stop: b.stop, revealed, tease: b.tease, done: false };
    }
    start += length(b);
    shown = b.kind === 'run' ? b.to : b.stop.index + 1;
  }
  return { shown, stop: null, revealed: false, tease: 0, done: true };
}

/** Istante della tappa successiva: la prossima pausa, il suo esito, la fine. Con `still` (animazioni ridotte) solo gli esiti. */
export function nextBreak(beats: readonly Beat[], time: number, still = false): number {
  let start = 0;
  for (const b of beats) {
    if (b.kind === 'stop') {
      if (!still && time < start) return start;
      if (time < start + b.tease) return start + b.tease;
    }
    start += length(b);
  }
  return start;
}
