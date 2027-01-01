/**
 * Ciò che il Graphics Lab (D-109) cambia di un combattimento normale: nemici assenti, eroe che non cade e poteri sempre
 * pronti, telecamera libera. Le regole restano quelle di `world.ts`: qui si ritocca il mondo fra un passo e l'altro.
 */
import type { Stage } from './stage';
import type { World } from './world';

/** Telecamera libera: dove sta, dove guarda (radianti) e quanto è largo ciò che vede. */
export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number; fov: number };

/** Luci da provare: il momento della giornata, per nome (vuoto: quello del gioco), e quanto conta ogni luce. */
export type Look = { mood: string; sun: number; ambient: number; exposure: number; haze: number; air: boolean };
export const PLAIN: Look = { mood: '', sun: 1, ambient: 1, exposure: 1, haze: 1, air: true };

/** Metri al secondo della telecamera libera, e radianti per pixel trascinato. */
const PACE = { walk: 9, run: 26 };
const TURN = 0.0042;
/** Tasti della telecamera libera, per posizione sulla tastiera: avanti, di lato, su. */
const MOVES: Record<string, [ahead: number, side: number, up: number]> = {
  KeyW: [1, 0, 0], ArrowUp: [1, 0, 0], KeyS: [-1, 0, 0], ArrowDown: [-1, 0, 0], KeyD: [0, 1, 0], ArrowRight: [0, 1, 0], KeyA: [0, -1, 0], ArrowLeft: [0, -1, 0], KeyE: [0, 0, 1], KeyQ: [0, 0, -1],
};

export class Lab {
  foes = false;
  /** L'eroe non perde vita e le mosse sono sempre pronte. */
  safe = true;
  eye: Eye | null = null;
  look: Look = PLAIN;
  private readonly held = new Set<string>();
  private readonly fingers = new Map<number, { x: number; y: number }>();

  /** Una scena appena rifatta riprende telecamera e luci di prima. */
  dress(stage: Stage) {
    stage.eye = this.eye;
    stage.relight(this.look);
  }

  /** Prima di un passo delle regole. */
  before(w: World) {
    if (!this.foes) {
      // Restano le cose da rompere; senza ondate la missione non avanza.
      w.enemies = w.enemies.filter((e) => e.kind === 'object' || e.dead);
      w.zones = [];
      w.fields = [];
      w.pending = 0;
      w.offer = [];
      w.phase = 'pause';
      w.pauseLeft = 1;
    }
    if (!this.safe) return;
    for (const h of w.heroes) {
      h.hp = h.maxHp;
      h.cooldowns = [0, 0, 0];
      h.charge = 100;
    }
  }

  /** Muove la telecamera libera: tasti premuti, e la levetta sul telefono. */
  fly(dt: number, stick: { x: number; z: number }) {
    const { eye } = this;
    if (!eye) return;
    let [ahead, side, up] = [-stick.z, stick.x, 0];
    for (const key of this.held) {
      const m = MOVES[key];
      if (m) [ahead, side, up] = [ahead + m[0], side + m[1], up + m[2]];
    }
    const d = dt * (this.held.has('ShiftLeft') || this.held.has('ShiftRight') ? PACE.run : PACE.walk);
    const flat = Math.cos(eye.pitch);
    eye.x += (-Math.sin(eye.yaw) * ahead * flat + Math.cos(eye.yaw) * side) * d;
    eye.z += (-Math.cos(eye.yaw) * ahead * flat - Math.sin(eye.yaw) * side) * d;
    eye.y = Math.max(-40, Math.min(70, eye.y + (Math.sin(eye.pitch) * ahead + up) * d));
  }

  /** Trascinare gira lo sguardo; con due dita, o con la rotella, si va avanti e indietro. */
  listen(area: HTMLElement): () => void {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest('select, input, textarea');
    const down = (e: KeyboardEvent) => {
      if (this.eye && !typing(e) && !e.ctrlKey && !e.metaKey) this.held.add(e.code);
    };
    const up = (e: KeyboardEvent) => void this.held.delete(e.code);
    const blur = () => this.held.clear();
    const press = (e: PointerEvent) => void this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const lift = (e: PointerEvent) => void this.fingers.delete(e.pointerId);
    const drag = (e: PointerEvent) => {
      const last = this.fingers.get(e.pointerId);
      if (!last) return;
      const [dx, dy] = [e.clientX - last.x, e.clientY - last.y];
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const { eye } = this;
      if (!eye) return;
      if (this.fingers.size > 1) return this.push(-dy * 0.03);
      eye.yaw += dx * TURN;
      eye.pitch = Math.max(-1.5, Math.min(1.5, eye.pitch + dy * TURN));
    };
    const wheel = (e: WheelEvent) => {
      if (!this.eye) return;
      e.preventDefault();
      this.push(-e.deltaY * 0.01);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    area.addEventListener('pointerdown', press);
    window.addEventListener('pointermove', drag);
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    area.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      area.removeEventListener('pointerdown', press);
      window.removeEventListener('pointermove', drag);
      window.removeEventListener('pointerup', lift);
      window.removeEventListener('pointercancel', lift);
      area.removeEventListener('wheel', wheel);
    };
  }

  private push(metres: number) {
    const { eye } = this;
    if (!eye) return;
    eye.x -= Math.sin(eye.yaw) * Math.cos(eye.pitch) * metres;
    eye.z -= Math.cos(eye.yaw) * Math.cos(eye.pitch) * metres;
    eye.y += Math.sin(eye.pitch) * metres;
  }
}
