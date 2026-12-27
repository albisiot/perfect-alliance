/**
 * Compagni sullo sfondo (D-096): mentre si comanda un eroe, gli altri in piedi combattono più in basso, dove non si può
 * arrivare: isolotti, terrazze, piattaforme (`asides` in `maps.ts`). È solo atmosfera: guarda chi è in panchina e
 * nient'altro, non fa danni e non cambia il combattimento. Chi entra in campo lascia il posto a chi ne esce.
 */
import * as THREE from 'three';
import { lookOf, type Figure } from './figures';
import { STYLES } from './flight';
import { BASICS, type ArenaHero, type Move } from './kits';
import type { Aside } from './maps';
import { bright } from './scene-kit';
import type { Vec, World } from './world';

/** Ciò che serve dalla scena: figure pronte ed effetti. */
export type Backstage = {
  /** La figura di un eroe della squadra. */
  hero: (slot: number) => Figure;
  /** Uno sgherro fra quelli già pronti. */
  take: () => Figure;
  give: (figure: Figure) => void;
  ring: (p: Vec, radius: number, color: number, life: number, y: number) => void;
  trail: (from: Vec, to: Vec, color: number, width: number, life: number, y: number, end: number) => void;
  burst: (p: Vec, y: number, color: number, count: number, speed: number, floor: number) => void;
};

/** Quanto si vede: tutto, un solo sgherro per compagno e senza contorni, niente. I telefoni partono dal secondo. */
type Level = 'full' | 'light' | 'off';
const firstLevel = (): Level => (matchMedia('(pointer: coarse)').matches ? 'light' : 'full');
const FOES: Record<Level, number> = { full: 2, light: 1, off: 0 };
/** Sgherri finti da preparare per ogni compagno. */
export const foesEach = () => FOES[firstLevel()];

type Actor = {
  figure: Figure;
  shadow: THREE.Mesh;
  /** Posizione rispetto al centro della piattaforma; `y` sopra il suo pavimento. */
  x: number;
  z: number;
  y: number;
  facing: number;
  /** Secondi per cui è occupato, e fra quanti arriva il colpo che ha fatto partire. */
  busy: number;
  hit: number;
  strike: (() => void) | null;
  /** Attesa prima della prossima mossa, colpi che regge ancora, secondi da quando è caduto (−1 se è in piedi). */
  wait: number;
  life: number;
  gone: number;
  side: 1 | -1;
  /** Sta arrivando dall'alto. */
  landing: boolean;
};
type Bout = { slot: number; kit: ArenaHero; place: number; hero: Actor; foes: Actor[]; combo: number; seen: boolean };

/** Velocità dei passi e altezza da cui si arriva. */
const PACE = { hero: 3.4, foe: 2.4, circle: 1 };
const DROP = 5;
/** Un compagno si sposta su una piattaforma libera se è più vicina di almeno tanti metri. */
const CLOSER = 3;
const VEIL = 0.22;
/** Colpi che regge uno sgherro finto. */
const LIFE = 7;

const gapOf = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
const turnTo = (from: number, to: number, max: number) => from + Math.max(-max, Math.min(max, Math.atan2(Math.sin(to - from), Math.cos(to - from))));
const between = (a: number, b: number) => a + Math.random() * (b - a);

export class Sideshow {
  private readonly bouts: Bout[] = [];
  private readonly places: Aside[];
  private readonly shadow: THREE.Mesh;
  private readonly shadows: THREE.Mesh[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), 4);
  private readonly veil: THREE.Color;
  private level = firstLevel();
  private count = 0;

  constructor(private readonly scene: THREE.Scene, asides: Aside[], shadowTexture: THREE.Texture, private readonly back: Backstage) {
    this.places = asides;
    this.veil = (scene.background as THREE.Color).clone();
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
  }

  /** Disegna di meno, se si può: prima i dettagli, poi (`all`) i compagni interi. */
  lighten(all: boolean): boolean {
    if (this.level === (all ? 'off' : 'light') || this.level === 'off') return false;
    this.level = all ? 'off' : 'light';
    for (const b of this.bouts) for (const f of b.foes.splice(FOES[this.level])) this.dismiss(f, true);
    if (all) for (const b of this.bouts.splice(0)) this.dismiss(b.hero, false);
    return true;
  }

  /** Aggiorna i combattimenti finti; `at` è chi è in campo. */
  update(w: World, camera: THREE.PerspectiveCamera, at: Vec, dt: number) {
    if (this.level === 'off') return;
    this.reconcile(w, at);
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const seen = (place: number) => {
      const p = this.places[place];
      this.ball.center.set(p.x, p.y + 1, p.z);
      return this.frustum.intersectsSphere(this.ball);
    };
    for (const b of this.bouts) {
      b.seen = seen(b.place);
      if (!b.seen) {
        // Fuori vista raggiunge chi è in campo.
        const [best] = this.free(at);
        if (best !== undefined && gapOf(this.places[best], at) + CLOSER < gapOf(this.places[b.place], at)) {
          b.place = best;
          b.seen = seen(best);
          if (b.seen) this.enter(b);
        }
      }
      if (b.seen && dt) this.play(w, b, dt);
      this.draw(b, dt);
    }
  }

  /** Piattaforme libere, dalla più vicina. */
  private free(at: Vec): number[] {
    const used = new Set(this.bouts.map((b) => b.place));
    return this.places.map((_, i) => i).filter((i) => !used.has(i)).sort((a, b) => gapOf(this.places[a], at) - gapOf(this.places[b], at));
  }

  /** Un combattimento per ogni compagno in piedi che non è in campo. */
  private reconcile(w: World, at: Vec) {
    const missing = w.heroes.filter((h) => h.slot !== w.active && !h.dead).map((h) => h.slot);
    for (let i = this.bouts.length - 1; i >= 0; i--) {
      const b = this.bouts[i];
      const k = missing.indexOf(b.slot);
      if (k >= 0) missing.splice(k, 1);
    }
    for (let i = this.bouts.length - 1; i >= 0; i--) {
      const b = this.bouts[i];
      if (b.slot !== w.active && !w.heroes[b.slot].dead) continue;
      // Chi esce prende il posto di chi entra; se non c'è nessuno, il combattimento finisce.
      const next = missing.shift();
      if (next === undefined) {
        for (const f of b.foes) this.dismiss(f, true);
        this.dismiss(b.hero, false);
        this.bouts.splice(i, 1);
        continue;
      }
      this.dismiss(b.hero, false);
      Object.assign(b, { slot: next, kit: w.team[next].kit, hero: this.actor(this.back.hero(next)), combo: 0 });
      b.hero.y = DROP;
      b.hero.landing = true;
    }
    for (const slot of missing) {
      const place = this.free(at)[0];
      if (place === undefined) return;
      const b: Bout = { slot, kit: w.team[slot].kit, place, hero: this.actor(this.back.hero(slot)), foes: Array.from({ length: FOES[this.level] }, () => this.actor(this.back.take())), combo: 0, seen: false };
      this.bouts.push(b);
      b.foes.forEach((f, i) => {
        const a = b.place + i * 2.6;
        Object.assign(f, { x: Math.sin(a) * 1.7, z: Math.cos(a) * 1.7, side: i % 2 ? 1 : -1, wait: between(0.5, 2) });
      });
    }
  }

  private actor(figure: Figure): Actor {
    const shadow = this.shadows.pop() ?? this.shadow.clone();
    this.scene.add(figure.group, shadow);
    return { figure, shadow, x: 0, z: 0, y: 0, facing: Math.random() * 6, busy: 0, hit: 0, strike: null, wait: between(0, 0.6), life: LIFE, gone: -1, side: 1, landing: false };
  }

  private dismiss(a: Actor, foe: boolean) {
    a.shadow.removeFromParent();
    this.shadows.push(a.shadow);
    if (foe) this.back.give(a.figure);
  }

  /** Arrivano tutti dall'alto, uno dopo l'altro. */
  private enter(b: Bout) {
    [b.hero, ...b.foes].forEach((a, i) => Object.assign(a, { y: DROP + i * 2.5, landing: true, gone: -1, busy: 0, strike: null }));
  }

  // --- Copione ---

  private play(w: World, b: Bout, dt: number) {
    const { hero, foes } = b;
    for (const a of [hero, ...foes]) this.tick(b, a, dt);
    const won = w.phase === 'won';
    if (won) for (const f of foes) if (f.gone < 0) this.fall(b, f);
    if (hero.landing || hero.busy > 0) hero.figure.group.userData.speed = 0;
    else if (won) this.act(hero, 'Dance_Loop', { loop: true });
    else this.lead(b, dt);
    for (const f of foes) if (f.gone < 0 && !f.landing && f.busy <= 0) this.press(b, f, dt);
  }

  /** Tempi, colpi in arrivo, cadute e ritorni. */
  private tick(b: Bout, a: Actor, dt: number) {
    a.busy -= dt;
    a.wait -= dt;
    if (a.strike && (a.hit -= dt) <= 0) {
      const { strike } = a;
      a.strike = null;
      strike();
    }
    const flies = a === b.hero ? b.kit.flies : undefined;
    if (flies) {
      const close = a.busy > 0 && !BASICS[b.kit.role][0].ranged;
      a.y += (STYLES[flies].height * (close ? 0.5 : 1) - a.y) * Math.min(1, dt * 5);
      a.landing = false;
    } else if (a.landing) {
      a.y -= (4 + (DROP - Math.min(DROP, a.y)) * 2.5) * dt;
      if (a.y <= 0) {
        Object.assign(a, { y: 0, landing: false, busy: 0.3 });
        this.act(a, 'NinjaJump_Land', { rate: 1.5 });
        this.back.ring(this.world(b, a), 1.1, a === b.hero ? bright(lookOf(a.figure.id).rim) : 0xff3ea5, 0.35, this.places[b.place].y + 0.08);
      }
    }
    if (a.gone < 0) return;
    a.gone += dt;
    if (a.gone < 3.2) return;
    // Un altro prende il suo posto.
    const at = Math.random() * 6.3;
    a.figure.reset();
    Object.assign(a, { x: Math.sin(at) * 1.6, z: Math.cos(at) * 1.6, y: DROP, landing: true, gone: -1, life: LIFE, busy: 0, wait: between(0.4, 1.4) });
  }

  /** Il compagno va dal nemico più vicino e lo colpisce; ogni quattro colpi usa una sua mossa. */
  private lead(b: Bout, dt: number) {
    const { hero, kit } = b;
    const foe = b.foes.filter((f) => f.gone < 0 && !f.landing).sort((a, c) => gapOf(hero, a) - gapOf(hero, c))[0];
    if (!foe) return this.act(hero, lookOf(hero.figure.id).idle, { loop: true });
    const strikes = BASICS[kit.role];
    const reach = strikes[0].ranged ? 2.5 : 1.25;
    hero.facing = turnTo(hero.facing, Math.atan2(foe.x - hero.x, foe.z - hero.z), dt * 9);
    if (gapOf(hero, foe) > reach + 0.3) return this.walk(b, hero, hero.facing, PACE.hero, dt);
    if (hero.wait > 0) return this.act(hero, lookOf(hero.figure.id).idle, { loop: true });
    if (++b.combo % 5 === 0) return this.cast(b, kit.moves[Math.floor(Math.random() * 3)], foe);
    const s = strikes[(b.combo - 1) % strikes.length];
    const last = s === strikes.at(-1);
    this.act(hero, s.clip, { rate: s.rate });
    Object.assign(hero, { busy: s.duration, wait: s.duration + (last ? between(0.3, 0.8) : 0), hit: s.at });
    hero.strike = () => {
      if (s.ranged) this.back.trail(this.world(b, hero), this.world(b, foe), bright(lookOf(hero.figure.id).rim), 0.14, 0.2, this.high(b, hero), this.high(b, foe));
      this.blow(b, foe, last ? 2 : 1);
    };
  }

  /** Una mossa dell'eroe, semplificata: onda, raggio, scatto o luce addosso. */
  private cast(b: Bout, move: Move, foe: Actor) {
    const { hero } = b;
    const color = bright(move.color ?? lookOf(hero.figure.id).rim);
    const floor = this.places[b.place].y;
    this.act(hero, move.clip, { rate: move.rate });
    Object.assign(hero, { busy: move.duration, wait: move.duration + between(0.3, 0.7), hit: move.at });
    hero.strike = () => {
      const from = this.world(b, hero);
      switch (move.effect.type) {
        case 'chain': case 'line': case 'field': case 'charm': case 'mark':
          this.back.trail(from, this.world(b, foe), color, 0.4, 0.3, this.high(b, hero), this.high(b, foe));
          return this.blow(b, foe, 3);
        case 'dash': case 'warp': case 'flurry': {
          const far = gapOf(hero, foe) + 1;
          const to = this.inside(b, hero.x + Math.sin(hero.facing) * far, hero.z + Math.cos(hero.facing) * far);
          Object.assign(hero, to);
          this.back.trail(from, this.world(b, hero), color, 0.6, 0.3, this.high(b, hero), this.high(b, hero));
          return this.blow(b, foe, 3);
        }
        case 'shield': case 'regen': case 'vanish': case 'boost':
          this.back.ring(from, 1.2, color, 0.45, floor + 0.08);
          return this.back.burst(from, floor + 0.6, color, 8, 3, floor);
        default:
          this.back.ring(from, 2.4, color, 0.45, floor + 0.08);
          for (const f of b.foes) if (f.gone < 0 && !f.landing) this.blow(b, f, 2);
      }
    };
  }

  /** Lo sgherro gira intorno al compagno e ogni tanto attacca. */
  private press(b: Bout, f: Actor, dt: number) {
    const { hero } = b;
    const gap = gapOf(f, hero);
    const to = Math.atan2(hero.x - f.x, hero.z - f.z);
    f.facing = turnTo(f.facing, to, dt * 7);
    if (gap > 1.9) return this.walk(b, f, to, PACE.foe, dt);
    if (f.wait > 0) return this.walk(b, f, to + f.side * 1.5, PACE.circle, dt);
    this.act(f, 'Sword_Attack', { rate: 0.95 });
    Object.assign(f, { busy: 0.95, wait: 0.95 + between(1.4, 3), hit: 0.53, side: Math.random() < 0.5 ? 1 : -1 });
    f.strike = () => {
      hero.figure.hitFlash(0xff3048, 0.5);
      // Ogni tanto il colpo si sente.
      if (hero.busy <= 0 && Math.random() < 0.4) {
        hero.busy = 0.28;
        this.act(hero, 'Hit_Chest', { rate: 1.1 });
      }
    };
  }

  private blow(b: Bout, f: Actor, strength: number) {
    if (f.gone >= 0) return;
    const p = this.world(b, f);
    f.figure.hitFlash(0xffffff, 0.7);
    this.back.burst(p, this.high(b, f), lookOf(b.hero.figure.id).rim, 5, 3.4, this.places[b.place].y);
    const a = Math.atan2(f.x - b.hero.x, f.z - b.hero.z);
    Object.assign(f, this.inside(b, f.x + Math.sin(a) * 0.25 * strength, f.z + Math.cos(a) * 0.25 * strength));
    f.strike = null;
    if ((f.life -= strength) <= 0) return this.fall(b, f);
    f.busy = 0.35;
    this.act(f, 'Hit_Chest', { rate: 1.1 });
  }

  private fall(b: Bout, f: Actor) {
    Object.assign(f, { gone: 0, strike: null, busy: 0 });
    this.act(f, 'Death01', { rate: 1.6 });
    this.back.burst(this.world(b, f), this.high(b, f), 0xffb03b, 8, 4, this.places[b.place].y);
  }

  private walk(b: Bout, a: Actor, towards: number, speed: number, dt: number) {
    Object.assign(a, this.inside(b, a.x + Math.sin(towards) * speed * dt, a.z + Math.cos(towards) * speed * dt));
    a.figure.group.userData.speed = speed;
    if (a === b.hero && b.kit.flies) return this.act(a, lookOf(a.figure.id).idle, { loop: true }, speed);
    this.act(a, 'Jog_Fwd_Loop', { loop: true, rate: Math.max(0.45, speed / 4.6) / lookOf(a.figure.id).scale }, speed);
  }

  /** Il punto più vicino che sta sulla piattaforma. */
  private inside(b: Bout, x: number, z: number): Vec {
    const max = this.places[b.place].r - 0.7;
    const d = Math.hypot(x, z);
    return d <= max ? { x, z } : { x: (x / d) * max, z: (z / d) * max };
  }

  private world(b: Bout, a: Vec): Vec {
    const p = this.places[b.place];
    return { x: p.x + a.x, z: p.z + a.z };
  }

  /** Altezza del petto. */
  private high(b: Bout, a: Actor): number {
    return this.places[b.place].y + a.y + 1.1 * lookOf(a.figure.id).scale;
  }

  private act(a: Actor, clip: string, o: { loop?: boolean; rate?: number }, speed = 0) {
    a.figure.group.userData.speed = speed;
    a.figure.play(clip, { rate: o.rate, loop: !!o.loop, key: o.loop ? `sfondo-${clip}` : `sfondo-${++this.count}`, fade: o.loop ? 0.18 : 0.08 });
  }

  private draw(b: Bout, dt: number) {
    const p = this.places[b.place];
    for (const a of [b.hero, ...b.foes]) {
      const { group } = a.figure;
      group.visible = a.shadow.visible = b.seen;
      if (!b.seen) continue;
      const sink = a.gone > 1.8 ? (a.gone - 1.8) * 1.2 : 0;
      group.position.set(p.x + a.x, p.y + a.y - sink, p.z + a.z);
      group.rotation.y = a.facing;
      a.shadow.position.set(p.x + a.x, p.y + 0.04, p.z + a.z);
      a.shadow.scale.setScalar(Math.max(0.01, 1.5 * lookOf(a.figure.id).scale * Math.max(0.4, 1 - a.y * 0.15) * (1 - Math.min(1, sink))));
      // Un velo del colore del cielo li tiene sullo sfondo.
      a.figure.setState({ veil: this.veil, amount: VEIL, plain: this.level !== 'full' });
      if (dt) a.figure.update(dt, group.userData.speed ?? 0, a === b.hero && b.kit.flies ? Math.min(1, a.y / 0.6) : 0, a.busy > 0);
    }
  }
}
