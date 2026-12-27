/** Arena 3D (D-091, D-092): eroi, mosse e regole del combattimento, senza grafica. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arenaHero, bodyFromStats, BOSS_ID, DEMO_TEAM } from '../src/arena/kits.ts';
import { chooseForms, FORMS } from '../src/arena/moves.ts';
import { activeHero, ARENA_RADIUS, boss, createWorld, NO_INPUT, rage, step, WAVES, type ArenaEvent, type Input, type World } from '../src/arena/world.ts';
import { getHero } from '../src/domain/catalog.ts';
import { ROLES } from '../src/domain/types.ts';
import { draftWith } from '../scripts/balance.ts';
import { bot, casual, masher, play, teamFor } from './arena-bot.ts';
import { realData } from './helpers.ts';

const data = realData();
const team = teamFor(data, DEMO_TEAM);
const VOLTARIA = 0, GOLEM = 1, LAMA = 2, SILENZIO = 3, LUMEN = 4;

/** Per i test che giocano molte partite intere: da soli durano 2–3 secondi, con tutti gli altri in parallelo anche 9. */
const MANY_GAMES = 30_000;

const input = (i: Partial<Input>): Input => ({ ...NO_INPUT, ...i });
const run = (w: World, seconds: number, i: Input = NO_INPUT) => {
  const events: ArenaEvent[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    step(w, i);
    events.push(...w.events.splice(0));
  }
  return events;
};
/** Mondo con la prima ondata già arrivata. */
function fight(start = 0, seed = 'prova'): World {
  const w = createWorld(team, seed, start);
  while (w.phase === 'pause') step(w, NO_INPUT);
  w.events = [];
  return w;
}
/** Un solo sgherro, immobile davanti all'eroe a `gap` metri. */
function duel(start: number, gap: number): World {
  const w = fight(start);
  w.enemies = [w.enemies[0]];
  const hero = activeHero(w);
  hero.pos = { x: 0, z: 0 };
  hero.facing = 0;
  Object.assign(w.enemies[0], { pos: { x: 0, z: gap }, hp: 1000, maxHp: 1000, wait: 99, facing: Math.PI });
  return w;
}

describe('eroi dell’arena e catalogo', () => {
  it('ogni eroe del catalogo, in ogni ruolo, ha tre mosse diverse dai suoi poteri, almeno un attacco e la sua abilità speciale', () => {
    const harmless = new Set(['shield', 'regen', 'vanish', 'mark', 'boost', 'slow', 'charm']);
    for (const hero of data.heroes) {
      const powers = hero.powers.map((p) => p.powerId);
      for (const role of ROLES) {
        const kit = arenaHero(data, hero, role);
        const at = `${hero.id} ${role}`;
        expect(kit.moves.length, at).toBe(3);
        expect(new Set(kit.moves.map((m) => m.name)).size, at).toBe(3);
        expect(new Set(kit.moves.map((m) => JSON.stringify(m.effect))).size, at).toBe(3);
        expect(kit.moves.flatMap((m) => m.powerId ?? []).sort(), at).toEqual(powers.slice(0, 3).sort());
        expect(kit.moves.some((m) => !harmless.has(m.effect.type)), at).toBe(true);
        expect(kit.finisher, at).toMatchObject({ name: hero.specialName, powerId: null });
        for (const m of [...kit.moves, kit.finisher]) {
          expect(m.at, `${at} ${m.name}`).toBeLessThan(m.duration);
          expect(m.help, `${at} ${m.name}`).toMatch(/\.$/);
        }
      }
    }
  });

  it('le mosse sono varie: nessuna forma tocca a più di metà degli eroi e ognuna serve a qualcuno', () => {
    const count = new Map<string, number>();
    for (const h of data.heroes) for (const f of chooseForms(h.powers.map((p) => data.powersById.get(p.powerId)!))) count.set(f, (count.get(f) ?? 0) + 1);
    expect([...count.keys()].sort()).toEqual(Object.keys(FORMS).sort());
    expect(Math.max(...count.values())).toBeLessThan(data.heroes.length / 2);
  });

  it('un eroe nel ruolo sbagliato è più debole che nel suo', () => {
    const hero = data.heroes.find((h) => Math.max(...Object.values(h.roleAffinity)) - Math.min(...Object.values(h.roleAffinity)) > 40)!;
    const [worst, best] = [Math.min, Math.max].map((pick) => ROLES.find((r) => hero.roleAffinity[r] === pick(...Object.values(hero.roleAffinity)))!);
    expect(arenaHero(data, hero, best).fit).toBeGreaterThan(arenaHero(data, hero, worst).fit + 0.25);
  });

  it('ogni animazione nominata nel codice esiste nel file dei modelli, e nel file non ce ne sono di inutili', () => {
    const file = (path: string) => readFileSync(new URL(`../src/arena/${path}`, import.meta.url));
    const glb = file('assets/personaggi.glb');
    const { animations } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()) as { animations: { name: string }[] };
    const names = animations.map((a) => a.name);
    const code = ['kits.ts', 'moves.ts', 'world.ts', 'stage.ts', 'figures.ts'].map((f) => file(f).toString()).join('\n');
    // I nomi delle animazioni iniziano in maiuscolo e hanno un trattino basso, tranne LayToIdle, OverhandThrow e Death01.
    const used = [...code.matchAll(/'([A-Z][A-Za-z0-9]*(?:_[A-Z][A-Za-z]*)+|LayToIdle|OverhandThrow|Death01)'/g)].map((m) => m[1]);
    expect([...new Set(used)].filter((n) => !names.includes(n))).toEqual([]);
    expect(names.filter((n) => !used.includes(n))).toEqual([]);
  });

  it('la squadra di prova copre i cinque ruoli e il boss è un cattivo del catalogo', () => {
    expect(DEMO_TEAM.map((s) => s.role).sort()).toEqual([...ROLES].sort());
    expect(getHero(data, BOSS_ID).alignment).toBe('villain');
  });

  it('nessun eroe del catalogo diventa ingiocabile: vita, velocità e danni restano in un intervallo sensato', () => {
    for (const h of data.heroes) {
      const b = bodyFromStats(h.stats);
      expect(b.maxHp).toBeGreaterThanOrEqual(45);
      expect(b.speed).toBeGreaterThan(4);
      expect(b.speed).toBeLessThanOrEqual(7.2);
      expect(Math.min(b.physical, b.power)).toBeGreaterThanOrEqual(0.5);
      expect(Math.max(b.physical, b.power)).toBeLessThanOrEqual(1.6);
    }
  });
});

describe('movimento e attacco', () => {
  it('l’eroe si muove nella direzione data, il più veloce va più lontano e nessuno esce dall’arena', () => {
    const walked = [VOLTARIA, GOLEM].map((slot) => {
      const w = createWorld(team, 'a', slot);
      run(w, 1, input({ move: { x: 1, z: 0 } }));
      expect(Math.abs(activeHero(w).pos.z)).toBeLessThan(0.01);
      return activeHero(w).pos.x;
    });
    expect(walked[0]).toBeGreaterThan(walked[1]);
    expect(walked[1]).toBeGreaterThan(3);
    const w = createWorld(team, 'a', VOLTARIA);
    run(w, 1.5, input({ move: { x: -0.6, z: 0.8 } }));
    w.pauseLeft = 99;
    run(w, 5, input({ move: { x: -0.6, z: 0.8 } }));
    expect(Math.hypot(activeHero(w).pos.x, activeHero(w).pos.z)).toBeLessThan(ARENA_RADIUS);
  });

  it('tenendo premuto attacco parte la serie di colpi e il terzo è quello pesante', () => {
    const w = duel(LAMA, 1.8);
    const hits = run(w, 1.3, input({ attack: true })).filter((e) => e.type === 'hit');
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits.slice(0, 3).map((h) => h.heavy)).toEqual([false, false, true]);
  });

  it('colpendo a vuoto non succede niente', () => {
    const w = duel(GOLEM, 9);
    expect(run(w, 1, input({ attack: true })).filter((e) => e.type === 'hit')).toEqual([]);
  });
});

describe('mosse', () => {
  const useMove = (w: World, cast: 0 | 1 | 2 | 3, seconds = 1) => {
    step(w, input({ cast }));
    return [...w.events.splice(0), ...run(w, seconds)];
  };

  it('il Fulmine salta su altri nemici e poi va ricaricato', () => {
    const w = fight(VOLTARIA);
    w.enemies.forEach((e, i) => Object.assign(e, { pos: { x: i * 2 - 3, z: 5 }, hp: 500, wait: 99 }));
    const events = useMove(w, 0, 0.3);
    expect(events.filter((e) => e.type === 'hit')).toHaveLength(4);
    expect(activeHero(w).cooldowns[0]).toBeGreaterThan(2);
    expect(useMove(w, 0, 0.3).some((e) => e.type === 'chain')).toBe(false);
  });

  it('il Campo elettrico stordisce, la Cresta di roccia butta a terra', () => {
    const near = duel(VOLTARIA, 2);
    useMove(near, 1, 0.4);
    expect(near.enemies[0].stun).toBeGreaterThan(0.5);
    const line = duel(GOLEM, 7);
    useMove(line, 0, 0.6);
    expect(line.enemies[0].down).toBeGreaterThan(0.5);
  });

  it('lo Scatto folgore attraversa il nemico', () => {
    const w = duel(VOLTARIA, 3);
    expect(useMove(w, 2, 0.4).filter((e) => e.type === 'hit')).toHaveLength(1);
    expect(activeHero(w).pos.z).toBeGreaterThan(5);
  });

  it('il Corpo di granito taglia i danni e l’Acqua di fonte cura', () => {
    const damageTaken = (shield: boolean) => {
      const w = duel(GOLEM, 1.7);
      if (shield) useMove(w, 1, 0.5);
      w.enemies[0].wait = 0;
      const before = activeHero(w).hp;
      run(w, 1.2);
      return before - activeHero(w).hp;
    };
    expect(damageTaken(false)).toBeGreaterThan(5);
    expect(damageTaken(true)).toBeLessThan(damageTaken(false) / 2);
    const w = duel(GOLEM, 9);
    activeHero(w).hp = 50;
    useMove(w, 2, 5);
    expect(activeHero(w).hp).toBeGreaterThan(50 + activeHero(w).maxHp * 0.3);
  });

  it('il Mantello ottico fa perdere il bersaglio e il primo colpo vale quasi il triplo', () => {
    const first = (cloaked: boolean) => {
      const w = duel(LAMA, 1.8);
      if (cloaked) useMove(w, 1, 0.3);
      w.enemies[0].wait = 0;
      if (cloaked) {
        run(w, 0.5);
        expect(w.enemies[0].action).toBeNull();
      }
      return run(w, 0.4, input({ attack: true })).find((e) => e.type === 'hit')!.amount;
    };
    expect(first(true)).toBeGreaterThan(first(false) * 2.5);
  });

  it('i Riflessi rallentano i nemici, la Vista termica aumenta i danni', () => {
    const w = duel(LAMA, 5);
    useMove(w, 0, 0.3);
    expect(w.enemies[0].slow?.factor).toBeLessThan(0.5);
    const m = duel(LAMA, 1.8);
    useMove(m, 2, 0.5);
    const marked = run(m, 0.4, input({ attack: true })).find((e) => e.type === 'hit')!.amount;
    const plain = run(duel(LAMA, 1.8), 0.4, input({ attack: true })).find((e) => e.type === 'hit')!.amount;
    expect(marked).toBeGreaterThan(plain * 1.3);
  });

  it('la finale funziona solo a carica piena, la consuma e non si ricarica da sola', () => {
    for (const slot of [VOLTARIA, GOLEM, LAMA]) {
      const w = duel(slot, 3);
      expect(useMove(w, 3, 0.5).filter((e) => e.type === 'hit')).toEqual([]);
      activeHero(w).charge = 100;
      const dealt = useMove(w, 3, 2.3).filter((e) => e.type === 'hit').reduce((n, e) => n + e.amount, 0);
      expect(dealt, team[slot].kit.heroId).toBeGreaterThan(80);
      expect(activeHero(w).charge).toBe(0);
    }
  });
});

describe('mosse ricavate dai poteri', () => {
  /** Duello con la mossa scritta al posto della prima dell'eroe in campo. */
  const with_ = (form: keyof typeof FORMS, slot = VOLTARIA, foes = 1) => {
    const w = fight(slot);
    const kit = { ...w.team[slot].kit, moves: [{ ...FORMS[form], name: form, powerId: null, kind: 'power' as const }, ...w.team[slot].kit.moves.slice(1)] as (typeof w.team)[number]['kit']['moves'] };
    w.team = w.team.map((t, i) => (i === slot ? { ...t, kit } : t));
    w.enemies = w.enemies.slice(0, foes);
    Object.assign(activeHero(w), { pos: { x: 0, z: 0 }, facing: 0 });
    w.enemies.forEach((e, i) => Object.assign(e, { pos: { x: i * 1.6, z: 4 }, hp: 1000, maxHp: 1000, wait: 99, facing: Math.PI }));
    return w;
  };
  const cast = (w: World, seconds: number) => {
    step(w, input({ cast: 0 }));
    return [...w.events.splice(0), ...run(w, seconds)];
  };
  const damage = (events: ArenaEvent[]) => events.reduce((n, e) => n + (e.type === 'hit' && !e.onHero ? e.amount : 0), 0);

  it('il raggio attraversa la fila, il teletrasporto porta alle spalle, il richiamo trascina vicino', () => {
    const beam = with_('beam', VOLTARIA, 3);
    beam.enemies.forEach((e, i) => Object.assign(e, { pos: { x: 0, z: 3 + i * 3 } }));
    expect(cast(beam, 0.4).filter((e) => e.type === 'hit')).toHaveLength(3);
    const warp = with_('warp');
    expect(damage(cast(warp, 0.4))).toBeGreaterThan(0);
    expect(activeHero(warp).pos.z).toBeGreaterThan(4.5);
    const pull = with_('pull');
    cast(pull, 1);
    expect(Math.hypot(pull.enemies[0].pos.x, pull.enemies[0].pos.z)).toBeLessThan(2.6);
  });

  it('chi è ipnotizzato attacca i compagni e non gli eroi, poi torna nemico', () => {
    const w = with_('charm', VOLTARIA, 5);
    w.enemies.forEach((e) => (e.wait = 0));
    cast(w, 0.4);
    expect(w.enemies.filter((e) => e.charm)).toHaveLength(3);
    activeHero(w).safe = 99;
    expect(run(w, 4).some((e) => e.type === 'hit' && !e.onHero)).toBe(true);
    run(w, 3);
    expect(w.enemies.some((e) => e.charm)).toBe(false);
  });

  it('la zona a terra colpisce e rallenta chi ci sta dentro finché dura', () => {
    const w = with_('cloud');
    const first = damage(cast(w, 1));
    expect(first).toBeGreaterThan(0);
    expect(w.enemies[0].slow?.factor).toBeLessThan(1);
    expect(damage(run(w, 2))).toBeGreaterThan(first);
    run(w, 4);
    expect(w.fields).toEqual([]);
  });

  it('gli aiutanti colpiscono da soli anche dopo un cambio e poi se ne vanno', () => {
    const w = with_('allies');
    cast(w, 0.6);
    step(w, input({ swap: LUMEN }));
    expect(w.active).toBe(LUMEN);
    expect(damage(run(w, 3))).toBeGreaterThan(0);
    run(w, 6);
    expect(w.helpers).toBeNull();
  });

  it('il drenaggio cura chi lo usa; la cura di squadra arriva anche a chi aspetta fuori', () => {
    const drain = with_('drain', VOLTARIA, 3);
    activeHero(drain).hp = 20;
    cast(drain, 0.5);
    expect(activeHero(drain).hp).toBeGreaterThan(30);
    const rally = with_('rally');
    rally.heroes.forEach((h) => (h.hp = 10));
    cast(rally, 5);
    for (const h of rally.heroes) expect(h.hp).toBeGreaterThan(10 + h.maxHp * 0.2);
  });

  it('il potenziamento aumenta i danni e passa a chi entra al suo posto', () => {
    const w = with_('boost');
    cast(w, 0.6);
    expect(activeHero(w).boost).toBeTruthy();
    step(w, input({ swap: LAMA }));
    expect(w.heroes[VOLTARIA].boost).toBeNull();
    const strike = (boosted: boolean) => {
      const d = duel(LAMA, 1.8);
      if (boosted) activeHero(d).boost = { ...w.heroes[LAMA].boost! };
      return run(d, 0.4, input({ attack: true })).find((e) => e.type === 'hit')!.amount;
    };
    expect(strike(true)).toBeGreaterThan(strike(false) * 1.3);
  });

  it('lo stratega segna il bersaglio al terzo colpo, il supporto cura il compagno più ferito e con la finale rialza chi è a terra', () => {
    const s = duel(SILENZIO, 6);
    run(s, 1.4, input({ attack: true }));
    expect(s.enemies[0].mark).toBeTruthy();
    const w = duel(LUMEN, 5);
    w.heroes[GOLEM].hp = 20;
    run(w, 1, input({ attack: true }));
    expect(w.heroes[GOLEM].hp).toBeGreaterThan(22);
    Object.assign(w.heroes[LAMA], { hp: 0, dead: true });
    activeHero(w).charge = 100;
    run(w, 0.6);
    step(w, input({ cast: 3 }));
    run(w, 1.2);
    expect(w.heroes[LAMA]).toMatchObject({ dead: false });
    expect(w.heroes[LAMA].hp).toBeGreaterThan(0);
  });
});

describe('squadra, boss e partita', () => {
  it('si cambia eroe al volo; se uno cade entra il prossimo, senza più nessuno si perde', () => {
    const w = fight(VOLTARIA);
    activeHero(w).pos = { x: 3, z: 1 };
    step(w, input({ swap: LAMA }));
    expect(w.active).toBe(LAMA);
    expect(activeHero(w).pos.x).toBeCloseTo(3, 0);
    const seen = [LAMA];
    for (let i = 1; i < team.length; i++) {
      Object.assign(activeHero(w), { hp: 0, dead: true });
      run(w, 1.5);
      seen.push(w.active);
    }
    expect([...seen].sort()).toEqual(team.map((_, i) => i));
    Object.assign(activeHero(w), { hp: 0, dead: true });
    run(w, 1.5);
    expect(w.phase).toBe('lost');
  });

  it('un cambio chiesto mentre l’eroe è a terra avviene appena si rialza; dopo un KO entra chi si è scelto', () => {
    const w = duel(GOLEM, 9);
    activeHero(w).down = 0.4;
    step(w, input({ swap: VOLTARIA }));
    expect(w.active).toBe(GOLEM);
    run(w, 0.5);
    expect(w.active).toBe(VOLTARIA);

    Object.assign(activeHero(w), { hp: 0, dead: true });
    step(w, input({ swap: LAMA }));
    run(w, 1.5);
    expect(w.active).toBe(LAMA);

    // Un cambio chiesto troppo presto scade: non arriva a sorpresa più tardi.
    activeHero(w).down = 1.5;
    step(w, input({ swap: GOLEM }));
    run(w, 2);
    expect(w.active).toBe(LAMA);
  });

  it('il boss arriva dopo le ondate, picchia di più con meno vita e resiste ai poteri di energia', () => {
    const w = fight(VOLTARIA);
    for (let i = 0; i < WAVES.length; i++) {
      w.enemies = [];
      run(w, 3);
    }
    const b = boss(w)!;
    expect(b).toBeTruthy();
    expect(rage(b)).toBe(0);
    b.hp = b.maxHp / 4;
    expect(rage(b)).toBeCloseTo(0.75);
    // Stesso Fulmine sul boss e su uno sgherro, uno per volta.
    const boltOn = (kind: 'boss' | 'grunt') => {
      const target = w.enemies.find((e) => e.kind === kind)!;
      const only: World = { ...w, enemies: [Object.assign(target, { pos: { x: 0, z: 4 }, hp: 900, maxHp: 900, wait: 99 })], events: [] };
      Object.assign(only.heroes[VOLTARIA], { pos: { x: 0, z: 0 }, cooldowns: [0, 0, 0], action: null, hurt: 0, stun: 0 });
      step(only, input({ cast: 0 }));
      return [...only.events.splice(0), ...run(only, 0.3)].find((e) => e.type === 'hit')!.amount;
    };
    expect(boltOn('boss')).toBeLessThan(boltOn('grunt') * 0.8);
  });

  it('stesso seed e stessi comandi, stesso combattimento', () => {
    const sum = (w: World) => [w.phase, w.time, w.kos, ...w.heroes.map((h) => h.hp), ...w.heroes.map((h) => h.pos.x)];
    expect(sum(play(team, 'uguale', 0, bot, 60))).toEqual(sum(play(team, 'uguale', 0, bot, 60)));
  });

  const wins = (list: World[]) => list.filter((w) => w.phase === 'won').length / list.length;

  it('chi sta fermo o picchia a caso perde; chi usa mosse e schivate di solito vince in pochi minuti', { timeout: MANY_GAMES }, () => {
    const good = team.map((_, start) => play(team, `bravo${start}`, start, bot));
    const bad = team.map((_, start) => play(team, `a caso${start}`, start, masher));
    expect(wins(good)).toBeGreaterThanOrEqual(0.8);
    expect(wins(bad)).toBeLessThanOrEqual(0.2);
    for (const w of good) if (w.phase === 'won') expect(w.time).toBeLessThan(300);
    expect(play(team, 'fermo', 0, () => NO_INPUT).phase).toBe('lost');
  });

  it('la squadra scelta bene nel draft rende molto più di quella scelta male, a parità di giocatore', { timeout: MANY_GAMES }, () => {
    const games = (strategy: 'balanced' | 'worst') => Array.from({ length: 12 }, (_, i) => play(teamFor(data, draftWith(strategy, `ARENA-${i}`).picks), `s${i}`, i % 5, casual));
    expect(wins(games('balanced')) - wins(games('worst'))).toBeGreaterThanOrEqual(0.3);
  });
});
