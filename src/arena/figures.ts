/**
 * Personaggi 3D dell'arena (D-091, D-092): lo scheletro e le animazioni sono comuni, l'aspetto è di ognuno.
 *
 * Il file `assets/personaggi.glb` (generato da `npm run arena:assets`) contiene i due corpi base, in cui ogni punto sa
 * a che parte del corpo appartiene. Qui ogni personaggio diventa una superficie sola: il corpo colorato per parti più i
 * pezzi del costume, ciascuno attaccato a un osso. L'aspetto di quasi tutti gli eroi è una riga di `looks.ts`; quello
 * degli eroi del prototipo, degli sgherri e del boss è scritto a mano in `costume.ts`.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import modelUrl from './assets/personaggi.glb?url';
import { Costume, HAND_COSTUMES, type Bodies } from './costume';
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

type Look = { scale: number; rim: number; idle: string; alpha?: number; bones?: Record<string, number>; cloak?: boolean };
const HAND_LOOKS: Record<string, Look> = {
  'voltaria-overload': { scale: 1.06, rim: 0xffb454, idle: 'Idle_Loop' },
  'golem-di-fonte': { scale: 1.45, rim: 0x2fdc86, idle: 'Idle_Loop' },
  'lama-neon': { scale: 1.08, rim: 0xff3ea5, idle: 'Sword_Idle', cloak: true },
  sgherro: { scale: 1, rim: 0x6a4cff, idle: 'Sword_Idle' },
  martello: { scale: 1.2, rim: 0xff7a1a, idle: 'Sword_Idle' },
  boss: { scale: 1.65, rim: 0xff3ea5, idle: 'Sword_Idle', bones: { spine_02: 1.14, Head: 0.86, clavicle_l: 1.08, clavicle_r: 1.12 } },
};

/** Versioni dello stesso personaggio con lo stesso costume. */
const SAME: Record<string, string> = { 'voltaria-base': 'voltaria-overload', 'ingegno-armor': 'ingegno-base', 'nox-redenta': 'regina-nox', boss: 'martello' };
const known = (id: string) => (id in HAND_COSTUMES || id in LOOKS ? id : (SAME[id] ?? id));

export function lookOf(id: string): Look {
  const key = known(id);
  if (id in HAND_LOOKS || key in HAND_LOOKS) return HAND_LOOKS[id] ?? HAND_LOOKS[key];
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

type Uniforms = { uFlash: { value: THREE.Color }; uFlashAmount: { value: number }; uRim: { value: THREE.Color } };

function bodyMaterial(uniforms: Uniforms): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TONES, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform vec3 uFlash;\nuniform float uFlashAmount;\nuniform vec3 uRim;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
        totalEmissiveRadiance += vColor.rgb * vGlow + uRim * smoothstep(0.35, 0.6, rim) * 0.75;`,
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uFlash, uFlashAmount);');
  };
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
  private readonly mixer: THREE.AnimationMixer;
  private readonly mesh: THREE.SkinnedMesh;
  private readonly outline: THREE.SkinnedMesh;
  private readonly cloak?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly uniforms: Uniforms;
  private readonly rim: THREE.Color;
  private readonly alpha: number;
  private readonly extra: Record<string, Extra>;
  private lean = 0;
  private clock = Math.random() * 9;
  private current?: THREE.AnimationAction;
  private currentKey = '';
  private flash = 0;

  constructor(readonly id: string, private readonly assets: Assets) {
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
    for (const s of skins) s.removeFromParent();

    let geometry = geometries.get(key);
    if (!geometry) {
      const costume = new Costume(skeleton.bones.map((b) => b.name));
      if (key in HAND_COSTUMES) HAND_COSTUMES[key](costume, assets.bodies);
      else dress(costume, assets.bodies, LOOKS[key]);
      geometries.set(key, (geometry = costume.geometry()));
    }
    this.rim = new THREE.Color(look.rim);
    this.uniforms = { uFlash: { value: new THREE.Color(0xffffff) }, uFlashAmount: { value: 0 }, uRim: { value: this.rim.clone() } };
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
    this.uniforms.uFlash.value.set(color);
    this.flash = amount;
  }

  /** Stati visibili: invisibilità, scudo, nemico segnato, boss infuriato. */
  setState({ hidden = false, rim }: { hidden?: boolean; rim?: number }) {
    const m = this.mesh.material as THREE.MeshToonMaterial;
    const opacity = hidden ? 0.28 : this.alpha;
    if (m.opacity !== opacity) {
      m.transparent = opacity < 1;
      m.opacity = opacity;
      m.needsUpdate = true;
      this.outline.visible = opacity === 1;
    }
    if (rim === undefined) this.uniforms.uRim.value.copy(this.rim);
    else this.uniforms.uRim.value.set(rim).multiplyScalar(2.2);
  }

  /** Torna come nuova: le figure degli sgherri si riusano da un'ondata all'altra. */
  reset() {
    this.mixer.stopAllAction();
    this.current = undefined;
    this.currentKey = '';
    this.flash = 0;
    this.setState({});
  }

  update(dt: number, speed = 0) {
    this.mixer.update(dt);
    this.flash = Math.max(0, this.flash - dt * 7);
    this.uniforms.uFlashAmount.value = this.flash;
    this.clock += dt;
    this.lean += (Math.min(1, speed / 7) - this.lean) * Math.min(1, dt * 6);
    const t = this.clock;
    const sway = Math.sin(t * (2 + this.lean * 6));
    this.turn('hair', 0.05 + this.lean * 0.55 + sway * 0.05, 0, 0);
    this.turn('cape', this.lean * 0.75 + sway * 0.05, 0, Math.sin(t * 1.7) * 0.03);
    this.turn('tail', this.lean * 0.45 + sway * 0.06, Math.sin(t * 2.3) * 0.22, 0);
    const flap = Math.sin(t * (3 + this.lean * 7)) * (0.12 + this.lean * 0.2);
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
