/** Ciclo di gioco dell'arena (D-091): fa avanzare le regole a passi fissi, disegna e racconta lo stato alla schermata. */
import type { TwistId } from '../application/field';
import type { Card } from './boons';
import { Controls } from './controls';
import type { Assets } from './figures';
import type { Keys } from './keys';
import { MISSIONS, type MissionId } from './missions';
import { Stage } from './stage';
import { pathsOf, skyOf } from './terrain';
import { SPECIALISTS } from './troops';
import { activeHero, boss, carried, cooldownOf, createWorld, ended, step, STEP, threatened, type Teammate, type World } from './world';

/** Ciò che serve ai riquadri sullo schermo; cambia una decina di volte al secondo. */
export type Hud = {
  phase: World['phase'];
  wave: number;
  enemies: number;
  time: number;
  kos: number;
  active: number;
  heroes: { hp: number; max: number; dead: boolean }[];
  /** Mosse di chi è in campo: secondi mancanti, ricarica intera, migliorata da un potenziamento. L'ultima è la finale. */
  moves: { left: number; wait: number; plus: boolean }[];
  charge: number;
  boss: { hp: number; max: number } | null;
  /** Attacco speciale che il superboss sta facendo, e come si schiva. */
  special: { name: string; tip: string } | null;
  /** Nemici di un mestiere appena incontrato, e come si battono. */
  notice: { name: string; tip: string } | null;
  /** Secondi rimasti contro il tempo; `late`: è finito. */
  left: number | null;
  late: boolean;
  /** Posto di chi non può scendere in campo. */
  locked: number | null;
  /** Cristalli consegnati e da consegnare, e se ce n'è uno in mano. */
  crystals: { done: number; total: number; inHand: boolean } | null;
  /** Vita di chi va protetto, parte del quadro già riparata (0–1) e se ha un nemico addosso. */
  ward: { hp: number; max: number; work: number; alarm: boolean } | null;
  /** Carte fra cui scegliere (vuoto se non è il momento) e potenziamenti già presi. */
  cardsDue: boolean;
  offer: Card[];
  boons: Card[];
};

const hudOf = (w: World): Hud => {
  const hero = activeHero(w);
  const b = boss(w);
  const { goal } = w;
  return {
    phase: w.phase,
    wave: w.wave,
    enemies: w.enemies.filter((e) => !e.dead).length,
    time: w.time,
    kos: w.kos,
    active: w.active,
    heroes: w.heroes.map((h) => ({ hp: Math.ceil(h.hp), max: h.maxHp, dead: h.dead })),
    moves: ([0, 1, 2, 3] as const).map((i) => ({
      left: i === 3 ? 0 : hero.cooldowns[i],
      wait: i === 3 ? 0 : cooldownOf(w, w.active, i),
      plus: w.boons.some((b) => b.id === 'move' && b.slot === w.active && b.move === i),
    })),
    charge: hero.charge,
    boss: b ? { hp: b.hp, max: b.maxHp } : null,
    special: b && !b.dead && w.telling > 0 ? (w.foe.special ?? null) : null,
    notice: w.notice && SPECIALISTS[w.notice.trade],
    left: w.left,
    late: w.late,
    locked: w.locked,
    crystals: goal.kind === 'deliver' ? { done: goal.items.filter((i) => i.state === 'done').length, total: goal.items.length, inHand: !!carried(w) } : null,
    ward: goal.kind === 'protect' ? { hp: goal.ward.hp, max: goal.ward.maxHp, work: Math.min(1, goal.work / MISSIONS[w.mission].waves[w.wave].work!), alarm: threatened(w) } : null,
    cardsDue: w.cardsDue,
    offer: w.offer,
    boons: [...w.boons],
  };
};

type Options = {
  canvas: HTMLCanvasElement;
  numbers: HTMLElement;
  assets: Assets;
  team: Teammate[];
  start: number;
  mission: MissionId;
  twist: TwistId | null;
  seed: string;
  calm: boolean;
  /** Tasti scelti dal giocatore. */
  keys: Keys;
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
    this.controls = new Controls(o.onPause, o.keys);
    this.world = createWorld(o.team, o.seed, o.start, o.mission, { twist: o.twist });
    this.stage = new Stage(o.canvas, o.numbers, o.assets, o.calm, this.world);
    this.stage.prepare(this.world);
    // Le strade dell'arena si calcolano adesso, non quando arriva il primo nemico o il boss.
    pathsOf(this.world.map);
    if (MISSIONS[o.mission].waves.some((v) => v.boss)) pathsOf(this.world.map, 'big');
    if (o.team.some((t) => t.kit.flies)) pathsOf(skyOf(this.world.map));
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
    this.controls.poll();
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
