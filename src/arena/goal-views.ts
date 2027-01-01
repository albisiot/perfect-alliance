/**
 * Ciò che si vede degli obiettivi di fuga, conquista, sabotaggio, scorta e caccia (D-106): lava che sale, frane, rifugi,
 * cerchi da riempire, macchine, scuolabus e segni sui bersagli. Tutto nasce prima di cominciare, poi si sposta e basta.
 * Portale, cristalli e quadri sono in `goals.ts`; le regole in `objectives.ts`.
 */
import * as THREE from 'three';
import type { Props } from './cinema2/props';
import { rock } from './costume';
import type { Box } from './maps';
import { MISSIONS } from './missions';
import { alongRoad, LAVA, MACHINE, RIDE, SHELTER_RADIUS, SLIDE, ZONE_RADIUS } from './objectives';
import { additive, canvasTexture, chance, cube, cylinder, fuse, hides, merge, write, type Cover } from './scene-kit';
import type { Fighter, Goal, Vec, World } from './world';

export const ARROW = 0xffd24a;
export const SAFE = 0x5dff9b;
export const DANGER = 0xff3048;
const { PI, sin, cos, min, max } = Math;

export type Flat = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
/** Forma piatta e luminosa, stesa a terra. */
export const flat = (geometry: THREE.BufferGeometry, color: number, opacity: number, y: number): Flat => {
  const mesh = new THREE.Mesh(geometry, additive(color, opacity));
  mesh.rotation.x = -PI / 2;
  mesh.position.y = y;
  return mesh;
};

const SLICES = 64;
/** Corona a terra che si riempie. */
export class Dial {
  readonly group = new THREE.Group();
  readonly fill: Flat;
  private readonly back: Flat;

  constructor(inner: number, outer: number) {
    const ring = () => new THREE.RingGeometry(inner, outer, SLICES, 1, PI / 2, -PI * 2);
    this.back = flat(ring(), 0xffffff, 0.16, 0.06);
    this.fill = flat(ring(), SAFE, 0.9, 0.07);
    this.group.add(this.back, this.fill);
  }

  set(share: number, color: number, faint = 0.16) {
    // Sei indici per ogni spicchio.
    this.fill.geometry.setDrawRange(0, Math.round(max(0, min(1, share)) * SLICES) * 6);
    this.fill.material.color.setHex(color);
    this.back.material.color.setHex(color);
    this.back.material.opacity = faint;
  }
}

/** Colonna di luce che si vede da lontano e svanisce verso l'alto. */
export function beam(color: number, radius: number, height: number, opacity = 0.32): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const shape = new THREE.CylinderGeometry(radius * 0.67, radius, height, 14, 1, true);
  const P = shape.getAttribute('position');
  shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: P.count * 3 }, (_, i) => (P.getY(Math.floor(i / 3)) > 0 ? 0 : 1)), 3));
  const light = new THREE.Mesh(shape, additive(color, opacity));
  light.material.vertexColors = true;
  light.position.y = height / 2;
  return light;
}

/** `look`: dove si disegna adesso un personaggio; `eye`: dov'è la telecamera, se è quella bassa della grafica Cinema. */
export type Frame = { clock: number; pulse: number; look: (f: Fighter) => Vec & { facing: number }; eye?: THREE.Vector3 };
export type GoalPart = {
  /** Ciò che può coprire qualcuno quando la telecamera è bassa (D-107). */
  covers?: Cover[];
  /** Tutto in vista accanto a `p`, per preparare la scheda grafica. */
  showAll: (p: Vec) => void;
  sync: (w: World, f: Frame) => void;
};
type Of<K extends Goal['kind']> = Extract<Goal, { kind: K }>;

const toon = (color: number, glow = 0) => new THREE.MeshToonMaterial({ color, emissive: color, emissiveIntensity: glow });
const mostOf = (w: World) => max(...MISSIONS[w.mission].waves.map((v) => v.count ?? 0));
const place = (o: THREE.Object3D, p: Vec) => o.position.set(p.x, o.position.y, p.z);
export const cover = (at: Vec, half: number, h: number, ...parts: THREE.Material[]): Cover => ({ at, half, h, parts: new Set(parts), shown: 1, solid: true });

// --- Fuga ------------------------------------------------------------------------------------------------------------

/** Lava stesa su tutto il sentiero, visibile solo fin dove è arrivata. */
function lavaSheet(w: World) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { front: { value: -99 }, time: { value: 0 } },
    vertexShader: 'attribute float road; varying float r; varying vec2 p; void main() { r = road; p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float front; uniform float time; varying float r; varying vec2 p;
      float hash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 v) { vec2 i = floor(v); vec2 f = fract(v); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float wave = noise(p * 0.9 + time * 0.15) * 1.3 - 0.4;
        float inside = front + wave - r;
        if (inside < 0.0) discard;
        float crust = noise(p * 1.3 + vec2(time * 0.12, -time * 0.08)) * 0.6 + noise(p * 3.1 - time * 0.1) * 0.4;
        vec3 color = mix(vec3(1.0, 0.36, 0.04), vec3(0.22, 0.03, 0.02), smoothstep(0.42, 0.68, crust));
        color = mix(color, vec3(1.0, 0.75, 0.25), smoothstep(0.36, 0.2, crust));
        color = mix(vec3(1.0, 0.9, 0.5), color, smoothstep(0.0, 0.8, inside));
        gl_FragColor = vec4(color, 0.96);
      }`,
  });
  const sheets = w.map.floors.map((f) => {
    const shape = 'r' in f ? new THREE.RingGeometry(0.01, f.r, 44, 9) : new THREE.PlaneGeometry(f.w, f.d, 5, Math.ceil(f.d));
    shape.rotateX(-PI / 2).rotateY((f as Box).turn ?? 0).translate(f.x, 0, f.z);
    const at = shape.getAttribute('position');
    shape.setAttribute('road', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => alongRoad(w.map, { x: at.getX(i), z: at.getZ(i) })), 1));
    return shape;
  });
  const sheet = new THREE.Mesh(merge(sheets, ['position', 'road']), material);
  sheet.position.y = 0.035;
  return { sheet, uniforms: material.uniforms };
}

function escape(root: THREE.Group, w: World, skin?: Props): GoalPart {
  const lava = skin ? undefined : lavaSheet(w);
  const flood = skin?.flood(w.map, (p) => alongRoad(w.map, p));
  root.add((lava ?? flood)!.sheet);
  const front = flood?.front ?? lava!.uniforms.front;
  const covers: Cover[] = [];
  const slides = w.map.slides!.map((at, k) => {
    if (skin) return skin.slide(at, k);
    const pile = new THREE.Group();
    const stones = [toon(0x7a665c), toon(0x5c4b46), toon(0x94806f)];
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4;
      const far = Math.sqrt(i / 17) * SLIDE.radius * 0.95;
      const s = 0.95 - (far / SLIDE.radius) * 0.42 + chance(i, k) * 0.15;
      const stone = new THREE.Mesh(rock(40 + ((i + k) % 5)), stones[i % 3]);
      stone.position.set(sin(a) * far, 0.35 + (1 - far / SLIDE.radius) * 1.15, cos(a) * far);
      stone.scale.set(s, s * 0.85, s);
      stone.rotation.set(i, i * 1.7, 0);
      pile.add(stone);
    }
    pile.position.set(at.x, 0, at.z);
    root.add(fuse(pile));
    covers.push(cover(at, SLIDE.radius * 0.8, 1.9, ...stones));
    return pile;
  });
  const dial = new Dial(SLIDE.radius + 0.35, SLIDE.radius + 0.6);
  root.add(dial.group);
  const shelters = w.map.shelters!.map((at) => {
    const group = new THREE.Group();
    const ring = flat(new THREE.RingGeometry(SHELTER_RADIUS - 0.2, SHELTER_RADIUS, 56), SAFE, 0.8, 0.07);
    const light = beam(SAFE, 1, 8, 0.26);
    const spot = () => {
      group.add(ring, light);
      group.position.set(at.x, 0, at.z);
      root.add(group);
    };
    if (skin) {
      spot();
      return { ring, light, ...skin.shelter(at) };
    }
    // Bandierina su un cumulo di pietre: si riconosce anche quando non è ancora il suo turno.
    const pole = new THREE.Mesh(cylinder(0.05, 0.07, 2.6, 6), toon(0xe8dcc8));
    pole.position.set(0, 1.3, -1.2);
    const flag = new THREE.Mesh(cube(0.95, 0.55, 0.05), toon(0x2fd07a, 0.35));
    flag.position.set(0.5, 2.3, -1.2);
    const cairn = new THREE.Mesh(rock(51), toon(0x94806f));
    cairn.position.set(0, 0.15, -1.2);
    cairn.scale.set(0.5, 0.35, 0.5);
    spot();
    group.add(pole, flag, cairn);
    covers.push(cover({ x: at.x + 0.35, z: at.z - 1.2 }, 0.8, 2.6, pole.material, flag.material, cairn.material));
    return { ring, light, flag };
  });
  return {
    covers,
    showAll: () => { front.value = 999; },
    sync: (now, { clock, pulse }) => {
      const goal = now.goal as Of<'escape'>;
      const { slide } = goal;
      front.value = now.time > 0 ? goal.front : -LAVA.behind;
      if (lava) lava.uniforms.time.value = clock;
      slides.forEach((pile, i) => {
        const here = i === now.wave && slide;
        pile.visible = i > now.wave || (i === now.wave && !slide?.dead);
        // Si abbassa man mano che la si colpisce.
        pile.scale.y = here ? 0.45 + 0.55 * (slide.hp / slide.maxHp) : 1;
      });
      dial.group.visible = !!slide && !slide.dead;
      if (slide) {
        place(dial.group, slide.pos);
        dial.set(slide.hp / slide.maxHp, ARROW, 0.2);
      }
      shelters.forEach(({ ring, light, flag }, i) => {
        const here = i === now.wave && now.phase !== 'won';
        ring.visible = light.visible = here;
        ring.material.opacity = 0.45 + pulse * 0.5;
        flag.rotation.y = sin(clock * 3 + i) * 0.25;
      });
    },
  };
}

// --- Conquista -------------------------------------------------------------------------------------------------------

function capture(root: THREE.Group, w: World, skin?: Props): GoalPart {
  const zones = Array.from({ length: mostOf(w) }, () => {
    const group = new THREE.Group();
    const dial = new Dial(ZONE_RADIUS - 0.42, ZONE_RADIUS);
    const floor = flat(new THREE.CircleGeometry(ZONE_RADIUS - 0.42, 48), ARROW, 0.1, 0.05);
    const light = beam(ARROW, 0.7, 8, 0.24);
    if (skin) {
      const { group: mast, flag } = skin.pole(group.position);
      mast.add(dial.group, floor, light);
      return { group: mast, dial, floor, light, flag, cloth: { color: flag.material.color, emissive: new THREE.Color() }, cover: cover(group.position, 0.9, 3.4) };
    }
    // La bandiera sale mentre la zona si riempie.
    const pole = new THREE.Mesh(cylinder(0.05, 0.06, 3.4, 6), toon(0xf4e8d8));
    pole.position.y = 1.7;
    const cloth = new THREE.MeshToonMaterial({ color: ARROW, emissive: ARROW, emissiveIntensity: 0.3 });
    const flag = new THREE.Mesh(cube(1.1, 0.65, 0.05), cloth);
    flag.position.x = 0.58;
    group.add(dial.group, floor, light, pole, flag);
    root.add(group);
    return { group, dial, floor, light, flag, cloth, cover: cover(group.position, 0.9, 3.4, cloth, pole.material) };
  });
  return {
    covers: zones.map((z) => z.cover),
    showAll: (p) => { for (const z of zones) { z.group.visible = true; place(z.group, p); } },
    sync: (now, { clock, pulse }) => {
      const goal = now.goal as Of<'capture'>;
      const hold = MISSIONS[now.mission].waves[now.wave].hold!;
      zones.forEach((z, i) => {
        const at = goal.zones[i];
        // Fra una tappa e l'altra restano le bandiere di quella appena finita.
        z.group.visible = !!at;
        if (!at) return;
        const share = min(1, at.held / hold);
        const full = share === 1 || now.phase === 'won' || now.phase === 'choice';
        const alarm = !full && goal.contested && Math.hypot(at.pos.x - now.heroes[now.active].pos.x, at.pos.z - now.heroes[now.active].pos.z) < ZONE_RADIUS;
        const color = full ? SAFE : alarm ? DANGER : ARROW;
        place(z.group, at.pos);
        z.dial.set(full ? 1 : share, color, 0.28 + pulse * 0.12);
        z.floor.material.color.setHex(color);
        z.floor.material.opacity = full ? 0.08 : 0.08 + pulse * 0.07;
        z.light.visible = !full;
        z.flag.position.y = 0.6 + (full ? 1 : share) * 2.4;
        z.flag.rotation.y = sin(clock * 3 + i) * 0.22;
        z.cloth.color.setHex(color);
        z.cloth.emissive.setHex(color);
      });
    },
  };
}

// --- Sabotaggio ------------------------------------------------------------------------------------------------------

const ALIEN = 0x7dff5a;

function sabotage(root: THREE.Group, w: World, skin?: Props): GoalPart {
  const machines = Array.from({ length: mostOf(w) }, () => {
    // Quello che ne resta dopo l'esplosione.
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x05060a, transparent: true, opacity: 0.55, depthWrite: false }));
    scorch.position.y = 0.03;
    const dial = new Dial(1.35, 1.62);
    const light = beam(ALIEN, 0.55, 7, 0.28);
    if (skin) {
      const at = new THREE.Vector3();
      const m = skin.machine(at);
      m.group.add(scorch, dial.group, light);
      return { ...m, scorch, dial, light, at, cover: cover(at, 0.8, 2.1) };
    }
    const group = new THREE.Group();
    const whole = new THREE.Group();
    const shell = toon(0x3a2f58);
    const core = new THREE.MeshBasicMaterial({ color: ALIEN });
    const base = new THREE.Mesh(cylinder(0.72, MACHINE.radius, 0.5, 9), shell);
    base.position.y = 0.25;
    const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 1), core);
    heart.position.y = 1.35;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 6, 30), core);
    halo.position.y = 1.35;
    const claws = new THREE.Group();
    whole.add(heart, halo, claws);
    for (let i = 0; i < 4; i++) {
      // Quattro artigli curvi che reggono il nucleo.
      const a = (i / 4) * PI * 2 + PI / 4;
      for (const [far, y, long, lean] of [[0.72, 0.8, 0.9, 0.16], [0.7, 1.62, 0.9, -0.42]]) {
        const claw = new THREE.Mesh(cylinder(0.05 + (y < 1 ? 0.06 : 0), y < 1 ? 0.17 : 0.11, long, 5), shell);
        claw.position.set(sin(a) * far, y, cos(a) * far);
        claw.rotation.set(cos(a) * lean, 0, -sin(a) * lean);
        claws.add(claw);
      }
    }
    fuse(claws);
    group.add(base, whole, scorch, dial.group, light);
    root.add(group);
    return { group, whole, heart, halo, core, scorch, dial, light, base, at: group.position, cover: cover(group.position, 0.8, 2.1, shell, core) };
  });
  return {
    covers: machines.map((m) => m.cover),
    showAll: (p) => { for (const m of machines) { m.group.visible = m.scorch.visible = true; place(m.group, p); } },
    sync: (now, { clock, pulse }) => {
      const goal = now.goal as Of<'sabotage'>;
      machines.forEach((m, i) => {
        const f = goal.machines[i];
        m.group.visible = !!f;
        if (!f) return;
        const about = f.hp === 0 && !f.dead;
        place(m.group, f.pos);
        m.at.set(f.pos.x, 0, f.pos.z);
        m.whole.visible = m.dial.group.visible = !f.dead;
        m.scorch.visible = f.dead;
        m.base.scale.y = f.dead ? 0.45 : 1;
        m.light.visible = !f.dead && !about;
        const quick = about ? 18 : 2.4 + (1 - f.hp / f.maxHp) * 5;
        m.core.color.setHex(about ? (sin(clock * 24) > 0 ? 0xffffff : DANGER) : f.action ? DANGER : ALIEN);
        m.heart.scale.setScalar(1 + sin(clock * quick) * 0.08 + (about ? 0.35 : 0));
        m.heart.rotation.y = clock * quick * 0.4;
        m.halo.rotation.set(PI / 2 + sin(clock * 1.3 + i) * 0.5, clock * quick * 0.3, 0);
        m.dial.set(f.hp / f.maxHp, about ? DANGER : ARROW, 0.16 + pulse * 0.08);
      });
    },
  };
}

// --- Scorta ----------------------------------------------------------------------------------------------------------

/** Lo scuolabus, col muso verso +z. */
function schoolBus() {
  const bus = new THREE.Group();
  const long = RIDE.half * 2 + RIDE.side * 2 - 0.1;
  const wide = RIDE.side * 2 - 0.3;
  const [yellow, dark, glass] = [toon(0xffb81e, 0.12), toon(0x20242c), toon(0x9fdcf4, 0.25)];
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    bus.add(mesh);
    return mesh;
  };
  const body = long - 1.1;
  add(cube(wide, 1.75, body), yellow, 0, 1.5, -0.5);
  add(cube(wide - 0.3, 0.8, 1.15), yellow, 0, 1.02, long / 2 - 0.55);
  add(cube(wide + 0.04, 0.12, body + 0.02), dark, 0, 0.98, -0.5);
  add(cube(wide + 0.04, 0.09, body + 0.02), dark, 0, 1.3, -0.5);
  add(cube(wide - 0.1, 0.16, body - 0.15), toon(0xf6fbff), 0, 2.42, -0.5);
  add(cube(wide - 0.35, 0.72, 0.06), glass, 0, 1.95, long / 2 - 1.08);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) add(cube(0.05, 0.56, 0.56), glass, s * (wide / 2 + 0.01), 1.9, -0.5 + body / 2 - 0.5 - i * 0.74);
    for (const z of [long / 2 - 0.75, -long / 2 + 0.95]) add(cylinder(0.42, 0.42, 0.26, 14).rotateZ(PI / 2), dark, s * (wide / 2 - 0.06), 0.42, z);
    add(cube(0.3, 0.2, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff1b8 }), s * 0.66, 1.05, long / 2 + 0.04);
    add(cube(0.24, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: 0xff5a3a }), s * 0.72, 2.55, long / 2 - 1.2);
  }
  // La scritta sul tetto: dall'alto è la parte che si vede di più.
  const text = canvasTexture(512, (g, n) => {
    g.fillStyle = '#ffb81e';
    g.fillRect(0, 0, n, n);
    g.translate(n / 2, n / 2);
    write(g, 'SCUOLA', 0, 0, 100, '#20242c');
  });
  const sign = add(new THREE.PlaneGeometry(2.7, 0.92).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: text }), 0, 2.51, -0.5);
  const uv = sign.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5 + (uv.getY(i) - 0.5) * 0.34);
  sign.rotation.y = -PI / 2;
  return fuse(bus);
}

function escort(root: THREE.Group, w: World, skin?: Props): GoalPart {
  const nice = skin?.bus();
  const bus = nice?.group ?? schoolBus();
  root.add(bus);
  const stops = w.map.route!.slice(1).map((at, i) => {
    const line = flat(new THREE.PlaneGeometry(0.5, 7.4), SAFE, 0.5, 0.06);
    line.position.set(at.x + RIDE.half + RIDE.side, 0.06, at.z);
    const light = beam(SAFE, 0.8, 8, 0.22);
    place(light, at);
    root.add(line, light);
    return { line, light, i };
  });
  // Frecce sulla strada davanti al muso: verdi se avanza, rosse se ha qualcuno davanti.
  const ways = Array.from({ length: 3 }, (_, i) => {
    const shape = new THREE.Shape([[0, 0.55], [0.8, -0.25], [0.8, -0.6], [0, 0.2], [-0.8, -0.6], [-0.8, -0.25]].map(([x, y]) => new THREE.Vector2(x, y)));
    const mark = flat(new THREE.ShapeGeometry(shape), SAFE, 0.8, 0.07);
    mark.rotation.z = PI;
    mark.position.z = RIDE.half + RIDE.side + 0.8 + i * 1.15;
    bus.add(mark);
    return mark;
  });
  let roll = 0;
  const paints = new Set(nice ? [] : bus.children.filter((o) => !ways.includes(o as Flat)).map((o) => (o as THREE.Mesh).material as THREE.Material));
  for (const m of paints) m.transparent = true;
  let shown = 1;
  return {
    showAll: () => {},
    sync: (now, { clock, pulse, look, eye }) => {
      const goal = now.goal as Of<'escort'>;
      const at = look(goal.ward);
      const goes = goal.state === 'go' && now.phase === 'fight';
      roll += ((goes ? 1 : 0) - roll) * 0.1;
      bus.position.set(at.x, Math.abs(sin(clock * 11)) * 0.045 * roll, at.z);
      bus.rotation.set(0, at.facing, sin(clock * 7) * 0.012 * roll);
      // Alto com'è, nasconderebbe l'eroe che gli passa dietro: allora diventa trasparente.
      const hero = look(now.heroes[now.active]);
      // Dalla telecamera bassa lo si guarda come tre colonne in fila, dalla coda al muso.
      const behind = eye
        ? [-1, 0, 1].some((k) => hides({ at: { x: at.x + sin(at.facing) * RIDE.half * k, z: at.z + cos(at.facing) * RIDE.half * k }, half: RIDE.side, h: 2.6 }, hero, eye))
        : hero.z < at.z - 0.6 && hero.z > at.z - 4.2 && Math.abs(hero.x - at.x) < RIDE.half + RIDE.side + 0.3;
      shown += ((behind ? 0.35 : 1) - shown) * 0.15;
      if (nice) nice.cover.shown = shown > 0.99 ? 1 : shown;
      for (const m of paints) {
        m.opacity = shown;
        m.depthWrite = shown > 0.9;
      }
      const color = goal.state === 'blocked' ? DANGER : goes ? SAFE : ARROW;
      ways.forEach((m, i) => {
        m.visible = now.phase === 'fight';
        m.material.color.setHex(color);
        m.material.opacity = goes ? 0.35 + 0.6 * max(0, sin(clock * 6 - i * 1.1)) : 0.45 + pulse * 0.35;
      });
      for (const s of stops) s.line.visible = s.light.visible = s.i === now.wave && now.phase !== 'won';
    },
  };
}

// --- Caccia ----------------------------------------------------------------------------------------------------------

function hunt(root: THREE.Group, w: World): GoalPart {
  const gold = new THREE.MeshBasicMaterial({ color: ARROW });
  const signs = Array.from({ length: mostOf(w) }, () => {
    const group = new THREE.Group();
    const ring = flat(new THREE.RingGeometry(0.95, 1.15, 40), ARROW, 0.9, 0.07);
    const light = beam(ARROW, 0.6, 9, 0.2);
    // Corona sopra la testa.
    const crown = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 20).rotateX(PI / 2), gold);
    crown.add(band);
    for (let i = 0; i < 6; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), gold);
      spike.position.set(sin((i / 6) * PI * 2) * 0.28, 0.15, cos((i / 6) * PI * 2) * 0.28);
      crown.add(spike);
    }
    fuse(crown);
    group.add(ring, light, crown);
    root.add(group);
    return { group, ring, light, crown };
  });
  return {
    showAll: (p) => { for (const s of signs) { s.group.visible = true; place(s.group, p); } },
    sync: (now, { clock, pulse, look }) => {
      const goal = now.goal as Of<'hunt'>;
      signs.forEach((s, i) => {
        const f = goal.marks[i];
        s.group.visible = !!f && !f.dead;
        if (!f || f.dead) return;
        const at = look(f);
        s.group.position.set(at.x, 0, at.z);
        s.crown.position.y = 2.75 + sin(clock * 3 + i) * 0.08;
        s.crown.rotation.y = clock * 1.6;
        // Mentre scappa il segno lampeggia in rosso.
        const color = f.quarry?.den ? (pulse > 0.5 ? DANGER : ARROW) : ARROW;
        s.ring.material.color.setHex(color);
        s.light.material.color.setHex(color);
        s.ring.scale.setScalar(1 + pulse * 0.12);
      });
    },
  };
}

export const GOAL_PARTS: Partial<Record<Goal['kind'], (root: THREE.Group, w: World, skin?: Props) => GoalPart>> = { escape, capture, sabotage, escort, hunt };
