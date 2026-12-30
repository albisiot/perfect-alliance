/**
 * Tasti dell'arena (D-103): quale tasto fa che cosa, di serie e secondo le scelte del giocatore. Un controller può
 * arrivare in due modi: come tastiera (per esempio gli 8BitDo in modalità K, l'unica che va su iPhone) o come gamepad.
 * In entrambi i casi ogni pulsante diventa un «segnale», una parola che si può salvare:
 * - tastiera: il `code` del tasto (`KeyQ`, `ArrowUp`, `Space`…);
 * - gamepad con disposizione standard: `b0`, `b1`… i pulsanti, `a0+`, `a0-`… le levette;
 * - altri gamepad: `n0`… e `m0+`…, perché lì i numeri vogliono dire altre cose.
 */
import type { StorageLike } from '../application/persistence';

export const ACTIONS = ['up', 'down', 'left', 'right', 'attack', 'move1', 'move2', 'move3', 'finisher', 'hero1', 'hero2', 'hero3', 'hero4', 'hero5', 'pause'] as const;
export type Action = (typeof ACTIONS)[number];
/** Tasti scelti dal giocatore, uno per azione. Dove non ha scelto valgono quelli di serie. */
export type Keys = Partial<Record<Action, string>>;

export const ACTION_NAMES: Record<Action, string> = {
  up: 'Su', down: 'Giù', left: 'Sinistra', right: 'Destra',
  attack: 'Attacco', move1: 'Prima mossa', move2: 'Seconda mossa', move3: 'Terza mossa', finisher: 'Mossa finale',
  hero1: 'Eroe 1 o potenziamento 1', hero2: 'Eroe 2 o potenziamento 2', hero3: 'Eroe 3 o potenziamento 3', hero4: 'Eroe 4', hero5: 'Eroe 5',
  pause: 'Pausa',
};

/** Di serie. Per posizione sulla tastiera (`code`), così valgono anche con disposizioni diverse. */
const DEFAULTS: Record<string, Action> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'attack', KeyQ: 'move1', KeyE: 'move2', KeyR: 'move3', KeyF: 'finisher',
  Digit1: 'hero1', Digit2: 'hero2', Digit3: 'hero3', Digit4: 'hero4', Digit5: 'hero5', Escape: 'pause', KeyP: 'pause',
  'a1-': 'up', b12: 'up', 'a1+': 'down', b13: 'down', 'a0-': 'left', b14: 'left', 'a0+': 'right', b15: 'right',
  b0: 'attack', b2: 'move1', b3: 'move2', b1: 'move3', b5: 'finisher', b4: 'hero1', b6: 'hero2', b7: 'hero3', b8: 'hero4', b9: 'pause',
};

/** Che cosa fa un segnale: prima le scelte del giocatore, poi quelle di serie. */
export const actionOf = (keys: Keys, signal: string): Action | undefined => ACTIONS.find((a) => keys[a] === signal) ?? DEFAULTS[signal];

export const isPad = (signal: string) => /^[abmn]\d/.test(signal);

/** Con che cosa si fa un'azione: il tasto scelto, oppure quelli di serie che non servono ad altro. */
export function signalsOf(keys: Keys, action: Action): string[] {
  const own = keys[action];
  if (own) return [own];
  const taken = Object.values(keys);
  return Object.keys(DEFAULTS).filter((s) => DEFAULTS[s] === action && !taken.includes(s));
}

/** Dà un tasto a un'azione, togliendolo a quella che lo usava. */
export function assign(keys: Keys, action: Action, signal: string): Keys {
  const next: Keys = {};
  for (const a of ACTIONS) if (keys[a] && keys[a] !== signal) next[a] = keys[a];
  return { ...next, [action]: signal };
}

/** Il segnale di un tasto premuto. Alcuni telefoni non dicono la posizione del tasto: allora vale ciò che c'è scritto. */
export function signalOf({ code, key }: Pick<KeyboardEvent, 'code' | 'key'>): string | null {
  if (code && code !== 'Unidentified') return code;
  if (!key || key === 'Unidentified' || key === 'Process') return null;
  if (key === ' ') return 'Space';
  return /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key;
}

/** Sotto questo valore una levetta a riposo, mai ferma del tutto, non conta. */
const DEAD = 0.2;
/** Da qui in su un segnale vale come un pulsante premuto. */
export const PRESSED = 0.5;

/** Segnali attivi adesso sui gamepad collegati, da 0 a 1. Il browser li dà solo a chi li chiede, fotogramma per fotogramma. */
export function padSignals(): Map<string, number> {
  const out = new Map<string, number>();
  for (const pad of gamepads()) {
    const [button, axis] = pad.mapping === 'standard' ? 'ba' : 'nm';
    pad.buttons.forEach((b, i) => {
      if (b.pressed || b.value > PRESSED) out.set(`${button}${i}`, 1);
    });
    pad.axes.forEach((v, i) => {
      // Oltre 1 non è una levetta: certe croci a riposo segnano così.
      if (Math.abs(v) > DEAD && Math.abs(v) < 1.05) out.set(`${axis}${i}${v > 0 ? '+' : '-'}`, Math.min(1, (Math.abs(v) - DEAD) / (1 - DEAD)));
    });
  }
  return out;
}

export function gamepads(): Gamepad[] {
  try {
    return [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected);
  } catch {
    return []; // vietati alla pagina: si gioca con il resto
  }
}

const KEY_LABELS: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Spazio', Escape: 'Esc', Enter: 'Invio', Backspace: 'Cancella', Tab: 'Tab',
  ShiftLeft: 'Maiusc', ShiftRight: 'Maiusc destro', ControlLeft: 'Ctrl', ControlRight: 'Ctrl destro', AltLeft: 'Alt', AltRight: 'Alt destro',
};
/** Pulsanti dello standard, per posizione: le lettere cambiano da una marca all'altra. */
const PAD_LABELS = ['Pulsante sotto', 'Pulsante a destra', 'Pulsante a sinistra', 'Pulsante sopra', 'L', 'R', 'L2', 'R2', '−', '+', 'Levetta sinistra', 'Levetta destra', 'Croce ↑', 'Croce ↓', 'Croce ←', 'Croce →', 'Home'];

export function labelOf(signal: string): string {
  const pad = /^([abmn])(\d+)([+-]?)$/.exec(signal);
  if (!pad) return KEY_LABELS[signal] ?? signal.replace(/^(Key|Digit)(?=.$)/, '').replace(/^Numpad(?=.)/, 'Tastierino ');
  const [, kind, n, sign] = pad;
  if (kind === 'b') return PAD_LABELS[+n] ?? `Pulsante ${+n + 1}`;
  if (kind === 'n') return `Pulsante ${+n + 1}`;
  const arrow = +n % 2 ? (sign === '+' ? '↓' : '↑') : sign === '+' ? '→' : '←';
  return kind === 'a' && +n < 4 ? `Levetta ${+n < 2 ? 'sinistra' : 'destra'} ${arrow}` : `Levetta ${+n + 1} ${sign === '+' ? '+' : '−'}`;
}

/** A parte dal salvataggio della partita: sono del dispositivo, e «Cancella dati salvati» non li tocca. */
export const KEYS_STORAGE = 'perfect-alliance/controller';

export function loadKeys(storage: StorageLike | null): Keys {
  let keys: Keys = {};
  try {
    const saved: unknown = JSON.parse(storage?.getItem(KEYS_STORAGE) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return {};
    for (const a of ACTIONS) {
      const signal = (saved as Record<string, unknown>)[a];
      if (typeof signal === 'string' && signal && signal.length <= 30) keys = assign(keys, a, signal);
    }
  } catch {
    /* illeggibili: valgono quelli di serie */
  }
  return keys;
}

export function saveKeys(storage: StorageLike | null, keys: Keys) {
  try {
    if (Object.keys(keys).length) storage?.setItem(KEYS_STORAGE, JSON.stringify(keys));
    else storage?.removeItem(KEYS_STORAGE);
  } catch {
    /* restano validi finché l'arena è aperta */
  }
}
