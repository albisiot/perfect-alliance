/** Rivincite contro i superboss nell'arena 3D (D-101): attacchi speciali, punto debole, fine del duello, difficoltà e aspetto, senza grafica. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Costume } from '../src/arena/costume.ts';
import { FOE_LOOKS } from '../src/arena/foe-looks.ts';
import { lookOf } from '../src/arena/figures.ts';
import { SUPERBOSSES } from '../src/arena/foes.ts';
import { fearedOf } from '../src/arena/kits.ts';
import { LOOKS } from '../src/arena/looks.ts';
import { DUEL_IDS, isDuel, MISSIONS, MISSION_IDS } from '../src/arena/missions.ts';
import { lookError } from '../src/arena/parts.ts';
import { free, pathsOf } from '../src/arena/terrain.ts';
import { activeHero, boss, createWorld, EDGE, inZone, NO_INPUT, step, type ArenaEvent, type Input, type Teammate, type Vec, type World } from '../src/arena/world.ts';
import { draftWith } from '../scripts/balance.ts';
import { bot, novice, ON_FOOT, play, teamFor } from './arena-bot.ts';
import { realData } from './helpers.ts';

type DuelId = (typeof DUEL_IDS)[number];
const data = realData();
const team = teamFor(data, ON_FOOT);
const MANY_GAMES = 60_000;
const VOLTARIA = 0;
const wins = (worlds: World[]) => worlds.filter((w) => w.phase === 'won').length / worlds.length;

/** Il superboss da solo a 5 metri dall'eroe, che regge qualsiasi colpo. */
function face(id: DuelId, { hp = 1, seed = 'duello', squad = team }: { hp?: number; seed?: string; squad?: Teammate[] } = {}) {
  const w = createWorld(squad, seed, VOLTARIA, id);
  w.wave = MISSIONS[id].waves.length - 1;
  while (!boss(w)) step(w, NO_INPUT);
  const b = boss(w)!;
  const h = activeHero(w);
  w.enemies = [b];
  w.zones = [];
  w.events = [];
  h.pos = { ...w.map.start };
  h.hp = h.maxHp = 1e6;
  b.hp = b.maxHp * hp;
  w.bossCalls = 9;
  b.pos = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: h.pos.x + Math.sin(i * 0.785) * 5, z: h.pos.z + Math.cos(i * 0.785) * 5 })).find((p) => free(w.map, p, 1))!;
  b.action = null;
  b.wait = 99;
  return { w, b, h };
}

/** Il superboss fa il suo attacco speciale e nient'altro; `player` si muove come vuole. Restituisce ciò che è successo. */
function special(id: DuelId, player: (w: World) => Input, options?: Parameters<typeof face>[1]) {
  const { w, b, h } = face(id, options);
  b.wait = 0;
  w.special = 0;
  const events: ArenaEvent[] = [];
  let announced = Infinity;
  let first = Infinity;
  for (let t = 0; t < 7; t += 1 / 60) {
    step(w, player(w));
    // Solo l'attacco speciale: niente martellate nel mezzo, e chi nasce dalle uova non picchia.
    b.wait = Math.max(b.wait, b.combo ? 0 : 9);
    for (const e of w.enemies) if (e !== b) e.wait = 9;
    if (w.zones.some((z) => z.time >= 0)) announced = Math.min(announced, t);
    if (h.hp < h.maxHp) first = Math.min(first, t);
    events.push(...w.events.splice(0));
  }
  return { w, b, h, events, announced, first, lost: h.maxHp - h.hp };
}

/** Chi guarda il suolo: va nel punto libero più vicino fra quelli che raggiunge prima che le zone rosse siano piene. */
function watchful(w: World): Input {
  const h = activeHero(w);
  const zones = w.zones.filter((z) => z.time >= 0);
  const pools = w.fields.filter((f) => f.foe);
  const bad = (p: Vec) => zones.filter((z) => inZone(z, p, 0.6)).length + pools.filter((f) => Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < f.radius + 0.3).length;
  if (!bad(h.pos)) return NO_INPUT;
  let best = { score: Infinity, move: { x: 0, z: 0 } };
  for (let i = 0; i < 24; i++) {
    const move = { x: Math.sin((i / 24) * Math.PI * 2), z: Math.cos((i / 24) * Math.PI * 2) };
    for (let far = 0.5; far <= 8; far += 0.5) {
      const p = { x: h.pos.x + move.x * far, z: h.pos.z + move.z * far };
      // Non si passa attraverso i muri né attraverso il superboss.
      if (!free(w.map, p, h.radius) || w.enemies.some((e) => !e.dead && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < e.radius + h.radius + 0.2)) break;
      const score = bad(p) * 100 + far;
      if (score < best.score) best = { score, move };
    }
  }
  return { ...NO_INPUT, move: best.move };
}

describe('i superboss nell’arena', () => {
  it('ci sono tutti e dieci quelli del catalogo, con titolo giusto, e non si mescolano alle missioni libere', () => {
    const catalog = data.missions.filter((m) => m.type === 'superboss');
    expect([...DUEL_IDS].sort()).toEqual(catalog.map((m) => m.id).sort());
    for (const m of catalog) expect(MISSIONS[m.id as DuelId].title).toBe(m.title);
    expect(MISSION_IDS.filter((id) => isDuel(id))).toEqual([]);
    expect(isDuel('boss') || isDuel(null)).toBe(false);
  });

  it('ogni duello finisce con il superboss, su un campo in cui c’è solo da combattere, con i varchi raggiungibili', () => {
    for (const id of DUEL_IDS) {
      const { map, waves, duel } = MISSIONS[id];
      expect(duel, id).toBe(true);
      expect(waves.map((v) => !!v.boss), id).toEqual([false, false, true]);
      for (const extra of ['gate', 'spots', 'ward', 'posts', 'zones', 'machines', 'hideouts', 'route', 'shelters', 'slides'] as const) expect(map[extra], `${id} ${extra}`).toBeUndefined();
      for (const p of map.entries) expect(pathsOf(map, 'big').length(map.start, p), id).toBeLessThan(45);
      expect(createWorld(team, 'a', 0, id).goal.kind, id).toBe('boss');
    }
  });

  it('ognuno ha un attacco speciale tutto suo, con nome e consiglio diversi, e zone che danno il tempo di spostarsi', () => {
    const specials = DUEL_IDS.map((id) => SUPERBOSSES[id].special!);
    expect(new Set(specials.map((s) => s.name)).size).toBe(10);
    expect(new Set(specials.map((s) => s.tip)).size).toBe(10);
    for (const s of specials) {
      expect(s.tip).not.toMatch(/\.$/);
      const blasts = s.plan({ at: { x: 0, z: 0 }, to: { x: 0, z: 5 }, facing: 0, rage: 1, rng: { next: () => 0.5 } as never });
      expect(blasts.length, s.name).toBeGreaterThan(0);
      for (const b of blasts) expect(b.total, s.name).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('ogni attacco speciale è annunciato a terra prima di colpire; chi resta fermo viene preso, chi guarda le zone rosse no', () => {
    const hits: Record<string, number> = {};
    for (const id of DUEL_IDS) {
      const still = special(id, () => NO_INPUT);
      expect(still.lost, id).toBeGreaterThan(30);
      expect(still.first - still.announced, id).toBeGreaterThan(0.7);
      hits[id] = ['a', 'b', 'c', 'd', 'e', 'f'].filter((seed) => special(id, watchful, { seed }).lost > 0).length;
    }
    expect(hits).toEqual(Object.fromEntries(DUEL_IDS.map((id) => [id, 0])));
  });

  it('mentre lo fa si legge come schivarlo, poi il consiglio sparisce', () => {
    const { w, b } = face('superboss-01');
    b.wait = 0;
    w.special = 0;
    step(w, NO_INPUT);
    expect(w.telling).toBeGreaterThan(2);
    for (let i = 0; i < 240; i++) step(w, NO_INPUT);
    expect(w.telling).toBe(0);
  });

  it('stordire il superboss interrompe l’attacco: le zone rosse spariscono senza colpire', () => {
    const { w, b, h } = face('superboss-03');
    b.pos = { x: h.pos.x, z: h.pos.z + 2 };
    b.wait = 0;
    w.special = 0;
    for (let i = 0; i < 20; i++) step(w, NO_INPUT);
    expect(w.zones.length).toBeGreaterThan(0);
    step(w, { ...NO_INPUT, cast: team[VOLTARIA].kit.moves.findIndex((m) => m.name === 'Campo elettrico') as 0 | 1 | 2 });
    for (let i = 0; i < 40 && !b.stun; i++) step(w, NO_INPUT);
    expect(b.stun).toBeGreaterThan(0);
    expect(w.zones).toEqual([]);
    expect(h.hp).toBe(h.maxHp);
  });

  it('ogni maledizione ha il suo effetto: sonno, passo lento, mosse bloccate; chi dorme non subisce altri colpi', () => {
    const curses = (id: DuelId) => special(id, () => NO_INPUT).events.flatMap((e) => (e.type === 'curse' ? [e.text] : []));
    expect(curses('superboss-02')[0]).toBe('Zzz');
    expect(curses('superboss-10')[0]).toBe('Al rallentatore');
    expect(curses('superboss-09')[0]).toBe('Mosse bloccate');
    // Dopo la prima botta della Regina c'è il tempo di svegliarsi e spostarsi.
    const { w, b, h } = face('superboss-02');
    b.wait = 0;
    w.special = 0;
    while (h.hp === h.maxHp) step(w, NO_INPUT);
    expect(h.safe).toBeGreaterThan(h.stun);
    const after = h.hp;
    for (let i = 0; i < 60; i++) step(w, NO_INPUT);
    expect(h.hp).toBe(after);
  });

  it('chi è rallentato cammina più piano, chi ha le mosse bloccate le ritrova dopo tre secondi', () => {
    const walked = (slow: boolean) => {
      const { w, h } = face('superboss-10');
      if (slow) h.slow = { factor: 0.6, left: 3 };
      const from = { ...h.pos };
      for (let i = 0; i < 30; i++) step(w, { ...NO_INPUT, move: { x: 1, z: 0 } });
      return Math.hypot(h.pos.x - from.x, h.pos.z - from.z);
    };
    expect(walked(true) / walked(false)).toBeCloseTo(0.6, 1);
    const { w, b, h } = face('superboss-09');
    b.wait = 0;
    w.special = 0;
    while (h.hp === h.maxHp) step(w, NO_INPUT);
    expect(Math.min(...h.cooldowns)).toBeGreaterThan(2.5);
    for (let i = 0; i < 190; i++) step(w, NO_INPUT);
    expect(Math.min(...h.cooldowns)).toBe(0);
  });

  it('l’Idra lascia pozze che fanno male a chi ci resta, dalle uova della Matrona nascono servitori, il Re compare alle spalle', () => {
    const hydra = special('superboss-04', () => NO_INPUT);
    expect(hydra.events.some((e) => e.type === 'blast' && e.shape === 'line')).toBe(true);
    const { w, h } = face('superboss-04');
    w.fields.push({ foe: true, id: 1, pos: { ...h.pos }, radius: 2, left: 3, total: 3, next: 0.5, damage: 10, slow: 1, kind: 'power', color: 0 });
    for (let i = 0; i < 90; i++) step(w, NO_INPUT);
    expect(h.maxHp - h.hp).toBeGreaterThanOrEqual(20);
    const brood = special('superboss-06', () => NO_INPUT);
    expect(brood.w.enemies.length).toBeGreaterThan(1);
    const king = face('superboss-07');
    king.b.wait = 0;
    king.w.special = 0;
    step(king.w, NO_INPUT);
    expect(Math.hypot(king.b.pos.x - king.h.pos.x, king.b.pos.z - king.h.pos.z)).toBeLessThan(3);
  });

  it('infuriato attacca più spesso', () => {
    const wait = (hp: number) => {
      const { w, b } = face('superboss-08', { hp });
      b.wait = 0;
      w.special = 0;
      step(w, NO_INPUT);
      return w.special;
    };
    expect(wait(0.1)).toBeLessThan(wait(1) * 0.8);
  });
});

describe('il draft conta anche nella rivincita', () => {
  it('ogni superboss teme i poteri richiesti dalla sua missione, e in catalogo c’è chi li ha', () => {
    for (const id of DUEL_IDS) {
      const wanted = data.missionsById.get(id)!.requiredPowerTags;
      expect(wanted.length, id).toBeGreaterThan(0);
      const strong = data.heroes.filter((h) => fearedOf(data, id, h.id).length > 0);
      expect(strong.length, id).toBeGreaterThan(5);
      expect(strong.length, id).toBeLessThan(data.heroes.length * 0.6);
      for (const h of strong) expect(fearedOf(data, id, h.id).every((t) => wanted.includes(t)), h.id).toBe(true);
    }
  });

  it('chi ha un potere temuto gli fa più male, ma solo a lui', () => {
    const damage = (edge: boolean, target: 'boss' | 'grunt') => {
      const { w, b, h } = face('superboss-01', { squad: team.map((m) => ({ ...m, edge })) });
      b.pos = { x: h.pos.x, z: h.pos.z + 1.6 };
      if (target === 'grunt') b.kind = 'grunt';
      h.facing = 0;
      const before = b.hp;
      for (let i = 0; i < 30; i++) step(w, { ...NO_INPUT, attack: true });
      return before - b.hp;
    };
    expect(damage(false, 'boss')).toBeGreaterThan(0);
    expect(damage(true, 'boss') / damage(false, 'boss')).toBeCloseTo(EDGE, 1);
    expect(damage(true, 'grunt')).toBeCloseTo(damage(false, 'grunt'), 5);
  });
});

describe('come va a finire', () => {
  it('caduto il superboss il duello è vinto, anche se restano servitori', () => {
    const { w, b, h } = face('superboss-06');
    const other = createWorld(team, 'altri', VOLTARIA, 'superboss-06');
    while (!other.enemies.length) step(other, NO_INPUT);
    w.enemies.push(Object.assign(other.enemies[0], { id: 901, pos: { x: h.pos.x + 8, z: h.pos.z } }));
    b.hp = 1;
    b.pos = { x: h.pos.x, z: h.pos.z + 1.6 };
    h.facing = 0;
    for (let i = 0; i < 120 && w.phase === 'fight'; i++) step(w, { ...NO_INPUT, attack: true });
    expect(w.phase).toBe('won');
  });

  it('stesso seed e stessi comandi, stesso duello', () => {
    const [a, b] = [0, 1].map(() => play(team, 'uguale', 2, bot, 400, 'superboss-05'));
    expect([a.phase, a.time, a.kos, a.heroes.map((h) => h.hp)]).toEqual([b.phase, b.time, b.kos, b.heroes.map((h) => h.hp)]);
  });

  it('contro ogni superboss chi schiva vince in pochi minuti, e nessun duello si blocca', { timeout: MANY_GAMES }, () => {
    const games = DUEL_IDS.flatMap((id, i) => ['x', 'y'].map((s) => play(teamFor(data, draftWith('balanced', `ARENA-${i}${s}`).picks, id), `${id}${s}`, i % 5, bot, 400, id)));
    expect(wins(games)).toBeGreaterThanOrEqual(0.85);
    for (const w of games) {
      expect(['won', 'lost'], w.mission).toContain(w.phase);
      expect(w.time, w.mission).toBeLessThan(240);
    }
  });

  it('a parità di giocatore alle prime armi, la squadra scelta bene vince molto più di quella scelta male', { timeout: MANY_GAMES }, () => {
    const games = (strategy: 'balanced' | 'worst') => DUEL_IDS.flatMap((id, i) => ['x', 'y'].map((s) => play(teamFor(data, draftWith(strategy, `ARENA-${i}${s}`).picks, id), `${id}${s}`, i % 5, novice, 400, id)));
    expect(wins(games('balanced')) - wins(games('worst'))).toBeGreaterThanOrEqual(0.3);
  });
});

describe('aspetto dei superboss e dei loro servitori', () => {
  const BONES = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'hair', 'cape', 'tail', 'wing_l', 'wing_r', 'orbit',
    ...['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot'].flatMap((b) => [`${b}_l`, `${b}_r`])];

  it('ognuno ha il suo, e nessuno ha un volto umano', () => {
    const foes = Object.values(SUPERBOSSES);
    expect(new Set(foes.flatMap((f) => [f.figure, f.minion])).size).toBe(20);
    expect(Object.keys(FOE_LOOKS).sort()).toEqual(foes.flatMap((f) => [f.figure, f.minion]).sort());
    expect(Object.keys(FOE_LOOKS).filter((id) => id in LOOKS)).toEqual([]);
    for (const [id, { line }] of Object.entries(FOE_LOOKS)) {
      expect(lookError(line), id).toBeFalsy();
      expect(line, id).toMatch(/^x|nohead|head:/);
    }
  });

  it('i superboss sono molto più grandi dei servitori, e i capi più grandi degli altri', () => {
    for (const f of Object.values(SUPERBOSSES)) {
      expect(lookOf(f.figure).scale, f.figure).toBeGreaterThan(lookOf(f.minion).scale * 1.5);
      expect(lookOf(f.chief).scale, f.chief).toBeGreaterThan(lookOf(f.minion).scale * 1.2);
      expect(lookOf(f.chief).rim, f.chief).not.toBe(lookOf(f.minion).rim);
    }
  });

  it('i pezzi aggiunti a mano sono superfici valide e leggere', () => {
    for (const [id, { more }] of Object.entries(FOE_LOOKS)) {
      if (!more) continue;
      const c = new Costume(BONES);
      c.piece(new THREE.BoxGeometry(1, 1, 1), 'root', 0xffffff);
      more(c);
      const g = c.geometry();
      const sum = (name: string) => (g.getAttribute(name).array as Float32Array).reduce((a, b) => a + b, 0);
      expect(Number.isFinite(sum('position') + sum('normal')), id).toBe(true);
      expect(g.getAttribute('position').count, id).toBeLessThan(20_000);
    }
  });
});
