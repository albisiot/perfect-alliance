/**
 * Scheletro dei personaggi di Cinema 3.0 (D-110): le ossa sono quelle delle animazioni del gioco, con gli stessi nomi e
 * gli stessi giri, ma ogni giuntura sta dove la vuole il corpo del personaggio. La superficie è modellata con le braccia
 * a mezz'altezza: la differenza rispetto alla posa a T delle animazioni sta tutta nelle matrici di partenza.
 */
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const Y = new THREE.Vector3(0, 1, 0);
type Joints = Record<string, THREE.Vector3>;

/** Figlio verso cui punta ogni osso; quelli non elencati tengono l'orientamento della posa a T. */
const TOWARD: Record<string, string> = {};
for (const s of ['l', 'r']) {
  Object.assign(TOWARD, { [`upperarm_${s}`]: `lowerarm_${s}`, [`lowerarm_${s}`]: `hand_${s}`, [`hand_${s}`]: `middle_01_${s}`, [`thigh_${s}`]: `calf_${s}`, [`calf_${s}`]: `foot_${s}` });
  for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) for (const k of [1, 2]) TOWARD[`${f}_0${k}_${s}`] = `${f}_0${k + 1}_${s}`;
}

export type Rig = {
  root: THREE.Object3D;
  /** Ossa nell'ordine usato dalla superficie, con le matrici della posa di modellazione. */
  skeleton: THREE.Skeleton;
  /** Le stesse ossa con le matrici della posa a T, come le vuole il volo (`flight.ts`). */
  tpose: THREE.Skeleton;
  /** Posizione e orientamento di ogni osso nella posa di modellazione. */
  bind: Map<string, THREE.Matrix4>;
  /** Giro di ogni osso rispetto al padre nella posa a T. */
  rest: Map<string, THREE.Quaternion>;
  /** Bacino a riposo, in metri. */
  hips: number;
};

/**
 * Ossa che si torcono sul proprio asse: accanto a ognuna ce n'è una che segue solo la piega. La superficie passa dall'una
 * all'altra lungo l'arto, così gomiti, spalle e anche non si strozzano.
 */
export const TWIST = ['upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r'];
export const calm = (bone: string) => `${bone}_piega`;
const REL = new THREE.Quaternion();
const ROLL = new THREE.Quaternion();

export class Untwist {
  private readonly list: { bone: THREE.Bone; helper: THREE.Bone; rest: THREE.Quaternion; back: THREE.Quaternion }[];
  constructor(rig: Rig) {
    this.list = TWIST.map((name) => {
      const bone = rig.skeleton.bones.find((b) => b.name === name)!;
      const helper = rig.skeleton.bones.find((b) => b.name === calm(name))!;
      const rest = rig.rest.get(name)!;
      return { bone, helper, rest, back: rest.clone().invert() };
    });
  }
  /** Dopo l'animazione (e il volo): toglie la torsione alle ossa di piega. */
  update() {
    for (const { bone, helper, rest, back } of this.list) {
      REL.copy(back).multiply(bone.quaternion);
      const l = Math.hypot(REL.y, REL.w) || 1;
      ROLL.set(0, -REL.y / l, 0, REL.w / l);
      helper.quaternion.copy(rest).multiply(REL).multiply(ROLL);
    }
  }
}

/** `extra`: ossa in più (mantello, capelli…), figlie di un osso, nel punto dato della posa di modellazione. */
export function makeRig(source: THREE.Object3D, joints: Joints, names: string[], extra: { name: string; parent: string; at: THREE.Vector3; along?: THREE.Vector3 }[] = []): Rig {
  const root = clone(source);
  const skins: THREE.SkinnedMesh[] = [];
  root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh); });
  const old = skins[0].skeleton;
  for (const s of skins) s.removeFromParent();
  const bone = new Map(old.bones.map((b) => [b.name, b]));
  const restT = new Map(old.bones.map((b, i) => [b.name, old.boneInverses[i].clone().invert()]));
  const spin = (m: THREE.Matrix4) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m));

  // Giro che porta ogni osso dalla posa a T a quella di modellazione.
  const turn = new Map<string, THREE.Quaternion>();
  const order = old.bones.map((b) => b.name);
  for (const name of order) {
    const parent = bone.get(name)!.parent?.name ?? '';
    const before = turn.get(parent) ?? new THREE.Quaternion();
    const to = TOWARD[name];
    let q = before.clone();
    if (to && joints[name] && joints[to]) {
      const from = Y.clone().applyQuaternion(spin(restT.get(name)!)).applyQuaternion(before);
      q = new THREE.Quaternion().setFromUnitVectors(from, joints[to].clone().sub(joints[name]).normalize()).multiply(before);
      const side = name.slice(-1);
      if (name.startsWith('hand_')) {
        // Il palmo si orienta sulla fila delle nocche.
        const axis = Y.clone().applyQuaternion(spin(restT.get(name)!)).applyQuaternion(q).normalize();
        const knuckles = (v: (n: string) => THREE.Vector3) => v(`pinky_01_${side}`).clone().sub(v(`index_01_${side}`)).projectOnPlane(axis).normalize();
        const a = knuckles((n) => new THREE.Vector3().setFromMatrixPosition(restT.get(n)!)).applyQuaternion(q).projectOnPlane(axis).normalize();
        const b = knuckles((n) => joints[n]);
        q.premultiply(new THREE.Quaternion().setFromUnitVectors(a, b));
      }
    } else if (/^(foot|ball)_/.test(name)) {
      // I piedi girano solo intorno alla verticale: la pianta resta a terra.
      const s = name.slice(-1);
      const flat = joints[`alluce_${s}`].clone().sub(joints[`foot_${s}`]).setY(0).normalize();
      q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), flat);
    } else if (/^(thigh|clavicle)_/.test(name) || /^(pelvis|spine|neck|Head)/.test(name)) q = new THREE.Quaternion();
    turn.set(name, q);
  }
  // L'avambraccio divide con la mano la torsione del polso.
  for (const s of ['l', 'r']) {
    const arm = turn.get(`lowerarm_${s}`)!, hand = turn.get(`hand_${s}`)!;
    const axis = Y.clone().applyQuaternion(spin(restT.get(`lowerarm_${s}`)!)).applyQuaternion(arm).normalize();
    const d = hand.clone().multiply(arm.clone().invert());
    const twist = 2 * Math.atan2(new THREE.Vector3(d.x, d.y, d.z).dot(axis), d.w);
    arm.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, Math.atan2(Math.sin(twist), Math.cos(twist)) * 0.5));
  }

  const bind = new Map<string, THREE.Matrix4>();
  const one = new THREE.Vector3(1, 1, 1);
  for (const name of order) {
    const at = joints[name] ?? new THREE.Vector3().setFromMatrixPosition(restT.get(name)!);
    bind.set(name, new THREE.Matrix4().compose(at, turn.get(name)!.clone().multiply(spin(restT.get(name)!)), one));
  }
  const pelvis = bone.get('pelvis')!;
  for (const name of order) {
    const parent = bone.get(name)!.parent?.name ?? '';
    if (name === 'pelvis' || !bind.has(parent)) continue;
    bone.get(name)!.position.setFromMatrixPosition(bind.get(parent)!.clone().invert().multiply(bind.get(name)!));
  }

  // Con le gambe dritte i piedi devono toccare terra: da qui l'altezza del bacino.
  const down = (from: string, to: string) => joints[from].distanceTo(joints[to]) * -Y.clone().applyQuaternion(spin(restT.get(from)!)).y;
  const hipsY = joints.foot_l.y + down('calf_l', 'foot_l') + down('thigh_l', 'calf_l') + joints.pelvis.y - joints.thigh_l.y;
  const was = new THREE.Vector3().setFromMatrixPosition(restT.get('pelvis')!);
  const wasLeg = new THREE.Vector3().setFromMatrixPosition(restT.get('thigh_l')!).y;
  const ratio = (hipsY + joints.thigh_l.y - joints.pelvis.y) / wasLeg;
  // Le animazioni spostano il bacino in metri della vecchia figura: un nodo in più porta lo spostamento nelle misure di questa.
  const fit = new THREE.Bone();
  fit.name = 'misura';
  const rootBone = bone.get('root')!;
  const rootInv = restT.get('root')!.clone().invert();
  rootBone.add(fit);
  fit.add(pelvis);
  fit.scale.setScalar(ratio);
  fit.position.copy(new THREE.Vector3(0, hipsY, joints.pelvis.z).applyMatrix4(rootInv)).sub(was.clone().applyMatrix4(rootInv).multiplyScalar(ratio));
  pelvis.scale.setScalar(1 / ratio);

  const bones = names.map((n) => bone.get(n)!);
  const inverses = names.map((n) => bind.get(n)!.clone().invert());
  for (const e of extra) {
    const b = new THREE.Bone();
    b.name = e.name;
    // Orientato come il mondo nella posa di modellazione, salvo che non abbia una direzione sua.
    const q = e.along ? new THREE.Quaternion().setFromUnitVectors(Y, e.along.clone().normalize()) : new THREE.Quaternion();
    const place = new THREE.Matrix4().compose(e.at, q, one);
    const parent = bone.get(e.parent)!;
    bind.get(e.parent)!.clone().invert().multiply(place).decompose(b.position, b.quaternion, b.scale);
    parent.add(b);
    bone.set(e.name, b);
    bind.set(e.name, place);
    bones.push(b);
    inverses.push(place.clone().invert());
  }
  const rest = new Map(old.bones.map((b) => [b.name, b.quaternion.clone()]));
  for (const name of TWIST) {
    const b = new THREE.Bone();
    b.name = calm(name);
    const from = bone.get(name)!;
    b.position.copy(from.position);
    b.quaternion.copy(from.quaternion);
    from.parent!.add(b);
    bones.push(b);
    inverses.push(bind.get(name)!.clone().invert());
  }
  const list = [...old.bones, fit];
  return {
    root, bind, rest, hips: hipsY,
    skeleton: new THREE.Skeleton(bones, inverses),
    tpose: new THREE.Skeleton(list, list.map((b) => restT.get(b.name)?.clone().invert() ?? rootInv.clone())),
  };
}
