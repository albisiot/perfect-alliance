/**
 * Comandi dell'arena (D-091): tastiera, mouse e controller (`keys.ts`), levetta e pulsanti sul telefono (`touch.ts`).
 * Tutti scrivono nello stesso posto e il ciclo di gioco legge con `read()` una volta per passo.
 */
import { actionOf, padSignals, PRESSED, signalOf, type Action, type Keys } from './keys';
import { ThumbStick } from './touch';
import type { Input } from './world';

export type CastSlot = 0 | 1 | 2 | 3;

/** Valgono finché si tiene premuto; le altre azioni una volta per pressione. */
const HELD: readonly Action[] = ['up', 'down', 'left', 'right', 'attack'];
const CASTS: Partial<Record<Action, CastSlot>> = { move1: 0, move2: 1, move3: 2, finisher: 3 };
const HEROES: readonly Action[] = ['hero1', 'hero2', 'hero3', 'hero4', 'hero5'];

const TAP_STEPS = 12;

const strong = (signals: Map<string, number>) => [...signals].filter(([, v]) => v >= PRESSED).map(([signal]) => signal);

export class Controls {
  readonly thumb = new ThumbStick();
  /** Pulsante di attacco sullo schermo o tasto del mouse. */
  private attackHeld = false;
  /** Passi per cui vale ancora un tocco breve: può iniziare e finire fra due fotogrammi, o cadere durante un colpo. */
  private tap = 0;
  /** Tasti premuti adesso, con ciò che fanno. */
  private readonly held = new Map<string, Action>();
  /** Lo stesso per i gamepad, da 0 a 1: una levetta può essere inclinata a metà. */
  private readonly padHeld = new Map<Action, number>();
  /** Segnali dei gamepad già premuti al fotogramma prima. */
  private padDown = new Set(strong(padSignals()));
  /** Mentre si scelgono i tasti il controller non comanda la partita. */
  muted = false;
  private cast: CastSlot | null = null;
  private swap: number | null = null;
  /** Carta scelta fra un'ondata e l'altra: i tasti 1–3 valgono per il cambio o per la carta, secondo il momento. */
  private pick: number | null = null;

  constructor(
    private readonly onPause: () => void,
    public keys: Keys = {},
  ) {
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.release);
  }

  pressAttack() {
    this.attackHeld = true;
    this.tap = TAP_STEPS;
  }
  releaseAttack() {
    this.attackHeld = false;
  }
  pressCast(slot: CastSlot) {
    this.cast = slot;
  }
  pressSwap(slot: number) {
    this.swap = slot;
  }
  pressCard(index: number) {
    this.pick = index;
  }

  private readonly down = (e: KeyboardEvent) => {
    const signal = signalOf(e);
    if (!signal) return;
    const chosen = Object.values(this.keys).includes(signal);
    if (!chosen && (e.ctrlKey || e.metaKey || e.altKey)) return;
    const action = actionOf(this.keys, signal);
    if (!action) return;
    if (HELD.includes(action)) {
      // In pausa e alla fine Spazio deve poter premere i pulsanti della finestra.
      if (e.target instanceof HTMLElement && e.target.closest('.arena-panel')) return;
      this.held.set(signal, action);
    }
    if (!e.repeat) this.press(action);
    if (chosen || HELD.includes(action) || action === 'pause') e.preventDefault();
  };
  private readonly up = (e: KeyboardEvent) => void this.held.delete(signalOf(e) ?? '');

  /** Appena premuto, da tastiera o gamepad. */
  private press(action: Action) {
    const hero = HEROES.indexOf(action);
    if (action === 'pause') this.onPause();
    else if (action === 'attack') this.tap = TAP_STEPS;
    else if (hero >= 0) this.swap = this.pick = hero;
    else this.cast = CASTS[action] ?? this.cast;
  }

  /** Legge i gamepad: a ogni fotogramma, anche in pausa, per poter riprendere. */
  poll() {
    const signals = padSignals();
    const down = new Set(strong(signals));
    const before = this.padDown;
    this.padDown = down;
    this.padHeld.clear();
    if (this.muted) return;
    for (const [signal, value] of signals) {
      const action = actionOf(this.keys, signal);
      if (!action) continue;
      if (HELD.includes(action)) this.padHeld.set(action, Math.max(value, this.padHeld.get(action) ?? 0));
      if (down.has(signal) && !before.has(signal)) this.press(action);
    }
  }

  /** Quanto si sta premendo, da 0 a 1. */
  private amount(action: Action): number {
    for (const a of this.held.values()) if (a === action) return 1;
    return this.padHeld.get(action) ?? 0;
  }

  /** Lascia tutto: cambiando finestra il rilascio dei tasti non arriva. */
  readonly release = () => {
    this.held.clear();
    this.padHeld.clear();
    this.thumb.release();
    this.attackHeld = false;
    this.tap = 0;
    this.cast = this.swap = this.pick = null;
  };

  read(): Input {
    const x = this.thumb.move.x + this.amount('right') - this.amount('left');
    const z = this.thumb.move.z + this.amount('down') - this.amount('up');
    const n = Math.hypot(x, z);
    const input: Input = { move: n > 1 ? { x: x / n, z: z / n } : { x, z }, attack: this.attackHeld || this.amount('attack') >= PRESSED || this.tap > 0, cast: this.cast, swap: this.swap, pick: this.pick };
    this.cast = this.swap = this.pick = null;
    this.tap = Math.max(0, this.tap - 1);
    return input;
  }

  dispose() {
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.release);
  }
}
