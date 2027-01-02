/**
 * Personaggi 3D dell'arena e delle schede (D-091, D-092, D-096, D-098, D-101): lo scheletro e le animazioni sono comuni, l'aspetto è di ognuno.
 *
 * Il file `assets/personaggi.glb` (generato da `npm run arena:assets`) contiene i due corpi base, in cui ogni punto sa
 * a che parte del corpo appartiene. Qui ogni personaggio diventa una superficie sola: il corpo colorato per parti più i
 * pezzi del costume, ciascuno attaccato a un osso. L'aspetto di quasi tutti gli eroi è una riga di `looks.ts`; quello
 * degli eroi del prototipo, degli sgherri e del boss è scritto a mano in `costume.ts`, i superboss sono in `foe-looks.ts`.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import modelUrl from './assets/personaggi.glb?url';
import { Costume, HAND_COSTUMES, type Bodies } from './costume';
import { FlightPose } from './flight';
import { FOE_LOOKS } from './foe-looks';
import type { Flight } from './kits';
import { LOOKS } from './looks';
import { dress, lookInfo } from './parts';

export type Assets = { bodies: Bodies; rig: THREE.Object3D; clips: Map<string, THREE.AnimationClip> };

export async function loadAssets(): Promise<Assets> {
  const gltf = await new GLTFLoader().loadAsync(modelUrl);
  const meshes = new Map<string, THREE.SkinnedMesh>();
  gltf.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.set(o.name, o as THREE.SkinnedMesh);
  });
  return {
    bodies: { m: meshes.get('corpo-m')!.geometry, f: meshes.get('corpo-f')!.geometry },
    rig: gltf.scene,
    clips: new Map(gltf.animations.map((c) => [c.name, c])),
  };
}

type Look = { scale: number; rim: number; idle: string; alpha?: number; bones?: Record<string, number>; cloak?: boolean; hover?: number };
const HAND_LOOKS: Record<string, Look> = {
  'voltaria-overload': { scale: 1.06, rim: 0xffb454, idle: 'Idle_Loop' },
  'golem-di-fonte': { scale: 1.45, rim: 0x2fdc86, idle: 'Idle_Loop' },
  'lama-neon': { scale: 1.08, rim: 0xff3ea5, idle: 'Sword_Idle', cloak: true },
  sgherro: { scale: 1, rim: 0x6a4cff, idle: 'Sword_Idle' },
  caposquadra: { scale: 1.32, rim: 0xffa52e, idle: 'Sword_Idle', bones: { clavicle_l: 1.1, clavicle_r: 1.1 } },
  zik: { scale: 0.98, rim: 0x7dffb0, idle: 'Idle_Loop' },
  martello: { scale: 1.2, rim: 0xff7a1a, idle: 'Sword_Idle' },
  boss: { scale: 1.65, rim: 0xff3ea5, idle: 'Sword_Idle', bones: { spine_02: 1.14, Head: 0.86, clavicle_l: 1.08, clavicle_r: 1.12 } },
};

/** Versioni dello stesso personaggio con lo stesso costume. */
const SAME: Record<string, string> = { 'voltaria-base': 'voltaria-overload', 'ingegno-armor': 'ingegno-base', 'nox-redenta': 'regina-nox', boss: 'martello' };
/** I capi dei servitori di un superboss: stessa figura, più grande e con il bordo ambra dei capisquadra. */
const CHIEF = { mark: '+', scale: 1.34, rim: 0xffa52e };
const plain = (id: string) => (id.endsWith(CHIEF.mark) ? id.slice(0, -1) : id);
const known = (id: string) => (id in HAND_COSTUMES || id in LOOKS ? id : (SAME[id] ?? plain(id)));
const lineOf = (key: string) => FOE_LOOKS[key]?.line ?? LOOKS[key];

/** Un personaggio in scena, com'era prima o quello di Cinema 3.0 (`cinema3/figure3.ts`): si comandano allo stesso modo. */
export type Person = Pick<Figure, 'id' | 'idle' | 'group' | 'play' | 'hitFlash' | 'setState' | 'setCinema' | 'reset' | 'update' | 'size' | 'dispose'>;

export function lookOf(id: string): Look {
  const key = known(id);
  if (id in HAND_LOOKS || key in HAND_LOOKS) return HAND_LOOKS[id] ?? HAND_LOOKS[key];
  if (key in FOE_LOOKS) {
    const { scale, rim, hover, idle = 'Idle_Loop' } = FOE_LOOKS[key];
    return id === key ? { scale, rim, hover, idle } : { scale: scale * CHIEF.scale, rim: CHIEF.rim, hover, idle };
  }
  if (!(key in LOOKS)) throw new Error(`Aspetto sconosciuto: ${id}`);
  const { scale, rim, alpha, blade } = lookInfo(LOOKS[key]);
  return { scale, rim, alpha, idle: blade ? 'Sword_Idle' : 'Idle_Loop' };
}

// --- Ossa in più ------------------------------------------------------------------------------------------------------

/**
 * Capelli lunghi, mantelli, code, ali e oggetti che girano intorno non esistono nelle animazioni: hanno un osso loro,
 * attaccato a quello indicato nel punto dato, e si muovono da soli secondo la corsa e il tempo.
 */
const EXTRA: Record<string, [parent: string, at: [number, number, number]]> = {
  hair: ['Head', [0, 1.78, -0.08]],
  cape: ['spine_03', [0, 1.5, -0.1]],
  tail: ['pelvis', [0, 0.95, -0.12]],
  wing_l: ['spine_03', [0.05, 1.45, -0.12]],
  wing_r: ['spine_03', [-0.05, 1.45, -0.12]],
  orbit: ['root', [0, 0, 0]],
};
type Extra = { bone: THREE.Bone; rest: THREE.Quaternion };

function addBones(old: THREE.Skeleton): { skeleton: THREE.Skeleton; extra: Record<string, Extra> } {
  const bones = [...old.bones];
  const inverses = old.boneInverses.map((m) => m.clone());
  const extra: Record<string, Extra> = {};
  for (const [name, [parent, at]] of Object.entries(EXTRA)) {
    const i = old.bones.findIndex((b) => b.name === parent);
    const place = new THREE.Matrix4().makeTranslation(...at);
    const bone = new THREE.Bone();
    bone.name = name;
    // Orientato come il mondo nella posa a T: così ruota intorno agli assi del personaggio.
    old.boneInverses[i].clone().multiply(place).decompose(bone.position, bone.quaternion, bone.scale);
    old.bones[i].add(bone);
    bones.push(bone);
    inverses.push(place.invert());
    extra[name] = { bone, rest: bone.quaternion.clone() };
  }
  return { skeleton: new THREE.Skeleton(bones, inverses), extra };
}
const SPIN = new THREE.Quaternion();
const ANGLES = new THREE.Euler();

// --- Materiali -------------------------------------------------------------------------------------------------------

/** Tre toni netti, come il colore a campiture dei ritratti. */
const TONES = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
TONES.minFilter = TONES.magFilter = THREE.NearestFilter;
TONES.needsUpdate = true;

type Uniforms = { uHit: { value: THREE.Color }; uHitAmount: { value: number }; uRim: { value: THREE.Color } };

/** `sheen`: il cielo che si riflette sui personaggi con la grafica Cinema (D-107); senza, sono a campiture come nei ritratti. */
/** Ritocchi al materiale di Cinema 2.0: luce delle lampade vicine e foschia del luogo (`cinema2/rig.ts`). */
export type BodyPatch = (shader: THREE.WebGLProgramParametersWithUniforms) => void;
function bodyMaterial(uniforms: Uniforms, sheen: THREE.Texture | null = null, patch?: BodyPatch) {
  const m = sheen
    ? new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap: sheen, envMapIntensity: 0.7 })
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TONES, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform vec3 uHit;\nuniform float uHitAmount;\nuniform vec3 uRim;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
        totalEmissiveRadiance += vColor.rgb * vGlow + uRim * smoothstep(0.35, 0.6, rim) * 0.75;`,
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHit, uHitAmount);');
    if (!sheen) return;
    // Ogni pezzo del costume ha la sua superficie: stoffa, cuoio, metallo… (`surfaces.ts`).
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSurf;\nvarying vec2 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSurf;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      // Il cielo dà solo riflessi: la luce diffusa la fanno già le lampade della scena, e i colori restano quelli.
      .replace('#include <lights_fragment_maps>', 'radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness);');
    patch?.(shader);
  };
  // Il programma si riconosce dal testo della funzione qui sopra, che è sempre lo stesso: la variante va detta.
  if (patch) m.customProgramCacheKey = () => 'cinema2';
  return m;
}

/** Contorno a inchiostro: la stessa superficie un po' gonfiata, vista da dietro. */
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x07040f, side: THREE.BackSide });
OUTLINE.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 aOut;')
    .replace('#include <begin_vertex>', 'vec3 transformed = position + aOut * 0.013;');
};

const geometries = new Map<string, THREE.BufferGeometry>();

// --- Personaggio in scena ---------------------------------------------------------------------------------------------

export class Figure {
  readonly group = new THREE.Group();
  /** Animazione da fermo. */
  readonly idle: string;
  private readonly mixer: THREE.AnimationMixer;
  private readonly mesh: THREE.SkinnedMesh;
  private readonly outline: THREE.SkinnedMesh;
  private readonly cloak?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly uniforms: Uniforms;
  private readonly rim: THREE.Color;
  private readonly alpha: number;
  private readonly extra: Record<string, Extra>;
  private readonly flight?: FlightPose;
  /** Battiti d'ali al secondo (in radianti) e quanto sono ampi, per chi vola: gli insetti le fanno vibrare. */
  private readonly beat: [rate: number, wide: number];
  private lean = 0;
  private clock = Math.random() * 9;
  private current?: THREE.AnimationAction;
  private currentKey = '';
  private flash = 0;
  private readonly flashColor = new THREE.Color(0xffffff);
  /** Colore che copre un po' chi sta sullo sfondo, e quanto. */
  private veil?: THREE.Color;
  private veiled = 0;
  /** Il riflesso del cielo, con la grafica Cinema. */
  private sheen: THREE.Texture | null = null;

  constructor(readonly id: string, private readonly assets: Assets, flies?: Flight) {
    const look = lookOf(id);
    const key = known(id);
    const rig = clone(assets.rig);
    const skins: THREE.SkinnedMesh[] = [];
    rig.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh);
    });
    const { skeleton, extra } = addBones(skins[0].skeleton);
    this.extra = extra;
    this.alpha = look.alpha ?? 1;
    this.idle = look.idle;
    for (const s of skins) s.removeFromParent();

    let geometry = geometries.get(key);
    if (!geometry) {
      const costume = new Costume(skeleton.bones.map((b) => b.name));
      if (key in HAND_COSTUMES) HAND_COSTUMES[key](costume, assets.bodies);
      else {
        dress(costume, assets.bodies, lineOf(key));
        FOE_LOOKS[key]?.more?.(costume);
      }
      geometries.set(key, (geometry = costume.geometry()));
    }
    this.rim = new THREE.Color(look.rim);
    this.uniforms = { uHit: { value: new THREE.Color(0xffffff) }, uHitAmount: { value: 0 }, uRim: { value: this.rim.clone() } };
    this.mesh = new THREE.SkinnedMesh(geometry, bodyMaterial(this.uniforms));
    this.outline = new THREE.SkinnedMesh(geometry, OUTLINE);
    for (const m of [this.mesh, this.outline]) {
      m.bind(skeleton, new THREE.Matrix4());
      // Il volume calcolato nella posa a T non segue le animazioni: meglio non scartarli mai.
      m.frustumCulled = false;
      rig.add(m);
    }
    for (const [bone, s] of Object.entries(look.bones ?? {})) skeleton.getBoneByName(bone)!.scale.setScalar(s);
    if (look.cloak) {
      this.cloak = makeCloak();
      rig.updateMatrixWorld(true);
      rig.add(this.cloak);
      skeleton.getBoneByName('spine_03')!.attach(this.cloak);
    }
    this.group.scale.setScalar(look.scale);
    this.group.add(rig);
    if (flies) this.flight = new FlightPose(flies, rig, skeleton);
    this.beat = /wings:insect/.test(lineOf(key) ?? '') ? [44, 0.3] : [7.5, 0.5];
    this.mixer = new THREE.AnimationMixer(rig);
    this.setState({});
  }

  /**
   * Animazione da mostrare. Con la stessa chiave continua quella in corso; una chiave nuova la fa ripartire.
   * `hold` ferma la posa a quell'istante (stordimento).
   */
  play(clipName: string, { rate = 1, loop = true, key = clipName, fade = 0.1, hold }: { rate?: number; loop?: boolean; key?: string; fade?: number; hold?: number } = {}) {
    if (key === this.currentKey) {
      if (this.current && hold === undefined) this.current.timeScale = rate;
      return;
    }
    const clip = this.assets.clips.get(clipName);
    if (!clip) throw new Error(`Animazione sconosciuta: ${clipName}`);
    const old = this.current;
    // Una copia se è la stessa animazione di prima, altrimenti non si potrebbe sfumare da sé stessa.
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
    this.flash = amount;
  }

  /**
   * Stati visibili: invisibilità, scudo, nemico segnato, boss infuriato. Chi è sullo sfondo ha un velo di colore e, se
   * serve disegnare meno (`plain`), niente contorno.
   */
  setState({ hidden = false, rim, veil, amount = 0, plain = false }: { hidden?: boolean; rim?: number; veil?: THREE.Color; amount?: number; plain?: boolean }) {
    this.veil = veil;
    this.veiled = amount;
    const m = this.mesh.material as THREE.MeshToonMaterial;
    const opacity = hidden ? 0.28 : this.alpha;
    if (m.opacity !== opacity) {
      m.transparent = opacity < 1;
      m.opacity = opacity;
      m.needsUpdate = true;
    }
    this.outline.visible = !this.sheen && opacity === 1 && !plain;
    // Chi combatte sullo sfondo sta più in basso del campo: la sua ombra non si vedrebbe.
    this.mesh.castShadow = !!this.sheen && opacity === 1 && !veil;
    if (rim === undefined) this.uniforms.uRim.value.copy(this.rim);
    else this.uniforms.uRim.value.set(rim).multiplyScalar(2.2);
  }

  /** Passa alla grafica Cinema, con il riflesso `sheen` e le ombre addosso se `shaded`, o torna alla Classica (`null`). */
  setCinema(sheen: THREE.Texture | null, shaded = true, patch?: BodyPatch) {
    this.mesh.receiveShadow = !!sheen && shaded;
    if (sheen === this.sheen) return;
    this.sheen = sheen;
    const old = this.mesh.material as THREE.Material;
    const next = bodyMaterial(this.uniforms, sheen, patch);
    next.opacity = old.opacity;
    next.transparent = old.transparent;
    this.mesh.material = next;
    old.dispose();
    this.outline.visible = !sheen && next.opacity === 1;
    this.mesh.castShadow = false;
  }

  /** Torna come nuova: le figure degli sgherri si riusano da un'ondata all'altra. */
  reset() {
    this.mixer.stopAllAction();
    this.current = undefined;
    this.currentKey = '';
    this.flash = 0;
    this.setState({});
  }

  /** `air`: quanto è in volo, da 0 a 1; `busy`: sta attaccando, quindi il busto segue l'animazione. */
  update(dt: number, speed = 0, air = 0, busy = false) {
    this.flight?.restore();
    this.mixer.update(dt);
    this.flight?.apply(dt, speed, air, busy, this.group.rotation.y);
    this.flash = Math.max(0, this.flash - dt * 7);
    const veiled = this.veil && this.veiled > this.flash;
    this.uniforms.uHit.value.copy(veiled ? this.veil! : this.flashColor);
    this.uniforms.uHitAmount.value = Math.max(this.flash, this.veiled);
    this.clock += dt;
    this.lean += (Math.min(1, speed / 7) - this.lean) * Math.min(1, dt * 6);
    const t = this.clock;
    const sway = Math.sin(t * (2 + this.lean * 6));
    // Chi vola è già disteso nel verso del vento: capelli, mantello e coda lo seguono invece di sollevarsi.
    const wind = this.lean * (1 - air * 0.75);
    this.turn('hair', 0.05 + wind * 0.55 + sway * 0.05, 0, 0);
    this.turn('cape', wind * 0.75 + air * 0.08 + sway * 0.05, 0, Math.sin(t * 1.7) * 0.03);
    this.turn('tail', wind * 0.45 + sway * 0.06, Math.sin(t * 2.3) * 0.22, 0);
    const [rate, wide] = this.beat;
    const flap = air > 0.5 ? Math.sin(t * rate) * wide : Math.sin(t * (3 + this.lean * 7)) * (0.12 + this.lean * 0.2);
    this.turn('wing_l', 0, 0.25 + flap, 0);
    this.turn('wing_r', 0, -0.25 - flap, 0);
    this.turn('orbit', 0, t * 0.9, 0);
    if (this.cloak) {
      const p = this.cloak.geometry.getAttribute('position');
      const t = performance.now() / 1000;
      for (let i = 0; i < p.count; i++) {
        const down = Math.floor(i / 5) / 6;
        p.setZ(i, -0.05 - down * (0.08 + speed * 0.05) - Math.sin(t * 5 + down * 5 + (i % 5)) * 0.03 * down);
      }
      p.needsUpdate = true;
    }
  }

  /** Ingombro nella posa di adesso: punto più alto, più basso e più lontano dall'asse. */
  size(): { top: number; bottom: number; reach: number } {
    this.group.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    let [top, bottom, reach] = [-Infinity, Infinity, 0];
    // Un punto su tre basta per inquadrarla.
    for (let i = 0; i < this.mesh.geometry.getAttribute('position').count; i += 3) {
      this.mesh.localToWorld(this.mesh.getVertexPosition(i, p));
      top = Math.max(top, p.y);
      bottom = Math.min(bottom, p.y);
      reach = Math.max(reach, Math.hypot(p.x - this.group.position.x, p.z - this.group.position.z));
    }
    return { top, bottom, reach };
  }

  private turn(name: string, x: number, y: number, z: number) {
    const { bone, rest } = this.extra[name];
    bone.quaternion.copy(rest).multiply(SPIN.setFromEuler(ANGLES.set(x, y, z)));
  }

  dispose() {
    this.mixer.stopAllAction();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.skeleton.dispose();
    this.cloak?.geometry.dispose();
    this.cloak?.material.dispose();
    this.group.removeFromParent();
  }
}

/** Mantello ottico: telo trasparente dietro le spalle, 5×7 punti che ondeggiano. */
function makeCloak() {
  const geometry = new THREE.PlaneGeometry(0.46, 0.98, 4, 6);
  geometry.translate(0, -0.49, 0);
  const colors: number[] = [];
  const top = new THREE.Color(0xffc4e6), bottom = new THREE.Color(0x2ee6ff), c = new THREE.Color();
  for (let i = 0; i < 35; i++) c.lerpColors(top, bottom, Math.floor(i / 5) / 6).toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const cloak = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
  cloak.position.set(0, 1.5, -0.1);
  cloak.frustumCulled = false;
  return cloak;
}

/** Libera le superfici condivise quando si esce dall'arena. */
export function disposeFigures() {
  for (const g of geometries.values()) g.dispose();
  geometries.clear();
}
