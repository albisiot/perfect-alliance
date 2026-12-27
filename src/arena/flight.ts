/**
 * Il volo nella scena 3D (D-096): posa, inclinazione e quota di chi vola. Le animazioni sono fatte per stare a terra:
 * qui le gambe prendono sempre la posa di volo, il resto del corpo solo quando non sta attaccando.
 */
import * as THREE from 'three';
import type { Flight } from './kits';

/** Giri di un osso intorno agli assi del personaggio in piedi a braccia aperte: x in avanti, y in alto, z di lato. */
type Turn = [x: number, y: number, z: number];
type Pose = Record<string, Turn>;
const both = (bone: string, [x, y, z]: Turn): Pose => ({ [`${bone}_l`]: [x, y, z], [`${bone}_r`]: [x, -y, -z] });

const LEGS = ['thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'];
const BODY = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'];

const HOVER: Pose = { thigh_l: [-0.5, 0, 0.05], calf_l: [1.05, 0, 0], foot_l: [0.6, 0, 0], thigh_r: [0.08, 0, -0.04], calf_r: [0.3, 0, 0], foot_r: [0.75, 0, 0], ...both('upperarm', [0.12, 0, -0.95]), ...both('lowerarm', [0, -0.55, 0]) };
const STRETCH: Pose = { thigh_l: [0.16, 0, 0.03], calf_l: [0.1, 0, 0], thigh_r: [0.02, 0, -0.03], calf_r: [0.55, 0, 0], ...both('foot', [0.95, 0, 0]), spine_02: [-0.12, 0, 0], neck_01: [-0.4, 0, 0], Head: [-0.45, 0, 0] };

/** Per ogni modo di volare: quota da terra, quanto si inclina da fermo e in corsa, e le due pose. */
export const STYLES: Record<Flight, { height: number; pitch: [number, number]; still: Pose; fast: Pose }> = {
  soar: { height: 1.35, pitch: [0.04, 1.15], still: HOVER, fast: { ...STRETCH, upperarm_l: [0, 0, 1.4], upperarm_r: [0.2, 0, 1.3], lowerarm_r: [0, 0.25, 0] } },
  wings: { height: 1.45, pitch: [0.12, 0.95], still: { ...HOVER, ...both('upperarm', [0.2, 0, -1.05]) }, fast: { ...STRETCH, ...both('upperarm', [0.45, 0, -1.2]), ...both('lowerarm', [0, -0.3, 0]) } },
  jet: { height: 1.35, pitch: [0.02, 1], still: { ...HOVER, ...both('thigh', [0.05, 0, 0.12]), ...both('calf', [0.2, 0, 0]), ...both('foot', [0.7, 0, 0]), ...both('upperarm', [0.25, 0, -1.05]), ...both('lowerarm', [0, -0.2, 0]) }, fast: { ...STRETCH, ...both('calf', [0.08, 0, 0]), ...both('upperarm', [0.4, 0, -1.25]) } },
  float: {
    height: 1, pitch: [0, 0.42],
    still: { ...both('thigh', [0.05, 0, 0]), ...both('calf', [0.3, 0, 0]), ...both('foot', [0.95, 0, 0]), ...both('upperarm', [-0.1, 0, -0.75]), ...both('lowerarm', [0, -0.4, 0]) },
    fast: { ...both('thigh', [0.3, 0, 0]), ...both('calf', [0.55, 0, 0]), ...both('foot', [1, 0, 0]), ...both('upperarm', [0.35, 0, -0.85]), ...both('lowerarm', [0, -0.25, 0]), neck_01: [-0.15, 0, 0], Head: [-0.2, 0, 0] },
  },
};
/** Punto intorno a cui ci si inclina: il bacino. */
const HIPS = new THREE.Vector3(0, 0.95, 0);

const quaternion = (t: Turn) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...t));
const GOAL = new THREE.Quaternion();
const TILT = new THREE.Euler();
const near = (from: number, to: number, speed: number, dt: number) => from + (to - from) * Math.min(1, dt * speed);

/** Posa di volo di una figura, da applicare dopo l'animazione. */
export class FlightPose {
  private readonly parts: { bone: THREE.Bone; still: THREE.Quaternion; fast: THREE.Quaternion; leg: boolean; own: THREE.Quaternion }[];
  private readonly style: (typeof STYLES)[Flight];
  private readonly rig: THREE.Object3D;
  /** Quanto è lanciato, quanto il busto è libero da attacchi, quanto pende di lato: da 0 a 1. */
  private lean = 0;
  private free = 1;
  private bank = 0;
  private facing = 0;

  constructor(flight: Flight, rig: THREE.Object3D, skeleton: THREE.Skeleton) {
    this.style = STYLES[flight];
    this.rig = rig;
    const turned = (i: number) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(skeleton.boneInverses[i].clone().invert()));
    this.parts = [...LEGS, ...BODY].map((name) => {
      const i = skeleton.bones.findIndex((b) => b.name === name);
      const bone = skeleton.bones[i];
      const parent = skeleton.bones.indexOf(bone.parent as THREE.Bone);
      const rest = turned(i);
      const up = parent < 0 ? new THREE.Quaternion() : turned(parent).invert();
      // Il giro è dato con gli assi del personaggio: si porta in quelli dell'osso.
      const local = (p: Pose) => up.clone().multiply(quaternion(p[name] ?? [0, 0, 0])).multiply(rest);
      return { bone, still: local(this.style.still), fast: local(this.style.fast), leg: LEGS.includes(name), own: bone.quaternion.clone() };
    });
  }

  /** Prima dell'animazione: rimette le ossa come le aveva lasciate lei. */
  restore() {
    for (const p of this.parts) p.bone.quaternion.copy(p.own);
  }

  /** `air`: 0 a terra, 1 in volo; `busy`: sta attaccando o è stato colpito; `facing`: dove guarda, per piegarsi in curva. */
  apply(dt: number, speed: number, air: number, busy: boolean, facing: number) {
    this.lean = near(this.lean, busy ? 0.12 : Math.min(1, speed / 5), 7, dt);
    this.free = near(this.free, busy ? 0 : 1, 14, dt);
    const spin = dt ? Math.atan2(Math.sin(facing - this.facing), Math.cos(facing - this.facing)) / dt : 0;
    this.facing = facing;
    this.bank = near(this.bank, Math.max(-0.6, Math.min(0.6, -spin * 0.09)) * this.lean, 6, dt);
    for (const p of this.parts) {
      p.own.copy(p.bone.quaternion);
      p.bone.quaternion.slerp(GOAL.slerpQuaternions(p.still, p.fast, this.lean), air * (p.leg ? 1 : this.free));
    }
    const [still, fast] = this.style.pitch;
    this.rig.quaternion.setFromEuler(TILT.set((still + (fast - still) * this.lean) * air, 0, this.bank * air));
    this.rig.position.copy(HIPS).applyQuaternion(this.rig.quaternion).negate().add(HIPS);
  }
}
