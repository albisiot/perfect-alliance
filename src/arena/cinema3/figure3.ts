/**
 * Personaggio in scena con Cinema 3.0 (D-110). Da fuori si usa come `Figure` (`figures.ts`): stesse animazioni, stesse
 * misure di gioco; dentro ha corpo, viso, costume e materiali propri, e le parti mobili si muovono da sole.
 */
import * as THREE from 'three';
import type { Assets, BodyPatch } from '../figures';
import { FlightPose } from '../flight';
import type { Flight } from '../kits';
import type { Model } from './build';
import { bodyMaterial3, type BodyUniforms } from './material';
import { Springs, type Liveliness } from './springs';
import { makeRig, Untwist, type Rig } from './skeleton';

export class Figure3 {
  readonly group = new THREE.Group();
  readonly mesh: THREE.SkinnedMesh;
  readonly glass?: THREE.SkinnedMesh;
  /** Solo profondità, per chi è trasparente: del corpo si vede la superficie davanti e non i denti dietro al viso. */
  private readonly depths: { mesh: THREE.SkinnedMesh; of: (level: number) => THREE.BufferGeometry }[] = [];
  /** Copie trasparenti di fianco, per chi si sdoppia: stesso scheletro, pochi triangoli. */
  private readonly echoes: THREE.SkinnedMesh[] = [];
  readonly mixer: THREE.AnimationMixer;
  readonly rig: Rig;
  private readonly untwist: Untwist;
  private readonly springs: Springs;
  private readonly flight?: FlightPose;
  private readonly uniforms: BodyUniforms;
  private readonly rim: THREE.Color;
  private current?: THREE.AnimationAction;
  private currentKey = '';
  private flash = 0;
  private readonly flashColor = new THREE.Color(0xffffff);
  private veil?: THREE.Color;
  private veiled = 0;
  private sheen: THREE.Texture | null = null;
  private patch?: BodyPatch;
  private level = 1;
  private clock = Math.random() * 9;
  private blink = 1 + Math.random() * 4;
  private hurt = 0;
  /** Espressione tenuta ferma (Character Lab); senza, le palpebre battono da sole. */
  face: Record<string, number> | null = null;

  constructor(readonly id: string, readonly model: Model, private readonly assets: Assets, weave: THREE.DataArrayTexture, flies?: Flight) {
    const { spec } = model;
    this.rig = makeRig(assets.rig, model.joints, model.names.slice(0, model.names.length - model.links.length - 6), model.links);
    this.untwist = new Untwist(this.rig);
    this.springs = new Springs(this.rig, model.links, this.group);
    this.rim = new THREE.Color(spec.rim);
    this.uniforms = { uHit: { value: new THREE.Color(0xffffff) }, uHitAmount: { value: 0 }, uRim: { value: this.rim.clone() }, uPower: { value: 1 } };
    this.maps = { body: model.maps, weave };
    this.mesh = new THREE.SkinnedMesh(model.lods[1], bodyMaterial3(this.uniforms, this.maps, null));
    const parts = [this.mesh];
    if (model.glass.length) { this.glass = new THREE.SkinnedMesh(model.glass[1], bodyMaterial3(this.uniforms, this.maps, null, undefined, true)); this.glass.renderOrder = 1; parts.push(this.glass); }
    if (spec.alpha < 1) for (const of of [(l: number) => model.lods[l], ...(model.glass.length ? [(l: number) => model.glass[l]] : [])]) {
      const mesh = new THREE.SkinnedMesh(of(1), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }));
      this.depths.push({ mesh, of });
      parts.push(mesh);
    }
    if (spec.echo) for (const side of spec.echo.two ? [1, -1] : [1]) {
      const copy = new THREE.SkinnedMesh(model.lods[3], echoMaterial(spec.echo.color, side));
      copy.renderOrder = 2;
      this.echoes.push(copy);
      parts.push(copy);
    }
    for (const m of parts) {
      m.bind(this.rig.skeleton, new THREE.Matrix4());
      // Un volume largo, che contiene il personaggio anche disteso in volo o a terra: fuori dall'inquadratura non si disegna.
      m.boundingSphere = new THREE.Sphere(model.lods[1].boundingSphere!.center, model.lods[1].boundingSphere!.radius * 1.35);
      this.rig.root.add(m);
    }
    for (const [bone, s] of Object.entries(spec.bones ?? {})) this.rig.skeleton.getBoneByName(bone)?.scale.setScalar(s);
    this.group.scale.setScalar(spec.scale);
    this.group.add(this.rig.root);
    if (flies) this.flight = new FlightPose(flies, this.rig.root, this.rig.tpose);
    this.mixer = new THREE.AnimationMixer(this.rig.root);
    this.setState({});
  }
  private readonly maps: { body: Model['maps']; weave: THREE.DataArrayTexture };

  /** Livello di dettaglio, da 0 (primi piani) a 3 (lontano). */
  setLevel(level: number) {
    if (level === this.level) return;
    this.level = level;
    this.mesh.geometry = this.model.lods[level];
    if (this.glass) this.glass.geometry = this.model.glass[level];
    this.mesh.updateMorphTargets();
    for (const d of this.depths) { d.mesh.geometry = d.of(level); d.mesh.updateMorphTargets(); }
    this.calm();
  }
  get detail() { return this.level; }
  /** Animazione da fermo: chi ha un'arma in mano la tiene. */
  get idle() { return this.model.spec.idle; }
  /** Quanto si muovono mantelli, capelli e code: lo decide la scena, secondo la potenza del dispositivo. */
  set liveliness(value: Liveliness) { this.wanted = value; this.calm(); }
  private wanted: Liveliness = 2;
  private calm() { this.springs.liveliness = this.level > 2 ? 0 : this.level > 1 ? Math.min(1, this.wanted) as Liveliness : this.wanted; }

  play(clipName: string, { rate = 1, loop = true, key = clipName, fade = 0.1, hold }: { rate?: number; loop?: boolean; key?: string; fade?: number; hold?: number } = {}) {
    if (key === this.currentKey) {
      if (this.current && hold === undefined) this.current.timeScale = rate;
      return;
    }
    const clip = this.assets.clips.get(clipName);
    if (!clip) throw new Error(`Animazione sconosciuta: ${clipName}`);
    const old = this.current;
    const next = this.mixer.clipAction(old?.getClip() === clip ? clip.clone() : clip);
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = true;
    next.timeScale = hold === undefined ? rate : 0;
    if (hold !== undefined) next.time = hold;
    next.play();
    if (old) old.crossFadeTo(next, fade, false);
    this.current = next;
    this.currentKey = key;
  }

  hitFlash(color = 0xffffff, amount = 0.85) {
    this.flashColor.set(color);
    this.flash = amount * 0.8;
    this.hurt = 0.5;
  }

  setState({ hidden = false, rim, veil, amount = 0 }: { hidden?: boolean; rim?: number; veil?: THREE.Color; amount?: number; plain?: boolean }) {
    this.veil = veil;
    this.veiled = amount;
    const m = this.mesh.material as THREE.MeshStandardMaterial;
    const opacity = hidden ? 0.28 : this.model.spec.alpha;
    if (m.opacity !== opacity) {
      m.transparent = opacity < 1;
      m.opacity = opacity;
      m.needsUpdate = true;
    }
    for (const m of [this.glass, ...this.depths.map((d) => d.mesh), ...this.echoes]) if (m) m.visible = !hidden;
    this.mesh.castShadow = !!this.sheen && opacity === 1 && !veil;
    if (rim === undefined) this.uniforms.uRim.value.copy(this.rim);
    else this.uniforms.uRim.value.set(rim).multiplyScalar(2.6);
  }

  setCinema(sheen: THREE.Texture | null, shaded = true, patch?: BodyPatch) {
    this.mesh.receiveShadow = !!sheen && shaded;
    if (sheen === this.sheen && patch === this.patch) return;
    this.sheen = sheen;
    this.patch = patch;
    for (const m of [this.mesh, this.glass]) {
      if (!m) continue;
      const old = m.material as THREE.Material;
      const next = bodyMaterial3(this.uniforms, this.maps, sheen, patch, m === this.glass);
      if (m !== this.glass) { next.opacity = old.opacity; next.transparent = old.transparent; }
      m.material = next;
      old.dispose();
    }
    this.setState({});
  }

  reset() {
    this.mixer.stopAllAction();
    this.current = undefined;
    this.currentKey = '';
    this.flash = 0;
    this.springs.reset();
    this.setState({});
  }

  update(dt: number, speed = 0, air = 0, busy = false) {
    this.flight?.restore();
    // Chi non ha ancora un movimento sta arrivando dall'alto: mai la posa a braccia aperte in cui è costruito.
    if (!this.current) this.play('NinjaJump_Land', { hold: 0.02, key: 'in-arrivo' });
    this.mixer.update(dt);
    this.flight?.apply(dt, speed, air, busy, this.group.rotation.y);
    this.untwist.update();
    this.flash = Math.max(0, this.flash - dt * 7);
    this.hurt = Math.max(0, this.hurt - dt);
    const veiled = this.veil && this.veiled > this.flash;
    this.uniforms.uHit.value.copy(veiled ? this.veil! : this.flashColor);
    this.uniforms.uHitAmount.value = Math.max(this.flash, this.veiled);
    this.clock += dt;
    this.uniforms.uPower.value = 1 + 0.12 * Math.sin(this.clock * 2.1);
    this.springs.update(dt, speed, air);
    this.expression(dt);
  }

  private expression(dt: number) {
    const w = this.mesh.morphTargetInfluences;
    if (!w?.length || this.level > 1) return;
    this.blink -= dt;
    if (this.blink < -0.16) this.blink = 1.6 + Math.random() * 4;
    const shut = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / 0.16) * Math.PI) : 0;
    this.model.moods.forEach((name, i) => {
      w[i] = this.face ? (this.face[name] ?? 0) : name === 'occhiChiusi' ? Math.max(shut, this.hurt > 0.1 ? 0.25 : 0) : name === 'dolore' ? Math.min(1, this.hurt * 3) : 0;
    });
    for (const d of this.depths) if (d.mesh.morphTargetInfluences?.length === w.length) d.mesh.morphTargetInfluences = w;
  }

  size(): { top: number; bottom: number; reach: number } {
    this.group.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    let [top, bottom, reach] = [-Infinity, Infinity, 0];
    const idx = this.model.lods[2].index!;
    for (let i = 0; i < idx.count; i += 6) {
      this.mesh.localToWorld(this.mesh.getVertexPosition(idx.getX(i), p));
      top = Math.max(top, p.y);
      bottom = Math.min(bottom, p.y);
      reach = Math.max(reach, Math.hypot(p.x - this.group.position.x, p.z - this.group.position.z));
    }
    return { top, bottom, reach };
  }

  dispose() {
    this.mixer.stopAllAction();
    for (const m of [this.mesh, this.glass, ...this.depths.map((d) => d.mesh), ...this.echoes]) (m?.material as THREE.Material | undefined)?.dispose();
    this.rig.skeleton.dispose();
    this.group.removeFromParent();
  }
}

/** Una copia spostata di lato e un poco indietro, che si accende sui bordi. */
function echoMaterial(color: number, side: number): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uAside = { value: new THREE.Vector3(side * 0.34, 0, -0.24) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uAside;\nvarying float vEdge;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
  transformed += uAside;
  vec3 echoN = normalize(normalMatrix * mat3(bindMatrixInverse) * mat3(boneMatX * skinWeight.x + boneMatY * skinWeight.y + boneMatZ * skinWeight.z + boneMatW * skinWeight.w) * mat3(bindMatrix) * normal);
  vEdge = 1. - abs(dot(echoN, normalize(-(modelViewMatrix * vec4(transformed, 1.)).xyz)));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vEdge;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= .25 + vEdge * vEdge * 1.6;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'eco3';
  return m;
}
