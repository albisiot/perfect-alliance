/**
 * Missioni e campi dell'arena 3D (D-094, D-095, D-106): muri, ponti e percorsi, consegna dei cristalli, protezione del
 * tecnico, senza grafica. Gli altri obiettivi sono in `arena-objectives.test.ts`, la difficoltà in `arena-balance.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import type { ArenaMap, Box } from '../src/arena/maps.ts';
import { GATE_RADIUS, MISSIONS, MISSION_IDS, POST_RADIUS, type MissionId } from '../src/arena/missions.ts';
import { free, pathsOf, settle, sight } from '../src/arena/terrain.ts';
import { hunting, threatened } from '../src/arena/objectives.ts';
import { activeHero, boss, carried, createWorld, CROWD, heightOf, NO_INPUT, step, wardOf, type ArenaEvent, type Input, type Vec, type World } from '../src/arena/world.ts';
import { bot, ON_FOOT, play, teamFor } from './arena-bot.ts';
import { realData } from './helpers.ts';

const data = realData();
const team = teamFor(data, ON_FOOT);
const VOLTARIA = 0, GOLEM = 1, LUMEN = 4;
/** Per i test che giocano molte partite intere. */
const MANY_GAMES = 60_000;

const input = (i: Partial<Input>): Input => ({ ...NO_INPUT, ...i });
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (w: World, seconds: number, i: Input = NO_INPUT) => {
  const events: ArenaEvent[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    step(w, i);
    events.push(...w.events.splice(0));
  }
  return events;
};
/** Prima tappa già cominciata, senza nemici e senza rinforzi in arrivo. */
function calm(mission: MissionId, start = VOLTARIA): World {
  // Solo picchiatori: i mestieri dei nemici si provano in arena-troops.
  const w = createWorld(team, 'missione', start, mission, { crew: [] });
  while (w.phase === 'pause') step(w, NO_INPUT);
  w.enemies = [];
  w.events = [];
  w.more = 1e6;
  return w;
}
const items = (w: World) => (w.goal.kind === 'deliver' ? w.goal.items : []);
/** Uno sgherro a `pos`, già girato verso `facing`, che non attacca finché non lo si dice. */
function grunt(w: World, pos: Vec, facing = 0) {
  const g = createWorld(team, 'sgherro', 0);
  while (g.phase === 'pause') step(g, NO_INPUT);
  const f = Object.assign(g.enemies[0], { id: 900 + w.enemies.length, pos: { ...pos }, facing, hp: 1000, maxHp: 1000, wait: 99 });
  w.enemies.push(f);
  return f;
}

describe('campi delle missioni', () => {
  it('ogni missione ha il titolo di una del catalogo e un campo in cui tutto si raggiunge', () => {
    for (const id of MISSION_IDS) {
      const { title, map, waves, more } = MISSIONS[id];
      expect(data.missions.map((m) => m.title), id).toContain(title);
      const lists = [map.entries, map.spots, map.posts, map.zones, map.machines, map.hideouts, map.route, map.shelters, map.slides];
      // Sul vulcano e sul ponte si va da una parte all'altra; negli altri campi si gira intorno alla partenza.
      const far = map.shelters || map.route ? 130 : 45;
      for (const p of [map.start, map.gate, map.ward, ...lists.flatMap((l) => l ?? [])].filter((p) => !!p)) {
        expect(free(map, p, 0.7), `${id} ${p.x} ${p.z}`).toBe(true);
        expect(pathsOf(map).length(map.start, p), `${id} ${p.x} ${p.z}`).toBeLessThan(far);
      }
      // Un varco lontano c'è sempre, ovunque sia l'eroe: nessuno compare addosso.
      for (const p of pathsOf(map).cells) expect(map.entries.filter((e) => dist(e, p) > 7).length, `${id} ${p.x} ${p.z}`).toBeGreaterThanOrEqual(3);
      expect(waves.length, id).toBeGreaterThanOrEqual(4);
      for (const v of waves) {
        expect(v.grunts + v.chiefs, id).toBeLessThanOrEqual(CROWD);
        expect(!!v.items, id).toBe(!!map.gate);
        expect(!!v.work, id).toBe(!!map.posts);
        expect(!!v.hold, id).toBe(!!map.zones);
        // Tutti i cristalli devono avere un posto diverso, e così zone, macchine e bersagli.
        const places = map.spots ?? map.zones ?? map.machines ?? map.hideouts;
        expect(v.items ?? v.count ?? 0, id).toBeLessThanOrEqual(places?.length ?? 0);
      }
      // Una tappa che non finisce quando cadono tutti ha bisogno dei rinforzi, altrimenti si vince senza combattere.
      expect(!!more, id).toBe(!waves.at(-1)!.boss);
    }
  });

  it('i rinforzi arrivano finché la tappa non è finita, mai oltre il massimo in scena; contro il boss non ce ne sono', { timeout: MANY_GAMES }, () => {
    for (const id of MISSION_IDS) {
      const w = calm(id);
      grunt(w, w.map.entries[0]);
      w.more = 1;
      let most = 0;
      for (let t = 0; t < 60 * 40; t++) {
        for (const h of w.heroes) h.hp = h.maxHp;
        if (wardOf(w)) wardOf(w)!.hp = wardOf(w)!.maxHp;
        // La lava farebbe fuori anche loro.
        if (w.goal.kind === 'escape') w.goal.front = -99;
        step(w, NO_INPUT);
        w.events = [];
        most = Math.max(most, w.enemies.filter((e) => e.kind !== 'object').length);
      }
      if (id === 'boss') expect(most).toBe(1);
      else {
        expect(most, id).toBeGreaterThan(CROWD - 4);
        expect(most, id).toBeLessThanOrEqual(CROWD);
      }
    }
  });
});

describe('muri, ponti e percorsi', () => {
  const [rift, astral, eclipse, volcano, bridge, park] = (['deliver', 'protect', 'boss', 'escape', 'escort', 'capture'] as const).map((id) => MISSIONS[id].map);
  const FAR = 150;

  /** Metri fatti seguendo la strada da `from` a `to`: `FAR` se non ci arriva. */
  const walk = (map: ArenaMap, size: 'small' | 'big', r: number, from: Vec, to: Vec) => {
    const p = { ...from };
    let walked = 0;
    for (; dist(p, to) > 0.5 && walked < FAR; walked += 0.1) {
      const next = pathsOf(map, size).toward(p, to);
      const d = dist(p, next) || 1;
      p.x += ((next.x - p.x) / d) * 0.1;
      p.z += ((next.z - p.z) / d) * 0.1;
      settle(map, p, r);
    }
    return walked;
  };

  it('ovunque uno finisca, resta sul pavimento e fuori dagli ostacoli, e da lì torna alla partenza', { timeout: MANY_GAMES }, () => {
    const wrong: string[] = [];
    for (const map of [rift, astral, eclipse, volcano, bridge, park]) {
      const edge = (axis: 'x' | 'z', side: 1 | -1) => side * Math.max(...map.floors.map((f) => side * f[axis] + ('r' in f ? f.r : Math.hypot((f as Box).w, (f as Box).d) / 2))) + side * 3;
      const [x0, x1, z0, z1] = [edge('x', -1), edge('x', 1), edge('z', -1), edge('z', 1)];
      for (const [size, r] of map === eclipse ? ([['small', 0.45], ['big', 0.95]] as const) : ([['small', 0.45], ['small', 0.6]] as const)) {
        const seen = new Set<string>();
        for (let x = x0; x < x1; x += 0.7) {
          for (let z = z0; z < z1; z += 0.7) {
            const p = { x, z };
            settle(map, p, r);
            // Interessano i bordi e gli angoli: chi era già in un posto buono non si è mosso. Ogni posto una volta sola.
            const at = `${p.x.toFixed(0)}, ${p.z.toFixed(0)} raggio ${r}`;
            if ((p.x === x && p.z === z) || seen.has(at)) continue;
            seen.add(at);
            if (!free(map, p, r - 0.1) || walk(map, size, r, p, map.start) >= FAR) wrong.push(at);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('seguendo la strada si arriva da ogni varco a ogni altro, senza uscire dai pavimenti', { timeout: MANY_GAMES }, () => {
    for (const [map, size, r] of [[rift, 'small', 0.6], [astral, 'small', 0.6], [eclipse, 'big', 0.95], [volcano, 'small', 0.6], [bridge, 'small', 0.6], [park, 'small', 0.6]] as const) {
      for (const from of map.entries) {
        for (const to of map.entries) expect(walk(map, size, r, from, to), `da ${from.x}, ${from.z} a ${to.x}, ${to.z}`).toBeLessThan(pathsOf(map, size).length(from, to) * 1.15 + 2);
      }
    }
  });

  it('i muri della stazione fermano i colpi a distanza; il vuoto fra isole e tetti no', () => {
    // Dalla sala alla stanza del reattore: attraverso il muro no, dalla porta sì.
    expect(sight(astral, { x: -6, z: -5 }, { x: -13, z: -5 })).toBe(false);
    expect(sight(astral, { x: -6, z: 0 }, { x: -13, z: 0 })).toBe(true);
    expect(sight(rift, { x: 0, z: 8 }, { x: 10, z: -2 })).toBe(true);
    expect(pathsOf(rift).length({ x: -13, z: -3 }, { x: 0, z: 2.5 })).toBeGreaterThan(20);
    expect(sight(eclipse, { x: 8, z: 0 }, { x: 17, z: 0 })).toBe(true);
    // La cabina delle scale invece ferma tutto.
    expect(sight(eclipse, { x: 28.4, z: -10 }, { x: 28.4, z: -4 })).toBe(false);

    const w = calm('protect', LUMEN);
    const hero = activeHero(w);
    hero.pos = { x: -6, z: -5 };
    const foe = grunt(w, { x: -12.6, z: -5 });
    run(w, 3, input({ attack: true }));
    expect(foe.hp).toBe(foe.maxHp);
    Object.assign(hero, { pos: { x: -6, z: 0 }, action: null });
    Object.assign(foe, { pos: { x: -12.6, z: 0 }, wait: 99 });
    run(w, 0.9, input({ attack: true }));
    expect(foe.hp).toBeLessThan(foe.maxHp);
  });

  it('i nemici passano da porte e ponti per raggiungere l’eroe', () => {
    for (const [id, from] of [['deliver', { x: -20, z: -4 }], ['protect', { x: -17.5, z: -15.5 }], ['boss', { x: 32, z: 0 }]] as const) {
      const w = calm(id);
      const hero = activeHero(w);
      const foe = grunt(w, from);
      let outside = 0;
      for (let t = 0; t < 60 * 14 && dist(foe.pos, hero.pos) > 3.2; t++) {
        step(w, NO_INPUT);
        if (!free(w.map, foe.pos, foe.radius - 0.1)) outside++;
      }
      expect(dist(foe.pos, hero.pos), id).toBeLessThan(3.3);
      expect(outside, id).toBe(0);
    }
  });

  it('chi sta sull’altro tetto non è al sicuro dal boss: salta, e atterra dove ha segnato', () => {
    const w = calm('boss');
    const hero = activeHero(w);
    const foe = Object.assign(grunt(w, { x: 8, z: 0 }), { kind: 'boss', radius: 0.95, wait: 0, hp: 4000, maxHp: 4000 });
    expect(boss(w)).toBe(foe);
    hero.pos = { x: 18, z: 0 };
    let high = 0;
    let landed: Vec | null = null;
    for (let t = 0; t < 60 * 3 && !landed; t++) {
      step(w, NO_INPUT);
      high = Math.max(high, heightOf(foe));
      const smash = w.events.splice(0).find((e) => e.type === 'smash');
      if (smash) landed = smash.pos;
    }
    expect(high).toBeGreaterThan(2);
    expect(landed && dist(landed, { x: 18, z: 0 })).toBeLessThan(0.5);
    run(w, 0.1);
    expect(dist(foe.pos, landed!)).toBeLessThan(0.5);
    expect(heightOf(foe)).toBe(0);
  });
});

describe('recupera e consegna', () => {
  it('si raccoglie passandoci sopra, si va appena più piano, si consegna al portale e la tappa finisce', () => {
    const w = calm('deliver');
    const hero = activeHero(w);
    const east = (seconds: number) => {
      hero.pos = { x: -4, z: -15 };
      run(w, seconds, input({ move: { x: 1, z: 0 } }));
      return hero.pos.x + 4;
    };
    const free = east(0.5);
    expect(items(w).length).toBe(MISSIONS.deliver.waves[0].items);
    expect(carried(w)).toBeUndefined();
    items(w)[0].pos = { ...hero.pos };
    expect(run(w, 0.1).map((e) => e.type)).toContain('pickup');
    expect(carried(w)).toBeTruthy();
    expect(east(0.5) / free).toBeCloseTo(0.85, 1);

    const last = grunt(w, { x: 0, z: 12 });
    hero.pos = { x: w.map.gate!.x, z: w.map.gate!.z + GATE_RADIUS - 0.3 };
    const kos = w.kos;
    const seen = run(w, 0.1).map((e) => e.type);
    expect(seen).toEqual(expect.arrayContaining(['deliver', 'clear']));
    // Chi è rimasto viene spazzato via, ma non conta fra i nemici sconfitti.
    expect(last.dead).toBe(true);
    expect(w.kos).toBe(kos);
    expect(w).toMatchObject({ phase: 'pause', wave: 1 });
    run(w, 1.5);
    expect(w.phase).toBe('choice');
    expect(items(w).length).toBe(1);
    run(w, 2.5, input({ pick: 1 }));
    expect(items(w).map((i) => i.state)).toEqual(Array(MISSIONS.deliver.waves[1].items).fill('ground'));
  });

  it('un colpo pesante lo fa cadere, uno normale o un cambio di eroe no; caduto, si riprende dopo un attimo', () => {
    const w = calm('deliver', GOLEM);
    const take = () => {
      items(w)[0].pos = { ...activeHero(w).pos };
      run(w, 1.2);
      expect(carried(w)).toBeTruthy();
    };
    take();
    step(w, input({ swap: VOLTARIA }));
    run(w, 0.4);
    expect(w.active).toBe(VOLTARIA);
    expect(carried(w)).toBeTruthy();

    // Uno sgherro picchia piano, il caposquadra annuncia una zona rossa e fa cadere il cristallo.
    const foe = grunt(w, { x: activeHero(w).pos.x, z: activeHero(w).pos.z + 1.2 }, Math.PI);
    foe.wait = 0;
    const light = run(w, 1.5);
    expect(light.some((e) => e.type === 'hit' && e.onHero && !e.heavy)).toBe(true);
    expect(light.map((e) => e.type)).not.toContain('drop');
    Object.assign(foe, { kind: 'chief', wait: 0, action: null });
    let dropped = false;
    for (let t = 0; t < 60 * 6 && !dropped; t++) {
      Object.assign(activeHero(w), { hp: activeHero(w).maxHp, safe: 0 });
      step(w, NO_INPUT);
      dropped = w.events.splice(0).some((e) => e.type === 'drop');
    }
    expect(dropped).toBe(true);
    expect(carried(w)).toBeUndefined();
    w.enemies = [];
    w.zones = [];
    run(w, 0.3);
    expect(carried(w)).toBeUndefined();
    take();

    // Chi cade a terra lo lascia lì.
    Object.assign(grunt(w, { x: activeHero(w).pos.x, z: activeHero(w).pos.z + 1.2 }, Math.PI), { wait: 0 });
    Object.assign(activeHero(w), { hp: 1, safe: 0 });
    expect(run(w, 1.5).map((e) => e.type)).toEqual(expect.arrayContaining(['ko', 'drop']));
  });
});

describe('proteggi qualcuno', () => {
  it('il tecnico raggiunge da solo ogni quadro e lo ripara; superata la tappa recupera un po’ di vita', () => {
    const w = calm('protect');
    const ward = wardOf(w)!;
    const { posts } = w.map;
    MISSIONS.protect.waves.forEach((wave, i) => {
      ward.hp = ward.maxHp / 2;
      for (let t = 0; t < 60 * (wave.work! + 8) && w.phase === 'fight' && w.wave === i; t++) {
        w.enemies = [];
        w.more = 1e6;
        step(w, NO_INPUT);
      }
      expect(dist(ward.pos, posts![i]), `quadro ${i + 1}`).toBeLessThan(POST_RADIUS + ward.radius + 0.3);
      if (i === 3) return expect(w.phase).toBe('won');
      expect(w.wave).toBe(i + 1);
      run(w, 1.5);
      expect(ward.hp / ward.maxHp).toBeCloseTo(0.85, 1);
      while (w.phase !== 'fight') step(w, input({ pick: 1 }));
    });
  });

  it('con un nemico vicino non lavora; colpito, il nemico se la prende con l’eroe', () => {
    const w = calm('protect');
    const ward = wardOf(w)!;
    const work = () => (w.goal.kind === 'protect' ? w.goal.work : 0);
    run(w, 5);
    const before = work();
    expect(before).toBeGreaterThan(1);
    const foe = grunt(w, { x: ward.pos.x + 1.6, z: ward.pos.z });
    foe.hunts = true;
    if (w.goal.kind === 'protect') w.goal.zap = 99;
    run(w, 1);
    expect(threatened(w)).toBe(true);
    expect(work()).toBeCloseTo(before, 1);

    // Finché insegue il tecnico resta lì; dopo un colpo va dall'eroe.
    const hero = activeHero(w);
    hero.pos = { x: -13.6, z: 2 };
    const near = dist(foe.pos, hero.pos);
    run(w, 1);
    expect(dist(foe.pos, hero.pos)).toBeGreaterThan(near - 2);
    foe.lured = 5;
    run(w, 2);
    expect(dist(foe.pos, hero.pos)).toBeLessThan(near / 2);
    run(w, 1);
    expect(work()).toBeGreaterThan(before);
  });

  it('assediato, il tecnico si difende con una scossa: stordisce chi ha intorno e lo manda dall’eroe, poi deve ricaricarsi', () => {
    const w = calm('protect');
    const ward = wardOf(w)!;
    run(w, 7);
    activeHero(w).pos = { x: -13, z: 4 };
    const near = [1.5, 2.2, 3.4].map((d) => Object.assign(grunt(w, { x: ward.pos.x + d, z: ward.pos.z + 0.3 }), { hunts: true }));
    const far = Object.assign(grunt(w, { x: ward.pos.x + 7.5, z: ward.pos.z }), { hunts: true, speed: 0 });
    expect(near.every(hunting)).toBe(true);
    expect(run(w, 0.1).filter((e) => e.type === 'zap').length).toBe(1);
    for (const f of near) {
      expect(f.stun).toBeGreaterThan(1);
      expect(hunting(f)).toBe(false);
    }
    expect(far.stun).toBe(0);
    expect(hunting(far)).toBe(true);
    const later = () => {
      for (const f of near) Object.assign(f, { pos: { x: ward.pos.x + 1.6, z: ward.pos.z + 0.3 }, stun: 0 });
      return run(w, 1).some((e) => e.type === 'zap');
    };
    for (let i = 0; i < 9; i++) expect(later(), `dopo ${i + 1} secondi`).toBe(false);
    expect(later() || later()).toBe(true);
  });

  it('se il tecnico cade si perde, anche con la squadra intera; le cure di squadra valgono pure per lui', () => {
    const w = calm('protect', LUMEN);
    const ward = wardOf(w)!;
    ward.hp = ward.maxHp * 0.3;
    // La finale di Lumen rialza e cura tutti.
    activeHero(w).charge = 100;
    step(w, input({ cast: 3 }));
    run(w, 1.5);
    expect(ward.hp).toBeGreaterThan(ward.maxHp * 0.4);

    ward.hp = 1;
    if (w.goal.kind === 'protect') w.goal.zap = 99;
    Object.assign(grunt(w, { x: ward.pos.x + 1.2, z: ward.pos.z }, -Math.PI / 2), { hunts: true, wait: 0 });
    // Zik sta andando al primo quadro: lo raggiunge solo quando si ferma.
    run(w, 4);
    expect(ward.dead).toBe(true);
    expect(w.phase).toBe('lost');
    expect(w.heroes.every((h) => !h.dead)).toBe(true);
  });
});

describe('partite ripetibili', () => {
  it('stesso seed e stessi comandi, stessa missione', { timeout: MANY_GAMES }, () => {
    const sum = (w: World) => [w.phase, w.time, w.kos, JSON.stringify(w.goal), ...w.heroes.map((h) => h.hp)];
    for (const id of MISSION_IDS) expect(sum(play(team, 'uguale', 0, bot, 45, id))).toEqual(sum(play(team, 'uguale', 0, bot, 45, id)));
  });
});
