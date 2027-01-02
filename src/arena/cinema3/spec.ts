/** Scheda estetica di un personaggio di Cinema 3.0 (D-110): solo aspetto, mai statistiche. */
import type { BodyParams } from './body';
import type { Recipe } from './ricetta';
import type { MatterName } from './matter';
import type { Paint } from './paint';

/** Voci di colore di un pezzo, nell'ordine usato da `scripts/personaggi/forme.py`. */
export const SLOTS = ['a', 'b', 'c', 'pelle', 'metallo', 'scuro', 'luce', 'occhi', 'osso', 'pupilla'] as const;
export type Slot = (typeof SLOTS)[number];
export type Tone = { color: number; matter: MatterName; glow?: number };
export type Use = {
  piece: string;
  tones: Partial<Record<Slot, Tone>>;
  /** Di quanto si allontana dal corpo, in metri: serve a stare sopra un altro strato. */
  push?: number;
  /** Per gli oggetti: grandezza e spostamento rispetto all'osso. */
  size?: number;
  at?: [number, number, number];
};
export type Spec = {
  id: string;
  body: BodyParams;
  /** Da quale corpo e quale volto è nato `body`: serve all'editor e al registro. */
  recipe?: Recipe;
  paint: Paint;
  uses: Use[];
  /** Espressione di base, per nome di bersaglio. */
  mood: Record<string, number>;
  /** Parti del corpo da non disegnare: le sostituisce un pezzo. */
  bare: ('testa' | 'corpo' | 'mani' | 'piedi' | 'gambe')[];
  scale: number;
  rim: number;
  alpha: number;
  idle: string;
  hover?: number;
  lashes: number;
  teeth: number;
  /** Una o due copie di luce accanto al corpo: chi si sdoppia, chi ha un'ombra che lo segue. */
  echo?: { color: number; two: boolean };
  /** Ossa allargate o ristrette dopo la posa (spalle dei giganti…). */
  bones?: Record<string, number>;
};
