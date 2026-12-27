/**
 * Scena 3D dell'arena (D-091): disegna il mondo di `world.ts` senza cambiarlo. Pedana al neon sospesa sui tetti di
 * Eclipse, telecamera dall'alto che segue l'eroe da sola, effetti delle mosse e numeri dei danni.
 */
import * as THREE from 'three';
import { Figure, lookOf, type Assets } from './figures';
import { ELECTRIC } from './moves';
import { activeHero, ARENA_RADIUS, PILLARS, rage, type ArenaEvent, type Field, type Fighter, type Vec, type World } from './world';

/** Gli effetti sommano luce allo sfondo: un colore scuro non si vedrebbe, quindi si schiarisce. */
function bright(color: number): number {
  const c = new THREE.Color(color);
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
  return c.setHSL(h, s, Math.max(l, 0.6)).getHex();
}
const figureId = (w: World, f: Fighter) => (f.kind === 'hero' ? w.team[f.slot].kit.heroId : f.kind === 'boss' ? 'boss' : 'sgherro');

type Fx = { object: THREE.Object3D; age: number; life: number; update: (k: number) => void };
type Zone = { fill: THREE.Mesh; group: THREE.Group };
type Cloud = { group: THREE.Group; disc: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; edge: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> };

const additive = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const PARTICLES = 260;
/** Sgherri insieme sulla pedana, contando chi è appena caduto e sta sparendo. */
const MAX_GRUNTS = 14;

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

export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.5, 120);
  private readonly figures = new Map<number, Figure>();
  private readonly shadows = new Map<number, THREE.Mesh>();
  private readonly zones = new Map<number, Zone>();
  /** Zone lasciate a terra dalle mosse e aiutanti che girano intorno a chi è in campo. */
  private readonly clouds = new Map<number, Cloud>();
  private readonly helpers = Array.from({ length: 3 }, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), additive(0xffffff, 0.9)));
  private readonly fx: Fx[] = [];
  private readonly shadowTexture: THREE.CanvasTexture;
  private readonly particles: THREE.InstancedMesh;
  private readonly sparks = Array.from({ length: PARTICLES }, () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), age: 1, life: 1, size: 1 }));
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
  private readonly spare = new Map<string, Figure[]>();
  /** Un esemplare di ogni effetto, invisibile: finché esiste la scheda grafica non deve ripreparare quel tipo di materiale. */
  private readonly keep = new THREE.Group();
  private zoom = 1;
  /** Pixel disegnati per ogni pixel della pagina: scende se la scheda grafica non tiene il passo. */
  private sharpness = Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.75 : 2);
  private late = 0;

  /** `numbers`: livello HTML sopra la scena in cui compaiono i danni. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly numbers: HTMLElement, private readonly assets: Assets, private readonly calm: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene.background = new THREE.Color(0x0b0620);
    this.scene.fog = new THREE.Fog(0x0b0620, 30, 75);
    this.scene.add(new THREE.HemisphereLight(0xb3a6ff, 0x2c1544, 2.1));
    const key = new THREE.DirectionalLight(0xfff0dd, 2.3);
    key.position.set(5, 10, 6);
    this.scene.add(key);
    this.shadowTexture = canvasTexture(64, (g, n) => {
      const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      r.addColorStop(0, 'rgba(0,0,0,.75)');
      r.addColorStop(0.55, 'rgba(0,0,0,.45)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, n, n);
    });
    this.particles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075, 0), additive(0xffffff), PARTICLES);
    this.particles.frustumCulled = false;
    for (let i = 0; i < PARTICLES; i++) this.particles.setColorAt(i, new THREE.Color(1, 1, 1));
    this.scene.add(this.particles, ...this.helpers);
    this.buildArena();
    this.resize();
  }

  // --- Ambiente ---

  private buildArena() {
    const R = ARENA_RADIUS + 0.6;
    const floor = canvasTexture(1024, (g, n) => {
      const c = n / 2;
      const m = n / (R * 2);
      const bg = g.createRadialGradient(c, c, 0, c, c, c);
      bg.addColorStop(0, '#34215f');
      bg.addColorStop(0.7, '#231546');
      bg.addColorStop(1, '#160d33');
      g.fillStyle = bg;
      g.fillRect(0, 0, n, n);
      // Piastrelle da 2 metri, con qualche piastra più scura.
      for (let x = -9; x < 9; x++) {
        for (let y = -9; y < 9; y++) {
          const v = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1;
          g.fillStyle = v < 0.16 ? 'rgba(8,4,20,.13)' : v > 0.93 ? 'rgba(46,230,255,.10)' : 'rgba(255,255,255,.015)';
          g.fillRect(c + x * 2 * m + 2, c + y * 2 * m + 2, 2 * m - 4, 2 * m - 4);
        }
      }
      g.strokeStyle = 'rgba(150,110,255,.28)';
      g.lineWidth = 2;
      for (let i = -9; i <= 9; i++) {
        g.beginPath();
        g.moveTo(c + i * 2 * m, 0);
        g.lineTo(c + i * 2 * m, n);
        g.moveTo(0, c + i * 2 * m);
        g.lineTo(n, c + i * 2 * m);
        g.stroke();
      }
      const ring = (r: number, w: number, color: string, dash: number[] = []) => {
        g.beginPath();
        g.setLineDash(dash);
        g.lineWidth = w;
        g.strokeStyle = color;
        g.arc(c, c, r * m, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      };
      ring(4, 5, 'rgba(255,62,165,.75)');
      ring(4.4, 2, 'rgba(255,62,165,.4)');
      ring(10.6, 3, 'rgba(46,230,255,.35)', [26, 16]);
      ring(ARENA_RADIUS - 0.2, 12, 'rgba(255,62,165,.55)', [30, 18]);
      // Emblema al centro: l'eclisse.
      g.beginPath();
      g.arc(c, c, 1.7 * m, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,176,59,.55)';
      g.fill();
      g.beginPath();
      g.arc(c + 0.55 * m, c - 0.35 * m, 1.6 * m, 0, Math.PI * 2);
      g.fillStyle = '#2a1a52';
      g.fill();
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshBasicMaterial({ map: floor }));
    disc.rotation.x = -Math.PI / 2;
    this.scene.add(disc);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 1.5, 3, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x120a2b }));
    side.position.y = -1.5;
    this.scene.add(side);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 8, 96), new THREE.MeshBasicMaterial({ color: 0xff3ea5 }));
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.05;
    this.scene.add(edge);
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, 1.6, 64, 1, true),
      new THREE.MeshBasicMaterial({
        transparent: true, opacity: 0.5, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
        map: canvasTexture(64, (g, n) => {
          const l = g.createLinearGradient(0, 0, 0, n);
          l.addColorStop(0, '#000');
          l.addColorStop(1, '#ff3ea5');
          g.fillStyle = l;
          g.fillRect(0, 0, n, n);
        }),
      }),
    );
    wall.position.y = 0.8;
    this.scene.add(wall);

    for (const [i, p] of PILLARS.entries()) {
      const neon = i % 2 ? 0x2ee6ff : 0xffb03b;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.85, p.r, 2.6, 8), new THREE.MeshToonMaterial({ color: 0x3a2a68 }));
      base.position.set(p.x, 1.3, p.z);
      this.scene.add(base);
      for (const y of [0.25, 2.35]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(p.r * (y < 1 ? 1 : 0.88), 0.06, 6, 24), new THREE.MeshBasicMaterial({ color: neon }));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(p.x, y, p.z);
        this.scene.add(ring);
      }
    }

    // Città intorno: palazzi più bassi della pedana, con le finestre accese.
    const windows = canvasTexture(128, (g, n) => {
      g.fillStyle = '#150b30';
      g.fillRect(0, 0, n, n);
      for (let x = 0; x < 8; x++) {
        for (let y = 0; y < 16; y++) {
          const v = Math.abs(Math.sin(x * 41.3 + y * 17.7) * 9973) % 1;
          if (v < 0.52) continue;
          g.fillStyle = v > 0.9 ? '#ff3ea5' : v > 0.8 ? '#2ee6ff' : '#6d4fb8';
          g.fillRect(x * 16 + 4, y * 8 + 2, 8, 4);
        }
      }
    });
    windows.magFilter = THREE.NearestFilter;
    const count = 90;
    const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: windows }), count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const v = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
      const a = (i / count) * Math.PI * 2 * 3 + v(1) * 0.5;
      const r = 24 + v(2) * 34;
      const h = 14 + v(3) * 26;
      const w = 3.5 + v(4) * 4;
      m.compose(new THREE.Vector3(Math.sin(a) * r, h / 2 - 30 + v(5) * 6, Math.cos(a) * r), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v(6) * 3), new THREE.Vector3(w, h, w));
      city.setMatrixAt(i, m);
    }
    this.scene.add(city);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.sharpness);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // In verticale la telecamera si alza, così si vede abbastanza arena anche ai lati.
    this.zoom = Math.max(1, Math.min(1.5, 1.25 / this.camera.aspect ** 0.5));
    this.camera.updateProjectionMatrix();
  }

  /** Un fotogramma in ritardo può capitare; se lo sono quasi tutti si disegna un po' meno nitido, ma fluido. */
  private keepPace(dt: number) {
    this.late = Math.max(0, this.late + (dt > 0.021 ? 1 : -0.25));
    if (this.late < 20 || this.sharpness <= 1) return;
    this.late = 0;
    this.sharpness = Math.max(1, this.sharpness * 0.85);
    this.resize();
  }

  // --- Personaggi ---

  private figureFor(w: World, f: Fighter): Figure {
    let figure = this.figures.get(f.id);
    if (!figure) {
      const id = figureId(w, f);
      figure = this.spare.get(id)?.pop() ?? new Figure(id, this.assets);
      figure.reset();
      this.scene.add(figure.group);
      this.figures.set(f.id, figure);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.shadowTexture, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.setScalar(f.radius * 3.4);
      this.scene.add(shadow);
      this.shadows.set(f.id, shadow);
    }
    return figure;
  }

  private store(figure: Figure) {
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
    const all = [...w.team.map((t) => t.kit.heroId), 'boss', ...Array<string>(MAX_GRUNTS).fill('sgherro')].map((id) => new Figure(id, this.assets));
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
    this.syncZones({ ...w, zones: [{ owner: -1, shape: 'circle', pos: { ...p }, facing: 0, radius: 2, length: 0, time: 0.5, total: 1 }] });
    this.snap(p);
    this.place();
    for (const hidden of [true, false]) {
      all.forEach((f, i) => f.setState({ hidden: (i % 2 === 1) === hidden }));
      this.renderer.render(this.scene, this.camera);
    }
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
    this.keep.add(zone.group);
    this.shake = 0;
    for (const s of this.sparks) s.age = s.life;
    this.numbers.replaceChildren();
  }

  /** Da chiamare prima di ogni passo delle regole. */
  remember(w: World) {
    for (const f of [...w.heroes, ...w.enemies]) this.past.set(f.id, { x: f.pos.x, z: f.pos.z, facing: f.facing });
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
    if (figure) this.store(figure);
    this.figures.delete(id);
    this.past.delete(id);
    const shadow = this.shadows.get(id);
    if (shadow) {
      shadow.removeFromParent();
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      this.shadows.delete(id);
    }
  }

  private pose(w: World, f: Fighter, figure: Figure) {
    const look = lookOf(figure.id);
    if (f.dead) return figure.play('Death01', { loop: false, rate: 1.6, key: 'morto' });
    if (w.phase === 'won' && f.kind === 'hero') return figure.play('Dance_Loop', { fade: 0.25 });
    // A terra: cade, resta giù e si rialza negli ultimi istanti.
    if (f.down > 0.75) return figure.play('Hit_Knockback', { loop: false, rate: 1.5 });
    if (f.down > 0) return figure.play('LayToIdle', { loop: false, rate: 2 });
    if (f.stun > 0) return figure.play('Chest_Open', { hold: 0.55, key: 'stordito' });
    if (f.hurt > 0) return figure.play('Hit_Chest', { loop: false, rate: 1.1, key: `colpito-${f.hp}`, fade: 0.04 });
    const slow = f.slow?.factor ?? 1;
    if (f.action) return figure.play(f.action.clip, { loop: f.action.clip === 'Sprint_Loop', rate: f.action.rate * slow, key: `azione-${f.action.key}`, fade: 0.07 });
    // Il passo va veloce quanto lo spostamento vero, altrimenti i piedi scivolano.
    if (f.moving) return figure.play('Jog_Fwd_Loop', { rate: ((f.speed / 4.6) * slow) / look.scale });
    figure.play(look.idle, { rate: slow, fade: 0.18 });
  }

  /** Allinea la scena al mondo e disegna. `dt` è il tempo vero, `paused` ferma le animazioni. */
  render(w: World, dt: number, paused: boolean, k = 1) {
    this.keepPace(dt);
    const hero = activeHero(w);
    const seen = new Set<number>();
    for (const f of [...w.heroes, ...w.enemies]) {
      if (f.kind === 'hero' && f !== hero) {
        const benched = this.figures.get(f.id);
        if (benched) benched.group.visible = this.shadows.get(f.id)!.visible = false;
        seen.add(f.id);
        continue;
      }
      seen.add(f.id);
      const figure = this.figureFor(w, f);
      figure.group.visible = this.shadows.get(f.id)!.visible = true;
      this.pose(w, f, figure);
      // I caduti sprofondano prima di sparire.
      const sink = f.dead && f.kind !== 'hero' ? Math.max(0, f.deadFor - 1.8) * 1.2 : 0;
      const at = this.between(f, k);
      figure.group.position.set(at.x, -sink, at.z);
      figure.group.rotation.y = at.facing;
      this.shadows.get(f.id)!.position.set(at.x, 0.03, at.z);
      const rim = f.charm ? 0xff6ae0 : f.shield ? 0x7dffc4 : f.boost ? 0xffe14a : f.mark ? 0xff7a1a : f.kind === 'boss' && rage(f) > 0.5 ? 0xff5a1a : f.stun > 0 ? 0xffe08a : f.slow ? 0x5aa8ff : undefined;
      figure.setState({ hidden: !!f.vanish, rim });
      if (!paused) figure.update(dt, f.moving ? f.speed : f.action ? 3 : 0);
    }
    for (const id of [...this.figures.keys()]) if (!seen.has(id)) this.remove(id);

    this.syncZones(w);
    this.syncClouds(w.fields);
    this.syncHelpers(w, k);
    if (!paused) {
      this.stepFx(dt);
      this.stepSparks(dt);
    }

    this.moveCamera(w, dt, k);
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * La telecamera segue l'eroe, spostata un po' verso i nemici vicini. Ogni nemico conta gradualmente da quando arriva
   * a quando cade, e tutto passa da una molla smorzata: il punto guardato non cambia mai velocità di colpo.
   */
  private moveCamera(w: World, dt: number, k: number) {
    const hero = activeHero(w);
    const at = this.between(hero, k);
    let [x, z, sum] = [0, 0, 1];
    for (const f of w.enemies) {
      const [dx, dz] = [f.pos.x - at.x, f.pos.z - at.z];
      const near = Math.max(0, 1 - Math.hypot(dx, dz) / 20);
      // Il boss conta più di tutti: deve restare inquadrato anche quando prende la rincorsa.
      const weight = near * (f.kind === 'boss' ? 6 : 1) * (f.dead ? Math.max(0, 1 - f.deadFor / 1.2) : 1);
      x += dx * weight;
      z += dz * weight;
      sum += weight;
    }
    const size = Math.hypot(x, z) / sum;
    const reach = size > 0.01 ? (4.5 * Math.tanh((size * 0.42) / 4.5)) / (size * sum) : 0;
    this.lead.to(x * reach, z * reach, 0.55, dt);
    // Durante una finale l'eroe può comparire da un capo all'altro dell'arena: la telecamera va con calma.
    this.follow.to(at.x, at.z, hero.action?.finisher ? 0.6 : 0.16, dt);
    this.focus.set(this.follow.x + this.lead.x, 0.8, this.follow.z + this.lead.z);
    this.clock += dt;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.place();
  }

  private place() {
    const dip = this.calm ? 0 : this.shake ** 2 * 0.07 * Math.sin(this.clock * 28);
    this.camera.position.set(this.focus.x, 11.5 * this.zoom + dip, this.focus.z + 9.5 * this.zoom);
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
    const owners = new Set(w.zones.map((z) => z.owner));
    for (const [id, z] of this.zones) {
      if (owners.has(id)) continue;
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
      let shown = this.zones.get(z.owner);
      if (!shown) {
        const shape = () => (z.shape === 'circle' ? new THREE.CircleGeometry(z.radius, 40) : new THREE.PlaneGeometry(z.radius * 2, z.length).translate(0, -z.length / 2, 0));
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
        this.scene.add(group);
        this.zones.set(z.owner, (shown = { fill, group }));
      }
      // Si riempie: quando è piena arriva il colpo.
      const k = Math.max(0.01, Math.min(1, z.time / z.total));
      shown.fill.scale.set(z.shape === 'circle' ? k : 1, k, 1);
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
          disc: new THREE.Mesh(new THREE.CircleGeometry(f.radius, 48), additive(bright(color), 0.3)),
          edge: new THREE.Mesh(new THREE.RingGeometry(f.radius * 0.93, f.radius, 56), additive(bright(color), 0.8)),
        };
        c.group.add(c.disc, c.edge);
        c.group.rotation.x = -Math.PI / 2;
        c.group.position.set(f.pos.x, 0.07, f.pos.z);
        this.scene.add(c.group);
        this.clouds.set(f.id, c);
      }
      const k = Math.min(1, f.left * 2, (f.total - f.left) * 5);
      c.disc.material.opacity = (0.26 + Math.sin(this.clock * 5) * 0.06) * k;
      c.edge.material.opacity = 0.8 * k;
      if (Math.random() < 0.12) this.burst({ x: f.pos.x + (Math.random() - 0.5) * f.radius * 1.5, z: f.pos.z + (Math.random() - 0.5) * f.radius * 1.5 }, 0.2, color, 1, 2, 2);
    }
  }

  private syncHelpers(w: World, k: number) {
    const hero = activeHero(w);
    const at = this.between(hero, k);
    this.helpers.forEach((h, i) => {
      h.visible = !!w.helpers;
      if (!w.helpers) return;
      const a = this.clock * 3 + (i * Math.PI * 2) / 3;
      h.position.set(at.x + Math.sin(a) * 1.15, 1.7 + Math.sin(this.clock * 4 + i) * 0.18, at.z + Math.cos(a) * 1.15);
      h.rotation.set(a, a * 1.3, 0);
      h.material.color.setHex(bright(w.helpers.color ?? lookOf(figureId(w, hero)).rim));
      h.scale.setScalar(Math.min(1, w.helpers.left * 2));
    });
  }

  // --- Effetti ---

  private add(object: THREE.Object3D, life: number, update: (k: number) => void) {
    update(0);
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

  private burst(p: Vec, y: number, color: number, count: number, speed: number, up = 1) {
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
    }
    this.particles.instanceColor!.needsUpdate = true;
  }

  private stepSparks(dt: number) {
    const m = new THREE.Matrix4();
    this.sparks.forEach((s, i) => {
      s.age += dt;
      const k = Math.max(0, 1 - s.age / s.life);
      if (k > 0) {
        s.vel.y -= 14 * dt;
        s.pos.addScaledVector(s.vel, dt);
        if (s.pos.y < 0.05) s.pos.y = 0.05;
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
  private trail(from: Vec, to: Vec, color: number, width: number, life: number, y = 1.05, full = false) {
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 0.1;
    const geometry = new THREE.PlaneGeometry(width, length, 1, 4);
    const P = geometry.getAttribute('position');
    if (!full) for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * [0.05, 0.7, 1, 0.7, 0.05][Math.floor(i / 2)]);
    const mesh = new THREE.Mesh(geometry, additive(color, 0.9));
    const group = new THREE.Group();
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
    group.position.set((from.x + to.x) / 2, y, (from.z + to.z) / 2);
    group.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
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
    switch (e.type) {
      case 'hit': {
        const f = [...w.heroes, ...w.enemies].find((x) => x.id === e.target);
        const figure = this.figures.get(e.target);
        const height = figure ? 1.9 * lookOf(figure.id).scale : 2;
        figure?.hitFlash(e.onHero ? (e.blocked ? 0x7dffc4 : 0xff3048) : 0xffffff, e.heavy ? 0.95 : 0.7);
        this.burst(e.pos, height * 0.6, e.onHero ? 0xff5470 : tint, e.heavy ? 14 : 7, e.heavy ? 6 : 4);
        this.number(f?.pos ?? e.pos, height, String(e.amount), e.onHero ? 'is-hero' : e.heavy ? 'is-heavy' : '');
        break;
      }
      case 'chain':
        for (let i = 1; i < e.points.length; i++) {
          if (electric) this.lightning(at(e.points[i - 1], i === 1 ? 1.5 : 1.1), at(e.points[i], 1.1), tint, 0.035);
          else {
            this.trail(e.points[i - 1], e.points[i], tint, 0.34, 0.3);
            this.ring(e.points[i], 1.1, tint, 0.3, 1);
          }
        }
        break;
      case 'shot':
        this.trail(e.from, e.to, tint, 0.2, 0.22);
        this.burst(e.to, 1.1, tint, 5, 3);
        break;
      case 'bolt':
        if (electric) this.lightning(at({ x: e.pos.x + 1.5, z: e.pos.z - 2 }, 13), at(e.pos, 0), tint, 0.07);
        else this.pillar(e.pos, 0.55, tint, 0.35);
        this.ring(e.pos, 1.8, tint, 0.3);
        break;
      case 'nova':
        this.ring(e.pos, e.radius, tint, e.big ? 0.8 : 0.45);
        this.burst(e.pos, 0.4, tint, e.big ? 60 : 30, e.radius * 1.6, 0.6);
        if (e.big) {
          this.ring(e.pos, e.radius * 0.6, 0xffffff, 0.5, 0.14);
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
            if (electric) this.lightning(at(e.pos, 1), at(end, 0.2), tint, 0.03);
            else this.trail(e.pos, end, tint, 0.5, 0.35, 0.4);
          }
        }
        break;
      case 'line': {
        const [sx, cz] = [Math.sin(e.facing), Math.cos(e.facing)];
        if (e.look === 'beam') {
          const end = { x: e.pos.x + sx * e.length, z: e.pos.z + cz * e.length };
          this.trail(e.pos, end, tint, e.width, 0.4, 1.05, true);
          this.trail(e.pos, end, 0xffffff, e.width * 0.35, 0.3, 1.1, true);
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
        this.shake = 0.8;
        break;
      case 'slash':
        this.trail(e.from, e.to, tint, 0.5, 0.28);
        this.burst(e.to, 1.2, 0xffffff, 8, 6);
        break;
      case 'dash':
        this.trail(e.from, e.to, tint, 0.9, 0.35);
        if (electric) this.lightning(at(e.from, 0.9), at(e.to, 0.9), tint, 0.05);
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

  /** Triangoli e chiamate di disegno dell'ultimo fotogramma, per misurare la scena in sviluppo. */
  stats() {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }

  dispose() {
    for (const id of [...this.figures.keys()]) this.remove(id);
    for (const list of this.spare.values()) for (const f of list) f.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const m = o.material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.dispose();
    });
    this.shadowTexture.dispose();
    this.renderer.dispose();
    this.numbers.replaceChildren();
  }
}
