/**
 * Comandi a tocco dell'arena (D-097). La levetta nasce sotto il pollice e lo segue, così per cambiare direzione basta
 * un piccolo movimento ovunque sia finito; a ogni tocco si ricontrolla quali dita ci sono davvero, perché su iPhone e
 * iPad il sistema può prendersi un tocco senza dire che è finito.
 */
import type { Controls } from './controls';
import type { Vec } from './world';

/** Quanti pixel spostare il pollice dal centro per correre. */
export const STICK = 52;
/** Oltre questa distanza la base va dietro al pollice: un po' più di `STICK`, così girando il pollice in tondo sta ferma. */
export const LEASH = 64;
/** Dal centro della base al suo bordo: la base resta tutta sullo schermo. */
export const RIM = 58;

export type Finger = Pick<Touch, 'identifier' | 'clientX' | 'clientY'>;
type Box = { left: number; top: number; right: number; bottom: number };

const between = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export class ThumbStick {
  /** Direzione da -1 a 1. */
  move: Vec = { x: 0, z: 0 };
  /** Centro della base sullo schermo mentre un dito la tiene; null a riposo. */
  base: { x: number; y: number } | null = null;
  /** Chiamata a ogni cambiamento, da chi la disegna. */
  draw: () => void = () => {};
  private finger: number | null = null;

  /** Un dito si appoggia. Se un altro la sta già tenendo non succede niente. */
  start(finger: Finger, box: Box) {
    if (this.finger !== null) return;
    this.finger = finger.identifier;
    this.base = { x: finger.clientX, y: finger.clientY };
    this.place(finger, box);
  }

  /** Si muovono le dita appoggiate sulla zona della levetta. Dopo una pausa riprende dal dito rimasto giù. */
  follow(fingers: readonly Finger[], box: Box) {
    const held = fingers.find((f) => f.identifier === this.finger);
    if (held) return this.place(held, box);
    this.release();
    if (fingers.length) this.start(fingers[0], box);
  }

  /** Dita ancora sullo schermo: se il suo non c'è più, il rilascio si è perso. */
  keep(fingers: readonly Finger[]) {
    if (this.finger !== null && !fingers.some((f) => f.identifier === this.finger)) this.release();
  }

  release() {
    this.finger = this.base = null;
    this.move = { x: 0, z: 0 };
    this.draw();
  }

  private place({ clientX, clientY }: Finger, box: Box) {
    const base = this.base!;
    const away = Math.hypot(clientX - base.x, clientY - base.y);
    if (away > LEASH) {
      base.x += (clientX - base.x) * (1 - LEASH / away);
      base.y += (clientY - base.y) * (1 - LEASH / away);
    }
    base.x = between(base.x, box.left + RIM, box.right - RIM);
    base.y = between(base.y, box.top + RIM, box.bottom - RIM);
    const x = clientX - base.x;
    const z = clientY - base.y;
    const n = Math.max(STICK, Math.hypot(x, z));
    this.move = { x: x / n, z: z / n };
    this.draw();
  }
}

/**
 * Si gioca con le dita? L'iPad con una tastiera o un trackpad dichiara un puntatore preciso, e Safari sull'iPad si
 * presenta come un Mac: lo si riconosce dallo schermo che sente più dita.
 */
export const touchFirst = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /iPad|iPhone|Macintosh/.test(navigator.userAgent));

const list = (touches: TouchList): Touch[] => Array.from(touches);

/** Collega le dita ai comandi. `root` è tutta l'arena, `zone` la parte dello schermo dove si appoggia il pollice. */
export function bindTouches(root: HTMLElement, zone: HTMLElement, controls: Controls): () => void {
  const { thumb } = controls;
  const attacking = (t: Touch) => t.target instanceof Element && !!t.target.closest('.arena-attack');
  /** A ogni tocco, ovunque: ciò che non ha più il dito sopra si lascia. */
  const check = (e: TouchEvent) => {
    const fresh = e.type === 'touchstart' ? list(e.changedTouches).map((t) => t.identifier) : [];
    const down = list(e.touches);
    thumb.keep(down.filter((t) => !fresh.includes(t.identifier)));
    if (!down.some(attacking)) controls.releaseAttack();
  };
  // Senza questo Safari usa il tocco per sé: torna alla pagina di prima dal bordo, mostra la lente, ingrandisce.
  // I pulsanti dell'arena ascoltano il dito che si appoggia; quelli delle finestre hanno bisogno del tocco intero.
  const own = (e: TouchEvent) => {
    if (e.cancelable && !(e.target instanceof Element && e.target.closest('.arena-veil'))) e.preventDefault();
  };
  const start = (e: TouchEvent) => thumb.start(e.changedTouches[0], root.getBoundingClientRect());
  const move = (e: TouchEvent) => thumb.follow(list(e.targetTouches), root.getBoundingClientRect());

  const all = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
  for (const type of all) window.addEventListener(type, check, { capture: true, passive: true });
  root.addEventListener('touchstart', own, { passive: false });
  root.addEventListener('touchmove', own, { passive: false });
  zone.addEventListener('touchstart', start, { passive: true });
  zone.addEventListener('touchmove', move, { passive: true });
  return () => {
    for (const type of all) window.removeEventListener(type, check, { capture: true });
    root.removeEventListener('touchstart', own);
    root.removeEventListener('touchmove', own);
    zone.removeEventListener('touchstart', start);
    zone.removeEventListener('touchmove', move);
  };
}
