/** Giocatore simulato dell'arena (D-091, D-092): serve ai test e a misurare la difficoltà. */
import { arenaHero } from '../src/arena/kits.ts';
import { createWorld, ended, NO_INPUT, step, type Input, type World } from '../src/arena/world.ts';
import { getHero, type GameData } from '../src/domain/catalog.ts';
import type { Role } from '../src/domain/types.ts';

export const teamFor = (data: GameData, slots: { heroId: string; role: Role }[]) =>
  slots.map(({ heroId, role }) => {
    const hero = getHero(data, heroId);
    return { kit: arenaHero(data, hero, role), stats: hero.stats };
  });

/** Insegue il nemico più vicino, usa le mosse appena pronte, si sposta dalle zone rosse, cambia eroe se sta male. */
export function bot(w: World): Input {
  const hero = w.heroes[w.active];
  const foes = w.enemies.filter((e) => !e.dead);
  if (!foes.length) return NO_INPUT;
  const kit = w.team[w.active].kit;
  const gap = (e: { pos: { x: number; z: number } }) => Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z);
  const foe = foes.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  const zone = w.zones.find((z) => z.total - z.time < 0.7 && (z.shape === 'line' || Math.hypot(z.pos.x - hero.pos.x, z.pos.z - hero.pos.z) < z.radius + 0.6));
  const dir = (dx: number, dz: number) => ({ x: dx / (Math.hypot(dx, dz) || 1), z: dz / (Math.hypot(dx, dz) || 1) });
  const life = (h: { hp: number; maxHp: number }) => h.hp / h.maxHp;
  const other = w.heroes.reduce((a, b) => (!b.dead && life(b) > life(a) ? b : a), hero);
  const swap = life(hero) < 0.35 && other !== hero && w.swapWait === 0 ? other.slot : null;
  if (zone) return { ...NO_INPUT, move: zone.shape === 'line' ? { x: Math.cos(zone.facing), z: -Math.sin(zone.facing) } : dir(hero.pos.x - zone.pos.x, hero.pos.z - zone.pos.z), swap };
  const near = kit.role === 'strategist' || kit.role === 'support' ? 5 : 1.6;
  const useful = (i: 0 | 1 | 2) => hero.cooldowns[i] === 0 && (kit.moves[i].effect.type !== 'regen' || life(hero) < 0.7);
  const cast = hero.charge >= 100 ? 3 : gap(foe) < 5.5 ? (([0, 1, 2] as const).find(useful) ?? null) : null;
  return { move: gap(foe) > near ? dir(foe.pos.x - hero.pos.x, foe.pos.z - hero.pos.z) : { x: 0, z: 0 }, attack: gap(foe) < near + 1.4, cast, swap };
}

/** Giocatore normale: schiva una martellata su due, usa una mossa ogni due secondi e cambia eroe tardi. */
export function casual(w: World): Input {
  const { zones } = w;
  w.zones = zones.filter((z) => Math.floor((w.time - z.time) * 7) % 2 === 0);
  const i = bot(w);
  w.zones = zones;
  const hero = w.heroes[w.active];
  return { ...i, cast: Math.floor(w.time * 60) % 120 < 4 ? i.cast : null, swap: hero.hp / hero.maxHp < 0.2 ? i.swap : null };
}

/** Va addosso al nemico più vicino tenendo premuto attacco: niente mosse, niente schivate, niente cambi. */
export function masher(w: World): Input {
  const { zones } = w;
  w.zones = [];
  const i = bot(w);
  w.zones = zones;
  return { ...i, cast: null, swap: null };
}

export function play(team: World['team'], seed: string, start: number, player: (w: World) => Input, limit = 400): World {
  const w = createWorld(team, seed, start);
  while (w.time < limit && !ended(w)) {
    step(w, player(w));
    w.events.length = 0;
  }
  return w;
}
