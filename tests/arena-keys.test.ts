// @vitest-environment happy-dom
/** Tasti dell'arena e controller (D-103): scelte del giocatore, salvataggio e gamepad finti. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../src/application/persistence.ts';
import { Controls } from '../src/arena/controls.ts';
import { ACTIONS, actionOf, assign, KEYS_STORAGE, labelOf, loadKeys, saveKeys, signalOf, signalsOf, type Keys } from '../src/arena/keys.ts';

/** Come li manda un controller in modalità tastiera: lettere che nel gioco vogliono dire altro. */
const MICRO: Keys = { up: 'KeyC', down: 'KeyD', left: 'KeyE', right: 'KeyF', attack: 'KeyJ', move1: 'KeyI', move2: 'KeyH', move3: 'KeyG', finisher: 'KeyM', hero1: 'KeyK', hero2: 'KeyL', hero3: 'KeyR', pause: 'KeyO' };
const REST = { move: { x: 0, z: 0 }, attack: false, cast: null, swap: null, pick: null };

describe('tasti', () => {
  it('le scelte del giocatore vincono su quelle di serie; il resto continua a valere', () => {
    expect(actionOf({}, 'KeyE')).toBe('move2');
    expect(actionOf(MICRO, 'KeyE')).toBe('left');
    expect(actionOf(MICRO, 'KeyQ')).toBe('move1');
    expect(actionOf(MICRO, 'KeyZ')).toBeUndefined();
    expect(signalsOf({}, 'up')).toEqual(expect.arrayContaining(['KeyW', 'ArrowUp', 'b12']));
    expect(signalsOf(MICRO, 'up')).toEqual(['KeyC']);
    // KeyR ora sceglie un eroe: alla terza mossa, se non avesse un tasto suo, resterebbe solo il gamepad.
    expect(signalsOf({ hero3: 'KeyR' }, 'move3')).toEqual(['b1']);
  });

  it('un tasto fa una cosa sola: darlo a un’altra azione lo toglie alla prima', () => {
    const keys = assign(assign({}, 'up', 'KeyC'), 'attack', 'KeyC');
    expect(keys).toEqual({ attack: 'KeyC' });
    expect(assign(keys, 'attack', 'KeyV')).toEqual({ attack: 'KeyV' });
  });

  it('si ricordano sul dispositivo; un salvataggio rovinato non blocca niente', () => {
    const storage = memoryStorage();
    saveKeys(storage, MICRO);
    expect(loadKeys(storage)).toEqual(MICRO);
    saveKeys(storage, {});
    expect(storage.dump()).toEqual({});
    expect(loadKeys(null)).toEqual({});
    for (const bad of ['{', 'null', '3', '[]', '{"up":7,"volare":"KeyZ","left":""}']) expect(loadKeys(memoryStorage({ [KEYS_STORAGE]: bad }))).toEqual({});
    // Lo stesso tasto due volte: ne resta uno.
    expect(loadKeys(memoryStorage({ [KEYS_STORAGE]: '{"up":"KeyC","down":"KeyC"}' }))).toEqual({ down: 'KeyC' });
    expect(() => saveKeys({ ...memoryStorage(), setItem: () => { throw new Error('pieno'); } }, MICRO)).not.toThrow();
  });

  it('se il telefono non dice la posizione del tasto vale ciò che c’è scritto', () => {
    expect(signalOf({ code: 'KeyQ', key: 'a' })).toBe('KeyQ');
    expect(['c', 'C', '4', ' ', 'ArrowUp', 'Unidentified'].map((key) => signalOf({ code: '', key }))).toEqual(['KeyC', 'KeyC', 'Digit4', 'Space', 'ArrowUp', null]);
  });

  it('i nomi si leggono in italiano', () => {
    expect(['KeyQ', 'Digit3', 'ArrowLeft', 'Space', 'Numpad4', 'F5', 'b0', 'b7', 'n3', 'a0-', 'a3+', 'm9+'].map(labelOf)).toEqual(['Q', '3', '←', 'Spazio', 'Tastierino 4', 'F5', 'Pulsante sotto', 'R2', 'Pulsante 4', 'Levetta sinistra ←', 'Levetta destra ↓', 'Levetta 10 +']);
  });
});

describe('comandi con il controller', () => {
  const pause = vi.fn();
  let c: Controls;
  let pads: { connected: boolean; mapping: string; buttons: { pressed: boolean; value: number }[]; axes: number[] }[] = [];
  const start = (keys?: Keys) => void (c = new Controls(pause, keys));
  const plug = (mapping = 'standard') => {
    const pad = { connected: true, mapping, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
    pads.push(pad);
    return { axes: pad.axes, press: (...on: number[]) => pad.buttons.forEach((b, i) => Object.assign(b, { pressed: on.includes(i), value: +on.includes(i) })) };
  };
  /** Un fotogramma: si guarda il gamepad, poi il passo di gioco. */
  const frame = () => {
    c.poll();
    return c.read();
  };
  const key = (type: 'keydown' | 'keyup', code: string, more = {}) => {
    const e = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...more });
    document.body.dispatchEvent(e);
    return e;
  };

  beforeEach(() => {
    pause.mockClear();
    pads = [null as never];
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  });
  afterEach(() => {
    c.dispose();
    Reflect.deleteProperty(navigator, 'getGamepads');
  });

  it('modalità tastiera: le lettere scelte muovono, attaccano e lanciano le mosse', () => {
    start(MICRO);
    expect(key('keydown', 'KeyC').defaultPrevented).toBe(true);
    key('keydown', 'KeyF');
    const { move } = c.read();
    expect(move.x).toBeCloseTo(Math.SQRT1_2);
    expect(move.z).toBeCloseTo(-Math.SQRT1_2);
    key('keyup', 'KeyC');
    expect(c.read().move).toEqual({ x: 1, z: 0 });
    key('keyup', 'KeyF');
    key('keydown', 'KeyE');
    expect(c.read()).toMatchObject({ move: { x: -1, z: 0 }, cast: null });
    key('keyup', 'KeyE');
    for (const [code, want] of [['KeyI', { cast: 0 }], ['KeyG', { cast: 2 }], ['KeyM', { cast: 3 }], ['KeyL', { swap: 1, pick: 1 }], ['KeyR', { swap: 2, pick: 2, cast: null }]] as const) {
      key('keydown', code);
      expect(c.read()).toMatchObject(want);
      expect(c.read()).toEqual(REST);
    }
    key('keydown', 'KeyJ');
    for (let i = 0; i < 30; i++) c.read();
    expect(c.read().attack).toBe(true);
    key('keydown', 'KeyO');
    key('keydown', 'KeyO', { repeat: true });
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('si può scegliere anche un tasto come Ctrl; le scorciatoie del browser restano al browser', () => {
    start({ attack: 'ControlLeft' });
    key('keydown', 'ControlLeft', { ctrlKey: true });
    expect(c.read().attack).toBe(true);
    expect(key('keydown', 'KeyR', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(c.read().cast).toBeNull();
  });

  it('gamepad standard: funziona appena collegato, con la levetta inclinata anche a metà', () => {
    start();
    const pad = plug();
    expect(frame()).toEqual(REST);
    pad.axes[0] = 0.6;
    expect(frame().move.x).toBeCloseTo(0.5);
    pad.axes[0] = 0.1;
    expect(frame().move).toEqual({ x: 0, z: 0 });
    pad.axes[0] = 0;
    pad.press(12, 15);
    expect(Math.hypot(frame().move.x, frame().move.z)).toBeCloseTo(1);
    pad.press(2);
    expect(frame()).toMatchObject({ cast: 0, move: { x: 0, z: 0 } });
    expect(frame().cast).toBeNull();
    pad.press(6);
    expect(frame()).toMatchObject({ swap: 1, pick: 1 });
    pad.press(0);
    for (let i = 0; i < 30; i++) frame();
    expect(frame().attack).toBe(true);
    pad.press();
    for (let i = 0; i < 30; i++) frame();
    expect(frame()).toEqual(REST);
  });

  it('la pausa si apre e si chiude dal gamepad, una volta per pressione; chi inizia con un pulsante giù non lo ripete', () => {
    const pad = plug();
    pad.press(9);
    start();
    c.poll();
    expect(pause).not.toHaveBeenCalled();
    pad.press();
    c.poll();
    pad.press(9);
    for (let i = 0; i < 5; i++) c.poll();
    expect(pause).toHaveBeenCalledTimes(1);
    c.release();
    pad.press();
    c.poll();
    pad.press(9);
    c.poll();
    expect(pause).toHaveBeenCalledTimes(2);
  });

  it('gamepad non standard: i pulsanti valgono solo dopo averli scelti, e una croce che a riposo segna oltre 1 non spinge', () => {
    start();
    const pad = plug('');
    pad.axes[0] = 1.28;
    pad.press(0, 9);
    expect(frame()).toEqual(REST);
    expect(pause).not.toHaveBeenCalled();
    pad.press();
    c.keys = { attack: 'n3', left: 'm1-' };
    pad.press(3);
    pad.axes[1] = -1;
    expect(frame()).toMatchObject({ attack: true, move: { x: -1, z: 0 } });
  });

  it('mentre si scelgono i tasti il gamepad non comanda la partita', () => {
    start();
    const pad = plug();
    c.muted = true;
    pad.press(9, 2, 12);
    expect(frame()).toEqual(REST);
    c.muted = false;
    // Ancora giù da prima: non vale come pressione nuova.
    expect(frame()).toMatchObject({ cast: null });
    expect(pause).not.toHaveBeenCalled();
  });

  it('se la pagina non può usare i gamepad si gioca con il resto', () => {
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => { throw new Error('vietato'); } });
    start();
    key('keydown', 'KeyW');
    expect(frame().move).toEqual({ x: 0, z: -1 });
  });

  it('di serie ogni azione ha un tasto sulla tastiera', () => {
    start();
    for (const a of ACTIONS) expect(signalsOf({}, a).some((s) => /^(Key|Arrow|Digit|Space|Escape)/.test(s))).toBe(true);
  });
});
