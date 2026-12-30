/**
 * I segni che fanno riconoscere il mestiere di un nemico (D-105), uguali qualunque sia il suo aspetto: scudo davanti,
 * fucile, bomba sollevata sopra la testa, croce, molle ai piedi. Si attaccano alla figura e si riusano con lei.
 */
import * as THREE from 'three';
import { ball, box } from './costume';
import { cyl, ring } from './parts';
import { additive, bright } from './scene-kit';
import { SPECIALISTS, type Specialist } from './troops';
import type { Fighter } from './world';

type Parts = { group: THREE.Group; update: (f: Fighter, clock: number, turn: number) => void };

/** Superfici e materiali comuni a tutti i segni di una partita. */
class Kit {
  private readonly made = new Map<string, THREE.BufferGeometry | THREE.Material>();
  private get<T extends THREE.BufferGeometry | THREE.Material>(key: string, make: () => T): T {
    if (!this.made.has(key)) this.made.set(key, make());
    return this.made.get(key) as T;
  }
  solid(name: string, geometry: () => THREE.BufferGeometry, color: number, glow = 0) {
    return new THREE.Mesh(this.get(name, geometry), this.get(`solido-${color}-${glow}`, () => new THREE.MeshToonMaterial({ color, emissive: color, emissiveIntensity: glow })));
  }
  light(name: string, geometry: () => THREE.BufferGeometry, color: number, opacity = 0.9) {
    return new THREE.Mesh(this.get(name, geometry), this.get(`luce-${color}-${opacity}`, () => additive(bright(color), opacity)));
  }
  dispose() {
    for (const x of this.made.values()) x.dispose();
    this.made.clear();
  }
}

const MAKE: Record<Specialist, (kit: Kit) => Parts> = {
  guard(kit) {
    const group = new THREE.Group();
    const { color } = SPECIALISTS.guard;
    const plate = new THREE.Group();
    plate.add(kit.solid('scudo', () => box(1.05, 1.15, 0.09), 0x2c4a78, 0.25), kit.light('scudo-bordo', () => box(1.17, 1.27, 0.05), color, 0.55), kit.light('scudo-stella', () => ball(0.17, 1), color));
    plate.children[2].position.z = 0.07;
    group.add(plate);
    let down = 0;
    return {
      group,
      update: (f) => {
        // Abbassato finché resta aperto: si vede quando conviene colpire.
        down += ((f.open > 0 || f.stun > 0 ? 1 : 0) - down) * 0.25;
        plate.position.set(down * 0.75, 1.05 - down * 0.35, 0.58 - down * 0.5);
        plate.rotation.set(0, down * 1.45, 0);
      },
    };
  },
  shooter(kit) {
    const group = new THREE.Group();
    const { color } = SPECIALISTS.shooter;
    const barrel = kit.solid('canna', () => cyl(0.09, 0.13, 1.1).rotateX(Math.PI / 2), 0xb85a3a, 0.2);
    const stock = kit.solid('calcio', () => box(0.2, 0.28, 0.4), 0x4a2c2a);
    const tip = kit.light('bocca', () => ring(0.12, 0.04, 16), color);
    barrel.position.set(0.2, 1.38, 0.55);
    stock.position.set(0.2, 1.32, 0);
    tip.position.set(0.2, 1.38, 1.12);
    group.add(barrel, stock, tip);
    return { group, update: (f, clock) => tip.scale.setScalar(f.action ? 1.8 + Math.sin(clock * 30) * 0.4 : 0.8) };
  },
  bomber(kit) {
    const group = new THREE.Group();
    const { color } = SPECIALISTS.bomber;
    const bomb = kit.solid('bomba', () => ball(0.36, 2), color, 0.35);
    const band = kit.solid('bomba-fascia', () => ring(0.35, 0.06, 24), 0x2a1018);
    const fuse = kit.light('miccia', () => ball(0.13, 1), 0xffc04a);
    bomb.position.set(0, 2.4, 0);
    band.position.copy(bomb.position);
    band.rotation.x = Math.PI / 2;
    fuse.position.set(0, 2.85, 0);
    group.add(bomb, band, fuse);
    return {
      group,
      update: (f, clock) => {
        const lit = f.action ? Math.min(1, f.action.time) : 0;
        fuse.scale.setScalar(0.9 + Math.sin(clock * (9 + lit * 30)) * (0.25 + lit * 0.5));
        bomb.scale.setScalar(1 + lit * 0.5);
        band.scale.setScalar(1 + lit * 0.5);
      },
    };
  },
  healer(kit) {
    const group = new THREE.Group();
    const { color } = SPECIALISTS.healer;
    const cross = new THREE.Group();
    // Pieno e non solo luce: da lontano deve restare la cosa più visibile del gruppo.
    cross.add(kit.solid('croce-v', () => box(0.17, 0.56, 0.12), color, 0.9), kit.solid('croce-o', () => box(0.56, 0.17, 0.12), color, 0.9), kit.light('croce-alone', () => ball(0.42, 1), color, 0.22));
    group.add(cross);
    return {
      group,
      update: (f, clock, turn) => {
        cross.position.y = 2.6 + Math.sin(clock * 3 + f.id) * 0.06;
        // Sempre di fronte a chi guarda.
        cross.rotation.y = -turn;
        cross.scale.setScalar(f.action ? 1.35 : 1);
      },
    };
  },
  leaper(kit) {
    const group = new THREE.Group();
    const { color } = SPECIALISTS.leaper;
    const loops = [0.07, 0.2, 0.33].map((y, i) => {
      const loop = kit.solid('molla', () => ring(0.45, 0.055, 24).rotateX(Math.PI / 2), color, 0.6);
      loop.position.y = y;
      loop.scale.setScalar(1 - i * 0.13);
      return loop;
    });
    group.add(...loops);
    return {
      group,
      update: (f, clock) => {
        // Si schiacciano mentre prende la rincorsa.
        const squash = f.action?.leap && f.action.time < f.action.leap.start ? 0.35 : 1 + Math.sin(clock * 6 + f.id) * 0.12;
        loops.forEach((l, i) => (l.position.y = 0.07 + i * 0.13 * squash));
      },
    };
  },
};

export class Badges {
  private readonly kit = new Kit();
  private readonly worn = new Map<number, { trade: Specialist; parts: Parts }>();
  private readonly spare = new Map<Specialist, Parts[]>();

  /** Mette il segno alla figura di un nemico; chi non ha un mestiere non ne ha. */
  wear(f: Fighter, figure: THREE.Object3D) {
    if (f.trade === 'plain') return;
    const parts = this.spare.get(f.trade)?.pop() ?? MAKE[f.trade](this.kit);
    figure.add(parts.group);
    this.worn.set(f.id, { trade: f.trade, parts });
  }

  update(f: Fighter, clock: number, turn: number) {
    const badge = this.worn.get(f.id);
    if (!badge) return;
    badge.parts.group.visible = !f.dead;
    if (!f.dead) badge.parts.update(f, clock, turn);
  }

  remove(id: number) {
    const badge = this.worn.get(id);
    if (!badge) return;
    this.worn.delete(id);
    badge.parts.group.removeFromParent();
    this.spare.set(badge.trade, [...(this.spare.get(badge.trade) ?? []), badge.parts]);
  }

  /** Quelli che serviranno, già pronti: uno per tipo resta in `keep` per preparare la scheda grafica. */
  prepare(crew: readonly Specialist[], each: number, keep: THREE.Object3D) {
    for (const trade of crew) {
      this.spare.set(trade, Array.from({ length: each }, () => MAKE[trade](this.kit)));
      keep.add(MAKE[trade](this.kit).group);
    }
  }

  dispose() {
    this.kit.dispose();
  }
}
