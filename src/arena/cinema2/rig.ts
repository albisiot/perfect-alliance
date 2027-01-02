/**
 * Regia di Cinema 2.0 (D-108): mette insieme il luogo, il cielo, le luci, ciò che si muove e il passaggio finale sullo
 * schermo. Sta al posto di `CinemaRig` (`cinema.ts`) con la stessa funzione: `stage.ts` le dice chi seguire e che cosa succede.
 */
import * as THREE from 'three';
import type { BodyPatch } from '../figures';
import type { Detail } from '../graphics';
import type { ArenaMap } from '../maps';
import type { Mission } from '../missions';
import { SIGNALS, type Cover } from '../scene-kit';
import { grains, Kicks, smoke, type Grains, type Smoke } from './air';
import { AIR, bounceTexture, createShared, LIGHT, noiseTexture, UNIFORMS, type Mood, type Shared } from './light';
import { Paint, type Coat } from './materials';
import { Post } from './post';
import { setRoundness } from './shapes';
import { Sky, type SkyLook } from './sky';
import { GOAL_TEXTURES, Props } from './props';
import { fetchLayers, Layers, openLayers, type Images, type TexName } from './textures';
import { Workshop } from './workshop';

/** Ciò che un luogo decide da sé. */
export type Scenery = {
  mood: Mood;
  sky: SkyLook;
  /** Ciò che sta nell'aria e il fumo. */
  grains?: Grains[];
  smoke?: Smoke[];
  /** Ciò che si alza sotto i piedi di chi corre: colore, e quanto brilla (scintille) se brilla. */
  kick?: { color: number; glow?: number };
  wind?: [x: number, z: number, strong: number];
  /** Da dove si riprende il luogo per i riflessi, e quanto contano. */
  eye?: [number, number, number];
  mirror?: number;
  bloom?: number;
  vignette?: number;
  heat?: number;
  /** Il cielo manda raggi fra gli oggetti. */
  rays?: boolean;
  /** Altre luci dello stesso luogo, da provare nel Graphics Lab. */
  moods?: Record<string, { mood: Mood; sky: SkyLook }>;
};
export type Site = { w: Workshop; map: ArenaMap; mission: Mission; shared: Shared };
export type PlaceKit = { textures: readonly TexName[]; coat?: Coat; build: (site: Site) => Scenery };
/** Tutto ciò che serve per costruire un luogo, già scaricato: anche il motore, che chi usa la Classica non scarica. */
export type Kit = { place: PlaceKit; images: Images; Cinema2: typeof Cinema2 };

const PLACES: Partial<Record<Mission['place'], () => Promise<{ place: PlaceKit }>>> = {
  rift: () => import('./places/rift'),
  eclipse: () => import('./places/eclipse'),
  volcano: () => import('./places/volcano'),
  bridge: () => import('./places/bridge'),
  astral: () => import('./places/ship'),
  park: () => import('./places/park'),
};
/** La vernice serve sempre: vetro, gomma e luci sono vernice trattata in un altro modo. */
const texturesOf = (place: PlaceKit, { id }: Mission) => [...new Set<TexName>(['vernice', ...place.textures, ...(GOAL_TEXTURES[id] ?? [])])];
/** Scarica il luogo della missione, e solo quello. */
export async function loadKit(mission: Mission, side: Detail['textures']): Promise<Kit | null> {
  const load = PLACES[mission.place];
  if (!load) return null;
  const { place } = await load();
  return { place, images: await openLayers(texturesOf(place, mission), side), Cinema2 };
}
/** Comincia a scaricare mentre si sceglie con chi giocare. */
export async function warmKit(mission: Mission, side: Detail['textures']) {
  const kit = await PLACES[mission.place]?.();
  if (kit) await fetchLayers(texturesOf(kit.place, mission), side);
}

/** Mezzo lato del quadrato intorno all'eroe in cui si vedono le ombre, in metri. */
const SHADE = 15;
const DARK = new THREE.Color(0, 0, 0);
/** Serve solo a dire a three.js quali luci contano mentre prepara i materiali. */
const EYE = new THREE.PerspectiveCamera();

export class Cinema2 {
  readonly shared = createShared();
  readonly covers: Cover[];
  readonly scenery: Scenery;
  readonly work: Workshop;
  /** Gli oggetti degli obiettivi. */
  readonly props: Props;
  private readonly post: Post;
  private readonly layers: Layers;
  private readonly paint: Paint;
  private sky: Sky;
  private readonly sun = new THREE.DirectionalLight();
  private readonly fill = new THREE.DirectionalLight();
  private readonly ambient = new THREE.HemisphereLight();
  private readonly cube: THREE.WebGLCubeRenderTarget;
  private readonly pmrem: THREE.PMREMGenerator;
  private mirror?: THREE.WebGLRenderTarget;
  private readonly plan: { x: number; z: number; size: number };
  private readonly dust: { points: THREE.Points; full: number }[] = [];
  private readonly puffs: THREE.Mesh[] = [];
  readonly kicks?: Kicks;
  private readonly root = new THREE.Group();
  private axes: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private readonly from = new THREE.Vector3();
  private frames = 0;
  private flash = 0;
  private readonly flashColor = new THREE.Color();
  private size = { w: 2, h: 2 };
  mood: Mood;

  constructor(private readonly scene: THREE.Scene, private readonly renderer: THREE.WebGLRenderer, mission: Mission, { place, images }: Kit, private detail: Detail) {
    const { shared } = this;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    shared.uNoise.value = noiseTexture();
    this.layers = new Layers(renderer, images, detail.textures === 1024 ? 4 : 2);
    this.paint = new Paint(shared, this.layers, place.coat);
    this.work = new Workshop(shared, this.layers, this.paint, detail.textures === 1024);
    const spots = [...mission.map.floors, ...mission.map.asides];
    this.work.gap = (x, z) => Math.min(...spots.map((f) => 'r' in f ? Math.max(0, Math.hypot(x - f.x, z - f.z) - f.r) : Math.hypot(Math.max(0, Math.abs(x - f.x) - f.w / 2), Math.max(0, Math.abs(z - f.z) - f.d / 2))));
    setRoundness(detail.textures === 1024 ? 1 : 0.58);
    this.scenery = place.build({ w: this.work, map: mission.map, mission, shared });
    this.work.finish();
    this.covers = this.work.covers;
    this.props = new Props(new Workshop(shared, this.layers, this.paint, detail.textures === 1024, this.covers.length));
    this.mood = this.scenery.mood;
    this.root.add(this.work.root, this.props.w.root);
    for (const g of this.scenery.grains ?? []) {
      const points = grains(shared, g);
      this.dust.push({ points, full: g.count });
      this.root.add(points);
    }
    for (const s of this.scenery.smoke ?? []) {
      const mesh = smoke(shared, s);
      this.puffs.push(mesh);
      this.root.add(mesh);
    }
    if (this.scenery.kick) this.root.add((this.kicks = new Kicks(shared, this.scenery.kick.color, this.scenery.kick.glow)).mesh);
    const [wx, wz, strong] = this.scenery.wind ?? [0.8, 0.3, 1];
    shared.uWind.value.set(wx, wz, strong, 0);

    // La luce delle lampade sulla pianta: un quadrato che contiene il campo e un po' di contorno.
    const half = (f: (typeof spots)[number]) => ('r' in f ? f.r : Math.max(f.w, f.d) / 2);
    const x0 = Math.min(...spots.map((f) => f.x - half(f))) - 8;
    const z0 = Math.min(...spots.map((f) => f.z - half(f))) - 8;
    const wide = Math.max(Math.max(...spots.map((f) => f.x + half(f))) + 8 - x0, Math.max(...spots.map((f) => f.z + half(f))) + 8 - z0);
    this.plan = { x: x0, z: z0, size: wide };
    shared.uBounceArea.value.set(x0, z0, 1 / wide, 1);

    const { shadow } = this.sun;
    Object.assign(shadow.camera, { left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 0.1, far: 76 });
    shadow.camera.updateProjectionMatrix();
    Object.assign(shadow, { normalBias: 0.03, bias: -0.0004, radius: 2.2 });
    this.sun.castShadow = true;
    // Anche quando si disegnano solo i segnali le luci contano: se sparissero, ogni materiale andrebbe ripreparato.
    for (const l of [this.sun, this.fill, this.ambient]) l.layers.enableAll();
    scene.add(this.sun, this.sun.target, this.fill, this.ambient, this.root);

    this.sky = new Sky(shared, this.scenery.sky);
    this.root.add(this.sky.mesh);
    this.cube = new THREE.WebGLCubeRenderTarget(detail.textures === 1024 ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.pmrem = new THREE.PMREMGenerator(renderer);
    shared.uEnv.value = this.cube.texture;
    this.light(this.mood);
    this.post = new Post(renderer, shared, detail.samples);
  }

  /**
   * Da chiamare quando ci sono anche gli oggetti degli obiettivi: unisce i pezzi, calcola la luce delle lampade e riprende i riflessi.
   * `guests`: controfigure dei personaggi, perché anche i loro materiali si preparino insieme a tutti gli altri.
   */
  open(guests?: (sheen: THREE.Texture, patch: BodyPatch) => THREE.Object3D[]) {
    this.props.w.finish();
    this.shared.uBounce.value = bounceTexture([...this.work.lamps, ...this.props.w.lamps], this.plan);
    this.quality(this.detail);
    // Un riflesso vuoto, fatto come quello vero che ancora non c'è.
    const blank = guests && this.pmrem.fromCubemap(this.cube.texture);
    const extra = blank ? guests(blank.texture, this.body) : [];
    if (extra.length) this.scene.add(...extra);
    this.warm();
    for (const o of extra) o.removeFromParent();
    this.mirror = this.capture();
    blank?.dispose();
  }

  /** Luci, foschia e colori del luogo; nel Graphics Lab si cambiano mentre si guarda. */
  light(m: Mood) {
    this.mood = m;
    const s = this.shared;
    const from = this.from.set(...m.sun.from);
    s.uSunDir.value.copy(from).normalize();
    s.uSunView.value.set(...(m.sun.seen ?? m.sun.from)).normalize();
    s.uSunColor.value.set(m.sun.color).multiplyScalar(m.sun.power);
    s.uFillDir.value.set(...m.fill.from).normalize();
    s.uFillColor.value.set(m.fill.color).multiplyScalar(m.fill.power / Math.PI);
    s.uSkyColor.value.set(m.sky).multiplyScalar(m.ambient);
    s.uGroundColor.value.set(m.ground).multiplyScalar(m.ambient);
    s.uHaze.value.set(m.haze);
    s.uHazeSun.value.set(m.hazeSun);
    s.uUnder.value.set(m.under?.color ?? 0).multiplyScalar(m.under?.power ?? 0);
    s.uUnderAt.value.set(m.under?.y ?? 0, 1 / (m.under?.tall ?? 1));
    s.uAir.value.set(1 / m.clear, m.floor, 1 / m.thick, 0.97);
    this.scene.background = s.uHaze.value.clone();
    this.sun.color.set(m.sun.color);
    this.sun.intensity = m.sun.power;
    this.fill.color.set(m.fill.color);
    this.fill.intensity = m.fill.power;
    this.fill.position.set(...m.fill.from);
    this.ambient.color.set(m.sky);
    this.ambient.groundColor.set(m.ground);
    this.ambient.intensity = m.ambient * Math.PI;
    const back = from.clone().normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
    this.axes = [right, back.clone().cross(right), back];
    from.normalize().multiplyScalar(34);
    this.renderer.shadowMap.needsUpdate = true;
    this.post?.look(m.grade, m.exposure, this.scenery);
  }

  /** Cambia anche il cielo, e riprende da capo il luogo per i riflessi. */
  relight(mood: Mood, sky?: SkyLook) {
    if (sky) {
      this.sky.mesh.removeFromParent();
      this.sky.dispose();
      this.sky = new Sky(this.shared, sky);
      this.root.add(this.sky.mesh);
    }
    this.light(mood);
    const old = this.mirror;
    this.mirror = this.capture();
    old?.dispose();
  }

  /** Riflesso del luogo sui personaggi. */
  get sheen(): THREE.Texture {
    return this.mirror!.texture;
  }

  /**
   * Fa partire insieme la preparazione di tutti i materiali in scena: il dispositivo li prepara in parallelo, mentre usandoli
   * uno dopo l'altro aspetterebbe ciascuno.
   */
  warm() {
    const { renderer, scene } = this;
    renderer.setRenderTarget(this.post.scene);
    renderer.compile(scene, EYE);
    renderer.setRenderTarget(null);
    this.post.warm();
  }

  /** Aspetta che la scheda grafica abbia finito: l'attesa sta dietro al caricamento, non nel primo fotogramma della partita. */
  settle() {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  /** Il luogo visto dal centro, in tutte le direzioni: è ciò che si riflette su metalli, vetri, acqua ed eroi. */
  private capture(): THREE.WebGLRenderTarget {
    const { scene, renderer, shared } = this;
    const [x, y, z] = this.scenery.eye ?? [0, 2.4, 0];
    const hidden = scene.children.filter((o) => o !== this.root && !(o instanceof THREE.Light) && o.visible);
    for (const o of hidden) o.visible = false;
    const grainy = [...this.dust.map((d) => d.points), ...(this.kicks ? [this.kicks.mesh] : [])];
    for (const p of grainy) p.visible = false;
    shared.uEnvInfo.value.set(x, y, z, 0);
    shared.uEnv.value = null;
    const eye = new THREE.CubeCamera(0.3, 160, this.cube);
    eye.position.set(x, y, z);
    this.follow(eye.position);
    eye.update(renderer, scene);
    shared.uEnv.value = this.cube.texture;
    shared.uEnvInfo.value.w = this.scenery.mirror ?? 1;
    for (const o of [...hidden, ...grainy]) o.visible = true;
    return this.pmrem.fromCubemap(this.cube.texture);
  }

  /** Cambia quanto si disegna senza ripreparare i materiali. */
  quality(d: Detail) {
    this.detail = d;
    const { shadow } = this.sun;
    const side = d.shadow || 512;
    if (shadow.mapSize.x !== side) {
      shadow.mapSize.set(side, side);
      shadow.map?.dispose();
      shadow.map = null;
    }
    shadow.intensity = d.shadow ? 1 : 0;
    this.renderer.shadowMap.needsUpdate = true;
    this.work.density(d.green);
    for (const { points, full } of this.dust) points.geometry.setDrawRange(0, Math.round(full * d.dust));
    this.air(this.airy);
    this.shared.uEnvInfo.value.w = d.mirror ? (this.scenery.mirror ?? 1) : 0.25;
    if (this.post.scene.samples !== d.samples) {
      this.post.scene.dispose();
      this.post.scene.samples = d.samples;
    }
    this.effects();
    this.post.look(this.mood.grade, this.mood.exposure, this.scenery);
    this.resize(this.size.w, this.size.h);
  }

  private focusing = false;
  private airy = true;
  private effects() {
    const { detail: d, scenery: s } = this;
    this.post.set({ bloom: d.bloom, ao: d.ao, rays: d.air && d.ao && !!s.rays, blur: d.blur, heat: d.air && !!s.heat, focus: this.focusing, mirror: d.mirror === 2 }, d.scale < 0.96);
  }

  /** Misura dello schermo in pixel veri. */
  resize(w: number, h: number) {
    this.size = { w, h };
    const scale = Math.min(this.detail.scale, Math.sqrt((this.detail.most * 1e6) / (w * h)));
    this.post.size(Math.round(w * scale), Math.round(h * scale));
  }

  /** Porta il sole con sé: le ombre servono solo intorno a `p`. */
  follow(p: THREE.Vector3) {
    const step = (SHADE * 2) / this.sun.shadow.mapSize.x;
    const { target, position } = this.sun;
    target.position.set(0, 0, 0);
    // Si sposta a passi interi dei pixel delle ombre, altrimenti tremano. Si sbilancia in avanti, dove si guarda.
    const q = new THREE.Vector3(p.x, 0, p.z - 5);
    this.axes.forEach((axis, i) => target.position.addScaledVector(axis, i < 2 ? Math.round(q.dot(axis) / step) * step : q.dot(axis)));
    position.copy(target.position).add(this.from);
    target.updateMatrixWorld();
  }

  /** Un colpo illumina ciò che ha intorno. */
  blast(at: THREE.Vector3, color: number, power: number, reach: number) {
    if (power < this.flash) return;
    this.flash = power;
    this.flashColor.set(color);
    this.shared.uFlash.value.set(at.x, at.y, at.z, reach);
  }

  /** Disegna un fotogramma. `hero`: dove sta chi è in campo; `focus`: quanto è sfocato lo sfondo, a fine partita. */
  render(camera: THREE.PerspectiveCamera, dt: number, hero: THREE.Vector3, focus = 0) {
    const { shared, detail, renderer, scene } = this;
    shared.uTime.value += dt;
    const t = shared.uTime.value;
    shared.uWind.value.w = Math.max(0, Math.sin(t * 0.31) * 0.6 + Math.sin(t * 0.83) * 0.4);
    shared.uHero.value.set(hero.x, hero.y, hero.z, 0.85);
    this.flash = Math.max(0, this.flash - dt * (4 + this.flash * 2));
    shared.uFlashColor.value.copy(this.flash ? this.flashColor : DARK).multiplyScalar(this.flash);
    if (dt) for (const f of this.work.moving) f(t, dt);
    this.work.sync();
    this.props.w.sync();
    this.work.near(camera.position, detail.far);
    if (detail.shadow && this.frames++ % detail.beat === 0) renderer.shadowMap.needsUpdate = true;
    if (focus > 0 !== this.focusing) {
      this.focusing = focus > 0;
      this.effects();
    }
    const at = new THREE.Vector3(hero.x, hero.y + 1, hero.z);
    renderer.info.reset();
    renderer.setRenderTarget(this.post.scene);
    renderer.render(scene, camera);
    this.post.finish(camera, at, { at: camera.position.distanceTo(at), much: focus });
    // I segnali di gioco stanno sopra a tutto il resto, alla misura piena dello schermo.
    renderer.autoClear = false;
    const back = scene.background;
    scene.background = null;
    camera.layers.set(SIGNALS);
    // Il luogo non ha segnali: inutile ripassarlo tutto. E i posti sono quelli appena calcolati.
    this.root.visible = scene.matrixWorldAutoUpdate = false;
    renderer.render(scene, camera);
    this.root.visible = scene.matrixWorldAutoUpdate = true;
    camera.layers.set(0);
    scene.background = back;
    renderer.autoClear = true;
  }

  /** Aggiunge ai personaggi la luce delle lampade e dei colpi, il controluce del cielo e la foschia del luogo. */
  readonly body: BodyPatch = (shader) => {
    Object.assign(shader.uniforms, this.shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${UNIFORMS}\n${AIR}\n${LIGHT}`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          vec3 toFlash = uFlash.xyz - vPlace;
          float gap = length(toFlash), near = max(0., 1. - gap / uFlash.w);
          vec3 extra = bounceAt(vPlace, wn) * 1.15 + uFlashColor * (near * near * (max(0., dot(wn, toFlash / max(gap, .01))) * .7 + .3));
          outgoingLight += extra * diffuseColor.rgb;
          // Controluce del cielo sui contorni rivolti in su: chi è scuro si stacca dal fondo scuro.
          float edge = 1. - max(0., dot(normalize(vViewPosition), normal));
          outgoingLight += (uSkyColor * .5 + uFillColor * .1) * (edge * edge * edge * smoothstep(-.5, .7, wn.y));
          outgoingLight = throughAir(outgoingLight, vPlace);
        }
        #include <opaque_fragment>`);
  };

  /** Misura dell'immagine disegnata. */
  get drawn(): { width: number; height: number } {
    return this.post.scene;
  }

  /** Mostra o nasconde l'atmosfera (Graphics Lab). */
  air(on: boolean) {
    this.airy = on;
    for (const { points } of this.dust) points.visible = on;
    for (const p of this.puffs) p.visible = on && this.detail.air;
  }

  /** Byte stimati sulla scheda grafica: texture, immagini di lavoro, ombre, superfici. */
  memory() {
    let surfaces = 0;
    let canvases = 0;
    const seen = new Set<unknown>();
    this.root.traverse((o) => {
      for (const t of (o.userData.textures ?? []) as THREE.CanvasTexture[]) if (!seen.has(t)) { seen.add(t); canvases += (o.userData.pixels ?? 1024 * 1024) * 5.3; }
      const g = (o as THREE.Mesh).geometry;
      if (!g || seen.has(g)) return;
      seen.add(g);
      for (const a of Object.values(g.attributes)) surfaces += (a as THREE.BufferAttribute).array.byteLength;
      surfaces += g.index?.array.byteLength ?? 0;
    });
    const shade = this.sun.shadow.mapSize.x ** 2 * 4;
    return { textures: this.layers.bytes + canvases, targets: this.post.bytes + shade, surfaces };
  }

  dispose() {
    this.work.dispose();
    this.props.w.dispose();
    for (const o of [...this.dust.map((d) => d.points), ...this.puffs, ...(this.kicks ? [this.kicks.mesh] : [])]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    this.sky.dispose();
    this.paint.dispose();
    this.layers.dispose();
    this.post.dispose();
    this.cube.dispose();
    this.mirror?.dispose();
    this.pmrem.dispose();
    this.sun.shadow.dispose();
    this.shared.uNoise.value?.dispose();
    this.shared.uBounce.value?.dispose();
    this.root.removeFromParent();
  }
}
