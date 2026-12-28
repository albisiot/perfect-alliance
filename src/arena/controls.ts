/**
 * Comandi dell'arena (D-091): tastiera e mouse sul computer, levetta e pulsanti sul telefono (`touch.ts`). Tutti
 * scrivono nello stesso posto e il ciclo di gioco legge con `read()` una volta per passo.
 */
import { ThumbStick } from './touch';
import type { Input, Vec } from './world';

export type CastSlot = 0 | 1 | 2 | 3;

const MOVE_KEYS: Record<string, Vec> = {
  KeyW: { x: 0, z: -1 }, ArrowUp: { x: 0, z: -1 }, KeyS: { x: 0, z: 1 }, ArrowDown: { x: 0, z: 1 },
  KeyA: { x: -1, z: 0 }, ArrowLeft: { x: -1, z: 0 }, KeyD: { x: 1, z: 0 }, ArrowRight: { x: 1, z: 0 },
};
/** Per posizione sulla tastiera (`code`), così valgono anche con disposizioni diverse. */
const CAST_KEYS: Record<string, CastSlot> = { KeyQ: 0, KeyE: 1, KeyR: 2, KeyF: 3 };
const SWAP_KEYS: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };

const TAP_STEPS = 12;

export class Controls {
  readonly thumb = new ThumbStick();
  /** Pulsante di attacco sullo schermo o tasto del mouse. */
  private attackHeld = false;
  /** Passi per cui vale ancora un tocco breve: può iniziare e finire fra due fotogrammi, o cadere durante un colpo. */
  private tap = 0;
  private readonly held = new Set<string>();
  private cast: CastSlot | null = null;
  private swap: number | null = null;
  /** Carta scelta fra un'ondata e l'altra: i tasti 1–3 valgono per il cambio o per la carta, secondo il momento. */
  private pick: number | null = null;

  constructor(private readonly onPause: () => void) {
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
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) this.onPause();
      e.preventDefault();
      return;
    }
    if (e.code in MOVE_KEYS || e.code === 'Space') {
      // In pausa e alla fine Spazio deve poter premere i pulsanti della finestra.
      if (e.target instanceof HTMLElement && e.target.closest('.arena-panel')) return;
      this.held.add(e.code);
      if (e.code === 'Space' && !e.repeat) this.tap = TAP_STEPS;
      e.preventDefault();
    } else if (!e.repeat && e.code in CAST_KEYS) this.cast = CAST_KEYS[e.code];
    else if (!e.repeat && e.code in SWAP_KEYS) this.swap = this.pick = SWAP_KEYS[e.code];
  };
  private readonly up = (e: KeyboardEvent) => void this.held.delete(e.code);
  /** Lascia tutto: cambiando finestra il rilascio dei tasti non arriva. */
  readonly release = () => {
    this.held.clear();
    this.thumb.release();
    this.attackHeld = false;
    this.tap = 0;
    this.cast = this.swap = this.pick = null;
  };

  read(): Input {
    let { x, z } = this.thumb.move;
    for (const code of this.held) {
      x += MOVE_KEYS[code]?.x ?? 0;
      z += MOVE_KEYS[code]?.z ?? 0;
    }
    const n = Math.hypot(x, z);
    const input: Input = { move: n > 1 ? { x: x / n, z: z / n } : { x, z }, attack: this.attackHeld || this.held.has('Space') || this.tap > 0, cast: this.cast, swap: this.swap, pick: this.pick };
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
