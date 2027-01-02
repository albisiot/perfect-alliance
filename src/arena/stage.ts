/**
 * Scena 3D dell'arena (D-091, D-094…D-096, D-101, D-105…D-109): disegna il mondo di `world.ts` senza cambiarlo. Telecamera che segue
 * l'eroe da sola, dall'alto o dietro le spalle secondo la grafica scelta, effetti delle mosse e numeri dei danni. Il campo è in
 * `scenery.ts`, gli obiettivi in `goals.ts`, luci e materiali della prima Cinema in `cinema.ts`. Con Cinema 2.0 luogo, luci e
 * passaggio finale sullo schermo li fa `cinema2/rig.ts`, e i personaggi sono quelli di `cinema3/`; effetti e segnali restano questi.
 */
import * as THREE from 'three';
import { Badges } from './badges';
import { CinemaRig, crisp, type Quality } from './cinema';
import { auto, stepDetail, type Gear } from './cinema2/gear';
import type { Cinema2 } from './cinema2/rig';
import type { Troupe } from './cinema3/cast';
import { Figure, lookOf, type Assets, type Person } from './figures';
import { STYLES } from './flight';
import { CRYSTAL, GoalView } from './goals';
import { LADDER, URGENT, type Detail, type Graphics } from './graphics';
import { BASICS, type Flight } from './kits';
import { PLAIN, type Eye, type Look } from './lab';
import { MISSIONS } from './missions';
import { ELECTRIC } from './moves';
import { threatened } from './objectives';
import { Pace } from './pace';
import { additive, bright, canvasTexture, SIGNALS, uncover, type Cover } from './scene-kit';
import { buildScenery } from './scenery';
import { foesEach, Sideshow } from './sideshow';
import { overVoid, under } from './terrain';
import { SPECIALISTS } from './troops';
import { activeHero, CROWD, everyone, heightOf, rage, wardOf, type ArenaEvent, type Field, type Fighter, type Vec, type World } from './world';

/** Frane, macchine e scuolabus non sono figure: li disegna `goal-views.ts`. */
const figures = (w: World) => everyone(w).filter((f) => f.kind !== 'object' && !(f.kind === 'ward' && w.goal.kind === 'escort'));
const figureId = (w: World, f: Fighter) => (f.kind === 'hero' ? w.team[f.slot].kit.heroId : { boss: w.foe.figure, chief: w.foe.chief, grunt: w.foe.minion, ward: 'zik', object: '' }[f.kind]);
const flightOf = (w: World, f: Fighter) => (f.kind === 'hero' ? w.team[f.slot].kit.flies : undefined);

type Fx = { object: THREE.Object3D; age: number; life: number; update: (k: number) => void };
type Zone = { fill: THREE.Mesh; group: THREE.Group };
type Shadow = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
type Cloud = { group: THREE.Group; disc: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; edge: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> };

const PARTICLES = 260;
const maxChiefs = (w: World) => Math.max(...MISSIONS[w.mission].waves.map((v) => v.chiefs + (w.goal.kind === 'hunt' ? v.count! : 0))) + (w.twist === 'chiefs' ? 1 : 0);
/** Più mestieri uguali di così insieme non ce ne sono. */
const MAX_SPECIALISTS = 3;
/** Con la luce spenta: metri intorno all'eroe in cui si vede bene, e da cui è buio. */
const GLOOM = { clear: 3, dark: 6.8, size: 150 };

/** Molla smorzata senza rimbalzo su due assi: raggiunge il bersaglio in circa `time` secondi senza strappi. */
class Spring {
  x = 0;
  z = 0;
  private vx = 0;
  private vz = 0;

  jump(x: number, z: number) {
    Object.assign(this, { x, z, vx: 0, vz: 0 });
  }

  to(x: number, z: number, time: number, dt: number) {
    const o = 2 / time;
    const e = Math.exp(-o * dt);
    // Oltre una certa distanza la spinta non cresce più: un salto lontano diventa una corsa, non uno strappo.
    const far = Math.hypot(this.x - x, this.z - z);
    const cap = far > MAX_PULL ? MAX_PULL / far : 1;
    const [dx, dz] = [(this.x - x) * cap, (this.z - z) * cap];
    const [tx, tz] = [this.x - dx, this.z - dz];
    const [kx, kz] = [(this.vx + o * dx) * dt, (this.vz + o * dz) * dt];
    this.vx = (this.vx - o * kx) * e;
    this.vz = (this.vz - o * kz) * e;
    this.x = tx + (dx + kx) * e;
    this.z = tz + (dz + kz) * e;
  }
}
const MAX_PULL = 5;

const COARSE = matchMedia('(pointer: coarse)').matches;
/**
 * Livelli della grafica Cinema, dal più bello al più leggero (D-107): quota dei pixel per lato, lato
 * dell'immagine delle ombre e ogni quanti fotogrammi si rifà, ombre anche sui personaggi e non solo a terra.
 */
const LEVELS: (Quality & { sharp: number; shaded?: true })[] = [
  { sharp: 1, shadow: COARSE ? 512 : 1024, beat: 1, shaded: true },
  { sharp: 0.87, shadow: COARSE ? 512 : 1024, beat: 1, shaded: true },
  { sharp: 0.75, shadow: COARSE ? 512 : 1024, beat: 1 },
  { sharp: 0.64, shadow: 512, beat: 2 },
  { sharp: 0.5, shadow: 512, beat: 0 },
];
/** Pixel disegnati per pixel dello schermo: sotto `soft` si va solo per restare sopra i 30 fotogrammi, sotto `blurry` mai. */
const SHARP = { soft: 0.85, blurry: 0.62 };
/** Con la telecamera bassa conta solo chi è a portata: dietro ogni colonna lontana c'è sempre qualcuno. */
const NEARBY = 13;
const ramp = (from: number, to: number, v: number) => { const k = Math.min(1, Math.max(0, (v - from) / (to - from))); return k * k * (3 - 2 * k); };

/** Quanto sono più accesi i colpi con Cinema 2.0: la curva della pellicola li spegnerebbe, e così invece fanno alone. */
const GLARE = 1.9;
const FOV = 53;

export type Measures = {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  /** Pixel della scena, prima che si adatti allo schermo. */
  width: number;
  height: number;
  /** Byte stimati, solo con Cinema 2.0. */
  memory?: { textures: number; targets: number; surfaces: number };
  /** Luci che si possono provare, e quale è quella del gioco. */
  moods: string[];
  mood: number;
};

const ladder = () => new Pace(LADDER.length - 1, URGENT, Math.max(0, auto.step));

export class Stage {
  /** Regia della Classica e della prima Cinema, oppure quella di Cinema 2.0. */
  private readonly rig?: CinemaRig;
  private readonly two?: Cinema2;
  private readonly cinema: boolean;
  private detail?: Detail;
  /** Di quanto si alza la telecamera Cinema, da 0 a 1: `x` per chi è alle spalle e per le zone rosse, `z` per lo schermo stretto. */
  private readonly rise = new Spring();
  /** Tutte le figure create, anche quelle di riserva. */
  private readonly made = new Set<Person>();
  /** I personaggi di Cinema 3.0; senza, si vedono quelli di prima. */
  private readonly troupe?: Troupe;

  private readonly renderer: THREE.WebGLRenderer;
  /** Portale e cristalli, o quadri da riparare, e la freccia che indica dove andare. */
  private readonly goals: GoalView;
  /** I compagni che combattono sullo sfondo. */
  private readonly sideshow: Sideshow;
  /** Oggetti del campo che si fanno trasparenti quando coprono qualcuno. */
  private readonly covers: Cover[];
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.5, 120);
  /** Stringe un attimo l'inquadratura sui colpi grossi, e piano quando la partita è finita. */
  private punch = 0;
  private ending = 0;
  private readonly figures = new Map<number, Person>();
  private readonly shadows = new Map<number, Shadow>();
  /** Quota di chi vola, che cambia con dolcezza. */
  private readonly heights = new Map<number, number>();
  /** Scudi, bombe, croci: il mestiere di ogni nemico. */
  private readonly badges = new Badges();
  /** Il buio, quando è andata via la luce: un velo con un buco che segue l'eroe. */
  private readonly gloom?: THREE.Mesh;
  private readonly zones = new Map<number, Zone>();
  /** Zone lasciate a terra dalle mosse e aiutanti che girano intorno a chi è in campo. */
  private readonly clouds = new Map<number, Cloud>();
  private readonly helpers = Array.from({ length: 3 }, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), additive(0xffffff, 0.9)));
  private readonly fx: Fx[] = [];
  private readonly shadowTexture: THREE.CanvasTexture;
  private readonly particles: THREE.InstancedMesh;
  private readonly sparks = Array.from({ length: PARTICLES }, () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), age: 1, life: 1, size: 1, floor: 0 }));
  private nextSpark = 0;
  /** Punto guardato dalla telecamera: posizione dell'eroe più uno spostamento verso i nemici, ognuno con la sua velocità. */
  private readonly follow = new Spring();
  private readonly lead = new Spring();
  private readonly focus = new THREE.Vector3();
  /** Vibrazione dei soli colpi enormi (finali e martellate del boss), da 0 a 1. */
  private shake = 0;
  private clock = 0;
  /** Dov'era ognuno al passo precedente: si disegna una posizione intermedia, così il movimento è fluido a ogni frequenza. */
  private readonly past = new Map<number, Vec & { facing: number }>();
  /** Figure pronte da riusare: crearle durante il combattimento fermava l'immagine per un decimo di secondo. */
  private readonly spare = new Map<string, Person[]>();
  /** Un esemplare di ogni effetto, invisibile: finché esiste la scheda grafica non deve ripreparare quel tipo di materiale. */
  private readonly keep = new THREE.Group();
  private zoom = 1;
  /** Contro un superboss la telecamera si allontana piano: è più alto e i suoi attacchi coprono mezza arena. */
  private far = 1;
  /** Pixel disegnati per ogni pixel della pagina: scende se la scheda grafica non tiene il passo. */
  private readonly finest = Math.min(devicePixelRatio, COARSE ? 1.75 : 2);
  private sharpness = this.finest;
  /** Senza ombre o poco nitido si disegna solo per restare sopra i 30 fotogrammi: su uno schermo fitto c'è più margine. */
  private pace: Pace;
  private late = 0;

  /**
   * `numbers`: livello HTML sopra la scena in cui compaiono i danni. `gear`: ciò che serve a Cinema 2.0, già scaricato; senza, si
   * disegna con la grafica di prima.
   */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly numbers: HTMLElement, private readonly assets: Assets, private readonly calm: boolean, world: World, graphics: Graphics = 'classic', private gear?: Gear | null) {
    const mission = MISSIONS[world.mission];
    this.cinema = graphics !== 'classic';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !gear, powerPreference: 'high-performance' });
    this.pace = gear ? ladder() : new Pace(LEVELS.length - 1, LEVELS.findIndex((l) => !l.beat || this.finest * l.sharp < SHARP.soft));
    if (gear) {
      this.detail = gear.detail;
      this.renderer.info.autoReset = false;
      this.camera.far = 420;
      // Prima dei luoghi: la scheda grafica prepara i programmi dei personaggi mentre si costruisce il resto.
      if (gear.people) this.troupe = new gear.people.Troupe(this.renderer, gear.people, gear.detail);
      this.two = new gear.kit.Cinema2(this.scene, this.renderer, mission, gear.kit, gear.detail);
      this.covers = this.two.covers;
      this.goals = new GoalView(this.scene, world, this.two.props);
      this.two.open(this.troupe && ((sheen, patch) => this.troupe!.doubles(sheen, patch)));
      gear.people?.Troupe.wind(...(this.two.scenery.wind ?? [0.8, 0.3, 1]));
    } else {
      this.covers = buildScenery(this.scene, mission);
      this.rig = new CinemaRig(this.scene, this.renderer, mission, this.covers);
      this.goals = new GoalView(this.scene, world);
    }
    this.shadowTexture = canvasTexture(64, (g, n) => {
      const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      r.addColorStop(0, 'rgba(0,0,0,.75)');
      r.addColorStop(0.55, 'rgba(0,0,0,.45)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, n, n);
    });
    this.particles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075, 0), additive(0xffffff), PARTICLES);
    if (gear) (this.particles.material as THREE.MeshBasicMaterial).color.setScalar(GLARE);
    this.particles.frustumCulled = false;
    for (let i = 0; i < PARTICLES; i++) this.particles.setColorAt(i, new THREE.Color(1, 1, 1));
    this.scene.add(this.particles, ...this.helpers);
    this.sideshow = new Sideshow(this.scene, MISSIONS[world.mission].map.asides, this.shadowTexture, {
      hero: (slot) => this.figureFor(world, world.heroes[slot]),
      take: () => this.take(world.foe.minion),
      give: (f) => this.store(f),
      ring: (p, radius, color, life, y) => this.ring(p, radius, color, life, y),
      trail: (from, to, color, width, life, y, end) => this.trail(from, to, color, width, life, y, false, end),
      burst: (p, y, color, count, speed, floor) => this.burst(p, y, color, count, speed, 1, floor),
    });
    if (world.twist === 'blackout') this.scene.add((this.gloom = darkness()));
    this.light();
    this.resize();
    this.rise.jump(0, this.narrow());
  }

  /** Con Cinema 2.0: passa a un'altra qualità senza rifare la scena. */
  regear(gear: Gear) {
    this.gear = gear;
    this.pace = ladder();
    this.tune(gear.detail);
  }

  private tune(detail: Detail) {
    this.detail = detail;
    this.two?.quality(detail);
    this.troupe?.quality(detail, this.made);
    this.resize();
  }

  /** Luci, materiali e segnali della grafica scelta. */
  private light() {
    this.rig?.set(this.cinema);
    this.rig?.quality(LEVELS[this.pace.level]);
    for (const f of this.made) this.polish(f);
    for (const o of [this.goals.root, ...(this.gloom ? [this.gloom] : [])]) this.signal(o);
    if (!this.two) for (const o of [this.particles, ...this.helpers]) crisp(o, this.cinema);
  }

  /** Segnali di gioco: con Cinema 2.0 si disegnano per ultimi, sopra a tutto e nitidi; con la prima Cinema tengono i loro colori. */
  private signal(root: THREE.Object3D) {
    if (!this.two) return crisp(root, this.cinema);
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m instanceof THREE.MeshBasicMaterial || m instanceof THREE.SpriteMaterial) o.layers.set(SIGNALS);
    });
  }

  private polish(figure: Person) {
    if (this.two) figure.setCinema(this.two.sheen, true, this.two.body);
    else figure.setCinema(this.cinema ? this.rig!.sheen : null, !!LEVELS[this.pace.level].shaded);
  }

  /** Telecamera libera del Graphics Lab: se c'è, non si segue l'eroe. */
  eye: Eye | null = null;
  private shown: Look = PLAIN;

  /** Da dove si guarda adesso. */
  view(): Eye {
    const d = this.camera.getWorldDirection(new THREE.Vector3());
    const { x, y, z } = this.camera.position;
    return { x, y, z, yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), fov: this.camera.fov };
  }

  /** Luci da provare nel Graphics Lab; con le altre grafiche non c'è niente da cambiare. */
  relight(look: Look) {
    const { two, shown } = this;
    this.shown = look;
    if (!two) return;
    const { scenery } = two;
    const { mood, sky } = scenery.moods?.[look.mood] ?? scenery;
    const lit = { ...mood, sun: { ...mood.sun, power: mood.sun.power * look.sun }, ambient: mood.ambient * look.ambient, exposure: mood.exposure * look.exposure, clear: mood.clear / Math.max(0.05, look.haze) };
    two.air(look.air);
    if (look.mood === shown.mood) return two.light(lit);
    two.relight(lit, sky);
    for (const f of this.made) this.polish(f);
  }

  /** Il fotogramma di adesso, senza riquadri. */
  shot(): Promise<Blob | null> {
    this.draw();
    return new Promise((done) => this.canvas.toBlob(done, 'image/png'));
  }

  private draw(dt = 0) {
    if (this.two) this.two.render(this.camera, dt, this.hero, this.ending);
    else this.renderer.render(this.scene, this.camera);
  }
  private readonly hero = new THREE.Vector3();

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    if (this.two) {
      this.renderer.setPixelRatio(this.finest);
      this.two.resize(w * this.finest, h * this.finest);
    } else this.renderer.setPixelRatio(this.cinema ? Math.max(Math.min(SHARP.blurry, this.finest), this.finest * LEVELS[this.pace.level].sharp) : this.sharpness);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // In verticale la telecamera si alza, così si vede abbastanza arena anche ai lati.
    this.zoom = Math.max(1, Math.min(1.5, 1.25 / this.camera.aspect ** 0.5));
    this.camera.updateProjectionMatrix();
  }

  /** Schermo stretto: quanto si alza la telecamera Cinema per far vedere i lati. */
  private narrow() {
    return Math.min(1, (this.zoom - 1) * 1.45);
  }

  /** Un fotogramma in ritardo può capitare; se lo sono quasi tutti si alleggerisce lo sfondo, poi si disegna meno nitido. */
  private keepPace(dt: number) {
    if (this.two) {
      if (this.gear!.graphics !== 'auto') return;
      // Con un limite di fotogrammi il ritardo si conta da lì.
      if (!this.pace.tick(this.detail!.fps === 30 ? dt / 2 : dt)) return;
      auto.step = this.pace.level;
      if (auto.step >= URGENT) this.sideshow.lighten(auto.step === LADDER.length - 1);
      return this.tune(stepDetail(auto.step, this.gear!.options));
    }
    if (this.cinema) {
      if (!this.pace.tick(dt)) return;
      const { level } = this.pace;
      if (level) this.sideshow.lighten(false);
      if (level === LEVELS.length - 1) this.sideshow.lighten(true);
      this.rig!.quality(LEVELS[level]);
      for (const f of this.made) this.polish(f);
      return this.resize();
    }
    this.late = Math.max(0, this.late + (dt > 0.021 ? 1 : -0.25));
    if (this.late < 20) return;
    this.late = 0;
    if (this.sideshow.lighten(false)) return;
    if (this.sharpness <= 1) return void this.sideshow.lighten(true);
    this.sharpness = Math.max(1, this.sharpness * 0.85);
    this.resize();
  }

  // --- Personaggi ---

  private figureFor(w: World, f: Fighter): Person {
    let figure = this.figures.get(f.id);
    if (!figure) {
      figure = this.take(figureId(w, f), flightOf(w, f));
      this.scene.add(figure.group);
      this.figures.set(f.id, figure);
      this.badges.wear(f, figure.group);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.shadowTexture, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.setScalar(f.radius * 3.4);
      this.scene.add(shadow);
      this.shadows.set(f.id, shadow);
    }
    return figure;
  }

  /** Una figura pronta, o nuova se non ce ne sono più. */
  private take(id: string, flies?: Flight): Person {
    const figure = this.spare.get(id)?.pop() ?? this.create(id, flies);
    figure.reset();
    return figure;
  }

  private create(id: string, flies?: Flight): Person {
    const figure = this.troupe?.make(id, this.assets, flies) ?? new Figure(id, this.assets, flies);
    this.made.add(figure);
    this.polish(figure);
    return figure;
  }

  private store(figure: Person) {
    figure.group.removeFromParent();
    const list = this.spare.get(figure.id);
    if (list) list.push(figure);
    else this.spare.set(figure.id, [figure]);
  }

  /**
   * Prima di cominciare crea tutte le figure della partita e disegna una volta ogni tipo di effetto: la scheda grafica
   * prepara qui superfici e materiali, non a metà di un'ondata.
   */
  prepare(w: World) {
    const { waves } = MISSIONS[w.mission];
    const squad = w.team.map(({ kit }) => this.create(kit.heroId, kit.flies));
    const others = [...(waves.some((v) => v.boss) ? [w.foe.figure] : []), ...(w.goal.kind === 'protect' ? ['zik'] : []), ...Array<string>(CROWD + (w.team.length - 1) * foesEach()).fill(w.foe.minion), ...Array<string>(maxChiefs(w)).fill(w.foe.chief)].map((id) => this.create(id));
    const all = [...squad, ...others];
    const p = activeHero(w).pos;
    all.forEach((f, i) => {
      f.setState({ hidden: i % 2 === 1 });
      f.group.position.set(p.x + (i % 6) - 3, 0, p.z);
      this.scene.add(f.group);
      f.update(0);
    });
    this.show(w, { type: 'chain', points: [p, { x: p.x + 3, z: p.z }], color: ELECTRIC });
    this.show(w, { type: 'nova', pos: p, radius: 4, big: true });
    this.show(w, { type: 'boost', pos: p, radius: 2 });
    this.show(w, { type: 'line', look: 'rocks', pos: p, facing: 0, length: 4, width: 2 });
    this.show(w, { type: 'slash', from: p, to: { x: p.x + 2, z: p.z } });
    this.show(w, { type: 'hurl', from: p, to: { x: p.x + 2, z: p.z }, time: 1, big: true });
    this.show(w, { type: 'blast', shape: 'line', pos: p, facing: 0, radius: 1, length: 4, color: w.foe.color });
    this.show(w, { type: 'fall', to: p, time: 1, color: w.foe.color });
    this.syncZones({ ...w, zones: [{ id: -1, owner: -1, shape: 'circle', pos: { ...p }, facing: 0, radius: 2, length: 0, time: 0.5, total: 1 }] });
    this.goals.showAll(p);
    const signs = new THREE.Group();
    signs.position.set(p.x, 0, p.z);
    this.badges.prepare(w.crew, MAX_SPECIALISTS, signs);
    this.scene.add(signs);
    if (!this.two) crisp(signs, this.cinema);
    this.snap(p);
    this.place();
    // Anche ciò che da qui non si vede: le isole e le stanze lontane si preparano adesso, non quando ci si arriva.
    const far: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (o.frustumCulled) far.push(o);
    });
    for (const o of far) o.frustumCulled = false;
    this.two?.warm();
    this.troupe?.paint();
    for (const hidden of [true, false]) {
      all.forEach((f, i) => f.setState({ hidden: (i % 2 === 1) === hidden }));
      this.draw();
    }
    for (const o of far) o.frustumCulled = true;
    for (const f of all) {
      f.setState({});
      this.store(f);
    }
    // Un esemplare per materiale resta in scena, invisibile; il resto si butta.
    this.keep.visible = false;
    this.scene.add(this.keep);
    for (const f of this.fx.splice(0)) this.keep.add(f.object);
    const zone = this.zones.get(-1)!;
    this.zones.delete(-1);
    this.keep.add(zone.group, signs);
    this.shake = this.punch = 0;
    for (const s of this.sparks) s.age = s.life;
    this.numbers.replaceChildren();
    this.two?.settle();
  }

  /** Da chiamare prima di ogni passo delle regole. */
  remember(w: World) {
    for (const f of everyone(w)) this.past.set(f.id, { x: f.pos.x, z: f.pos.z, facing: f.facing });
  }

  /** Posizione da disegnare fra il passo precedente (`k` = 0) e l'ultimo (1). I teletrasporti non si interpolano. */
  private between(f: Fighter, k: number): Vec & { facing: number } {
    const p = this.past.get(f.id);
    if (!p || Math.hypot(f.pos.x - p.x, f.pos.z - p.z) > 1) return { ...f.pos, facing: f.facing };
    const turn = Math.atan2(Math.sin(f.facing - p.facing), Math.cos(f.facing - p.facing));
    return { x: p.x + (f.pos.x - p.x) * k, z: p.z + (f.pos.z - p.z) * k, facing: p.facing + turn * k };
  }

  private remove(id: number) {
    const figure = this.figures.get(id);
    this.badges.remove(id);
    if (figure) this.store(figure);
    this.figures.delete(id);
    this.past.delete(id);
    const shadow = this.shadows.get(id);
    if (shadow) {
      shadow.removeFromParent();
      shadow.geometry.dispose();
      shadow.material.dispose();
      this.shadows.delete(id);
    }
  }

  /**
   * Quota di chi vola: si alza per passare sopra gli ostacoli e scende quando colpisce da vicino. Chi cade a terra
   * precipita, chi cade sul vuoto sparisce di sotto.
   */
  private lift(w: World, f: Fighter, at: Vec, dt: number): number {
    const style = flightOf(w, f);
    if (!style) return 0;
    const void_ = overVoid(w.map, at);
    let y = this.heights.get(f.id) ?? 2.4;
    if (f.dead) y = void_ ? y - (2 + f.deadFor * 14) * dt : Math.max(0, y - (2 + f.deadFor * 14) * dt);
    else {
      const { height } = STYLES[style];
      const close = !!f.action?.basic && !BASICS[w.team[f.slot].kit.role][0].ranged;
      const over = under(w.map, at, 0.3);
      const goal = w.phase === 'won' && !void_ ? over : Math.max(height * (close ? 0.45 : 1), over ? over + 0.45 : 0);
      y += (goal - y) * Math.min(1, dt * (goal > y ? 9 : 6));
    }
    this.heights.set(f.id, y);
    return y;
  }

  /** I nemici scavalcano la frana che ferma la squadra: di quanto si alzano. */
  private climb(w: World, f: Fighter, at: Vec): number {
    const slide = w.goal.kind === 'escape' ? w.goal.slide : null;
    if (!slide || slide.dead || f.kind === 'hero') return 0;
    const far = Math.hypot(at.x - slide.pos.x, at.z - slide.pos.z) / slide.radius;
    return far < 1 ? 1.5 * Math.sqrt(1 - far * far) * (0.45 + 0.55 * (slide.hp / slide.maxHp)) : 0;
  }

  private pose(w: World, f: Fighter, figure: Person, flying: boolean) {
    const look = lookOf(figure.id);
    if (f.dead) return figure.play('Death01', { loop: false, rate: 1.6, key: 'morto' });
    if (w.phase === 'won' && (f.kind === 'hero' || f.kind === 'ward')) return figure.play('Dance_Loop', { fade: 0.25 });
    // A terra: cade, resta giù e si rialza negli ultimi istanti.
    if (f.down > 0.75) return figure.play('Hit_Knockback', { loop: false, rate: 1.5 });
    if (f.down > 0) return figure.play('LayToIdle', { loop: false, rate: 2 });
    if (f.stun > 0) return figure.play('Chest_Open', { hold: 0.55, key: 'stordito' });
    if (f.hurt > 0) return figure.play('Hit_Chest', { loop: false, rate: 1.1, key: `colpito-${f.hp}`, fade: 0.04 });
    const slow = f.slow?.factor ?? 1;
    if (f.action) return figure.play(f.action.clip, { loop: f.action.clip === 'Sprint_Loop', rate: f.action.rate * slow, key: `azione-${f.action.key}`, fade: 0.07 });
    // Il passo va veloce quanto lo spostamento vero, altrimenti i piedi scivolano.
    if (f.moving && !flying) return figure.play('Jog_Fwd_Loop', { rate: ((f.speed / 4.6) * slow) / look.scale });
    // Al quadro, con le mani avanti.
    if (f.kind === 'ward' && w.phase === 'fight' && !threatened(w)) return figure.play('Spell_Simple_Shoot', { rate: 0.6, fade: 0.2, key: 'ripara' });
    figure.play(figure.idle, { rate: slow, fade: 0.18 });
  }

  /** Allinea la scena al mondo e disegna. `dt` è il tempo vero, `paused` ferma le animazioni. */
  render(w: World, dt: number, paused: boolean, k = 1) {
    this.keepPace(dt);
    const hero = activeHero(w);
    // Prima chi se ne va, così chi arriva ne riusa la figura invece di crearne una nuova a metà partita.
    const drawn = figures(w);
    const present = new Set(drawn.map((f) => f.id));
    for (const id of [...this.figures.keys()]) if (!present.has(id)) this.remove(id);
    for (const f of drawn) {
      if (f.kind === 'hero' && f !== hero) {
        const benched = this.figures.get(f.id);
        if (benched) benched.group.visible = this.shadows.get(f.id)!.visible = false;
        // Tornerà in campo scendendo dall'alto.
        this.heights.delete(f.id);
        continue;
      }
      const figure = this.figureFor(w, f);
      figure.group.visible = this.shadows.get(f.id)!.visible = true;
      const at = this.between(f, k);
      const height = paused ? (this.heights.get(f.id) ?? 0) : this.lift(w, f, at, dt);
      const air = Math.min(1, Math.max(0, height) / 0.6);
      const dash = !!f.action?.dash && air > 0;
      if (dash) figure.play(figure.idle);
      else this.pose(w, f, figure, air > 0 || !!lookOf(figure.id).hover);
      // I caduti sprofondano prima di sparire.
      const sink = f.dead && f.kind !== 'hero' && f.kind !== 'ward' ? Math.max(0, f.deadFor - 1.8) * 1.2 : 0;
      // Certi superboss stanno sospesi da terra; caduti, si posano.
      const hover = (lookOf(figure.id).hover ?? 0) * (f.dead ? Math.max(0, 1 - f.deadFor * 2) : 1);
      const bob = (air || hover) && !f.dead ? Math.sin(this.clock * 2.3) * 0.07 * (hover ? 1.6 : air) : 0;
      figure.group.position.set(at.x, heightOf(f) + height + hover + bob - sink + this.climb(w, f, at), at.z);
      figure.group.rotation.y = at.facing;
      const shadow = this.shadows.get(f.id)!;
      shadow.position.set(at.x, 0.03, at.z);
      // Chi affonda nel pavimento porta via anche la sua ombra.
      if (sink) shadow.scale.setScalar(Math.max(0.01, f.radius * 3.4 * (1 - sink)));
      if (flightOf(w, f)) {
        // Più si è in alto, più l'ombra è piccola e chiara; sul vuoto non c'è.
        const top = under(w.map, at, 0.1);
        const far = Math.max(0, height - top);
        shadow.visible = !overVoid(w.map, at);
        shadow.position.y = top + 0.03;
        shadow.scale.setScalar(f.radius * 3.4 * Math.max(0.5, 1 - far * 0.16));
        shadow.material.opacity = Math.max(0.35, 1 - far * 0.3);
        if (!paused && flightOf(w, f) === 'jet' && air > 0.4 && !f.dead) this.exhaust(at, height, f.moving || dash ? 1 : 0, lookOf(figure.id).rim, dt);
      }
      const rim = f.charm ? 0xff6ae0 : f.shield ? 0x7dffc4 : f.boost ? 0xffe14a : f.mark ? 0xff7a1a : f.kind === 'boss' && rage(f) > 0.5 ? 0xff5a1a : f.stun > 0 ? 0xffe08a : f.burn ? 0xff5a1a : f.slow ? 0x5aa8ff : f.trade !== 'plain' ? SPECIALISTS[f.trade].color : undefined;
      if (f.trade !== 'plain') this.badges.update(f, this.clock, at.facing);
      figure.setState({ hidden: !!f.vanish, rim });
      // Chi corre alza polvere, neve o scintille, secondo il luogo.
      if (this.two?.kicks && !paused && f.moving && !air && !f.dead && Math.random() < dt * 9) this.two.kicks.add(at.x - Math.sin(at.facing) * 0.25, 0.08, at.z - Math.cos(at.facing) * 0.25, -Math.sin(at.facing) * 0.9, 0.9, -Math.cos(at.facing) * 0.9);
      if (!paused) figure.update(dt, dash ? 14 : f.moving ? f.speed : f.action ? 3 : 0, air, !dash && (!!f.action || f.hurt > 0 || f.dead));
    }

    this.syncZones(w);
    this.syncClouds(w.fields);
    this.syncHelpers(w, k);
    this.goals.sync(w, this.between(hero, k), 1.9 * lookOf(figureId(w, hero)).scale + this.up(w), this.clock, (f) => this.between(f, k), this.cinema ? this.camera.position : undefined);
    this.goals.markHunters(w, (f) => this.between(f, k), this.clock);
    if (!paused) {
      this.stepFx(dt);
      this.stepSparks(dt);
    }

    this.sideshow.update(w, this.camera, this.between(hero, k), paused ? 0 : dt);

    this.moveCamera(w, dt, k);
    if (this.gloom) {
      const at = this.between(hero, k);
      this.gloom.position.set(at.x, 0.6 + this.up(w), at.z);
    }
    const people = [hero, ...w.enemies.filter((f) => !f.dead), ...(wardOf(w) ? [wardOf(w)!] : [])].map((f) => f.pos);
    if (this.cinema) {
      const near = people.filter((p) => Math.hypot(p.x - hero.pos.x, p.z - hero.pos.z) < NEARBY);
      uncover(this.covers, near, this.camera.position, dt, true, this.two ? 0 : undefined);
      uncover(this.goals.covers, [hero.pos], this.camera.position, dt);
      this.rig?.frame();
    } else uncover(this.covers, people, this.camera.position, dt);
    if (this.two) {
      const at = this.between(hero, k);
      this.hero.set(at.x, this.up(w), at.z);
      this.ending += ((w.phase === 'won' || w.phase === 'lost' ? 1 : 0) - this.ending) * Math.min(1, dt * 1.2);
      if (this.ending < 0.01) this.ending = 0;
    }
    this.fit(hero);
    this.draw(paused ? 0 : dt);
  }

  /** Con i personaggi di Cinema 3.0: a ognuno il dettaglio che si vede da qui. */
  private fit(hero: Fighter) {
    if (!this.troupe) return;
    const main = this.figures.get(hero.id);
    const sharp = this.two!.drawn.height / (2 * Math.tan((this.camera.fov / 2) * (Math.PI / 180)));
    for (const f of this.made) if (f.group.parent && f.group.visible) this.troupe.fit(f, sharp / Math.max(0.5, this.camera.position.distanceTo(f.group.position)), f === main);
  }

  /**
   * Quanto serve vedere dall'alto con la telecamera bassa, da 0 a 1: di più quanto più i nemici sono alle spalle e vicini,
   * e a mezza altezza quando un attacco largo sta per cadere addosso all'eroe.
   */
  private danger(w: World, at: Vec): number {
    let clear = 1;
    for (const f of w.enemies) {
      if (f.dead || f.kind === 'object') continue;
      const gap = Math.hypot(f.pos.x - at.x, f.pos.z - at.z);
      clear *= 1 - ramp(0.4, 2.2, f.pos.z - at.z) * (1 - ramp(7.5, 11, gap));
    }
    for (const z of w.zones) {
      if (z.time < 0 || (z.shape === 'line' ? z.length : z.radius) < 2.5) continue;
      const along = z.shape === 'line' ? Math.max(0, Math.min(z.length, (at.x - z.pos.x) * Math.sin(z.facing) + (at.z - z.pos.z) * Math.cos(z.facing))) : 0;
      const gap = Math.hypot(at.x - z.pos.x - Math.sin(z.facing) * along, at.z - z.pos.z - Math.cos(z.facing) * along) - z.radius;
      clear = Math.min(clear, 1 - 0.5 * (1 - ramp(0.5, 3, gap)));
    }
    return 1 - clear;
  }

  /**
   * La telecamera segue l'eroe, spostata un po' verso i nemici vicini. Ogni nemico conta gradualmente da quando arriva
   * a quando cade, e tutto passa da una molla smorzata: il punto guardato non cambia mai velocità di colpo.
   */
  private moveCamera(w: World, dt: number, k: number) {
    const hero = activeHero(w);
    const at = this.between(hero, k);
    let [x, z, sum] = [0, 0, 1];
    for (const f of wardOf(w) ? [...w.enemies, wardOf(w)!] : w.enemies) {
      const [dx, dz] = [f.pos.x - at.x, f.pos.z - at.z];
      const near = Math.max(0, 1 - Math.hypot(dx, dz) / 20);
      // Il boss conta più di tutti: deve restare inquadrato anche quando prende la rincorsa.
      const weight = near * (f.kind === 'boss' ? 6 : f.kind === 'chief' ? 2 : 1) * (f.dead ? Math.max(0, 1 - f.deadFor / 1.2) : 1);
      x += dx * weight;
      z += dz * weight;
      sum += weight;
    }
    // Su è pronta, giù con calma: fra un nemico e l'altro non deve andare avanti e indietro.
    const danger = this.cinema ? this.danger(w, at) : 0;
    this.rise.to(danger, this.narrow(), danger > this.rise.x ? 0.5 : 1.7, dt);
    const size = Math.hypot(x, z) / sum;
    const reach = size > 0.01 ? (4.5 * Math.tanh((size * 0.42) / 4.5)) / (size * sum) : 0;
    this.lead.to(x * reach, z * reach, 0.55, dt);
    // Durante una finale l'eroe può comparire da un capo all'altro dell'arena: la telecamera va con calma.
    this.follow.to(at.x, at.z, hero.action?.finisher ? 0.6 : 0.16, dt);
    this.focus.set(this.follow.x + this.lead.x, 0.8, this.follow.z + this.lead.z);
    const giant = !!w.foe.special && w.enemies.some((f) => f.kind === 'boss');
    this.far += ((giant ? 1.17 : 1) - this.far) * Math.min(1, dt * 1.4);
    this.clock += dt;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    // Chi vola sta più in alto nell'inquadratura, e con lui ciò che ha sotto.
    if (this.two) this.focus.y += Math.min(1.1, this.up(w) * 0.3);
    if (hero.action?.finisher) this.punch = Math.min(1, this.punch + dt * 5);
    else this.punch = Math.max(0, this.punch - dt * 1.5);
    this.place();
  }

  private place() {
    if (this.eye) {
      const { x, y, z, yaw, pitch, fov } = this.eye;
      this.camera.position.set(x, y, z);
      this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      // Le ombre vanno dove si guarda, non dov'è l'eroe.
      const ahead = pitch < -0.1 ? Math.min(14, Math.max(0, y) / Math.tan(-pitch)) : 14;
      this.focus.set(x - Math.sin(yaw) * ahead, 0.8, z - Math.cos(yaw) * ahead);
      if (this.cinema) (this.two ?? this.rig!).follow(this.focus);
      return;
    }
    const quake = this.calm || this.detail?.shake === false ? 0 : this.shake ** 2;
    const dip = quake * 0.07 * Math.sin(this.clock * 28);
    const away = this.zoom * this.far * (1 - this.ending * 0.1);
    if (this.cinema) {
      (this.two ?? this.rig!).follow(this.focus);
      const lift = Math.min(1, Math.max(0, this.rise.x, this.rise.z));
      const fov = this.two && !this.calm ? FOV - 3.5 * this.punch * this.punch * (3 - 2 * this.punch) : FOV;
      if (this.camera.fov !== fov) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.set(this.focus.x, (3.3 + 4.7 * lift) * away + dip, this.focus.z + (6.6 + 1.6 * lift) * away);
      if (this.two) this.camera.position.x += quake * 0.06 * Math.sin(this.clock * 23 + 1.3);
      this.camera.lookAt(this.focus.x, this.focus.y + dip, this.focus.z - (1 - lift) * 2.3);
      if (this.two) this.camera.rotateZ(quake * 0.006 * Math.sin(this.clock * 19 + 0.6));
      return;
    }
    if (this.camera.fov !== 40) {
      this.camera.fov = 40;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(this.focus.x, 11.5 * away + dip, this.focus.z + 9.5 * away);
    this.camera.lookAt(this.focus.x, this.focus.y + dip, this.focus.z);
  }

  /** Porta subito la telecamera sull'eroe (inizio partita). */
  private snap(p: Vec) {
    this.follow.jump(p.x, p.z);
    this.lead.jump(0, 0);
    this.focus.set(p.x, 0.8, p.z);
  }

  // --- Avvisi a terra ---

  private syncZones(w: World) {
    const ids = new Set(w.zones.map((z) => z.id));
    for (const [id, z] of this.zones) {
      if (ids.has(id)) continue;
      z.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      z.group.removeFromParent();
      this.zones.delete(id);
    }
    for (const z of w.zones) {
      // Le zone di un attacco speciale possono comparire più tardi.
      if (z.time < 0) continue;
      let shown = this.zones.get(z.id);
      const ring = z.shape === 'ring';
      if (!shown) {
        const shape = () =>
          ring ? new THREE.RingGeometry(z.blast?.hole ?? 0, z.radius, 56) : z.shape === 'line' ? new THREE.PlaneGeometry(z.radius * 2, z.length).translate(0, -z.length / 2, 0) : new THREE.CircleGeometry(z.radius, 40, Math.PI, z.shape === 'arc' ? Math.PI : Math.PI * 2);
        const flat = (opacity: number, y: number) => {
          const mesh = new THREE.Mesh(shape(), new THREE.MeshBasicMaterial({ color: 0xff2f4a, transparent: true, opacity, depthWrite: false }));
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.y = y;
          return mesh;
        };
        const group = new THREE.Group();
        const fill = flat(0.5, 0.05);
        group.add(flat(0.28, 0.04), fill);
        group.position.set(z.pos.x, 0, z.pos.z);
        group.rotation.y = z.facing;
        this.signal(group);
        this.scene.add(group);
        this.zones.set(z.id, (shown = { fill, group }));
      }
      // Si riempie: quando è piena arriva il colpo.
      const k = Math.max(0.01, Math.min(1, z.time / z.total));
      // L'anello non si può gonfiare senza spostarne il buco: si accende.
      if (ring) (shown.fill.material as THREE.MeshBasicMaterial).opacity = 0.55 * k;
      else shown.fill.scale.set(z.shape === 'line' ? 1 : k, k, 1);
    }
  }

  /** Zone lasciate dalle mosse: respirano piano e svaniscono nell'ultimo mezzo secondo. */
  private syncClouds(fields: Field[]) {
    const ids = new Set(fields.map((f) => f.id));
    for (const [id, c] of this.clouds) {
      if (ids.has(id)) continue;
      c.group.removeFromParent();
      for (const m of [c.disc, c.edge]) {
        m.geometry.dispose();
        m.material.dispose();
      }
      this.clouds.delete(id);
    }
    for (const f of fields) {
      let c = this.clouds.get(f.id);
      const color = f.color ?? 0xb48cff;
      if (!c) {
        c = {
          group: new THREE.Group(),
          // Le pozze di un boss sono rosse come ogni pericolo; quelle delle mosse sommano il loro colore al suolo.
          disc: new THREE.Mesh(new THREE.CircleGeometry(f.radius, 48), f.foe ? new THREE.MeshBasicMaterial({ color: 0xd8203c, transparent: true, depthWrite: false }) : additive(bright(color), 0.3)),
          edge: new THREE.Mesh(new THREE.RingGeometry(f.radius * 0.93, f.radius, 56), additive(bright(color), 0.8)),
        };
        c.group.add(c.disc, c.edge);
        c.group.rotation.x = -Math.PI / 2;
        c.group.position.set(f.pos.x, 0.07, f.pos.z);
        this.signal(c.group);
        this.scene.add(c.group);
        this.clouds.set(f.id, c);
      }
      const k = Math.min(1, f.left * 2, (f.total - f.left) * 5);
      c.disc.material.opacity = ((f.foe ? 0.5 : 0.26) + Math.sin(this.clock * 5) * 0.06) * k;
      c.edge.material.opacity = 0.8 * k;
      if (Math.random() < 0.12) this.burst({ x: f.pos.x + (Math.random() - 0.5) * f.radius * 1.5, z: f.pos.z + (Math.random() - 0.5) * f.radius * 1.5 }, 0.2, color, 1, 2, 2);
    }
  }

  /** Quota di chi è in campo. */
  private up(w: World): number {
    return Math.max(0, this.heights.get(activeHero(w).id) ?? 0);
  }

  private syncHelpers(w: World, k: number) {
    const hero = activeHero(w);
    const at = this.between(hero, k);
    this.helpers.forEach((h, i) => {
      h.visible = !!w.helpers;
      if (!w.helpers) return;
      const a = this.clock * 3 + (i * Math.PI * 2) / 3;
      h.position.set(at.x + Math.sin(a) * 1.15, 1.7 + this.up(w) + Math.sin(this.clock * 4 + i) * 0.18, at.z + Math.cos(a) * 1.15);
      h.rotation.set(a, a * 1.3, 0);
      h.material.color.setHex(bright(w.helpers.color ?? lookOf(figureId(w, hero)).rim)).multiplyScalar(this.two ? GLARE : 1);
      h.scale.setScalar(Math.min(1, w.helpers.left * 2));
    });
  }

  // --- Effetti ---

  private add(object: THREE.Object3D, life: number, update: (k: number) => void) {
    update(0);
    if (this.two) object.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material;
      if (m instanceof THREE.MeshBasicMaterial) m.color.multiplyScalar(GLARE);
    });
    else crisp(object, this.cinema);
    this.scene.add(object);
    this.fx.push({ object, age: 0, life, update });
  }

  private stepFx(dt: number) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.age += dt;
      if (f.age < f.life) {
        f.update(f.age / f.life);
        continue;
      }
      f.object.removeFromParent();
      f.object.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      this.fx.splice(i, 1);
    }
  }

  private burst(p: Vec, y: number, color: number, count: number, speed: number, up = 1, floor = 0) {
    const c = new THREE.Color(bright(color));
    for (let i = 0; i < count; i++) {
      const s = this.sparks[this.nextSpark];
      this.particles.setColorAt(this.nextSpark, c);
      this.nextSpark = (this.nextSpark + 1) % PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      s.pos.set(p.x, y, p.z);
      s.vel.set(Math.sin(a) * v, (0.3 + Math.random()) * speed * 0.6 * up, Math.cos(a) * v);
      s.age = 0;
      s.life = 0.3 + Math.random() * 0.35;
      s.size = 0.6 + Math.random() * 1.1;
      s.floor = floor + 0.05;
    }
    this.particles.instanceColor!.needsUpdate = true;
  }

  /** Fiammata dei propulsori: verso il basso da fermo, all'indietro in corsa. */
  private exhaust(at: Vec & { facing: number }, y: number, fast: number, color: number, dt: number) {
    if (Math.random() > dt * 45) return;
    const back = { x: -Math.sin(at.facing), z: -Math.cos(at.facing) };
    this.burst({ x: at.x + back.x * (0.15 + fast * 0.75), z: at.z + back.z * (0.15 + fast * 0.75) }, y + 0.25 + fast * 0.55, color, 1, 0.6, 0);
    const s = this.sparks[(this.nextSpark + PARTICLES - 1) % PARTICLES];
    s.vel.add(new THREE.Vector3(back.x * 5 * fast, -2.6 * (1 - fast), back.z * 5 * fast));
  }

  private stepSparks(dt: number) {
    const m = new THREE.Matrix4();
    this.sparks.forEach((s, i) => {
      s.age += dt;
      const k = Math.max(0, 1 - s.age / s.life);
      if (k > 0) {
        s.vel.y -= 14 * dt;
        s.pos.addScaledVector(s.vel, dt);
        if (s.pos.y < s.floor) s.pos.y = s.floor;
      }
      m.makeScale(k * s.size, k * s.size, k * s.size).setPosition(s.pos);
      this.particles.setMatrixAt(i, m);
    });
    this.particles.instanceMatrix.needsUpdate = true;
  }

  /** Saetta spezzata fra due punti. */
  private lightning(from: THREE.Vector3, to: THREE.Vector3, color: number, width: number) {
    const group = new THREE.Group();
    const steps = Math.max(4, Math.round(from.distanceTo(to) * 1.4));
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const p = from.clone().lerp(to, i / steps);
      if (i && i < steps) p.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.75));
      return p;
    });
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < steps; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
    const core = new THREE.Mesh(new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, steps * 2, width, 4), additive(0xffffff));
    const halo = new THREE.Mesh(new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, steps * 2, width * 3.2, 5), additive(color, 0.6));
    group.add(core, halo);
    this.add(group, 0.24, (k) => {
      core.material.opacity = 1 - k;
      halo.material.opacity = 0.6 * (1 - k);
      group.visible = this.calm || k < 0.35 || k > 0.5;
    });
  }

  /** Cerchio che si allarga, oppure (`inward`) che si stringe verso il centro. */
  private ring(p: Vec, radius: number, color: number, life: number, y = 0.1, inward = false) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 56), additive(color));
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1, 48), additive(color, 0.35));
    const group = new THREE.Group();
    group.add(mesh, glow);
    group.rotation.x = -Math.PI / 2;
    group.position.set(p.x, y, p.z);
    this.add(group, life, (k) => {
      group.scale.setScalar(Math.max(0.01, radius * (inward ? (1 - k) ** 2 : 1 - (1 - k) ** 3)));
      mesh.material.opacity = 1 - k;
      glow.material.opacity = 0.35 * (1 - k);
    });
  }

  /** Rocce, o punte di un altro materiale se c'è un colore, che spuntano dal terreno e poi rientrano. */
  private rocks(spots: { x: number; z: number; size: number; delay: number }[], color = 0x7d7f86, other = 0x5f8a35) {
    const group = new THREE.Group();
    const life = 1.5;
    // Una forma e due materiali per tutte: prepararne trenta insieme fermerebbe l'immagine.
    const cone = new THREE.ConeGeometry(0.55, 2, 5);
    const materials = [other, color].map((c) => new THREE.MeshToonMaterial({ color: c }));
    const meshes = spots.map((s, i) => {
      const mesh = new THREE.Mesh(cone, materials[i % 3 ? 1 : 0]);
      mesh.scale.setScalar(s.size);
      mesh.position.set(s.x, 0, s.z);
      mesh.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.5);
      group.add(mesh);
      return mesh;
    });
    this.add(group, life, (k) => {
      meshes.forEach((mesh, i) => {
        const { size, delay } = spots[i];
        const t = k * life - delay;
        const up = Math.min(1, Math.max(0, t / 0.1));
        const down = Math.max(0, (k * life - 1.05) / 0.45);
        mesh.position.y = -size * 1.1 + size * 1.8 * up - size * 2 * down;
      });
    });
  }

  /** Colonna di luce che si assottiglia. */
  private pillar(p: Vec, radius: number, color: number, life: number) {
    const geometry = new THREE.CylinderGeometry(radius, radius, 9, 20, 1, true);
    // La luce si spegne salendo: in alto il colore è nero, che sommato allo sfondo non si vede.
    const P = geometry.getAttribute('position');
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: P.count * 3 }, (_, i) => (P.getY(Math.floor(i / 3)) > 0 ? 0 : 1)), 3));
    const mesh = new THREE.Mesh(geometry, additive(color, 0.6));
    mesh.material.vertexColors = true;
    mesh.position.set(p.x, 4.5, p.z);
    this.add(mesh, life, (k) => {
      mesh.scale.set(1 - k * 0.8, 1, 1 - k * 0.8);
      mesh.material.opacity = 0.6 * (1 - k);
    });
  }

  /** Striscia di luce fra due punti, appuntita alle estremità; il raggio (`full`) è largo uguale per tutta la lunghezza. */
  private trail(from: Vec, to: Vec, color: number, width: number, life: number, y = 1.05, full = false, end = y) {
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 0.1;
    const geometry = new THREE.PlaneGeometry(width, length, 1, 4);
    const P = geometry.getAttribute('position');
    if (!full) for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * [0.05, 0.7, 1, 0.7, 0.05][Math.floor(i / 2)]);
    const mesh = new THREE.Mesh(geometry, additive(color, 0.9));
    const group = new THREE.Group();
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
    group.position.set((from.x + to.x) / 2, (y + end) / 2, (from.z + to.z) / 2);
    group.rotation.set(Math.atan2(y - end, length), Math.atan2(to.x - from.x, to.z - from.z), 0, 'YXZ');
    this.add(group, life, (k) => {
      mesh.scale.x = 1 - k;
      mesh.material.opacity = 0.9 * (1 - k);
    });
  }

  private number(p: Vec, height: number, text: string, className: string) {
    const v = new THREE.Vector3(p.x, height, p.z).project(this.camera);
    if (Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
    const el = document.createElement('span');
    el.className = `arena-number ${className}`;
    el.textContent = text;
    el.style.left = `${((v.x + 1) / 2) * 100 + (Math.random() - 0.5) * 7}%`;
    el.style.top = `${((1 - v.y) / 2) * 100 + (Math.random() - 0.5) * 5}%`;
    el.addEventListener('animationend', () => el.remove());
    this.numbers.append(el);
    while (this.numbers.childElementCount > 24) this.numbers.firstElementChild!.remove();
  }

  /** Mostra ciò che è successo nel mondo. */
  show(w: World, e: ArenaEvent) {
    const { kit } = w.team[w.active];
    const color = 'color' in e ? e.color : undefined;
    const tint = bright(color ?? lookOf(kit.heroId).rim);
    const electric = color === ELECTRIC;
    const at = (p: Vec, y: number) => new THREE.Vector3(p.x, y, p.z);
    // Le mosse partono da dove sta l'eroe: chi vola le lancia dall'alto, e sul vuoto le onde gli girano intorno.
    const up = this.up(w);
    const low = 'pos' in e && up && overVoid(w.map, e.pos) ? up : 0;
    this.glow(e, tint, up);
    switch (e.type) {
      case 'hit': {
        const f = everyone(w).find((x) => x.id === e.target);
        const figure = this.figures.get(e.target);
        const tall = figure ? 1.9 * lookOf(figure.id).scale : 2;
        const lifted = f && flightOf(w, f) ? up : 0;
        figure?.hitFlash(e.onHero ? (e.blocked ? 0x7dffc4 : 0xff3048) : e.blocked ? SPECIALISTS.guard.color : 0xffffff, e.heavy ? 0.95 : 0.7);
        this.burst(e.pos, tall * 0.6 + lifted, e.onHero ? 0xff5470 : tint, e.heavy ? 14 : 7, e.heavy ? 6 : 4);
        this.number(f?.pos ?? e.pos, tall + lifted, String(e.amount), e.onHero ? 'is-hero' : e.blocked ? 'is-blocked' : e.heavy ? 'is-heavy' : '');
        break;
      }
      case 'chain':
        for (let i = 1; i < e.points.length; i++) {
          const from = i === 1 ? 1.1 + up : 1.1;
          if (electric) this.lightning(at(e.points[i - 1], i === 1 ? from + 0.4 : from), at(e.points[i], 1.1), tint, 0.035);
          else {
            this.trail(e.points[i - 1], e.points[i], tint, 0.34, 0.3, from, false, 1.1);
            this.ring(e.points[i], 1.1, tint, 0.3, 1);
          }
        }
        break;
      case 'shot':
        if (e.foe) {
          this.trail(e.from, e.to, tint, 0.34, 0.28, 1.3, true, 1.1);
          this.trail(e.from, e.to, 0xffffff, 0.12, 0.22, 1.32, true, 1.12);
          break;
        }
        this.trail(e.from, e.to, tint, 0.2, 0.22, 1.05 + up, false, 1.05);
        this.burst(e.to, 1.1, tint, 5, 3);
        break;
      case 'cure': {
        const { color: green } = SPECIALISTS.healer;
        this.trail(e.from, e.to, green, 0.3, 0.5, 2.2, false, 1);
        this.ring(e.to, 1.5, green, 0.6);
        this.burst(e.to, 0.5, green, 18, 3, 2);
        break;
      }
      case 'open':
        this.ring(e.pos, 1.6, SPECIALISTS.guard.color, 0.4, 1);
        this.number(e.pos, 2.6, 'Scudo giù', 'is-curse');
        break;
      case 'bolt':
        if (electric) this.lightning(at({ x: e.pos.x + 1.5, z: e.pos.z - 2 }, 13), at(e.pos, 0), tint, 0.07);
        else this.pillar(e.pos, 0.55, tint, 0.35);
        this.ring(e.pos, 1.8, tint, 0.3);
        break;
      case 'nova':
        this.ring(e.pos, e.radius, tint, e.big ? 0.8 : 0.45, 0.1 + low);
        this.burst(e.pos, 0.4 + low, tint, e.big ? 60 : 30, e.radius * 1.6, 0.6);
        if (e.big) {
          this.ring(e.pos, e.radius * 0.6, 0xffffff, 0.5, 0.14 + low);
          // Solo la finale di chi difende spacca il terreno; le altre sono una colonna di luce.
          if (kit.role !== 'tank') this.pillar(e.pos, 1.3, tint, 0.8);
          else {
            this.rocks(Array.from({ length: 34 }, (_, i) => {
              const a = i * 2.4;
              const r = 1.8 + (i / 34) * (e.radius - 2);
              return { x: e.pos.x + Math.sin(a) * r, z: e.pos.z + Math.cos(a) * r, size: 0.5 + Math.random() * 0.7, delay: (r / e.radius) * 0.3 };
            }), 0x7d7f86, color);
          }
          this.shake = 1;
        } else {
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            const end = { x: e.pos.x + Math.sin(a) * e.radius, z: e.pos.z + Math.cos(a) * e.radius };
            if (electric) this.lightning(at(e.pos, 1 + up), at(end, 0.2 + low), tint, 0.03);
            else this.trail(e.pos, end, tint, 0.5, 0.35, 0.4 + up, false, 0.4 + low);
          }
        }
        break;
      case 'line': {
        const [sx, cz] = [Math.sin(e.facing), Math.cos(e.facing)];
        if (e.look === 'beam') {
          const end = { x: e.pos.x + sx * e.length, z: e.pos.z + cz * e.length };
          this.trail(e.pos, end, tint, e.width, 0.4, 1.05 + up, true, 0.8);
          this.trail(e.pos, end, 0xffffff, e.width * 0.35, 0.3, 1.1 + up, true, 0.85);
          break;
        }
        const spots = Array.from({ length: 13 }, (_, i) => {
          const d = 1.4 + (i / 12) * (e.length - 1.4);
          const side = (i % 2 ? 0.45 : -0.45) + (Math.random() - 0.5) * 0.4;
          return { x: e.pos.x + sx * d + cz * side, z: e.pos.z + cz * d - sx * side, size: 0.7 + (i / 12) * 0.6, delay: i * 0.018 };
        });
        if (e.look === 'rocks') this.rocks(spots);
        else this.rocks(spots, tint, new THREE.Color(tint).multiplyScalar(0.55).getHex());
        break;
      }
      case 'smash':
        this.ring(e.pos, e.radius, 0xff7a1a, 0.45);
        this.burst(e.pos, 0.2, 0xff7a1a, 34, 8, 0.9);
        this.shake = e.radius > 3 ? 0.8 : 0.5;
        break;
      case 'blast': {
        const [sx, cz] = [Math.sin(e.facing), Math.cos(e.facing)];
        if (e.shape === 'line') {
          const end = { x: e.pos.x + sx * e.length, z: e.pos.z + cz * e.length };
          this.trail(e.pos, end, e.color, e.radius * 2, 0.4, 0.9, true, 0.7);
          this.trail(e.pos, end, 0xffffff, e.radius * 0.7, 0.28, 0.95, true, 0.75);
          this.shake = Math.max(this.shake, 0.3);
          break;
        }
        const wide = e.radius > 4;
        this.ring(e.pos, e.radius, e.color, wide ? 0.6 : 0.4);
        this.burst(e.pos, 0.3, e.color, wide ? 40 : 14, wide ? e.radius : 5, 1);
        if (!wide) this.pillar(e.pos, e.radius * 0.5, e.color, 0.35);
        this.shake = Math.max(this.shake, wide ? 0.9 : 0.3);
        break;
      }
      case 'fall': {
        // Una stella cadente che arriva quando la zona rossa è piena.
        const group = new THREE.Group();
        group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), new THREE.MeshToonMaterial({ color: 0x3a2a20 })), new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), additive(e.color, 0.55)));
        this.add(group, e.time, (k) => {
          // Sta in alto quasi fino all'ultimo, poi precipita.
          const left = 1 - k ** 3;
          group.position.set(e.to.x + left * 4, 0.3 + left * 15, e.to.z - left * 3);
          group.rotation.set(k * 6, k * 4, 0);
        });
        break;
      }
      case 'curse':
        this.number(e.pos, 2.7, e.text, 'is-curse');
        break;
      case 'hurl': {
        // Un masso scuro con un alone, che arriva quando la zona rossa è piena.
        const size = e.big ? 0.45 : 0.24;
        const group = new THREE.Group();
        group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), new THREE.MeshToonMaterial({ color: 0x5a4a78 })), new THREE.Mesh(new THREE.OctahedronGeometry(size * 1.7, 1), additive(0xff5a3a, 0.35)));
        this.add(group, e.time, (k) => {
          group.position.set(e.from.x + (e.to.x - e.from.x) * k, 1.9 + (1 + up - 1.9) * k + Math.sin(k * Math.PI) * 1.3, e.from.z + (e.to.z - e.from.z) * k);
          group.rotation.set(k * 7, k * 5, 0);
        });
        break;
      }
      case 'splash':
        this.ring(e.pos, e.radius, 0xff7a1a, 0.35, 0.9);
        this.burst(e.pos, 1.2, 0xff7a1a, e.radius > 2 ? 20 : 9, 5);
        break;
      case 'pickup':
        this.ring(e.pos, 1.8, CRYSTAL, 0.45);
        this.burst(e.pos, 0.8, CRYSTAL, 24, 4.5, 1.6);
        break;
      case 'drop':
        this.ring(e.pos, 1.4, 0xff5470, 0.4);
        this.burst(e.pos, 1.6, CRYSTAL, 16, 4);
        break;
      case 'deliver':
        this.pillar(e.pos, 1.6, CRYSTAL, 0.9);
        this.ring(e.pos, 5, CRYSTAL, 0.7);
        this.burst(e.pos, 0.5, CRYSTAL, 50, 6, 1.8);
        break;
      case 'clear':
        for (const [size, life] of [[24, 1.1], [15, 0.8]]) this.ring(e.pos, size, CRYSTAL, life);
        this.pillar(e.pos, 2, CRYSTAL, 1);
        this.shake = 0.7;
        break;
      case 'overload':
        this.ring(e.pos, e.radius, 0xff3048, 0.6);
        this.burst(e.pos, 1.2, 0x7dff5a, 30, 5, 1.6);
        break;
      case 'shatter': {
        const blown = w.goal.kind === 'sabotage';
        const spots = Array.from({ length: blown ? 14 : 20 }, (_, i) => {
          const a = i * 2.4;
          const r = 0.4 + (i / 20) * e.radius * (blown ? 0.6 : 1);
          return { x: e.pos.x + Math.sin(a) * r, z: e.pos.z + Math.cos(a) * r, size: 0.35 + Math.random() * 0.5, delay: (i / 20) * 0.12 };
        });
        if (blown) {
          this.rocks(spots, 0x3a2f58, 0x7dff5a);
          this.pillar(e.pos, 1.8, 0x7dff5a, 0.8);
          for (const [size, life] of [[1, 0.6], [0.6, 0.45]]) this.ring(e.pos, e.radius * size, 0xffa040, life);
          this.burst(e.pos, 1, 0xffa040, 60, 8, 1.2);
        } else {
          this.rocks(spots, 0x7a665c, 0x5c4b46);
          this.ring(e.pos, e.radius * 1.8, 0xffd0a0, 0.6);
          this.burst(e.pos, 0.8, 0xc8a890, 40, 6, 1.4);
        }
        this.shake = 0.9;
        break;
      }
      case 'zap':
        this.ring(e.pos, e.radius, ELECTRIC, 0.45);
        this.ring(e.pos, e.radius * 0.6, 0xffffff, 0.35, 0.12);
        this.burst(e.pos, 1, ELECTRIC, 40, 6, 0.8);
        break;
      case 'boon':
        this.pillar(e.pos, 1, 0xffd24a, 0.9);
        this.ring(e.pos, 5, 0xffd24a, 0.8);
        this.burst(e.pos, 0.3, 0xffd24a, 40, 5, 2.2);
        break;
      case 'slash':
        this.trail(e.from, e.to, tint, 0.5, 0.28);
        this.burst(e.to, 1.2, 0xffffff, 8, 6);
        break;
      case 'dash':
        this.trail(e.from, e.to, tint, 0.9, 0.35, 1.05 + up);
        if (electric) this.lightning(at(e.from, 0.9 + up), at(e.to, 0.9 + up), tint, 0.05);
        break;
      case 'warp':
        this.burst(e.from, 1, tint, 20, 4);
        this.pillar(e.from, 0.5, tint, 0.3);
        this.ring(e.to, e.radius, tint, 0.4);
        this.pillar(e.to, 0.6, tint, 0.35);
        break;
      case 'pull':
        this.ring(e.pos, e.radius, tint, 0.5, 0.1, true);
        this.ring(e.pos, e.radius * 0.6, 0xffffff, 0.35, 0.12, true);
        break;
      case 'drain':
        for (const p of e.from) this.trail(p, e.pos, tint, 0.3, 0.5);
        this.ring(e.pos, 5.2, tint, 0.55, 0.1, true);
        this.burst(e.pos, 1, tint, 20, 3.5, 1.6);
        break;
      case 'boost':
        this.pillar(e.pos, 0.8, tint, 0.5);
        this.ring(e.pos, e.radius, tint, 0.5);
        this.burst(e.pos, 0.3, tint, 22, 3.5, 2);
        break;
      case 'slow':
        this.ring(e.pos, e.radius, tint, 0.9);
        this.ring(e.pos, e.radius * 0.55, tint, 0.7, 0.12);
        break;
      case 'charm':
        this.ring(e.pos, e.radius, tint, 0.6);
        this.burst(e.pos, 1.4, tint, 26, 5, 1.4);
        break;
      case 'heal':
        this.ring(e.pos, 2, 0x9fe8ff, 0.7);
        this.burst(e.pos, 0.4, 0x9fe8ff, 24, 3.5, 1.8);
        break;
      case 'shield':
        this.ring(e.pos, 2.2, 0x7dffc4, 0.5);
        this.burst(e.pos, 1, 0x9aa0a8, 20, 4);
        break;
      case 'vanish':
        this.burst(e.pos, 1, 0x2ee6ff, 26, 4);
        break;
      case 'mark':
        this.ring(e.pos, e.radius, 0xff7a1a, 0.7);
        break;
      case 'swap':
        this.ring(e.pos, 2, tint, 0.45);
        this.burst(e.pos, 0.6, tint, 20, 4.5, 1.6);
        break;
      case 'spawn':
        this.ring(e.pos, 1.5, 0xff3ea5, 0.6);
        break;
      case 'ko':
        this.burst(e.pos, 0.8, 0xffb03b, 16, 5);
        break;
      default:
        break;
    }
  }

  /** Con Cinema 2.0 i colpi illuminano per un attimo ciò che hanno intorno. */
  private glow(e: ArenaEvent, tint: number, up: number) {
    if (!this.two) return;
    const power = { nova: 'big' in e && e.big ? 9 : 5, bolt: 6, smash: 4, blast: 5, deliver: 6, clear: 8, shatter: 7, zap: 6, boon: 5, splash: 3, warp: 3, boost: 3, overload: 5, hit: 'heavy' in e && e.heavy ? 2.4 : 0 }[e.type as string];
    if (!power || !('pos' in e)) return;
    const color = { smash: 0xff7a1a, splash: 0xff7a1a, shatter: 0xffa040, zap: ELECTRIC, boon: 0xffd24a, deliver: CRYSTAL, clear: CRYSTAL }[e.type as string] ?? tint;
    this.two.blast(new THREE.Vector3(e.pos.x, 1.2 + up, e.pos.z), color, power, Math.max(4, ('radius' in e ? e.radius : 2) * 1.8));
  }

  /** Quanto costa l'ultimo fotogramma e quanto c'è sulla scheda grafica. */
  stats(): Measures {
    const { render, memory, programs } = this.renderer.info;
    const moods = Object.entries(this.two?.scenery.moods ?? {});
    const size = this.two ? this.two.drawn : this.renderer.getDrawingBufferSize(new THREE.Vector2());
    return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, width: size.width, height: size.height, memory: this.two?.memory(), moods: this.two ? (moods.length ? moods.map(([name]) => name) : ['']) : [], mood: moods.findIndex(([, m]) => m.mood === this.two!.scenery.mood) };
  }

  dispose() {
    for (const id of [...this.figures.keys()]) this.remove(id);
    for (const list of this.spare.values()) for (const f of list) f.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
      o.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      const m = o.material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.dispose();
    });
    this.badges.dispose();
    this.shadowTexture.dispose();
    this.rig?.dispose();
    this.troupe?.dispose();
    this.two?.dispose();
    this.renderer.dispose();
    // Il canvas non si riusa: la scheda grafica può riprendersi subito la memoria.
    this.renderer.forceContextLoss();
    this.numbers.replaceChildren();
  }
}

/** Velo nero steso sul campo, con un buco sfumato in mezzo. Si disegna per ultimo, sopra a tutto. */
function darkness(): THREE.Mesh {
  const { clear, dark, size } = GLOOM;
  const map = canvasTexture(1024, (g, n) => {
    // Il centro dell'immagine è l'eroe; oltre `dark` metri il nero è uguale dappertutto.
    const at = (metres: number) => (metres / (size / 2)) * (n / 2);
    const r = g.createRadialGradient(n / 2, n / 2, at(clear), n / 2, n / 2, at(dark));
    r.addColorStop(0, 'rgba(3,1,12,0)');
    r.addColorStop(0.55, 'rgba(3,1,12,.62)');
    r.addColorStop(1, 'rgba(3,1,12,.93)');
    g.fillStyle = r;
    g.fillRect(0, 0, n, n);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  mesh.renderOrder = 999;
  mesh.frustumCulled = false;
  return mesh;
}
