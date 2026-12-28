/**
 * Modellino nella scheda dell'eroe (D-098): la stessa figura dell'arena, con la sua animazione da ferma e in volo se
 * vola. Gira piano su sé stessa e si ruota con un dito o con il mouse. Si carica solo aprendo una scheda; tela e modelli
 * restano pronti per la scheda dopo, perché Safari ne concede poche.
 */
import * as THREE from 'three';
import type { HeroVariant } from '../domain/types';
import { disposeFigures, Figure, loadAssets, lookOf, type Assets } from './figures';
import { flightOf } from './kits';
import { bright, canvasTexture } from './scene-kit';

const FOV = 28;
/** Di tre quarti, come in un ritratto. */
const START = -0.5;
/** Radianti al secondo quando gira da solo, e per ogni pixel trascinato. */
const SPIN = 0.45;
const DRAG = 0.012;
/** Secondi fermo dopo che lo si è lasciato. */
const REST = 1.5;

let assets: Promise<Assets> | undefined;
let viewer: Viewer | undefined;

/** Mostra l'eroe dentro `host` finché `signal` non dice basta. Fallisce senza rete o senza grafica 3D. */
export async function showModel(host: HTMLElement, hero: HeroVariant, calm: boolean, signal: AbortSignal): Promise<void> {
  assets ??= loadAssets();
  const ready = await assets.catch((e: unknown) => {
    assets = undefined;
    throw e;
  });
  // Mentre si scaricava la scheda può essere stata chiusa.
  if (signal.aborted) return;
  const v = (viewer ??= new Viewer());
  v.show(host, hero, ready, calm);
  signal.addEventListener('abort', () => v.hide(), { once: true });
}

class Viewer {
  private readonly canvas = document.createElement('canvas');
  private readonly renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  private readonly shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }));
  private readonly observer = new ResizeObserver(() => this.frame());
  private figure?: Figure;
  private size = { top: 1.8, bottom: 0, reach: 0.5 };
  private air = 0;
  private calm = false;
  private angle = START;
  private held: { id: number; x: number } | null = null;
  private rest = 0;
  private clock = 0;
  private last = 0;
  private request = 0;

  constructor() {
    this.scene.add(new THREE.HemisphereLight(0xc3b8ff, 0x3a2350, 2.2));
    const key = new THREE.DirectionalLight(0xfff0dd, 2.3);
    key.position.set(5, 9, 8);
    const texture = canvasTexture(64, (g, n) => {
      const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      r.addColorStop(0, 'rgba(0,0,0,.8)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, n, n);
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = this.ring.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.005;
    this.scene.add(key, this.shadow, this.ring);

    this.canvas.addEventListener('pointerdown', (e) => {
      this.held = { id: e.pointerId, x: e.clientX };
      // Le dita restano già legate alla tela; il mouse no.
      if (e.pointerType === 'mouse') this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.held?.id !== e.pointerId) return;
      this.angle += (e.clientX - this.held.x) * DRAG;
      this.held.x = e.clientX;
    });
    for (const type of ['pointerup', 'pointercancel'] as const)
      this.canvas.addEventListener(type, () => {
        this.held = null;
        this.rest = REST;
      });
  }

  show(host: HTMLElement, hero: HeroVariant, ready: Assets, calm: boolean) {
    this.hide();
    const flies = flightOf(hero);
    const figure = new Figure(hero.id, ready, flies);
    this.figure = figure;
    this.air = flies ? 1 : 0;
    this.calm = calm;
    this.angle = START;
    this.rest = this.clock = this.last = 0;
    this.held = null;
    const { idle, rim } = lookOf(hero.id);
    figure.play(idle, { fade: 0 });
    figure.update(0.4, 0, this.air);
    this.size = figure.size();
    // Chi vola sta sospeso sopra il cerchio.
    const lift = flies ? 0.3 - this.size.bottom : 0;
    figure.group.position.y = lift;
    this.size.top += lift;
    this.size.bottom = 0;
    this.shadow.scale.setScalar(Math.min(0.9, this.size.reach) * (flies ? 0.7 : 1.1));
    this.ring.scale.setScalar(Math.max(0.55, Math.min(0.95, this.size.reach)));
    this.ring.material.color.set(bright(rim));
    this.scene.add(figure.group);
    host.append(this.canvas);
    this.observer.observe(host);
    this.frame();
    this.request = requestAnimationFrame(this.tick);
  }

  hide() {
    if (!this.figure) return;
    cancelAnimationFrame(this.request);
    this.observer.disconnect();
    this.canvas.remove();
    this.figure.dispose();
    this.figure = undefined;
    disposeFigures();
  }

  /** Adatta tela e inquadratura: il corpo ci sta tutto da ogni lato. */
  private frame() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement ?? this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    const { top } = this.size;
    // Con ali grandi o armi lunghe si resta più vicini: ne sfuma la punta, ma l'eroe non diventa minuscolo.
    const near = top * 0.42;
    const reach = this.size.reach > near ? near + (this.size.reach - near) * 0.45 : this.size.reach;
    const half = Math.tan((FOV / 2) * (Math.PI / 180));
    this.camera.aspect = w / h;
    const away = Math.max((top * 0.585) / half, (reach * 1.05) / (half * this.camera.aspect)) + reach * 0.5;
    this.camera.position.set(0, top * 0.5 + away * 0.13, away);
    this.camera.lookAt(0, top * 0.47, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  private readonly tick = (now: number) => {
    this.request = requestAnimationFrame(this.tick);
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    const figure = this.figure!;
    if (!this.calm) {
      this.clock += dt;
      this.rest = Math.max(0, this.rest - dt);
      if (!this.held && !this.rest) this.angle += SPIN * dt;
      figure.update(dt, 0, this.air);
    }
    // Con meno movimento sta fermo finché non lo si ruota.
    else if (figure.group.rotation.y === this.angle) return;
    figure.group.rotation.y = this.angle;
    this.renderer.render(this.scene, this.camera);
  };
}
