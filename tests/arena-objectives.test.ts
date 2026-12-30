/** Obiettivi di fuga, conquista, sabotaggio, scorta e caccia (D-106): come si superano, che cosa li ferma e che cosa si legge. Senza grafica. */
import { describe, expect, it } from 'vitest';
import { TWIST_IDS } from '../src/application/field.ts';
import { MISSIONS, MISSION_IDS, type MissionId } from '../src/arena/missions.ts';
import { alongRoad, goalTarget, LAVA, MACHINE, RIDE, SLIDE, ZONE_RADIUS } from '../src/arena/objectives.ts';
import { taskOf } from '../src/arena/task.ts';
import { free, pathsOf } from '../src/arena/terrain.ts';
import { activeHero, alive, createWorld, ended, NO_INPUT, step, type ArenaEvent, type Fighter, type Goal, type Input, type Vec, type World } from '../src/arena/world.ts';
import { bot, ON_FOOT, teamFor } from './arena-bot.ts';
import { realData } from './helpers.ts';

const data = realData();
const team = teamFor(data, ON_FOOT);
const VOLTARIA = 0, GOLEM = 1;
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
const names = (events: ArenaEvent[]) => events.map((e) => e.type);
type Kind = 'escape' | 'capture' | 'sabotage' | 'escort' | 'hunt';
/** Tappa cominciata senza nemici né rinforzi: restano solo le cose della missione. */
function calm<K extends Kind>(mission: K, wave = 0, start = GOLEM) {
  const w = createWorld(team, 'obiettivi', start, mission as MissionId, { crew: [] });
  w.wave = wave;
  while (w.phase === 'pause') step(w, NO_INPUT);
  w.enemies = w.enemies.filter((e) => e.kind === 'object' || e.quarry);
  w.events = [];
  w.more = 1e6;
  return { w, hero: activeHero(w), goal: w.goal as Extract<Goal, { kind: K }> };
}
/** Uno sgherro in `pos` che non attacca. */
function grunt(w: World, pos: Vec, more: Partial<Fighter> = {}) {
  const g = createWorld(team, 'sgherro', 0, 'boss', { crew: [] });
  while (g.phase === 'pause') step(g, NO_INPUT);
  const f = Object.assign(g.enemies[0], { id: 900 + w.enemies.length, pos: { ...pos }, hp: 1000, maxHp: 1000, wait: 99, speed: 0 }, more);
  w.enemies.push(f);
  return f;
}
/** Un colpo solo, che la toglie di mezzo se la vita è 1. */
const strike = (w: World, f: Fighter, from: Vec) => {
  Object.assign(activeHero(w), { pos: { ...from }, facing: Math.atan2(f.pos.x - from.x, f.pos.z - from.z), action: null });
  return run(w, 0.8, input({ attack: true }));
};

describe('scappa dalla lava', () => {
  it('la frana chiude la strada alla squadra, non ai nemici; abbattuta quella si arriva al rifugio e la tappa è superata', () => {
    const { w, hero, goal } = calm('escape');
    const slide = goal.slide!;
    expect(slide.pos).toEqual(w.map.slides![0]);
    expect(slide.hp).toBe(SLIDE.hp);
    expect(goalTarget(w)).toEqual(slide.pos);
    const near = pathsOf(w.map).toward(slide.pos, w.map.start);
    const towards = { x: slide.pos.x - near.x, z: slide.pos.z - near.z };
    hero.pos = { x: slide.pos.x - 4, z: slide.pos.z + 0.6 };
    run(w, 3, input({ move: { x: towards.x / Math.hypot(towards.x, towards.z), z: towards.z / Math.hypot(towards.x, towards.z) } }));
    expect(dist(hero.pos, slide.pos)).toBeGreaterThan(SLIDE.radius);

    const foe = grunt(w, { x: slide.pos.x + 4, z: slide.pos.z - 0.6 }, { speed: 4 });
    for (let t = 0; t < 60 * 4 && dist(foe.pos, hero.pos) > 2; t++) step(w, NO_INPUT);
    expect(dist(foe.pos, hero.pos)).toBeLessThan(2.1);
    w.enemies = [slide];

    slide.hp = 1;
    expect(names(strike(w, slide, { x: slide.pos.x - SLIDE.radius - 0.8, z: slide.pos.z + 0.4 }))).toContain('shatter');
    expect(slide.dead).toBe(true);
    // I nemici rimasti non contano: conta arrivare.
    grunt(w, w.map.entries[0]);
    expect(goalTarget(w)).toEqual(w.map.shelters![0]);
    hero.pos = { ...w.map.shelters![0] };
    expect(names(run(w, 0.1))).toContain('clear');
    expect(w).toMatchObject({ phase: 'pause', wave: 1 });
  });

  it('la lava parte alle spalle, segue la strada, brucia la squadra e i nemici, e si ferma prima del rifugio', () => {
    const { w, hero, goal } = calm('escape');
    expect(goal.front).toBeCloseTo(alongRoad(w.map, w.map.start) - LAVA.behind, 0);
    hero.hp = hero.maxHp;
    const foe = grunt(w, { x: hero.pos.x + 1.6, z: hero.pos.z });
    run(w, 5);
    expect(hero.hp).toBe(hero.maxHp);
    run(w, 14);
    expect(alongRoad(w.map, hero.pos)).toBeLessThan(goal.front);
    expect(hero.hp).toBeLessThan(hero.maxHp);
    expect(foe.hp).toBeLessThan(1000 - LAVA.foes);
    hero.pos = { ...w.map.shelters![0] };
    Object.assign(hero, { hp: hero.maxHp });
    const end = alongRoad(w.map, hero.pos) - LAVA.stop;
    run(w, 60);
    expect(goal.front).toBeCloseTo(end, 5);
    expect(hero.hp).toBe(hero.maxHp);
  });

  it('ogni rifugio sta più in alto della sua frana, e la strada fino alla cima è una sola', () => {
    const { map } = MISSIONS.escape;
    const road = map.shelters!.flatMap((s, i) => [alongRoad(map, map.slides![i]), alongRoad(map, s)]);
    expect([...road].sort((a, b) => a - b)).toEqual(road);
    expect(road.at(-1)).toBeGreaterThan(90);
    expect(map.shelters!.length).toBe(MISSIONS.escape.waves.length);
    expect(map.slides!.length).toBe(MISSIONS.escape.waves.length);
  });
});

describe('conquista le zone', () => {
  it('si riempie stando dentro; un nemico nel cerchio la ferma ma non la svuota; fuori non succede niente', () => {
    const { w, hero, goal } = calm('capture', 1);
    const [zone, other] = goal.zones;
    const { count, hold } = MISSIONS.capture.waves[1];
    expect(goal.zones.length).toBe(count);
    expect(dist(zone.pos, other.pos)).toBeGreaterThan(ZONE_RADIUS * 2);
    hero.pos = { ...zone.pos };
    run(w, 2);
    expect(zone.held).toBeCloseTo(2, 1);
    expect(goalTarget(w)).toEqual(zone.pos);
    const foe = grunt(w, { x: zone.pos.x + 1.5, z: zone.pos.z });
    run(w, 1);
    expect(goal.contested).toBe(true);
    expect(taskOf(w)).toMatchObject({ alarm: true, count: `Zone 0/${count}` });
    expect(zone.held).toBeCloseTo(2, 1);
    foe.dead = true;
    hero.pos = { x: zone.pos.x, z: zone.pos.z + ZONE_RADIUS + 1.5 };
    run(w, 1);
    expect(goal.contested).toBe(false);
    expect(zone.held).toBeCloseTo(2, 1);

    hero.pos = { ...zone.pos };
    expect(names(run(w, hold! - 1.8))).toContain('deliver');
    expect(goalTarget(w)).toEqual(other.pos);
    expect(taskOf(w)!.count).toBe(`Zone 1/${count}`);
    expect(w.phase).toBe('fight');
    hero.pos = { ...other.pos };
    run(w, hold! + 0.2);
    expect(w).toMatchObject({ phase: 'pause', wave: 2 });
  });
});

describe('sabota le macchine', () => {
  it('a zero vanno in sovraccarico, danno il tempo di allontanarsi e poi esplodono, anche addosso ai nemici', () => {
    for (const stay of [false, true]) {
      const { w, hero, goal } = calm('sabotage');
      const [machine] = goal.machines;
      const foe = grunt(w, { x: machine.pos.x + 1.5, z: machine.pos.z + 1.5 });
      const safe = grunt(w, { x: machine.pos.x + MACHINE.blast.radius + 2, z: machine.pos.z });
      Object.assign(machine, { hp: 1, wait: 99 });
      const events = strike(w, machine, { x: machine.pos.x, z: machine.pos.z + 1.9 });
      expect(names(events)).toContain('overload');
      expect(machine).toMatchObject({ hp: 0, dead: false });
      expect(taskOf(w)).toMatchObject({ alarm: true, count: 'Macchine 1/1' });
      Object.assign(hero, { hp: hero.maxHp, action: null, safe: 0, pos: stay ? { x: machine.pos.x, z: machine.pos.z + 2 } : { ...w.map.start } });
      foe.hp = safe.hp = 1000;
      const after = run(w, MACHINE.blast.at);
      expect(names(after)).toEqual(expect.arrayContaining(['shatter', 'clear']));
      expect(hero.hp < hero.maxHp).toBe(stay);
      expect(after.some((e) => e.type === 'hit' && e.target === foe.id && e.amount === MACHINE.blast.foes)).toBe(true);
      expect(after.some((e) => e.type === 'hit' && e.target === safe.id)).toBe(false);
    }
  });

  it('da vicino si difendono con una scarica annunciata a terra; da lontano no', () => {
    const { w, hero, goal } = calm('sabotage');
    const [machine] = goal.machines;
    hero.pos = { ...w.map.start };
    if (dist(hero.pos, machine.pos) > MACHINE.pulse.near) expect(names(run(w, 3))).not.toContain('hit');
    hero.pos = { x: machine.pos.x, z: machine.pos.z + 2 };
    let told = 0;
    for (let t = 0; t < 60 * 6 && hero.hp === hero.maxHp; t++) {
      told += w.zones.some((z) => z.owner === machine.id) ? 1 / 60 : 0;
      step(w, NO_INPUT);
    }
    expect(hero.hp).toBeLessThan(hero.maxHp);
    expect(told).toBeGreaterThan(0.9);
  });
});

describe('scorta il mezzo', () => {
  it('va avanti solo con la squadra vicina e la strada libera, fino alla fermata', () => {
    const { w, hero, goal } = calm('escort');
    const { ward } = goal;
    const beside = () => (hero.pos = { x: ward.pos.x, z: ward.pos.z + 3.4 });
    beside();
    const from = ward.pos.x;
    run(w, 2);
    expect(goal.state).toBe('go');
    expect(ward.pos.x - from).toBeCloseTo(RIDE.speed * 2, 0);

    const foe = grunt(w, { x: ward.pos.x + 4, z: ward.pos.z });
    let at = ward.pos.x;
    run(w, 1);
    expect(goal.state).toBe('blocked');
    expect(taskOf(w)).toMatchObject({ alarm: true, lost: false });
    expect(ward.pos.x).toBeCloseTo(at, 1);
    // Di fianco lo può rovinare, ma non lo ferma.
    foe.pos = { x: ward.pos.x, z: ward.pos.z - 2.6 };
    beside();
    run(w, 1);
    expect(goal.state).toBe('go');

    foe.dead = true;
    hero.pos = { x: ward.pos.x - RIDE.with - 4, z: ward.pos.z };
    if (!free(w.map, hero.pos, 0.5)) hero.pos = { x: ward.pos.x + RIDE.with + 4, z: ward.pos.z };
    at = ward.pos.x;
    run(w, 1);
    expect(goal.state).toBe('wait');
    expect(ward.pos.x).toBeCloseTo(at, 1);

    for (let t = 0; t < 60 * 30 && w.wave === 0; t++) {
      beside();
      step(w, NO_INPUT);
    }
    expect(w.wave).toBe(1);
    expect(dist(ward.pos, w.map.route![1])).toBeLessThan(0.6);
  });

  it('nessuno gli passa attraverso, e se si rompe la missione è persa con la squadra ancora in piedi', () => {
    const { w, hero, goal } = calm('escort');
    const { ward } = goal;
    hero.pos = { x: ward.pos.x, z: ward.pos.z + 3.4 };
    run(w, 1, input({ move: { x: 0, z: -1 } }));
    expect(hero.pos.z - ward.pos.z).toBeGreaterThan(RIDE.side + hero.radius - 0.08);
    // Senza la squadra vicina sta fermo, e chi lo cerca lo colpisce.
    hero.pos = { x: ward.pos.x + RIDE.with + 4, z: 2 };
    ward.hp = 1;
    grunt(w, { x: ward.pos.x, z: ward.pos.z - 2.2 }, { hunts: true, wait: 0, speed: 4 });
    run(w, 5);
    expect(ward.dead).toBe(true);
    expect(w.phase).toBe('lost');
    expect(taskOf(w)!.lost).toBe(true);
    expect(w.heroes.some((h) => !h.dead)).toBe(true);
  });
});

describe('trova i bersagli', () => {
  it('aspettano lontano e nascosti finché non ci si avvicina; a metà vita scappano, una volta sola, verso un altro nascondiglio', () => {
    const { w, hero, goal } = calm('hunt', 0, VOLTARIA);
    const [mark] = goal.marks;
    const den = { ...mark.pos };
    expect(dist(hero.pos, den)).toBeGreaterThan(9);
    hero.pos = pathsOf(w.map).closest(MISSIONS.hunt.map.hideouts!.reduce((a, b) => (dist(b, den) > dist(a, den) ? b : a)));
    run(w, 3);
    expect(mark.pos).toEqual(den);
    expect(goalTarget(w)).toEqual(mark.pos);

    hero.maxHp = hero.hp = 1e6;
    hero.pos = pathsOf(w.map).closest({ x: den.x + 4, z: den.z });
    run(w, 1);
    expect(mark.quarry!.awake).toBe(true);
    mark.hp = mark.maxHp * 0.4;
    // Prima finisce l'attacco che aveva cominciato.
    const flees: ArenaEvent[] = [];
    for (let t = 0; t < 60 * 4 && !mark.quarry!.ran; t++) flees.push(...run(w, 1 / 60));
    expect(flees).toEqual(expect.arrayContaining([expect.objectContaining({ type: 'curse', text: 'Scappa!' })]));
    expect(taskOf(w)).toMatchObject({ alarm: true, count: 'Cavalieri 0/1' });
    const before = dist(mark.pos, hero.pos);
    run(w, 3);
    expect(dist(mark.pos, hero.pos)).toBeGreaterThan(before + 4);
    run(w, 6);
    expect(mark.quarry!.den).toBeNull();
    // Raggiunto, combatte fino alla fine.
    expect(run(w, 4)).not.toEqual(expect.arrayContaining([expect.objectContaining({ text: 'Scappa!' })]));
    Object.assign(mark, { hp: 1, safe: 0 });
    grunt(w, w.map.entries[0]);
    const events = strike(w, mark, { x: mark.pos.x, z: mark.pos.z + 1.2 });
    expect(mark.dead).toBe(true);
    expect(names(events)).toContain('clear');
  });
});

describe('tutte le missioni', () => {
  it('ogni tappa dice che cosa fare, in poche parole, e la freccia indica un posto in cui si arriva', { timeout: 60_000 }, () => {
    for (const id of MISSION_IDS) {
      if (id === 'boss') continue;
      const w = createWorld(team, 'freccia', 0, id);
      let shown = 0;
      for (let t = 0; t < 60 * 40 && !ended(w); t++) {
        step(w, bot(w));
        w.events.length = 0;
        if (w.phase !== 'fight' || t % 10) continue;
        const task = taskOf(w)!;
        expect(task.hint.length, `${id}: ${task.hint}`).toBeLessThan(48);
        for (const g of task.gauges) expect(g.value >= 0 && g.value <= 1, `${id} ${g.name}`).toBe(true);
        const to = goalTarget(w);
        if (to) expect(Number.isFinite(pathsOf(w.map).length(activeHero(w).pos, to)), id).toBe(true);
        shown += to ? 1 : 0;
      }
      expect(shown, id).toBeGreaterThan(30);
    }
  });

  it('gli imprevisti vanno d’accordo con ogni obiettivo: la partita va avanti e nessuno finisce fuori dal campo', { timeout: 60_000 }, () => {
    for (const [i, twist] of TWIST_IDS.entries()) {
      for (const id of [MISSION_IDS[3 + (i % 5)], MISSION_IDS[3 + ((i + 2) % 5)]]) {
        const w = createWorld(team, `insieme${i}`, i % 5, id, { twist });
        while (w.time < 40 && !ended(w)) {
          step(w, bot(w));
          w.events.length = 0;
          for (const f of [activeHero(w), ...alive(w)]) expect(Number.isFinite(f.pos.x + f.pos.z + f.hp), `${id} ${twist}`).toBe(true);
        }
        expect(w.kos, `${id} ${twist}`).toBeGreaterThan(3);
        if (!w.team[w.active].kit.flies) expect(free(w.map, activeHero(w).pos, 0.3), `${id} ${twist}`).toBe(true);
      }
    }
  });
});
