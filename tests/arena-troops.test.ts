/** Mestieri dei nemici e imprevisti dell'arena (D-105): come combattono, come si battono e che cosa cambia ogni imprevisto. Senza grafica. */
import { describe, expect, it } from 'vitest';
import { TWIST_IDS, type TwistId } from '../src/application/field.ts';
import { DUEL_IDS, MISSIONS, MISSION_IDS, type MissionId } from '../src/arena/missions.ts';
import { crewOf, SPECIALISTS, TRADES, type Specialist, type Trade } from '../src/arena/troops.ts';
import { activeHero, createWorld, CROWD, inZone, NO_INPUT, step, type ArenaEvent, type Fighter, type Input, type Vec, type World } from '../src/arena/world.ts';
import { bot, novice, ON_FOOT, play, teamFor } from './arena-bot.ts';
import { realData } from './helpers.ts';

const data = realData();
const team = teamFor(data, ON_FOOT);
const GOLEM = 1, LUMEN = 4;
const MANY_GAMES = 60_000;
const input = (i: Partial<Input>): Input => ({ ...NO_INPUT, ...i });
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (w: World, seconds: number, i: Input | ((w: World) => Input) = NO_INPUT) => {
  const events: ArenaEvent[] = [];
  for (let t = 0; t < seconds * 60 && w.phase !== 'lost'; t++) {
    step(w, typeof i === 'function' ? i(w) : i);
    events.push(...w.events.splice(0));
  }
  return events;
};
const hits = (events: ArenaEvent[], id: number) => events.filter((e) => e.type === 'hit' && e.target === id).map((e) => (e.type === 'hit' ? e.amount : 0));

/** Prima ondata cominciata, eroe in mezzo al campo che regge qualsiasi colpo, nessun nemico. */
function field(twist: TwistId | null = null, mission: MissionId = 'boss', start = GOLEM) {
  const w = createWorld(team, 'mestieri', start, mission, { twist, crew: [] });
  while (w.phase !== 'fight') step(w, input({ pick: 0 }));
  w.enemies = [];
  w.events = [];
  w.boons = [];
  w.more = 1e6;
  const hero = activeHero(w);
  Object.assign(hero, { hp: 1e6, maxHp: 1e6, facing: 0 });
  return { w, hero };
}
/** Un nemico di quel mestiere a `gap` metri davanti all'eroe, girato verso di lui. */
function add(w: World, trade: Trade, gap: number, more: Partial<Fighter> = {}): Fighter {
  const g = createWorld(team, 'mestieri', 0, 'boss', { crew: [] });
  while (!g.enemies.length) step(g, NO_INPUT);
  const { pos } = activeHero(w);
  const f = Object.assign(g.enemies[0], { id: 800 + w.enemies.length, trade, pos: { x: pos.x, z: pos.z + gap }, facing: Math.PI, hp: 1000, maxHp: 1000, wait: 0 }, more);
  w.enemies.push(f);
  return f;
}
/** Esce di corsa dalle zone rosse, di lato. */
const flee = (w: World): Input => {
  const { pos, radius } = activeHero(w);
  const z = w.zones.find((x) => inZone(x, pos, radius + 0.3));
  return z ? input({ move: { x: 1, z: 0 } }) : NO_INPUT;
};

describe('chi si incontra', () => {
  it('ogni superboss ha i suoi due mestieri; il Cartello ne assolda ogni volta due diversi, e con il seed sempre gli stessi', () => {
    for (const id of DUEL_IDS) {
      const crew = crewOf(id, 'a');
      expect(new Set(crew).size, id).toBe(2);
      expect(crewOf(id, 'b')).toEqual(crew);
    }
    expect(new Set(DUEL_IDS.flatMap((id) => crewOf(id, ''))).size).toBe(TRADES.length);
    for (const id of MISSION_IDS) {
      const pairs = Array.from({ length: 200 }, (_, i) => crewOf(id, `s${i}`));
      for (const p of pairs) expect(new Set(p).size).toBe(2);
      expect(new Set(pairs.map((p) => p.join())).size, id).toBe(TRADES.length * (TRADES.length - 1));
      expect(crewOf(id, 's7')).toEqual(pairs[7]);
    }
  });

  it('nella prima ondata se ne conosce uno solo, poi arriva l’altro; mai troppi insieme, e il primo nemico è sempre un picchiatore', { timeout: MANY_GAMES }, () => {
    const most: Record<Specialist, number> = { shooter: 3, guard: 2, bomber: 3, healer: 1, leaper: 2 };
    for (const [i, mission] of [...MISSION_IDS, 'superboss-06' as const].entries()) {
      const w = createWorld(team, `turni${i}`, i % 5, mission);
      const seen: Set<Trade>[] = [];
      while (w.time < 200 && w.phase !== 'won' && w.phase !== 'lost') {
        const before = w.wave;
        step(w, bot(w));
        for (const e of w.events.splice(0)) if (e.type === 'wave') expect(w.enemies.find((f) => f.kind === 'grunt')!.trade).toBe('plain');
        for (const e of w.enemies) (seen[before] ??= new Set()).add(e.trade);
        for (const t of TRADES) expect(w.enemies.filter((e) => !e.dead && e.trade === t).length, `${mission} ${t}`).toBeLessThanOrEqual(most[t]);
      }
      expect([...seen[0]].filter((t) => t !== 'plain'), mission).toEqual([w.crew[0]]);
      expect([...new Set(seen.flatMap((s) => [...s]))].filter((t) => t !== 'plain').sort(), mission).toEqual([...w.crew].sort());
      for (const f of w.enemies) if (f.kind === 'chief') expect(f.trade).toBe('plain');
    }
  });

  it('in ogni ondata arrivano tutti i capisquadra previsti, e gli altri intorno', () => {
    for (const mission of [...MISSION_IDS, ...DUEL_IDS]) {
      MISSIONS[mission].waves.forEach((wave, i) => {
        const w = createWorld(team, 'capi', 0, mission);
        w.wave = i;
        while (w.phase === 'pause') step(w, NO_INPUT);
        const count = (kind: Fighter['kind']) => w.enemies.filter((e) => e.kind === kind).length;
        expect([count('grunt'), count('chief'), count('boss')], `${mission} ${i}`).toEqual([wave.grunts, wave.chiefs + (mission === 'hunt' ? wave.count! : 0), wave.boss ? 1 : 0]);
      });
    }
  });

  it('la prima volta si dice come batterli, poi non più', () => {
    const w = createWorld(team, 'avviso', GOLEM, 'superboss-01');
    const [first] = w.crew;
    while (!w.enemies.length) step(w, NO_INPUT);
    expect(w.notice?.trade).toBe(first);
    for (const h of w.heroes) h.hp = h.maxHp = 1e6;
    run(w, 7);
    expect(w.notice).toBeNull();
    expect(w.met).toEqual([first]);
    for (const t of TRADES) expect(SPECIALISTS[t].tip.length).toBeLessThan(60);
  });
});

describe('mestieri', () => {
  it('il tiratore si tiene lontano e spara lungo una linea annunciata: chi resta viene preso, chi si sposta no', () => {
    for (const player of [NO_INPUT, flee]) {
      const { w, hero } = field();
      const f = add(w, 'shooter', 7);
      let shown = 0;
      const events: ArenaEvent[] = [];
      for (let t = 0; t < 60 * 12; t++) {
        const zone = w.zones[0];
        if (zone) {
          expect(zone).toMatchObject({ shape: 'line', owner: f.id });
          shown = Math.max(shown, zone.total);
        }
        events.push(...run(w, 1 / 60, player));
      }
      expect(events.filter((e) => e.type === 'shot').length).toBeGreaterThanOrEqual(3);
      expect(shown).toBeGreaterThanOrEqual(0.8);
      expect(dist(f.pos, hero.pos)).toBeGreaterThan(3.5);
      if (player === NO_INPUT) expect(hits(events, hero.id).length).toBeGreaterThanOrEqual(3);
      else expect(hits(events, hero.id)).toEqual([]);
    }
  });

  it('lo scudiero para davanti e non alle spalle; un colpo pesante gli abbassa lo scudo per qualche secondo', () => {
    const strike = (facing: number) => {
      const { w, hero } = field();
      const f = add(w, 'guard', 1.4, { facing, wait: 99, speed: 0 });
      hero.comboLeft = 9;
      return { w, f, hero };
    };
    const first = (facing: number) => {
      const { w, f } = strike(facing);
      // Fermo com'è girato: conta solo da che parte arriva il colpo.
      return hits(run(w, 0.45, (x) => (Object.assign(f, { facing }), input({ attack: x.time > 0 }))), f.id)[0];
    };
    const [front, back] = [first(Math.PI), first(0)];
    expect(front / back).toBeCloseTo(0.45, 1);

    const { w, f } = strike(Math.PI);
    let opened = false;
    for (let t = 0; t < 60 * 6 && !opened; t++) opened = run(w, 1 / 60, input({ attack: true })).some((e) => e.type === 'open');
    expect(opened).toBe(true);
    expect(f.open).toBeGreaterThan(2);
    run(w, 3.2);
    expect(f.open).toBe(0);
  });

  it('l’esplosivo accende la miccia da vicino e scoppia anche sui suoi; chi scappa si salva, e abbattuto prima non scoppia', () => {
    for (const player of [NO_INPUT, flee]) {
      const { w, hero } = field();
      const f = add(w, 'bomber', 5);
      const friend = add(w, 'plain', 2, { wait: 99, speed: 0 });
      const events = run(w, 4, player);
      expect(f.dead).toBe(true);
      expect(w.kos).toBe(1);
      expect(hits(events, friend.id).length).toBe(1);
      expect(friend.hp).toBeLessThan(friend.maxHp);
      expect(hits(events, hero.id).length).toBe(player === NO_INPUT ? 1 : 0);
    }
    const { w, hero } = field();
    const f = add(w, 'bomber', 1.6);
    run(w, 0.5);
    expect(w.zones).toHaveLength(1);
    f.hp = 1;
    const events = run(w, 2, input({ attack: true }));
    expect(f.dead).toBe(true);
    expect(events.some((e) => e.type === 'smash')).toBe(false);
    expect(hits(events, hero.id)).toEqual([]);
  });

  it('il guaritore cura il più malconcio e scappa dall’eroe; rimasto solo combatte come gli altri', () => {
    const { w, hero } = field();
    const f = add(w, 'healer', 4);
    const weak = add(w, 'plain', 8, { hp: 200, wait: 99, speed: 0 });
    const well = add(w, 'plain', 8.5, { hp: 900, wait: 99, speed: 0 });
    well.pos.x += 2;
    const events = run(w, 1.5);
    expect(events.filter((e) => e.type === 'cure')).toHaveLength(1);
    expect(weak.hp).toBe(500);
    expect(well.hp).toBe(900);
    run(w, 2);
    expect(dist(f.pos, hero.pos)).toBeGreaterThan(5);
    w.enemies = [f];
    expect(hits(run(w, 6), hero.id).length).toBeGreaterThan(0);
  });

  it('il saltatore atterra dove ha segnato: chi se ne va non viene preso', () => {
    for (const player of [NO_INPUT, flee]) {
      const { w, hero } = field();
      const f = add(w, 'leaper', 7);
      const start = { ...hero.pos };
      let events: ArenaEvent[] = [];
      while (!f.action?.leap) events = run(w, 1 / 60, player);
      expect(dist(w.zones[0].pos, start)).toBeLessThan(0.5);
      events = run(w, 1.2, player);
      expect(events.some((e) => e.type === 'smash')).toBe(true);
      expect(dist(f.pos, start)).toBeLessThan(1.5);
      expect(hits(events, hero.id).length).toBe(player === NO_INPUT ? 1 : 0);
    }
  });

  it('ognuno si può battere: nessun combattimento contro un solo mestiere si blocca', { timeout: MANY_GAMES }, () => {
    for (const [i, trade] of TRADES.entries()) {
      const w = play(team, `solo${trade}`, i, bot, 300, 'boss', { crew: [trade] });
      expect(w.phase, trade).toBe('won');
    }
  });
});

describe('imprevisti', () => {
  const first = (twist: TwistId | null, mission: MissionId = 'boss', crew: Specialist[] = []) => {
    const w = createWorld(team, 'imprevisto', 0, mission, { twist, crew });
    for (let t = 0; t < 60 * 20 && w.phase !== 'fight'; t++) step(w, input({ pick: 0 }));
    return w;
  };
  const grunts = (w: World) => w.enemies.filter((e) => e.kind === 'grunt');

  it('nessuno rallenta l’eroe', () => {
    const far = (twist: TwistId | null) => {
      const { w, hero } = field(twist);
      const from = { ...hero.pos };
      run(w, 0.5, input({ move: { x: 1, z: 0 } }));
      return dist(from, hero.pos);
    };
    for (const twist of TWIST_IDS) expect(far(twist), twist).toBeCloseTo(far(null), 5);
  });

  it('il buio è solo da vedere: le regole non cambiano', () => {
    const sum = (twist: TwistId | null) => { const w = play(team, 'buio', 0, bot, 40, 'deliver', { twist }); return [w.phase, w.kos, w.heroes.map((h) => h.hp)]; };
    expect(sum('blackout')).toEqual(sum(null));
  });

  it('contro il tempo: finito, si perde; fra un’ondata e l’altra non corre', () => {
    const w = first('hurry');
    const left = w.left!;
    for (const h of w.heroes) h.hp = h.maxHp = 1e6;
    run(w, 5);
    expect(w.left).toBeCloseTo(left - 5, 1);
    w.enemies = [];
    run(w, 0.5);
    const paused = w.left;
    run(w, 1);
    expect(w.phase).not.toBe('fight');
    expect(w.left).toBe(paused);
    run(w, 3, input({ pick: 0 }));
    w.left = 0.5;
    run(w, 1);
    expect(w).toMatchObject({ phase: 'lost', late: true });
  });

  it('sciame: il doppio dei nemici, più deboli, mai più di quanti ne stanno in scena, e l’ondata finisce quando sono finiti tutti', () => {
    const w = first('swarm');
    const { grunts: many } = MISSIONS.boss.waves[0];
    expect(grunts(w).length + w.pending).toBe(many * 2);
    expect(grunts(w)[0].maxHp).toBeLessThan(grunts(first(null))[0].maxHp * 0.7);
    w.wave = 3;
    w.enemies = [];
    w.phase = 'pause';
    w.pauseLeft = 0;
    w.cardsDue = false;
    let fallen = 0;
    while (w.wave === 3 && w.time < 100) {
      step(w, NO_INPUT);
      expect(w.enemies.length).toBeLessThanOrEqual(CROWD);
      // Cadono uno alla volta.
      const next = w.time % 0.5 < 1 / 60 && w.enemies.find((e) => !e.dead);
      if (next) { next.dead = true; fallen++; }
      w.events = [];
    }
    const { grunts: g, chiefs } = MISSIONS.boss.waves[3];
    expect(fallen).toBe(g * 2 + chiefs);
  });

  it('fuori uno: non entra mai e niente lo rialza; gli altri reggono di più, e caduti loro si perde', () => {
    const w = first('locked');
    const out = w.locked!;
    expect(w.active).not.toBe(out);
    expect(w.heroes[out].dead).toBe(true);
    const whole = first(null);
    for (const h of w.heroes) if (h.slot !== out) expect(h.maxHp).toBeGreaterThan(whole.heroes[h.slot].maxHp * 1.2);
    run(w, 1.5, input({ swap: out }));
    expect(w.active).not.toBe(out);
    // Con lui solo a terra la carta «Rinforzi» non serve a niente e non esce.
    w.enemies = [];
    run(w, 1.5);
    expect(w.phase).toBe('choice');
    expect(w.offer.some((c) => c.id === 'revive')).toBe(false);
    w.offer = [{ id: 'revive' }];
    run(w, 1, input({ pick: 0 }));
    expect(w.heroes[out].dead).toBe(true);
    // Nemmeno la finale del supporto.
    if (out !== LUMEN) {
      w.active = LUMEN;
      const lumen = w.heroes[LUMEN];
      lumen.charge = 100;
      run(w, 2, input({ cast: 3 }));
      expect(w.heroes[out].dead).toBe(true);
    }
    for (const h of w.heroes) h.hp = Math.min(h.hp, 1);
    for (let t = 0; t < 60 * 120 && w.phase !== 'lost'; t++) step(w, w.phase === 'choice' ? input({ pick: 0 }) : NO_INPUT);
    expect(w.phase).toBe('lost');
  });

  it('chi comincia dal posto di chi è fuori inizia con il successivo', () => {
    const seed = 'posto';
    const out = createWorld(team, seed, 0, 'boss', { twist: 'locked' }).locked!;
    expect(createWorld(team, seed, out, 'boss', { twist: 'locked' }).active).toBe((out + 1) % 5);
  });

  it('troppi capi, furia, adrenalina: un capo in più, passo e vita diversi', () => {
    const [plain, chiefs, fury, adrenaline] = ([null, 'chiefs', 'fury', 'adrenaline'] as const).map((t) => first(t));
    const count = (w: World) => w.enemies.filter((e) => e.kind === 'chief').length;
    expect(count(chiefs)).toBe(count(plain) + 1);
    const speed = (w: World) => grunts(w)[0].speed / grunts(plain)[0].speed;
    expect(speed(fury)).toBeCloseTo(1.18, 5);
    expect(grunts(fury)[0].maxHp).toBeLessThan(grunts(plain)[0].maxHp * 0.7);
    expect(grunts(adrenaline)[0].maxHp).toBeGreaterThan(grunts(plain)[0].maxHp * 1.25);
  });

  it('tutto di vetro vale nei due sensi; con l’adrenalina la finale si carica il doppio', () => {
    const measure = (twist: TwistId | null) => {
      const { w, hero } = field(twist);
      const f = add(w, 'plain', 1.3, { wait: 99, speed: 0 });
      hero.charge = 0;
      const dealt = hits(run(w, 0.45, input({ attack: true })), f.id)[0];
      const { charge } = hero;
      hero.action = null;
      f.wait = 0;
      const taken = hits(run(w, 1.5), hero.id)[0];
      return { dealt, charge, taken };
    };
    const [plain, glass, adrenaline] = [measure(null), measure('glass'), measure('adrenaline')];
    expect(glass.dealt / plain.dealt).toBeCloseTo(1.5, 1);
    expect(glass.taken / plain.taken).toBeCloseTo(1.5, 1);
    expect(adrenaline.charge / plain.charge).toBeCloseTo(2, 5);
    expect(adrenaline.dealt).toBe(plain.dealt);
  });

  it('meteore: annunciate dov’è l’eroe, fanno male a chi ci resta, nemici compresi', () => {
    for (const player of [NO_INPUT, flee]) {
      const { w, hero } = field('meteors');
      const f = add(w, 'plain', 1.6, { wait: 1e6, speed: 0 });
      let warned = 0;
      const events: ArenaEvent[] = [];
      for (let t = 0; t < 60 * 12; t++) {
        for (const z of w.zones) if (z.owner === 0) warned = Math.max(warned, z.total);
        events.push(...run(w, 1 / 60, player));
      }
      expect(warned).toBeGreaterThan(1);
      expect(events.filter((e) => e.type === 'fall').length).toBeGreaterThanOrEqual(2);
      if (player === NO_INPUT) expect(hits(events, hero.id).length).toBeGreaterThanOrEqual(2);
      else expect(hits(events, hero.id)).toEqual([]);
      expect(hits(events, f.id).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('rifornimenti: si sceglie un potenziamento prima della prima ondata, poi tutto come sempre', () => {
    const w = createWorld(team, 'scorte', 0, 'boss', { twist: 'supplies' });
    run(w, 2);
    expect(w).toMatchObject({ phase: 'choice', wave: 0 });
    expect(w.offer).toHaveLength(3);
    run(w, 3, input({ pick: 1 }));
    expect(w).toMatchObject({ phase: 'fight', wave: 0 });
    expect(w.boons).toHaveLength(1);
  });

  it('stesso seed e stessi comandi, stessa missione; e nessun imprevisto la blocca', { timeout: MANY_GAMES }, () => {
    const sum = (w: World) => [w.phase, w.time, w.kos, w.heroes.map((h) => h.hp)];
    for (const [i, twist] of TWIST_IDS.entries()) {
      const mission = ([...MISSION_IDS, ...DUEL_IDS] as MissionId[])[i];
      const [a, b] = [0, 1].map(() => play(team, 'uguale', i % 5, novice, 30, mission, { twist }));
      expect(sum(a), twist).toEqual(sum(b));
      expect(['won', 'lost'], twist).toContain(play(team, 'fine', i % 5, bot, 400, mission, { twist }).phase);
    }
  });
});
