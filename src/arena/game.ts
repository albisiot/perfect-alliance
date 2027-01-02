/** Ciclo di gioco dell'arena (D-091): fa avanzare le regole a passi fissi, disegna e racconta lo stato alla schermata. */
import type { TwistId } from '../application/field';
import type { Card } from './boons';
import { Controls } from './controls';
import type { Assets } from './figures';
import { auto, detailFor, gearUp, type Gear } from './cinema2/gear';
import { GRAPHICS_NAMES, isCinema2, LADDER, type Graphics, type Options as Tweaks } from './graphics';
import type { Keys } from './keys';
import type { Lab } from './lab';
import { MISSIONS, type MissionId } from './missions';
import { Stage } from './stage';
import { pathsOf, skyOf } from './terrain';
import { taskOf, type Task } from './task';
import { SPECIALISTS } from './troops';
import { activeHero, alive, boss, cooldownOf, createWorld, ended, NO_INPUT, step, STEP, type Teammate, type World } from './world';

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
  /** Che cosa manca per superare la tappa, dove non basta battere tutti. */
  task: Task | null;
  /** Fotogrammi al secondo degli ultimi istanti. */
  fps: number;
  /** Carte fra cui scegliere (vuoto se non è il momento) e potenziamenti già presi. */
  cardsDue: boolean;
  offer: Card[];
  boons: Card[];
};

const hudOf = (w: World, fps = 0): Hud => {
  const hero = activeHero(w);
  const b = boss(w);
  return {
    phase: w.phase,
    wave: w.wave,
    enemies: alive(w).length,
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
    task: taskOf(w),
    fps,
    cardsDue: w.cardsDue,
    offer: w.offer,
    boons: [...w.boons],
  };
};

type Options = {
  /** Dove va la tela: se ne crea una nuova ogni volta che la grafica va rifatta da capo. */
  host: HTMLElement;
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
  graphics: Graphics;
  /** Voci della grafica forzate dal giocatore, e ciò che serve a Cinema 2.0, già scaricato. */
  tweaks?: Tweaks;
  gear?: Gear | null;
  /** Solo nel Graphics Lab. */
  lab?: Lab;
  onHud: (hud: Hud) => void;
  onPause: () => void;
};

export class ArenaGame {
  readonly controls: Controls;
  readonly world: World;
  stage: Stage;
  private gear: Gear | null;
  private readonly heroes: string[];
  /** Fotogrammi al secondo al massimo (0: nessun limite), e quanto dura in media un fotogramma. */
  private limit: number;
  private pace = 1 / 60;
  /** Cresce a ogni cambio di grafica: vale solo l'ultimo chiesto. */
  private turn = 0;
  private graphics: Graphics;
  private lost = 0;
  private over = false;
  private frame = 0;
  private last = 0;
  private debt = 0;
  private hudAt = 0;
  private paused = false;
  private readonly observer: ResizeObserver;

  constructor(private readonly o: Options) {
    this.controls = new Controls(o.onPause, o.keys);
    this.world = createWorld(o.team, o.seed, o.start, o.mission, { twist: o.twist });
    this.graphics = o.graphics;
    this.gear = o.gear ?? null;
    this.heroes = o.team.map((t) => t.kit.heroId);
    this.limit = detailFor(o.graphics, o.tweaks ?? {}).fps;
    this.observer = new ResizeObserver(() => this.stage.resize());
    this.observer.observe(o.host);
    this.stage = this.mount(o.graphics);
    // Le strade dell'arena si calcolano adesso, non quando arriva il primo nemico o il boss.
    pathsOf(this.world.map);
    if (MISSIONS[o.mission].waves.some((v) => v.boss)) pathsOf(this.world.map, 'big');
    if (o.team.some((t) => t.kit.flies)) pathsOf(skyOf(this.world.map));
    o.onHud(hudOf(this.world));
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Tela e scena nuove per la partita in corso: la partita non se ne accorge. */
  private mount(graphics: Graphics): Stage {
    this.graphics = graphics;
    const canvas = document.createElement('canvas');
    this.o.host.replaceChildren(canvas);
    try {
      // Se la Cinema 2.0 non si è potuta scaricare, si disegna con la prima.
      const stage = new Stage(canvas, this.o.numbers, this.o.assets, this.o.calm, this.world, this.gear || !isCinema2(graphics) ? graphics : 'one', this.gear);
      stage.prepare(this.world);
      this.o.lab?.dress(stage);
      canvas.addEventListener('webglcontextlost', () => this.stage === stage && void this.recover());
      return stage;
    } catch (e) {
      if (!this.gear) throw e;
      this.gear = null;
      return this.mount(graphics);
    }
  }

  /** Il dispositivo si è ripreso la scheda grafica, di solito per la memoria: si riparte, più leggeri se la qualità è automatica. */
  private async recover() {
    if (this.over || this.lost++ > 2) return;
    const turn = ++this.turn;
    if (this.graphics === 'auto') auto.step = Math.min(LADDER.length - 1, Math.max(0, auto.step) + 2);
    // Le immagini erano sulla scheda grafica: si riaprono da quelle già scaricate.
    const gear = this.gear && (await gearUp(this.graphics, this.gear.options, this.world.mission, this.heroes));
    if (turn !== this.turn) return;
    this.gear = gear;
    this.stage.dispose();
    this.stage = this.mount(this.graphics);
  }

  /** Cambia grafica anche a metà partita. La scena si rifà solo se serve. */
  async setGraphics(graphics: Graphics, tweaks: Tweaks = {}) {
    const turn = ++this.turn;
    const before = this.gear;
    const gear = await gearUp(graphics, tweaks, this.world.mission, this.heroes, before);
    if (turn !== this.turn) return;
    this.gear = gear;
    this.limit = detailFor(graphics, tweaks).fps;
    if (gear && before && gear.kit === before.kit && gear.people === before.people) {
      this.graphics = graphics;
      return this.stage.regear(gear);
    }
    this.stage.dispose();
    this.stage = this.mount(graphics);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.controls.release();
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    // Un fotogramma lento non fa saltare avanti il combattimento.
    if (this.limit && now - this.last < 1000 / this.limit - 4) return;
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.pace += (dt - this.pace) * 0.06;
    this.last = now;
    this.controls.poll();
    this.advance(dt);
  };

  /** Avanza di `dt` secondi e disegna. */
  advance(dt: number) {
    this.o.lab?.fly(dt, this.controls.thumb.move);
    if (!this.paused) {
      this.debt += dt;
      while (this.debt >= STEP) {
        this.debt -= STEP;
        this.stage.remember(this.world);
        this.o.lab?.before(this.world);
        // Con la telecamera libera i comandi muovono quella.
        step(this.world, this.o.lab?.eye ? NO_INPUT : this.controls.read());
        for (const e of this.world.events.splice(0)) this.stage.show(this.world, e);
      }
    }
    this.stage.render(this.world, dt, this.paused, this.debt / STEP);
    this.hudAt += dt;
    if (this.hudAt > 0.09 || (ended(this.world) && this.hudAt > 0)) {
      this.hudAt = 0;
      this.o.onHud(hudOf(this.world, this.fps));
    }
  }

  get fps() {
    return Math.round(1 / Math.max(0.001, this.pace));
  }
  /** La qualità che si sta davvero disegnando: con l'Automatica cambia da sola. */
  get quality() {
    if (!isCinema2(this.graphics)) return GRAPHICS_NAMES[this.graphics];
    if (!this.gear) return `${GRAPHICS_NAMES.one} (la 2.0 non si è caricata)`;
    if (this.graphics !== 'auto') return GRAPHICS_NAMES[this.graphics];
    const { quality, scale } = LADDER[auto.step];
    return `${GRAPHICS_NAMES[quality]}, ${Math.round(scale * 100)}%`;
  }
  /** Immagine del fotogramma di adesso. */
  capture(): Promise<Blob | null> {
    this.stage.render(this.world, 0, true, this.debt / STEP);
    return this.stage.shot();
  }

  dispose() {
    this.over = true;
    this.turn++;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.stage.dispose();
  }
}
