// @vitest-environment happy-dom
/** Volo e compagni sullo sfondo nell'arena 3D (D-096): chi vola, dove passa, che cosa rischia, e uno sfondo che non cambia il combattimento. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Figure } from '../src/arena/figures.ts';
import { DEMO_TEAM, flightOf } from '../src/arena/kits.ts';
import { MISSIONS, MISSION_IDS, type MissionId } from '../src/arena/missions.ts';
import { Sideshow } from '../src/arena/sideshow.ts';
import { free, overVoid, SKY, skyOf } from '../src/arena/terrain.ts';
import { activeHero, adrift, createWorld, NO_INPUT, step, type ArenaEvent, type Input, type Vec, type World } from '../src/arena/world.ts';
import { getHero } from '../src/domain/catalog.ts';
import { bot, ON_FOOT, teamFor } from './arena-bot.ts';
import { realData } from './helpers.ts';

const data = realData();
/** Il primo vola, gli altri no. */
const team = teamFor(data, [{ heroId: 'astra-nova', role: 'assault' }, ...ON_FOOT.slice(1)]);
const FLYER = 0, WALKER = 1;

const input = (i: Partial<Input>): Input => ({ ...NO_INPUT, ...i });
const run = (w: World, seconds: number, i: Input = NO_INPUT) => {
  const events: ArenaEvent[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    step(w, i);
    events.push(...w.events.splice(0));
  }
  return events;
};
/** Prima tappa cominciata, senza rinforzi e con un solo nemico, stordito in un angolo: senza nessuno la tappa finirebbe. */
function calm(mission: MissionId, start = FLYER): World {
  const w = createWorld(team, 'volo', start, mission);
  while (w.phase === 'pause') step(w, NO_INPUT);
  w.enemies = w.enemies.slice(0, 1);
  Object.assign(w.enemies[0], { pos: { ...w.map.entries[0] }, stun: 1e6, hp: 1000, maxHp: 1000 });
  w.events = [];
  w.more = 1e6;
  return w;
}
/** Un nemico fermo in `pos`, che attacca fra `wait` secondi. */
function enemy(w: World, pos: Vec, wait = 99) {
  const g = createWorld(team, 'sgherro', FLYER);
  while (g.phase === 'pause') step(g, NO_INPUT);
  const f = Object.assign(g.enemies[0], { id: 900, pos: { ...pos }, hp: 1000, maxHp: 1000, wait });
  w.enemies.push(f);
  return f;
}
/** Da dove parte e dove arriva chi preme sempre dalla stessa parte. */
function walk(mission: MissionId, slot: number, from: Vec, move: Vec, seconds: number): Vec {
  const w = calm(mission, slot);
  activeHero(w).pos = { ...from };
  run(w, seconds, input({ move }));
  return activeHero(w).pos;
}

describe('chi vola', () => {
  it('vola chi ha il volo fra i poteri, e la scheda lo dice; gli altri camminano', () => {
    const flyers = data.heroes.filter((h) => flightOf(h));
    expect(flyers.length).toBeGreaterThan(20);
    expect(flyers.length).toBeLessThan(data.heroes.length / 4);
    for (const h of data.heroes) {
      const powers = h.powers.map((p) => p.powerId);
      if (powers.some((p) => /^volo|levitazione/.test(p))) expect(flightOf(h), h.id).toBeTruthy();
    }
    for (const { kit } of teamFor(data, flyers.map((h) => ({ heroId: h.id, role: 'assault' as const })))) {
      expect(kit.flies, kit.heroId).toBeTruthy();
      expect(kit.tagline.toLowerCase(), kit.heroId).toMatch(/^vola/);
    }
    for (const { kit } of teamFor(data, ON_FOOT)) expect(kit.flies, kit.heroId).toBeUndefined();
    // Nella squadra di prova qualcuno vola, così si vede subito.
    expect(DEMO_TEAM.some((s) => flightOf(getHero(data, s.heroId)))).toBe(true);
  });

  it('attraversa il vuoto fra le isole e fra i tetti, dove gli altri si fermano al bordo', () => {
    // Dall'isola di partenza verso l'isola a ovest, lontano dai ponti; dal primo tetto al secondo, fra le due passerelle.
    for (const [mission, from, move] of [['deliver', { x: 0, z: 9 }, { x: -1, z: 0 }], ['boss', { x: 6, z: -1.6 }, { x: 1, z: 0 }]] as const) {
      const map = MISSIONS[mission].map;
      const [flyer, walker] = [FLYER, WALKER].map((slot) => walk(mission, slot, from, move, 1.6));
      expect(overVoid(map, walker), mission).toBe(false);
      expect(Math.abs(flyer.x - from.x), mission).toBeGreaterThan(Math.abs(walker.x - from.x) + 1);
    }
    // E dall'altra parte ci arriva davvero.
    const there = walk('boss', FLYER, { x: 6, z: -1.6 }, { x: 1, z: 0 }, 2.4);
    expect(there.x).toBeGreaterThan(16);
    expect(overVoid(MISSIONS.boss.map, there)).toBe(false);
  });

  it('non va oltre pochi metri dal bordo, né attraverso gli ostacoli alti e i muri della stazione', { timeout: 60_000 }, () => {
    for (const mission of MISSION_IDS) {
      const { map } = MISSIONS[mission];
      const sky = skyOf(map);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const w = calm(mission);
        const hero = activeHero(w);
        for (let t = 0; t < 60 * 8; t++) {
          step(w, input({ move: { x: Math.sin(a), z: Math.cos(a) } }));
          w.events = [];
          expect(free(sky, hero.pos, hero.radius - 0.08), `${mission} ${k} ${hero.pos.x.toFixed(2)} ${hero.pos.z.toFixed(2)}`).toBe(true);
        }
        if (map.closed) expect(overVoid(map, hero.pos)).toBe(false);
      }
    }
    // Gli ostacoli alti ci sono ancora, quelli bassi no.
    for (const mission of MISSION_IDS) {
      const { map } = MISSIONS[mission];
      expect(skyOf(map).blocks).toEqual(map.blocks.filter((b) => b.h > SKY.over));
    }
    expect(MISSION_IDS.some((m) => MISSIONS[m].map.blocks.some((b) => b.h <= SKY.over))).toBe(true);
  });

  it('chi non vola ed entra al suo posto sopra il vuoto atterra sul pavimento più vicino', () => {
    const w = calm('boss');
    activeHero(w).pos = { x: 12.75, z: -1.6 };
    expect(adrift(w, activeHero(w))).toBe(true);
    step(w, input({ swap: WALKER }));
    expect(w.active).toBe(WALKER);
    expect(overVoid(w.map, activeHero(w).pos)).toBe(false);
  });

  it('il cristallo che gli cade di mano resta raggiungibile a piedi', () => {
    const w = calm('deliver');
    if (w.goal.kind !== 'deliver') throw new Error('manca la consegna');
    const hero = activeHero(w);
    const item = w.goal.items[0];
    hero.pos = { ...item.pos };
    step(w, NO_INPUT);
    expect(item.state).toBe('carried');
    hero.pos = { x: 7, z: -0.6 };
    expect(overVoid(w.map, hero.pos)).toBe(true);
    // Un sasso lo butta giù.
    hero.hp = 1;
    enemy(w, { x: 0, z: 0.9 }, 0);
    const events = run(w, 3);
    expect(hero.dead).toBe(true);
    const dropped = events.flatMap((e) => (e.type === 'drop' ? [free(w.map, e.pos, 0.5)] : []));
    expect(dropped).toEqual([true]);
  });

  it('sul vuoto non è al sicuro: i nemici gli tirano addosso, annunciandolo, e chi si sposta lo evita', () => {
    const shot = (move: Vec) => {
      const w = calm('boss');
      const hero = activeHero(w);
      hero.pos = { x: 12.75, z: -1.6 };
      enemy(w, { x: 7, z: -1.6 }, 0);
      const { hp } = hero;
      const events: ArenaEvent[] = [];
      let warned = false;
      for (let t = 0; t < 60 * 4 && !events.some((e) => e.type === 'splash'); t++) {
        step(w, warned ? input({ move }) : NO_INPUT);
        warned ||= w.zones.length > 0;
        events.push(...w.events.splice(0));
      }
      expect(warned).toBe(true);
      expect(events.map((e) => e.type)).toContain('hurl');
      return hp - hero.hp;
    };
    expect(shot({ x: 0, z: 0 })).toBeGreaterThan(0);
    expect(shot({ x: 0, z: -1 })).toBe(0);
  });

  it('a terra i nemici lo combattono come gli altri, senza tirare niente', () => {
    const w = calm('boss');
    activeHero(w).pos = { x: 0, z: 0 };
    enemy(w, { x: 5, z: 0 }, 0);
    expect(run(w, 4).some((e) => e.type === 'hurl')).toBe(false);
  });
});

describe('compagni sullo sfondo', () => {
  /** Una figura finta: basta per seguire il copione, senza grafica. */
  const figure = (id: string) => ({ id, group: new THREE.Group(), play: vi.fn(), update: vi.fn(), setState: vi.fn(), hitFlash: vi.fn(), reset: vi.fn() }) as unknown as Figure;
  function stageFor(w: World) {
    const heroes = w.team.map(({ kit }) => figure(kit.heroId));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0);
    const foes = new Set<Figure>();
    const back = {
      hero: (slot: number) => heroes[slot],
      take: () => { const f = figure('sgherro'); foes.add(f); return f; },
      give: (f: Figure) => { f.group.removeFromParent(); foes.delete(f); },
      ring: vi.fn(), trail: vi.fn(), burst: vi.fn(),
    };
    const show = new Sideshow(scene, w.map.asides, new THREE.Texture(), back);
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 300);
    const look = () => {
      const { pos } = activeHero(w);
      camera.position.set(pos.x, 60, pos.z + 1);
      camera.lookAt(pos.x, 0, pos.z);
      camera.updateMatrixWorld();
      show.update(w, camera, pos, 1 / 60);
    };
    /** Chi si vede combattere più in basso. */
    const seen = () => heroes.flatMap((f, slot) => (f.group.parent && f.group.visible && f.group.position.y < 0 ? [slot] : []));
    return { show, heroes, back, look, seen, foes };
  }

  it('le piattaforme stanno fuori dal campo e più in basso, staccate fra loro, e bastano per tutta la panchina', () => {
    for (const id of MISSION_IDS) {
      const { map } = MISSIONS[id];
      expect(map.asides.length, id).toBeGreaterThanOrEqual(team.length - 1);
      map.asides.forEach((a, i) => {
        expect(overVoid(map, a), `${id} ${i}`).toBe(true);
        expect(a.y, `${id} ${i}`).toBeLessThan(-1.5);
        for (const b of map.asides.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${id} ${i}`).toBeGreaterThan(a.r + b.r);
      });
    }
  });

  it('il combattimento è lo stesso con o senza di loro', () => {
    for (const id of MISSION_IDS) {
      const [plain, watched] = [0, 1].map(() => createWorld(team, 'uguale', FLYER, id));
      const { look, back } = stageFor(watched);
      for (let t = 0; t < 60 * 25; t++) {
        step(plain, bot(plain));
        step(watched, bot(watched));
        expect(watched.events).toEqual(plain.events);
        look();
        plain.events = [];
        watched.events = [];
      }
      // Il numero di un'azione serve solo alle animazioni e cresce da un mondo all'altro.
      const state = (list: World['heroes']) => JSON.stringify(list, (name, value) => (name === 'key' ? undefined : value));
      expect(state(watched.heroes)).toBe(state(plain.heroes));
      expect(state(watched.enemies)).toBe(state(plain.enemies));
      // Intanto loro combattono davvero, per finta.
      expect(back.burst.mock.calls.length, id).toBeGreaterThan(20);
    }
  }, 20_000);

  it('combatte chi aspetta: chi entra in campo lascia il posto a chi esce, chi cade non si vede più', () => {
    const w = calm('deliver');
    const { look, seen, heroes } = stageFor(w);
    look();
    expect(seen()).toEqual([1, 2, 3, 4]);
    const { x, z } = heroes[WALKER].group.position;
    step(w, input({ swap: WALKER }));
    look();
    expect(w.active).toBe(WALKER);
    const here = heroes[FLYER].group.position;
    expect(Math.hypot(here.x - x, here.z - z)).toBeLessThan(5.2);
    for (let t = 0; t < 120; t++) look();
    expect(seen().filter((s) => s !== WALKER)).toEqual([0, 2, 3, 4]);
    Object.assign(w.heroes[2], { hp: 0, dead: true });
    heroes[2].group.visible = false;
    look();
    expect(seen().filter((s) => s !== WALKER)).toEqual([0, 3, 4]);
  });

  it('se il dispositivo fatica si alleggerisce: prima metà degli sgherri, poi niente', () => {
    const w = calm('deliver');
    const { show, look, foes } = stageFor(w);
    look();
    expect(foes.size).toBe(8);
    expect([show.lighten(false), show.lighten(false)]).toEqual([true, false]);
    expect(foes.size).toBe(4);
    expect([show.lighten(true), show.lighten(true)]).toEqual([true, false]);
    look();
    expect(foes.size).toBe(0);
  });
});
