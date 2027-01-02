/**
 * Studio del Character Lab (D-110): un personaggio su un piedistallo, da solo o accanto alla sua versione di Cinema 2.0,
 * con le luci da studio o quelle dei sei luoghi. Non tocca né il gioco né le partite.
 */
import * as THREE from 'three';
import { disposeFigures, Figure, loadAssets, lookOf, type Assets } from '../figures';
import { createShared, noiseTexture, type Mood } from '../cinema2/light';
import { Sky, type SkyLook } from '../cinema2/sky';
import type { Flight } from '../kits';
import { build, disposeModel, MOODS, type Model } from './build';
import { Figure3 } from './figure3';
import { Library } from './library';
import type { Spec } from './spec';

export const LIGHTS = { studio: 'Studio', rift: 'Rift', eclipse: 'Eclipse', volcano: 'Vulcano', bridge: 'Ponte ghiacciato', ship: 'Astronave', park: 'Luna park' } as const;
export type LightName = keyof typeof LIGHTS;
export const BACKS = { neutro: 'Neutro', scuro: 'Scuro', chiaro: 'Chiaro', luogo: 'Cielo del luogo' } as const;
export type BackName = keyof typeof BACKS;
const BACK_COLORS: Record<BackName, number> = { neutro: 0x3c4150, scuro: 0x0c0d13, chiaro: 0xdadde4, luogo: 0x3c4150 };
export const SURFACES = { finale: 'Finale', argilla: 'Solo forma', rilievo: 'Direzione dei rilievi' } as const;
export type SurfaceName = keyof typeof SURFACES;
export const VIEWS = { front: 'Di fronte', quarter: 'Tre quarti', side: 'Di lato', back: 'Di spalle', face: 'Volto', play: 'Come in gioco' } as const;
export type ViewName = keyof typeof VIEWS;
const PLACES: Record<Exclude<LightName, 'studio'>, () => Promise<{ daily: { mood: Mood; sky: SkyLook } }>> = {
  rift: () => import('../cinema2/places/rift'), eclipse: () => import('../cinema2/places/eclipse'), volcano: () => import('../cinema2/places/volcano'),
  bridge: () => import('../cinema2/places/bridge'), ship: () => import('../cinema2/places/ship'), park: () => import('../cinema2/places/park'),
};
const STUDIO: Mood = {
  sun: { from: [2.2, 3.6, 3.4], color: 0xfff0dd, power: 2.9 }, fill: { from: [-3, 3, -3.5], color: 0x9fc0ff, power: 1.8 }, sky: 0xcfdcff, ground: 0x4a3a30, ambient: 0.36,
  haze: 0, hazeSun: 0, clear: 1, floor: 0, thick: 1, exposure: 0.95, grade: { shadow: [0, 0, 0], light: [1, 1, 1], saturation: 1, contrast: 1 },
};
export type Facts = { triangles: number; vertices: number; bones: number; materials: number; calls: number; files: number; memory: number; built: number; level: number };
export type Settings = { light: LightName; back: BackName; surface: SurfaceName; wire: boolean; bones: boolean; level: 'auto' | 0 | 1 | 2 | 3; clip: string; speed: number; paused: boolean; fly: boolean; spin: boolean; compare: boolean; mood: string };
export const DEFAULTS: Settings = { light: 'studio', back: 'neutro', surface: 'finale', wire: false, bones: false, level: 'auto', clip: '', speed: 1, paused: false, fly: false, spin: false, compare: false, mood: '' };

const FOV = 24;

export class Studio {
  readonly canvas = document.createElement('canvas');
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 120);
  private readonly sun = new THREE.DirectionalLight();
  private readonly fill = new THREE.DirectionalLight();
  private readonly ambient = new THREE.HemisphereLight();
  private readonly floor: THREE.Mesh;
  private readonly clay = new THREE.MeshStandardMaterial({ color: 0xb9b2a8, roughness: 0.75, side: THREE.DoubleSide });
  private readonly normals = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  private readonly observer: ResizeObserver;
  private readonly lights = new Map<LightName, { mood: Mood; env: THREE.WebGLRenderTarget; sky?: Sky }>();
  private lib?: Library;
  private assets?: Assets;
  private model?: Model;
  now?: Figure3;
  before?: Figure;
  private helpers: THREE.SkeletonHelper[] = [];
  private settings = DEFAULTS;
  private flies?: Flight;
  private request = 0;
  private last = 0;
  private frames = 0;
  private since = 0;
  fps = 0;
  private built = 0;
  private turnNo = 0;
  private lastLight = 0;
  private base = 1.9;
  /** Giro intorno alla figura, altezza dello sguardo, distanza (1 = figura intera), quanto si guarda dall'alto. */
  eye = { yaw: -0.5, height: 0.5, away: 1, tilt: 0.06 };
  private readonly fingers = new Map<number, { x: number; y: number }>();
  onEye?: () => void;
  onLost?: () => void;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.sun.castShadow = true;
    const { shadow } = this.sun;
    shadow.mapSize.set(2048, 2048);
    Object.assign(shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 20 });
    shadow.bias = -0.0006;
    shadow.normalBias = 0.01;
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.MeshStandardMaterial({ color: 0x6a6f7c, roughness: 0.85 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.sun, this.sun.target, this.fill, this.ambient, this.floor);
    this.canvas.className = 'chlab-canvas';
    host.append(this.canvas);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.listen();
  }

  async open() {
    this.assets = await loadAssets();
    this.lib = await Library.open(this.renderer);
    await this.relight();
    this.request = requestAnimationFrame(this.tick);
  }
  get clips(): string[] { return [...(this.assets?.clips.keys() ?? [])]; }
  get morphs(): string[] { return this.lib?.body.names ?? []; }

  /** Cambia personaggio, o la sua scheda mentre la si modifica. */
  async show(spec: Spec, flies: Flight | undefined, keep = false): Promise<void> {
    const { lib, assets } = this;
    if (!lib || !assets) return;
    const turn = ++this.turnNo;
    await lib.load(spec.uses.map((u) => u.piece));
    if (turn !== this.turnNo) return;
    const time = this.now?.mixer.time ?? 0;
    const start = performance.now();
    const model = build(lib, spec, { page: 1024, moods: Object.keys(MOODS) });
    this.built = performance.now() - start;
    this.clear(!keep);
    this.model = model;
    this.flies = flies;
    this.now = new Figure3(spec.id, model, assets, lib.weave, flies);
    if (!this.before) {
      this.before = new Figure(spec.id, assets, flies);
      this.scene.add(this.before.group);
    }
    this.scene.add(this.now.group);
    this.dress();
    if (keep) this.now.update(Math.min(4, time % 7), 0, this.air);
    this.base = Math.max(1.2, model.top * spec.scale);
  }

  private clear(all = true) {
    for (const h of this.helpers) { h.removeFromParent(); h.dispose(); }
    this.helpers = [];
    this.now?.dispose();
    if (this.model) disposeModel(this.model);
    this.now = this.model = undefined;
    if (all && this.before) { this.before.dispose(); this.before = undefined; disposeFigures(); }
  }
  private get air() { return this.settings.fly && this.flies ? 1 : 0; }

  async set(settings: Settings) {
    const old = this.settings;
    this.settings = settings;
    if (old.light !== settings.light || old.back !== settings.back) await this.relight();
    if (old.compare !== settings.compare) this.resize();
    this.dress();
  }

  private dress() {
    const { now, before, settings: s } = this;
    if (!now || !before) return;
    const env = this.lights.get(s.light)?.env.texture ?? null;
    now.setCinema(env, true);
    before.setCinema(env, true);
    const clip = s.clip || now.model.spec.idle;
    now.play(clip);
    before.play(s.clip || lookOf(before.id).idle);
    now.face = s.mood ? (s.mood in MOODS ? { [s.mood]: 1 } : {}) : null;
    for (const m of [now.mesh, now.glass]) if (m) (m.material as THREE.MeshStandardMaterial).wireframe = s.wire;
    before.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && 'wireframe' in m) m.wireframe = s.wire; });
    for (const h of this.helpers) { h.removeFromParent(); h.dispose(); }
    this.helpers = s.bones ? [now, before].map((f) => { const h = new THREE.SkeletonHelper(f.group); (h.material as THREE.LineBasicMaterial).depthTest = false; h.renderOrder = 9; h.userData.of = f; this.scene.add(h); return h; }) : [];
    this.clay.wireframe = this.normals.wireframe = s.wire;
  }

  private async relight() {
    const { light, back } = this.settings;
    const turn = ++this.lastLight;
    let kit = this.lights.get(light);
    if (!kit) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      if (light === 'studio') {
        const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
        const room = new RoomEnvironment();
        kit = { mood: STUDIO, env: pmrem.fromScene(room, 0.04) };
        room.dispose();
      } else {
        const { daily } = await PLACES[light]();
        const shared = createShared();
        shared.uNoise.value = noiseTexture();
        const { sun } = daily.mood;
        shared.uSunDir.value.set(...(sun.seen ?? sun.from)).normalize();
        shared.uSunColor.value.set(sun.color);
        shared.uHaze.value.set(daily.mood.haze);
        shared.uHazeSun.value.set(daily.mood.hazeSun);
        const sky = new Sky(shared, daily.sky);
        sky.mesh.frustumCulled = false;
        const only = new THREE.Scene();
        only.add(sky.mesh);
        const was = this.renderer.toneMapping;
        this.renderer.toneMapping = THREE.NoToneMapping;
        kit = { mood: daily.mood, env: pmrem.fromScene(only, 0.02, 0.1, 100), sky };
        this.renderer.toneMapping = was;
      }
      pmrem.dispose();
      this.lights.set(light, kit);
    }
    if (turn !== this.lastLight) return;
    const { mood, sky } = kit;
    // In scena il sole dei luoghi sta alle spalle dell'eroe: qui si porta davanti, di lato, perché lo si possa guardare.
    const from = new THREE.Vector3(...mood.sun.from).normalize();
    if (light !== 'studio') from.set(Math.sign(from.x || 1) * Math.max(0.45, Math.abs(from.x)), from.y, Math.abs(from.z));
    this.sun.position.copy(from).multiplyScalar(7);
    this.sun.color.set(mood.sun.color);
    this.sun.intensity = mood.sun.power;
    this.fill.position.set(...mood.fill.from);
    if (light !== 'studio') this.fill.position.z *= -1;
    this.fill.color.set(mood.fill.color);
    this.fill.intensity = mood.fill.power;
    this.ambient.color.set(mood.sky);
    this.ambient.groundColor.set(mood.ground);
    this.ambient.intensity = mood.ambient * Math.PI;
    this.renderer.toneMappingExposure = mood.exposure;
    for (const k of this.lights.values()) k.sky?.mesh.removeFromParent();
    if (back === 'luogo' && sky) { this.scene.add(sky.mesh); this.scene.background = null; } else this.scene.background = new THREE.Color(BACK_COLORS[back]);
    const color = back === 'chiaro' ? 0xaab0bc : back === 'scuro' ? 0x2a2d38 : 0x6a6f7c;
    (this.floor.material as THREE.MeshStandardMaterial).color.set(color);
    this.dress();
  }

  view(name: ViewName) {
    const yaw = { front: 0, quarter: -0.62, side: -Math.PI / 2, back: Math.PI, face: -0.35, play: -0.4 }[name];
    this.eye = { yaw, height: name === 'face' ? this.headAt() : 0.5, away: name === 'face' ? 0.27 : name === 'play' ? 2.6 : 1, tilt: name === 'play' ? 0.75 : name === 'face' ? 0.02 : 0.06 };
    this.onEye?.();
  }
  /** Altezza del viso, in parti della figura. */
  private headAt() {
    const head = this.now?.rig.skeleton.getBoneByName('Head');
    if (!head) return 0.9;
    this.now!.group.updateMatrixWorld(true);
    return (new THREE.Vector3().setFromMatrixPosition(head.matrixWorld).y + 0.05 * this.now!.model.spec.scale) / this.base;
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
  }

  private aim(width: number, height: number, face: boolean) {
    const { eye, base, camera } = this;
    camera.aspect = width / height;
    const half = Math.tan((FOV / 2) * (Math.PI / 180));
    const need = Math.max((base * 0.58) / half, (base * 0.42) / (half * camera.aspect));
    const away = need * eye.away;
    const y = base * eye.height;
    const c = Math.cos(eye.tilt);
    // La telecamera gira intorno al personaggio, così anche le luci si vedono da ogni lato.
    camera.position.set(-Math.sin(eye.yaw) * away * c, y + Math.sin(eye.tilt) * away, Math.cos(eye.yaw) * away * c);
    camera.lookAt(0, y, 0);
    camera.far = away + 110;
    camera.updateProjectionMatrix();
    void face;
  }

  private readonly tick = (now: number) => {
    this.request = requestAnimationFrame(this.tick);
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    this.frames++;
    if (now - this.since > 1000) { this.fps = Math.round((this.frames * 1000) / (now - this.since)); this.frames = 0; this.since = now; }
    if (this.settings.spin && !this.fingers.size) { this.eye.yaw += dt * 0.5; this.onEye?.(); }
    this.draw(this.settings.paused ? 0 : dt * this.settings.speed);
  };

  private draw(dt: number) {
    const { renderer, now, before, settings: s, scene } = this;
    if (!now || !before || this.canvas.width < 2) return;
    const run = /Sprint/.test(s.clip) ? 7 : /Jog/.test(s.clip) ? 4 : 0;
    now.setLevel(s.level === 'auto' ? (this.eye.away < 0.7 ? 0 : this.eye.away < 1.8 ? 1 : 2) : s.level);
    const hover = now.model.spec.hover ?? 0;
    for (const f of [now, before]) { if (dt) f.update(dt, this.air ? 6 : run, this.air); f.group.position.y = this.air ? 0.35 : hover; }
    const dpr = renderer.getPixelRatio(), w = this.canvas.width / dpr, h = this.canvas.height / dpr;
    renderer.info.reset();
    renderer.setScissorTest(true);
    const panes: [Figure | Figure3, number, number][] = s.compare ? [[before, 0, w / 2], [now, w / 2, w / 2]] : [[now, 0, w]];
    for (const [figure, x, wide] of panes) {
      now.group.visible = figure === now;
      before.group.visible = figure === before;
      for (const help of this.helpers) help.visible = help.userData.of === figure;
      this.aim(wide, h, false);
      renderer.setViewport(x, 0, wide, h);
      renderer.setScissor(x, 0, wide, h);
      scene.overrideMaterial = s.surface === 'argilla' ? this.clay : s.surface === 'rilievo' ? this.normals : null;
      if (figure === now) this.calls = -renderer.info.render.calls;
      renderer.render(scene, this.camera);
      if (figure === now) this.calls += renderer.info.render.calls;
    }
    renderer.setScissorTest(false);
  }
  private calls = 0;

  facts(): Facts | null {
    const { model, now, lib } = this;
    if (!model || !now || !lib) return null;
    const files = new Set(['corpo', ...model.spec.uses.map((u) => u.piece)]);
    return { triangles: model.triangles[now.detail], vertices: model.vertices, bones: now.rig.skeleton.bones.length, materials: 1 + (model.glass.length ? 1 : 0), calls: this.calls, files: [...files].reduce((n, f) => n + lib.sizeOf(f), 0), memory: model.bytes, built: Math.round(this.built), level: now.detail };
  }

  async capture(): Promise<Blob | null> {
    this.draw(0);
    return new Promise((done) => this.canvas.toBlob(done, 'image/png'));
  }
  async glb(): Promise<Blob> {
    if (!this.now || !this.model) throw new Error('Nessun personaggio');
    return (await import('./esporta')).exportGlb(this.renderer, this.now, this.assets!);
  }

  private listen() {
    const { canvas } = this;
    const moved = () => this.onEye?.();
    canvas.addEventListener('pointerdown', (e) => { this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      const last = this.fingers.get(e.pointerId);
      if (!last) return;
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      if (this.fingers.size > 1) {
        const other = [...this.fingers].find(([id]) => id !== e.pointerId)![1];
        const was = Math.hypot(last.x - other.x, last.y - other.y), is = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (was > 8 && is > 8) this.eye.away = THREE.MathUtils.clamp((this.eye.away * was) / is, 0.12, 4);
      } else if (e.shiftKey || e.buttons === 2 || e.buttons === 4) this.eye.height = THREE.MathUtils.clamp(this.eye.height + (dy / canvas.clientHeight) * 1.2 * this.eye.away, -0.1, 1.3);
      else { this.eye.yaw -= dx * 0.01; this.eye.tilt = THREE.MathUtils.clamp(this.eye.tilt + dy * 0.006, -0.5, 1.45); }
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved();
    });
    for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, (e) => void this.fingers.delete(e.pointerId));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.eye.away = THREE.MathUtils.clamp(this.eye.away * Math.exp(e.deltaY * 0.0011), 0.12, 4); moved(); }, { passive: false });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onLost?.(); });
  }

  dispose() {
    cancelAnimationFrame(this.request);
    this.observer.disconnect();
    this.clear();
    for (const { env, sky } of this.lights.values()) { env.dispose(); sky?.mesh.geometry.dispose(); sky?.mesh.material.dispose(); }
    this.lib?.dispose();
    this.clay.dispose();
    this.normals.dispose();
    this.floor.geometry.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
