/** Giocatore simulato dell'arena (D-091…D-106): serve ai test e a misurare la difficoltà. */
import { arenaHero, fearedOf } from '../src/arena/kits.ts';
import type { MissionId } from '../src/arena/missions.ts';
import { goalTarget, hunting, ZONE_RADIUS } from '../src/arena/objectives.ts';
import { pathsOf } from '../src/arena/terrain.ts';
import { alive, carried, createWorld, ended, inZone, NO_INPUT, step, wardOf, type Extras, type Input, type Teammate, type Vec, type World, type Zone } from '../src/arena/world.ts';
import { getHero, type GameData } from '../src/domain/catalog.ts';
import type { Role } from '../src/domain/types.ts';

/** La squadra fissa dei test: nessuno vola. */
export const ON_FOOT: { heroId: string; role: Role }[] = [
  { heroId: 'voltaria-overload', role: 'assault' },
  { heroId: 'golem-di-fonte', role: 'tank' },
  { heroId: 'lama-neon', role: 'specialist' },
  { heroId: 'silenzio', role: 'strategist' },
  { heroId: 'sorella-lumen', role: 'support' },
];

/** `mission`: superboss da affrontare, per sapere chi ha un potere che teme. */
export const teamFor = (data: GameData, slots: { heroId: string; role: Role }[], mission?: MissionId): Teammate[] =>
  slots.map(({ heroId, role }) => {
    const hero = getHero(data, heroId);
    return { kit: arenaHero(data, hero, role), stats: hero.stats, edge: !!mission && fearedOf(data, mission, heroId).length > 0 };
  });

/** La carta migliore, secondo quanto fa vincere ognuna da sola. */
export function goodCard(w: World): number {
  const value = (c: World['offer'][number]) => {
    if (c.id === 'revive') return 10;
    if (c.id !== 'move') return ({ shelter: 8, bench: 8, spark: 8, vital: 7, leech: 7, giant: 7, burn: 7, power: 7 } as Partial<Record<typeof c.id, number>>)[c.id] ?? 4;
    return w.team[c.slot].kit.fit * 8;
  };
  const values = w.offer.map(value);
  return values.indexOf(Math.max(...values));
}

/** Metri di strada dall'eroe in campo. */
const road = (w: World, to: Vec) => pathsOf(w.map).length(w.heroes[w.active].pos, to);

/** Dove andare per la missione: dove porta la freccia, se non ci si è già. */
export function errand(w: World): Vec | null {
  if (w.phase !== 'fight') return null;
  const to = goalTarget(w);
  if (!to) return null;
  return road(w, to) > (wardOf(w) ? 4 : w.goal.kind === 'capture' ? 1.2 : 0) ? to : null;
}

/** Verso dove spingere la leva per arrivare lì, passando da porte e ponti. */
function way(w: World, to: Vec): Vec {
  const { pos } = w.heroes[w.active];
  const next = pathsOf(w.map).toward(pos, to);
  const d = Math.hypot(next.x - pos.x, next.z - pos.z) || 1;
  return { x: (next.x - pos.x) / d, z: (next.z - pos.z) / d };
}

/** Verso dove uscire da una zona rossa: di lato da una striscia, dentro un anello se il buco è più vicino, altrimenti fuori. */
function wayOut(z: Zone, p: Vec): Vec {
  const [x, y] = [p.x - z.pos.x, p.z - z.pos.z];
  const gap = Math.hypot(x, y) || 1;
  if (z.shape === 'line') {
    const side = z.blast && x * Math.cos(z.facing) - y * Math.sin(z.facing) < 0 ? -1 : 1;
    return { x: Math.cos(z.facing) * side, z: -Math.sin(z.facing) * side };
  }
  const way = z.shape === 'ring' && gap - z.blast!.hole! < z.radius - gap ? -1 : 1;
  return { x: (x / gap) * way, z: (y / gap) * way };
}

/**
 * Insegue il nemico più vicino, usa le mosse appena pronte, si sposta dalle zone rosse, cambia eroe se sta male. Con pochi
 * nemici addosso fa quello che chiede la missione e, se c'è qualcuno da proteggere, resta dalle sue parti. Se `careful` va
 * prima da chi ha il segno rosso.
 */
export function bot(w: World, careful = true): Input {
  if (w.phase === 'choice') return { ...NO_INPUT, pick: goodCard(w) };
  const hero = w.heroes[w.active];
  const foes = alive(w);
  const goal = errand(w);
  const ward = wardOf(w);
  // Lontano da chi va protetto non si insegue nessuno.
  const close = ward ? foes.filter((e) => pathsOf(w.map).length(e.pos, ward.pos) < 11) : foes;
  const kit = w.team[w.active].kit;
  const gap = (e: { pos: Vec }) => Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z);
  // Una frana o una macchina: la si colpisce appena si ha un attimo di respiro.
  const thing = goal && foes.filter((e) => gap(e) < 5.5).length < 2 ? w.enemies.find((e) => e.kind === 'object' && e.hp > 0 && e.pos.x === goal.x && e.pos.z === goal.z) : undefined;
  if (!close.length && !thing) return goal ? { ...NO_INPUT, move: way(w, goal) } : NO_INPUT;
  const threats = ward && careful ? close.filter((e) => hunting(e) && Math.hypot(e.pos.x - ward.pos.x, e.pos.z - ward.pos.z) < 7) : [];
  const foe = thing ?? (threats.length ? threats : close).reduce((a, b) => (road(w, b.pos) < road(w, a.pos) ? b : a));
  const zone = w.zones.find((z) => z.total - z.time < 0.7 && (z.shape === 'line' || z.shape === 'ring' ? inZone(z, hero.pos, 0.6) : Math.hypot(z.pos.x - hero.pos.x, z.pos.z - hero.pos.z) < z.radius + 0.6 && z.time >= 0));
  const life = (h: { hp: number; maxHp: number }) => h.hp / h.maxHp;
  const other = w.heroes.reduce((a, b) => (!b.dead && life(b) > life(a) ? b : a), hero);
  const swap = life(hero) < 0.35 && other !== hero && w.swapWait === 0 ? other.slot : null;
  if (zone) return { ...NO_INPUT, move: wayOut(zone, hero.pos), swap };
  if (goal && !ward && !thing && foes.filter((e) => gap(e) < 5.5).length < (carried(w) ? 3 : 2)) return { ...NO_INPUT, move: way(w, goal), swap };
  // Nella zona da conquistare si aspetta: chi è lontano arriverà.
  if (w.goal.kind === 'capture' && !goal && gap(foe) > ZONE_RADIUS + 3) return { ...NO_INPUT, swap };
  const near = (kit.role === 'strategist' || kit.role === 'support' ? 5 : 1.6) + (thing ? thing.radius - 0.45 : 0);
  const useful = (i: 0 | 1 | 2) => hero.cooldowns[i] === 0 && (kit.moves[i].effect.type !== 'regen' || life(hero) < 0.7);
  const cast = hero.charge >= 100 ? 3 : gap(foe) < 5.5 ? (([0, 1, 2] as const).find(useful) ?? null) : null;
  const direct = pathsOf(w.map).direct(hero.pos, foe.pos);
  return { ...NO_INPUT, move: gap(foe) > near || !direct ? way(w, foe.pos) : { x: 0, z: 0 }, attack: gap(foe) < near + 1.4, cast, swap };
}

/** Giocatore normale: schiva una martellata su due, usa una mossa ogni due secondi, cambia eroe tardi e prende carte a caso. */
export function casual(w: World): Input {
  if (w.phase === 'choice') return { ...NO_INPUT, pick: Math.floor(w.time * 60) % 3 };
  const { zones } = w;
  w.zones = zones.filter((z) => Math.floor((w.time - z.time) * 7) % 2 === 0);
  const i = bot(w, false);
  w.zones = zones;
  const hero = w.heroes[w.active];
  return { ...i, cast: Math.floor(w.time * 60) % 120 < 4 ? i.cast : null, swap: hero.hp / hero.maxHp < 0.2 ? i.swap : null };
}

/** Chi è alle prime partite: attacca a tratti, schiva una zona rossa su tre, usa una mossa ogni tre secondi. */
export function novice(w: World): Input {
  if (w.phase === 'choice') return { ...NO_INPUT, pick: Math.floor(w.time * 60) % 3 };
  const { zones } = w;
  w.zones = zones.filter((z) => Math.floor((w.time - z.time) * 7) % 3 === 0);
  const i = bot(w, false);
  w.zones = zones;
  const hero = w.heroes[w.active];
  return { ...i, attack: i.attack && Math.floor(w.time / 0.5) % 3 !== 0, cast: Math.floor(w.time * 60) % 180 < 4 ? i.cast : null, swap: hero.hp / hero.maxHp < 0.15 ? i.swap : null };
}

/** Va addosso al nemico più vicino tenendo premuto attacco: niente mosse, niente schivate, niente cambi. */
export function masher(w: World): Input {
  const { zones } = w;
  w.zones = [];
  const i = bot(w);
  w.zones = zones;
  return { ...i, cast: null, swap: null };
}

export function play(team: World['team'], seed: string, start: number, player: (w: World) => Input, limit = 400, mission: MissionId = 'boss', extras?: Extras): World {
  const w = createWorld(team, seed, start, mission, extras);
  while (w.time < limit && !ended(w)) {
    step(w, player(w));
    w.events.length = 0;
  }
  return w;
}
