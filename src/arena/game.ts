/** Ciclo di gioco dell'arena (D-091): fa avanzare le regole a passi fissi, disegna e racconta lo stato alla schermata. */
import type { Stats } from '../domain/types';
import { Controls } from './controls';
import type { Assets } from './figures';
import type { ArenaHero } from './kits';
import { Stage } from './stage';
import { activeHero, boss, createWorld, ended, step, STEP, type World } from './world';

/** Ciò che serve ai riquadri sullo schermo; cambia una decina di volte al secondo. */
export type Hud = {
  phase: World['phase'];
  wave: number;
  enemies: number;
  time: number;
  kos: number;
  active: number;
  heroes: { hp: number; max: number; dead: boolean }[];
  cooldowns: number[];
  charge: number;
  boss: { hp: number; max: number } | null;
};

const hudOf = (w: World): Hud => {
  const hero = activeHero(w);
  const b = boss(w);
  return {
    phase: w.phase,
    wave: w.wave,
    enemies: w.enemies.filter((e) => !e.dead).length,
    time: w.time,
    kos: w.kos,
    active: w.active,
    heroes: w.heroes.map((h) => ({ hp: Math.ceil(h.hp), max: h.maxHp, dead: h.dead })),
    cooldowns: [...hero.cooldowns],
    charge: hero.charge,
    boss: b ? { hp: b.hp, max: b.maxHp } : null,
  };
};

type Options = {
  canvas: HTMLCanvasElement;
  numbers: HTMLElement;
  assets: Assets;
  team: { kit: ArenaHero; stats: Stats }[];
  start: number;
  seed: string;
  calm: boolean;
  onHud: (hud: Hud) => void;
  onPause: () => void;
};

export class ArenaGame {
  readonly controls: Controls;
  readonly world: World;
  readonly stage: Stage;
  private frame = 0;
  private last = 0;
  private debt = 0;
  private hudAt = 0;
  private paused = false;
  private readonly observer: ResizeObserver;

  constructor(private readonly o: Options) {
    this.controls = new Controls(o.onPause);
    this.world = createWorld(o.team, o.seed, o.start);
    this.stage = new Stage(o.canvas, o.numbers, o.assets, o.calm);
    this.stage.prepare(this.world);
    this.observer = new ResizeObserver(() => this.stage.resize());
    this.observer.observe(o.canvas);
    o.onHud(hudOf(this.world));
    this.frame = requestAnimationFrame(this.tick);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.controls.release();
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    // Un fotogramma lento non fa saltare avanti il combattimento.
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    this.advance(dt);
  };

  /** Avanza di `dt` secondi e disegna. */
  advance(dt: number) {
    if (!this.paused) {
      this.debt += dt;
      while (this.debt >= STEP) {
        this.debt -= STEP;
        this.stage.remember(this.world);
        step(this.world, this.controls.read());
        for (const e of this.world.events.splice(0)) this.stage.show(this.world, e);
      }
    }
    this.stage.render(this.world, dt, this.paused, this.debt / STEP);
    this.hudAt += dt;
    if (this.hudAt > 0.09 || (ended(this.world) && this.hudAt > 0)) {
      this.hudAt = 0;
      this.o.onHud(hudOf(this.world));
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.stage.dispose();
  }
}
