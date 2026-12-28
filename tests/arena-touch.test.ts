// @vitest-environment happy-dom
/**
 * Comandi a tocco dell'arena e niente zoom (D-097). Le dita sono finte: con quelle vere, multi-dito e pizzico compresi,
 * si prova a mano.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Controls } from '../src/arena/controls.ts';
import { bindTouches, LEASH, RIM, STICK, ThumbStick, touchFirst } from '../src/arena/touch.ts';
import { blockZoom } from '../src/ui/zoom.ts';

const SCREEN = { left: 0, top: 0, right: 390, bottom: 844 };
const finger = (x: number, y: number, identifier = 0) => ({ identifier, clientX: x, clientY: y });

describe('levetta', () => {
  let t: ThumbStick;
  beforeEach(() => void (t = new ThumbStick()));
  const drag = (x: number, y: number) => t.follow([finger(x, y)], SCREEN);

  it('va in ogni direzione, non solo in quelle fisse', () => {
    t.start(finger(150, 600), SCREEN);
    expect(t.move).toEqual({ x: 0, z: 0 });
    for (let a = 0; a < 360; a += 7) {
      const r = (a * Math.PI) / 180;
      drag(150 + Math.cos(r) * LEASH, 600 + Math.sin(r) * LEASH);
      expect(t.move.x).toBeCloseTo(Math.cos(r));
      expect(t.move.z).toBeCloseTo(Math.sin(r));
    }
    drag(150 + STICK / 2, 600);
    expect(t.move.x).toBeCloseTo(0.5);
    expect(t.move.z).toBeCloseTo(0);
  });

  it('segue il pollice: anche da lontano si torna indietro con un piccolo movimento', () => {
    t.start(finger(100, 600), SCREEN);
    for (let x = 100; x <= 320; x += 10) drag(x, 600);
    expect(t.move.x).toBe(1);
    drag(320 - LEASH - STICK, 600);
    expect(t.move.x).toBeCloseTo(-1);
  });

  it('dai bordi si va comunque da tutte le parti, e la base resta tutta sullo schermo', () => {
    t.start(finger(4, 840), SCREEN);
    expect(t.base).toEqual({ x: RIM, y: 844 - RIM });
    expect(t.move.x).toBeLessThan(-0.5);
    expect(t.move.z).toBeGreaterThan(0.5);
    for (const [x, y] of [[4, 500], [386, 500], [200, 2], [200, 842]]) {
      drag(x, y);
      expect(t.base!.x).toBeGreaterThanOrEqual(RIM);
      expect(t.base!.x).toBeLessThanOrEqual(390 - RIM);
      expect(t.base!.y).toBeGreaterThanOrEqual(RIM);
      expect(t.base!.y).toBeLessThanOrEqual(844 - RIM);
    }
  });

  it('un secondo dito non la ruba; se il primo non c’è più passa a quello rimasto', () => {
    t.start(finger(100, 600, 1), SCREEN);
    t.start(finger(60, 300, 2), SCREEN);
    expect(t.base).toEqual({ x: 100, y: 600 });
    t.follow([finger(152, 600, 1), finger(60, 300, 2)], SCREEN);
    expect(t.move).toEqual({ x: 1, z: 0 });
    t.follow([finger(70, 300, 2)], SCREEN);
    expect(t.base).toEqual({ x: 70, y: 300 });
    expect(t.move).toEqual({ x: 0, z: 0 });
  });
});

describe('dita e comandi', () => {
  let root: HTMLElement;
  let zone: HTMLElement;
  let attack: HTMLElement;
  let c: Controls;
  let unbind: () => void;
  type Down = { id: number; x: number; y: number; on: HTMLElement };
  let down: Down[] = [];

  beforeEach(() => {
    document.body.innerHTML = '<main><div class="zone"></div><button class="arena-attack"></button><div class="arena-veil"><button></button></div></main>';
    root = document.querySelector('main')!;
    zone = document.querySelector('.zone')!;
    attack = document.querySelector('.arena-attack')!;
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(SCREEN as DOMRect);
    c = new Controls(() => {});
    unbind = bindTouches(root, zone, c);
    down = [];
  });
  afterEach(() => {
    unbind();
    c.dispose();
  });

  const touchOf = (d: Down) => ({ ...finger(d.x, d.y, d.id), target: d.on });
  function send(type: string, d: Down) {
    const e = new Event(type, { bubbles: true, cancelable: true });
    const touches = down.map(touchOf);
    Object.assign(e, { touches, targetTouches: touches.filter((t) => t.target === d.on), changedTouches: [touchOf(d)] });
    d.on.dispatchEvent(e);
    return e;
  }
  const press = (id: number, x: number, y: number, on = zone) => {
    down.push({ id, x, y, on });
    if (on === attack) c.pressAttack();
    return send('touchstart', down.at(-1)!);
  };
  const drag = (id: number, x: number, y: number) => {
    const d = down.find((f) => f.id === id)!;
    Object.assign(d, { x, y });
    return send('touchmove', d);
  };
  const lift = (id: number, type = 'touchend') => {
    const d = down.find((f) => f.id === id)!;
    down = down.filter((f) => f !== d);
    return send(type, d);
  };
  /** Il sistema si prende il dito e non lo dice a nessuno. */
  const lose = (id: number) => void (down = down.filter((f) => f.id !== id));
  /** Dopo che è passato il tempo in cui vale un tocco breve. */
  const attacking = () => {
    for (let i = 0; i < 30; i++) c.read();
    return c.read().attack;
  };

  it('pollice giù, spostato e alzato: ci si muove e ci si ferma, anche se il tocco viene annullato', () => {
    for (const end of ['touchend', 'touchcancel']) {
      press(1, 150, 600);
      drag(1, 150, 500);
      expect(c.read().move).toEqual({ x: 0, z: -1 });
      lift(1, end);
      expect(c.read().move).toEqual({ x: 0, z: 0 });
    }
  });

  it('se il rilascio si perde, il tocco dopo riprende il comando, anche con lo stesso numero di dito', () => {
    for (const next of [2, 1]) {
      press(1, 150, 600);
      drag(1, 210, 600);
      lose(1);
      expect(c.read().move.x).toBe(1);
      press(next, 150, 600);
      expect(c.read().move).toEqual({ x: 0, z: 0 });
      drag(next, 90, 600);
      expect(c.read().move.x).toBe(-1);
      lift(next);
    }
  });

  it('un tocco altrove basta per accorgersi che il pollice non c’è più', () => {
    press(1, 150, 600);
    drag(1, 210, 600);
    lose(1);
    press(2, 350, 800, attack);
    expect(c.read().move).toEqual({ x: 0, z: 0 });
    expect(attacking()).toBe(true);
  });

  it('due pollici insieme: ognuno il suo comando, e alzarne uno non tocca l’altro', () => {
    press(1, 150, 600);
    press(2, 350, 800, attack);
    drag(1, 150, 700);
    expect(c.read().move).toEqual({ x: 0, z: 1 });
    expect(attacking()).toBe(true);
    lift(2);
    expect(attacking()).toBe(false);
    expect(c.read().move).toEqual({ x: 0, z: 1 });
    press(3, 350, 800, attack);
    lift(1);
    expect(c.read().move).toEqual({ x: 0, z: 0 });
    expect(attacking()).toBe(true);
  });

  it('dopo una pausa si riprende senza alzare il pollice', () => {
    press(1, 150, 600);
    drag(1, 210, 600);
    c.release();
    expect(c.read().move).toEqual({ x: 0, z: 0 });
    drag(1, 200, 600);
    drag(1, 200, 660);
    expect(c.read().move).toEqual({ x: 0, z: 1 });
  });

  it('in campo il browser non usa i tocchi per sé; nelle finestre sì, o i pulsanti non funzionerebbero', () => {
    expect(press(1, 2, 600).defaultPrevented).toBe(true);
    expect(drag(1, 80, 600).defaultPrevented).toBe(true);
    expect(press(2, 350, 800, attack).defaultPrevented).toBe(true);
    expect(press(3, 200, 400, document.querySelector<HTMLElement>('.arena-veil button')!).defaultPrevented).toBe(false);
  });
});

describe('comandi a tocco o tastiera', () => {
  afterEach(() => void vi.unstubAllGlobals());
  const device = (coarse: boolean, maxTouchPoints: number, userAgent: string) => {
    vi.stubGlobal('matchMedia', () => ({ matches: coarse }));
    vi.stubGlobal('navigator', { maxTouchPoints, userAgent });
    return touchFirst();
  };
  it('l’iPad con la tastiera resta un tablet; il Mac e i portatili con lo schermo a tocco no', () => {
    expect(device(true, 5, 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)')).toBe(true);
    expect(device(false, 5, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(true);
    expect(device(false, 0, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(false);
    expect(device(false, 10, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(false);
  });
});

describe('niente zoom', () => {
  it('fermi il pizzico di Safari e quello del trackpad; la rotella normale scorre', () => {
    const page = document.implementation.createHTMLDocument();
    blockZoom(page);
    const stopped = (type: string, more = {}) => {
      const e = Object.assign(new Event(type, { bubbles: true, cancelable: true }), more);
      page.body.dispatchEvent(e);
      return e.defaultPrevented;
    };
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) expect(stopped(type)).toBe(true);
    expect(stopped('wheel', { ctrlKey: true })).toBe(true);
    expect(stopped('wheel', { ctrlKey: false })).toBe(false);
  });

  it('la pagina dichiara che non si ingrandisce, e nessuno stile lo riapre', () => {
    const viewport = /<meta name="viewport" content="([^"]*)"/.exec(readFileSync('index.html', 'utf8'))![1];
    expect(viewport).toContain('maximum-scale=1.0');
    expect(viewport).toContain('user-scalable=no');
    const css = ['src/ui/styles/app.css', 'src/arena/arena.css'].map((f) => readFileSync(f, 'utf8')).join('\n');
    const allowed = new Set([...css.matchAll(/touch-action:\s*([^;]+);/g)].map((m) => m[1]));
    expect([...allowed].sort()).toEqual(['none', 'pan-x pan-y', 'pan-y']);
    expect(css).toMatch(/^\* \{[^}]*touch-action: pan-x pan-y;/m);
  });
});
