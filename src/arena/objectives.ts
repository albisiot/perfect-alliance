/**
 * Che cosa bisogna fare in ogni missione dell'arena (D-094, D-106), senza grafica: come comincia una tappa, come va avanti e
 * quando è superata. Il combattimento è in `world.ts`, che chiama queste funzioni; i numeri di ogni tappa sono in
 * `missions.ts` e i posti in `maps.ts`.
 *
 * Nessun obiettivo rallenta l'eroe, e ogni colpo pesante ha prima la sua zona rossa, come nel resto dell'arena.
 */
import type { ArenaMap } from './maps';
import { GATE_RADIUS, MISSIONS, POST_RADIUS, type Wave } from './missions';
import { free, pathsOf, settle } from './terrain';
import {
  act, activeHero, addFoe, alive, angleTo, boss, busy, cancel, carried, dirOf, dist, fighter, flies, hurt, mend, slam, stepBody, stepChief, strikeFriends, turn, walk, within,
  type Fighter, type Goal, type Vec, type World,
} from './world';

/** Con un cristallo in mano si va appena più piano (`world.ts`); caduto, si può riprendere dopo un attimo. */
const CARRY = { reach: 1.3, wait: 1 };
/** Chi va protetto: a che distanza un nemico gli impedisce di lavorare. */
const WARD = { hp: 1700, speed: 3.6, radius: 0.42, calm: 3 };
/** Scossa con cui chi va protetto si difende: ogni quanti secondi, a che distanza scatta, chi prende e per quanto lo stordisce. */
const ZAP = { every: 10, near: 2.6, radius: 4, stun: 1.5 };
/** Per quanti secondi chi viene colpito se la prende con l'eroe invece che con chi va protetto. */
export const LURED = 5;

/**
 * Lava: a quanti metri di strada parte dietro alla squadra, quanto va veloce, dove si ferma prima del rifugio e quanto
 * scotta ogni mezzo secondo l'eroe (la metà se vola) e i nemici.
 */
export const LAVA = { behind: 13, speed: 1.1, faster: 0.1, stop: 3.5, hero: 15, foes: 46 };
/** Frana che sbarra la strada, e quanto bisogna avvicinarsi al rifugio. */
export const SLIDE = { hp: 520, harder: 0.25, radius: 2.1 };
export const SHELTER_RADIUS = 2.6;
/** Zona da conquistare: raggio. */
export const ZONE_RADIUS = 3;
/**
 * Macchina da distruggere: si difende con una scarica tutt'intorno e, finita la vita, va in sovraccarico ed esplode.
 * L'esplosione prende anche i nemici: conviene portarceli.
 */
export const MACHINE = {
  hp: 400, harder: 0.16, radius: 0.95, pulse: { near: 4.6, every: 4.4, radius: 3.5, at: 1.15, damage: 34 }, blast: { radius: 4.6, at: 2, damage: 52, foes: 190 },
};
/**
 * Mezzo da scortare: va avanti solo con la squadra vicina e la strada libera, cioè nessun nemico davanti per `ahead` metri.
 * Chi lo colpisce di fianco lo rovina ma non lo ferma. `half` è mezza lunghezza, `side` mezza larghezza.
 */
export const RIDE = { hp: 1150, speed: 1.9, radius: 1.25, ahead: 6, with: 12, half: 1.5, side: 1.25 };
/** Bersaglio: quanto regge più di un caposquadra, da quando si accorge dell'eroe, sotto quanta vita scappa e quanto va veloce. */
export const QUARRY = { hp: 1.1, wakes: 10, runs: 0.5, speed: 5.4, time: 7, far: 9 };

/** Metri di strada da dove sale la lava: sul vulcano, dove la strada è una sola, dicono dove arriva la lava. */
export const alongRoad = (map: ArenaMap, p: Vec) => pathsOf(map).depth(p);

/** L'obiettivo di una missione, prima che cominci. */
export function goalFor(w: World): Goal {
  const { map } = w;
  switch (MISSIONS[w.mission].duel ? 'boss' : w.mission) {
    case 'deliver': return { kind: 'deliver', items: [], wait: 0 };
    case 'protect': return { kind: 'protect', ward: fighter(w, 'ward', map.ward!, WARD.hp, WARD.speed, WARD.radius), work: 0, zap: 0 };
    case 'escape': return { kind: 'escape', front: -LAVA.behind, slide: null, heat: 0 };
    case 'capture': return { kind: 'capture', zones: [], contested: false };
    case 'sabotage': return { kind: 'sabotage', machines: [] };
    case 'escort': return { kind: 'escort', ward: fighter(w, 'ward', map.route![0], RIDE.hp, RIDE.speed, RIDE.radius, -1, map.route![1]), state: 'wait' };
    case 'hunt': return { kind: 'hunt', marks: [] };
    default: return { kind: 'boss' };
  }
}

/** `n` posti a caso, tutti diversi. */
function some(w: World, list: Vec[], n: number): Vec[] {
  const left = [...list];
  return Array.from({ length: n }, () => ({ ...left.splice(Math.floor(w.rng.next() * left.length), 1)[0] }));
}

/** Una cosa che si può colpire e non si muove. */
function thing(w: World, at: Vec, hp: number, radius: number): Fighter {
  const f = fighter(w, 'object', at, Math.round(hp), 0, radius);
  w.enemies.push(f);
  return f;
}

/** Prepara una tappa: succede prima che arrivino i nemici. */
export function startGoal(w: World, wave: Wave) {
  const { goal, map } = w;
  const n = wave.count ?? 1;
  if (goal.kind === 'deliver') goal.items = some(w, map.spots!, wave.items!).map((pos) => ({ pos, state: 'ground' }));
  else if (goal.kind === 'protect') goal.work = 0;
  else if (goal.kind === 'escape') {
    // Riparte dal rifugio appena raggiunto, o dalla partenza.
    goal.front = alongRoad(map, w.wave ? map.shelters![w.wave - 1] : map.start) - LAVA.behind;
    goal.slide = thing(w, map.slides![w.wave], SLIDE.hp * (1 + SLIDE.harder * w.wave), SLIDE.radius);
  } else if (goal.kind === 'capture') goal.zones = some(w, map.zones!, n).map((pos) => ({ pos, held: 0 }));
  else if (goal.kind === 'sabotage') {
    goal.machines = some(w, map.machines!, n).map((at) => {
      const f = thing(w, at, MACHINE.hp * (1 + MACHINE.harder * w.wave), MACHINE.radius);
      f.wait = 1.5;
      return f;
    });
  } else if (goal.kind === 'escort') goal.state = 'wait';
  else if (goal.kind === 'hunt') {
    // Non sotto il naso: si nascondono fra i posti più lontani.
    const hero = activeHero(w).pos;
    const far = map.hideouts!.filter((p) => dist(p, hero) > QUARRY.far);
    goal.marks = some(w, far, n).map((at) => {
      const f = addFoe(w, at, true, 0);
      f.hp = f.maxHp = Math.round(f.maxHp * QUARRY.hp);
      f.quarry = { awake: false, ran: false, den: null, left: 0 };
      return f;
    });
  }
}

/** La tappa è superata? */
export function goalDone(w: World): boolean {
  const { goal } = w;
  const mission = MISSIONS[w.mission];
  const wave = mission.waves[w.wave];
  switch (goal.kind) {
    case 'deliver': return goal.items.every((i) => i.state === 'done');
    case 'protect': return goal.work >= wave.work!;
    case 'escape': return !!goal.slide?.dead && dist(activeHero(w).pos, w.map.shelters![w.wave]) < SHELTER_RADIUS;
    case 'capture': return goal.zones.every((z) => z.held >= wave.hold!);
    case 'sabotage': return goal.machines.every((m) => m.dead);
    case 'escort': return dist(goal.ward.pos, w.map.route![w.wave + 1]) < 0.5;
    case 'hunt': return goal.marks.every((m) => m.dead);
    default: {
      // Caduto il superboss, i suoi non hanno più motivo di combattere.
      const leader = mission.duel && boss(w);
      return leader ? leader.dead : alive(w).length === 0 && w.pending === 0;
    }
  }
}

/** Da dove parte l'onda di luce che chiude una tappa. */
export function goalCentre(w: World): Vec {
  const { goal, map } = w;
  if (goal.kind === 'protect' || goal.kind === 'escort') return goal.ward.pos;
  if (goal.kind === 'deliver') return map.gate!;
  return goal.kind === 'escape' ? map.shelters![w.wave] : activeHero(w).pos;
}

/** Dove andare adesso per la missione: lo indica la freccia ai piedi dell'eroe. */
export function goalTarget(w: World, at: Vec = activeHero(w).pos): Vec | null {
  const { goal, map } = w;
  const near = (list: Vec[]) => list.reduce<Vec | null>((a, b) => (!a || dist(b, at) < dist(a, at) ? b : a), null);
  switch (goal.kind) {
    case 'deliver': return carried(w) ? map.gate! : near(goal.items.filter((i) => i.state === 'ground').map((i) => i.pos));
    case 'protect': case 'escort': return goal.ward.pos;
    case 'escape': return goal.slide && !goal.slide.dead ? goal.slide.pos : goal.slide && map.shelters![w.wave];
    case 'capture': return near(goal.zones.filter((z) => z.held < MISSIONS[w.mission].waves[w.wave].hold!).map((z) => z.pos));
    case 'sabotage': return near(goal.machines.filter((m) => m.hp > 0).map((m) => m.pos));
    case 'hunt': return near(goal.marks.filter((m) => !m.dead).map((m) => m.pos));
    default: return null;
  }
}

/** Lascia a terra il cristallo che si ha in mano. */
export function drop(w: World) {
  const item = carried(w);
  if (!item || w.goal.kind !== 'deliver') return;
  item.state = 'ground';
  item.pos = { ...activeHero(w).pos };
  // Perso in volo, cade dove si può raccogliere.
  if (flies(w, activeHero(w))) settle(w.map, item.pos, 0.6);
  w.goal.wait = CARRY.wait;
  w.events.push({ type: 'drop', pos: { ...item.pos } });
}

/** Questo nemico sta andando da chi va protetto, non dall'eroe. */
export const hunting = (f: Fighter) => f.hunts && f.lured === 0 && !f.charm && !f.dead;

const crowded = (w: World, p: Vec, radius: number) => alive(w).some((e) => !e.charm && dist(e.pos, p) < radius);

/** Con un nemico addosso chi va protetto smette di lavorare; il mezzo si ferma se ne ha uno davanti. */
export function threatened(w: World): boolean {
  const { goal } = w;
  if (goal.kind === 'protect') return goal.ward.hurt > 0 || crowded(w, goal.ward.pos, WARD.calm);
  if (goal.kind !== 'escort') return false;
  const { pos, facing } = goal.ward;
  const d = dirOf(facing);
  return alive(w).some((e) => {
    const [x, z] = [e.pos.x - pos.x, e.pos.z - pos.z];
    const along = x * d.x + z * d.z;
    return !e.charm && along > 0 && along < RIDE.ahead && Math.abs(x * d.z - z * d.x) < RIDE.side + e.radius;
  });
}

export function stepGoal(w: World, dt: number) {
  const { goal } = w;
  if (goal.kind === 'deliver') stepDeliver(w, goal, dt);
  else if (goal.kind === 'protect') stepProtect(w, goal, dt);
  else if (goal.kind === 'escape') stepLava(w, goal, dt);
  else if (goal.kind === 'capture') stepCapture(w, goal, dt);
  else if (goal.kind === 'escort') stepRide(w, goal, dt);
}
type Of<K extends Goal['kind']> = Extract<Goal, { kind: K }>;

function stepDeliver(w: World, goal: Of<'deliver'>, dt: number) {
  const hero = activeHero(w);
  goal.wait = Math.max(0, goal.wait - dt);
  const item = carried(w);
  if (item) {
    item.pos = { ...hero.pos };
    if (dist(hero.pos, w.map.gate!) > GATE_RADIUS) return;
    item.state = 'done';
    w.events.push({ type: 'deliver', pos: { ...w.map.gate! } });
  } else if (goal.wait === 0 && !busy(hero)) {
    const near = goal.items.find((i) => i.state === 'ground' && dist(i.pos, hero.pos) < CARRY.reach);
    if (!near) return;
    near.state = 'carried';
    w.events.push({ type: 'pickup', pos: { ...near.pos } });
  }
}

/** Tempi e cure di chi va protetto; se non può muoversi risponde no. */
function readyWard(w: World, ward: Fighter, dt: number): boolean {
  ward.moving = false;
  if (ward.regen) mend(ward, ward.regen.perSecond * dt);
  stepBody(w, ward, dt, dt);
  return !busy(ward);
}
/** Non gira intorno ai nemici: altrimenti basterebbe circondarlo per fermarlo. */
function advance(w: World, ward: Fighter, to: Vec, speed: number, dt: number) {
  const a = angleTo(ward.pos, pathsOf(w.map).toward(ward.pos, to));
  ward.pos.x += Math.sin(a) * speed * dt;
  ward.pos.z += Math.cos(a) * speed * dt;
  ward.moving = true;
}

function stepProtect(w: World, goal: Of<'protect'>, dt: number) {
  const { ward } = goal;
  goal.zap = Math.max(0, goal.zap - dt);
  if (w.phase === 'fight' && goal.zap === 0 && crowded(w, ward.pos, ZAP.near)) {
    goal.zap = ZAP.every;
    for (const e of within(w, ward.pos, ZAP.radius)) {
      // Storditi e arrabbiati con l'eroe: è il momento di finirli.
      Object.assign(e, { stun: Math.max(e.stun, ZAP.stun), lured: LURED });
      cancel(w, e);
    }
    w.events.push({ type: 'zap', pos: { ...ward.pos }, radius: ZAP.radius });
  }
  const posts = w.map.posts!;
  const post = posts[Math.min(w.wave, posts.length - 1)];
  if (!readyWard(w, ward, dt)) return;
  ward.facing = turn(ward.facing, angleTo(ward.pos, pathsOf(w.map).toward(ward.pos, post)), 8 * dt);
  if (dist(ward.pos, post) > POST_RADIUS + ward.radius + 0.2) advance(w, ward, post, ward.speed, dt);
  else if (w.phase === 'fight' && !threatened(w)) goal.work += dt;
}

// --- Fuga ------------------------------------------------------------------------------------------------------------

/** La lava sale lungo la strada mentre si combatte, e si ferma poco prima del rifugio. */
function stepLava(w: World, goal: Of<'escape'>, dt: number) {
  if (w.phase !== 'fight') return;
  const end = alongRoad(w.map, w.map.shelters![w.wave]) - LAVA.stop;
  goal.front = Math.min(end, goal.front + LAVA.speed * (1 + LAVA.faster * w.wave) * dt);
  if ((goal.heat -= dt) > 0) return;
  goal.heat = 0.5;
  const hero = activeHero(w);
  const burnt = (f: Fighter) => alongRoad(w.map, f.pos) < goal.front;
  if (burnt(hero)) hurt(w, hero, { amount: LAVA.hero * (1 + 0.25 * w.wave) * (flies(w, hero) ? 0.5 : 1), kind: 'power', from: hero.pos });
  for (const e of alive(w)) if (burnt(e)) hurt(w, e, { amount: LAVA.foes, kind: 'power', from: e.pos, stagger: 0.2 });
}

// --- Conquista -------------------------------------------------------------------------------------------------------

/** La zona si riempie finché l'eroe ci sta dentro e non c'è nessun nemico. Quello che si è fatto non si perde. */
function stepCapture(w: World, goal: Of<'capture'>, dt: number) {
  goal.contested = false;
  if (w.phase !== 'fight') return;
  const hold = MISSIONS[w.mission].waves[w.wave].hold!;
  const hero = activeHero(w);
  const zone = goal.zones.find((z) => z.held < hold && dist(z.pos, hero.pos) < ZONE_RADIUS);
  if (!zone || hero.dead) return;
  if (crowded(w, zone.pos, ZONE_RADIUS)) goal.contested = true;
  else if ((zone.held += dt) >= hold) w.events.push({ type: 'deliver', pos: { ...zone.pos } });
}

// --- Sabotaggio ------------------------------------------------------------------------------------------------------

/** Macchine: una scarica tutt'intorno quando l'eroe è vicino. Le frane stanno ferme. */
export function stepObject(w: World, f: Fighter, dt: number) {
  if (w.goal.kind !== 'sabotage' || f.hp === 0) return;
  f.wait = Math.max(0, f.wait - dt);
  const { near, every, radius, at, damage } = MACHINE.pulse;
  if (f.wait > 0 || dist(activeHero(w).pos, f.pos) > near) return;
  f.wait = every;
  slam(w, f, { centre: { ...f.pos }, radius, at, duration: at + 0.2, rate: 1, damage: damage * (1 + 0.2 * w.wave), knock: 6, stagger: 0.35 });
}

/** Una cosa colpita è arrivata a zero: la frana si sbriciola, la macchina va in sovraccarico e dopo un attimo esplode. */
export function shatter(w: World, f: Fighter) {
  cancel(w, f);
  if (w.goal.kind !== 'sabotage') {
    f.dead = true;
    w.events.push({ type: 'shatter', pos: { ...f.pos }, radius: f.radius });
    return;
  }
  const { radius, at, damage, foes } = MACHINE.blast;
  f.safe = at + 1;
  w.events.push({ type: 'overload', pos: { ...f.pos }, radius });
  w.zones.push({ id: w.nextId++, owner: f.id, shape: 'circle', pos: { ...f.pos }, facing: 0, radius, length: 0, time: 0, total: at });
  act(f, {
    clip: '', rate: 1, duration: at + 0.1, hits: [at],
    onHit: () => {
      strikeFriends(w, f, damage * (1 + 0.2 * w.wave), (h) => dist(f.pos, h.pos) - h.radius * 0.5 <= radius, { knock: 9, stagger: 0.4, heavy: true });
      for (const e of within(w, f.pos, radius)) if (e.kind !== 'object') hurt(w, e, { amount: foes, kind: 'power', from: f.pos, knock: 8, stagger: 0.6, heavy: true });
      f.dead = true;
      f.action = null;
      w.events.push({ type: 'shatter', pos: { ...f.pos }, radius });
    },
  });
}

// --- Scorta ----------------------------------------------------------------------------------------------------------

function stepRide(w: World, goal: Of<'escort'>, dt: number) {
  const { ward } = goal;
  const to = w.map.route![Math.min(w.wave + 1, w.map.route!.length - 1)];
  goal.state = 'wait';
  if (!readyWard(w, ward, dt) || w.phase !== 'fight') return;
  if (threatened(w)) goal.state = 'blocked';
  else if (dist(activeHero(w).pos, ward.pos) < RIDE.with) {
    goal.state = 'go';
    ward.facing = turn(ward.facing, angleTo(ward.pos, to), 2 * dt);
    advance(w, ward, to, ward.speed, dt);
  }
}

/** Il mezzo è lungo: nessuno ci passa attraverso. */
export function besideRide(w: World, f: Fighter): boolean {
  if (w.goal.kind !== 'escort') return false;
  const { ward } = w.goal;
  const d = dirOf(ward.facing);
  const along = Math.max(-RIDE.half, Math.min(RIDE.half, (f.pos.x - ward.pos.x) * d.x + (f.pos.z - ward.pos.z) * d.z));
  const c = { x: ward.pos.x + d.x * along, z: ward.pos.z + d.z * along };
  const gap = dist(c, f.pos);
  const min = RIDE.side + f.radius;
  if (gap >= min || gap === 0) return false;
  f.pos.x = c.x + ((f.pos.x - c.x) / gap) * min;
  f.pos.z = c.z + ((f.pos.z - c.z) / gap) * min;
  return true;
}

// --- Caccia ----------------------------------------------------------------------------------------------------------

/**
 * Bersaglio: aspetta nel suo nascondiglio finché l'eroe non è vicino o non lo colpisce, poi combatte come un caposquadra.
 * A metà vita scappa una volta sola, verso il nascondiglio più lontano.
 */
export function stepQuarry(w: World, f: Fighter, dt: number) {
  const q = f.quarry!;
  const hero = activeHero(w);
  if (!q.awake) {
    q.awake = f.hp < f.maxHp || dist(hero.pos, f.pos) < QUARRY.wakes;
    if (!q.awake) return;
  }
  if (!q.ran && f.hp < f.maxHp * QUARRY.runs && !f.charm) {
    q.ran = true;
    q.left = QUARRY.time;
    const taken = w.enemies.filter((e) => e !== f && e.quarry && !e.dead).map((e) => e.quarry!.den ?? e.pos);
    const dens = w.map.hideouts!.filter((p) => dist(p, f.pos) > 5 && taken.every((t) => dist(p, t) > 3) && free(w.map, p, f.radius));
    const away = (p: Vec) => dist(p, hero.pos) + w.rng.next() * 6;
    q.den = dens.map((p) => ({ p, k: away(p) })).sort((a, b) => b.k - a.k)[0]?.p ?? null;
    if (q.den) w.events.push({ type: 'curse', pos: { ...f.pos }, text: 'Scappa!' });
  }
  if (!q.den) return stepChief(w, f, dt);
  if ((q.left -= dt) <= 0 || dist(f.pos, q.den) < 1) {
    q.den = null;
    return;
  }
  const to = pathsOf(w.map).toward(f.pos, q.den);
  f.facing = turn(f.facing, angleTo(f.pos, to), 10 * dt);
  walk(w, f, to, QUARRY.speed, dt);
}
