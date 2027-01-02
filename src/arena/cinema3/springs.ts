/**
 * Parti mobili dei personaggi di Cinema 3.0 (D-110): mantelli, capelli lunghi, code, falde, ali. Ogni catena è una fila
 * di ossa; la punta di ogni osso è un peso con una molla, che resta indietro quando il personaggio si muove. L'aria
 * frena le punte: per questo correre, saltare, cadere e girarsi si vedono senza regole a parte.
 */
import * as THREE from 'three';
import type { Link } from './build';
import type { Rig } from './skeleton';

/** Un tratto di corpo che le parti mobili non attraversano: da un osso all'altro, con il suo raggio. */
type Limb = { from: THREE.Bone; to: THREE.Bone; r: number; a: THREE.Vector3; b: THREE.Vector3 };
type Hit = { limb: Limb; tip: number; half: number };
type Node = {
  bone: THREE.Bone; rest: THREE.Quaternion; kind: string; local: THREE.Vector3; depth: number; flip: number; seed: number;
  tip: THREE.Vector3; speed: THREE.Vector3; goal: THREE.Vector3; aim: THREE.Vector3; off: THREE.Vector3; root: THREE.Object3D; home: THREE.Quaternion; near: Node[]; hits: Hit[];
};

/** Quanto si muovono: niente (lontani, telefoni deboli), senza il corpo di mezzo, tutto. */
export type Liveliness = 0 | 1 | 2;
/** Aria del luogo, in metri al secondo; la mette la scena. */
export const AIR = { x: 0.35, z: 0.2, gust: 0.5 };

/**
 * Rigidezza (quanto torna al suo posto), aria (quanto la frena e la trascina), freno interno (quanto poco rimbalza), peso,
 * vento, angolo massimo, e quanto pende dal corpo invece che dall'osso di sopra: così un mantello non si arriccia in su.
 */
type Make = { stiff: number; drag: number; damp: number; weight: number; wind: number; most: number; hang: number };
const make = (stiff: number, drag: number, damp: number, weight: number, wind: number, most: number, hang = 0): Make => ({ stiff, drag, damp, weight, wind, most, hang });
const KIND: Record<string, Make> = {
  mantello: make(62, 4, 5, 9, 1.6, 1.1, 0.5), falda: make(150, 4, 7, 6, 0.9, 0.85, 0.5), sciarpa: make(60, 4.2, 4, 7, 1.9, 1.2, 0.4), capelli: make(240, 4.5, 7, 4, 1.1, 0.8, 0.35),
  coda: make(190, 4, 5, 1.5, 0.7, 0.8), molla: make(300, 4, 6, 2, 0.6, 0.8), pendolo: make(50, 1.2, 1.2, 0, 0.5, 1.2),
  collo: make(420, 4, 12, 0.3, 0.4, 0.5), addome: make(360, 4, 9, 0.6, 0.2, 0.5), nervo: make(130, 3.6, 4, 1.2, 1.5, 1),
};
/** Quanto una punta può salire sopra l'attacco, da 0 (orizzontale) a 1 (ritta). */
const RISE: Record<string, number> = { mantello: 0.18, falda: 0.05, sciarpa: 0.3, capelli: 0.38 };
/** Parti vive, che si muovono piano anche da ferme: ampiezza e ritmo. */
const ALIVE: Record<string, [much: number, pace: number]> = { collo: [0.07, 1.3], addome: [0.04, 1.1], nervo: [0.09, 1.7], coda: [0.05, 1.2] };
/** Tratti del corpo e loro raggio, per una persona alta un metro e ottanta. */
const LIMBS: [from: string, to: string, r: number, kinds: RegExp][] = [
  ['pelvis', 'spine_03', 0.15, /mantello|sciarpa|capelli|pendolo/], ['spine_03', 'neck_01', 0.13, /mantello|sciarpa|capelli/],
  ['upperarm_l', 'upperarm_r', 0.085, /mantello|capelli|sciarpa/],
  ...(['l', 'r'] as const).flatMap((s): [string, string, number, RegExp][] => [
    [`thigh_${s}`, `calf_${s}`, 0.105, /mantello|falda|coda|sciarpa|pendolo|addome/], [`calf_${s}`, `foot_${s}`, 0.075, /mantello|falda|coda|sciarpa/],
    [`upperarm_${s}`, `lowerarm_${s}`, 0.065, /mantello|capelli/], [`lowerarm_${s}`, `hand_${s}`, 0.055, /mantello|falda|coda/],
  ]),
];

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), W = new THREE.Vector3(), F = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const Q = new THREE.Quaternion(), R = new THREE.Quaternion(), S = new THREE.Quaternion(), M = new THREE.Matrix4(), N = new THREE.Matrix4();
const E = new THREE.Euler();

/** Giro di una matrice che ha anche una scala uguale nei tre assi. */
const spin = (out: THREE.Quaternion, m: THREE.Matrix4) => out.setFromRotationMatrix(N.copy(m).scale(P.setScalar(1 / Math.hypot(m.elements[0], m.elements[1], m.elements[2]))));
/** Dal punto più vicino del tratto al punto dato. */
function fromLimb(out: THREE.Vector3, p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  return out.set(p.x - a.x - dx * t, p.y - a.y - dy * t, p.z - a.z - dz * t);
}

/** Toglie alla velocità ciò che va contro il corpo, e un poco di scivolata. */
function stop(v: THREE.Vector3, out: THREE.Vector3) {
  const into = Math.min(0, v.dot(out)) / (out.lengthSq() || 1);
  v.addScaledVector(out, -into).multiplyScalar(0.9);
}

export class Springs {
  private level: Liveliness = 2;
  private readonly nodes: Node[];
  private readonly limbs: Limb[] = [];
  /** Ossa da aggiornare prima delle molle: i padri delle catene e quelle dei tratti di corpo, dall'alto in basso. */
  private readonly lead: THREE.Object3D[] = [];
  private clock = Math.random() * 9;
  private fresh = true;
  private readonly was = new THREE.Vector3();

  constructor(rig: Rig, links: Link[], private readonly group: THREE.Object3D) {
    const at = (name: string) => new THREE.Vector3().setFromMatrixPosition(rig.bind.get(name)!);
    const size = at('Head').y / 1.643;
    const limbs = links.length ? LIMBS.filter(([from, to, , kinds]) => rig.bind.has(from) && rig.bind.has(to) && links.some((l) => kinds.test(l.kind))).map(([from, to, r, kinds]) => {
      const limb: Limb = { from: rig.skeleton.getBoneByName(from)!, to: rig.skeleton.getBoneByName(to)!, r: r * size, a: at(from), b: at(to) };
      this.limbs.push(limb);
      return { limb, kinds };
    }) : [];
    this.nodes = links.map((l): Node => {
      const bone = rig.skeleton.getBoneByName(l.name) as THREE.Bone;
      const child = links.find((c) => c.parent === l.name);
      const bind = rig.bind.get(l.name)!;
      // Senza un figlio la punta segue la direzione dell'osso.
      const local = child ? child.at.clone().applyMatrix4(bind.clone().invert()) : new THREE.Vector3(0, l.along ? 0.18 : -0.18, 0);
      let depth = 0;
      for (let p: Link | undefined = l; (p = links.find((x) => x.name === p!.parent)); ) depth++;
      // Nella posa di partenza niente spinge: il raggio non supera mai la distanza che c'è già.
      const tip = local.clone().applyMatrix4(bind), half = tip.clone().add(l.at).multiplyScalar(0.5);
      const hits = limbs.filter((x) => x.kinds.test(l.kind)).map(({ limb }): Hit => ({
        limb, tip: Math.min(limb.r, fromLimb(A, tip, limb.a, limb.b).length() * 0.94), half: Math.min(limb.r, fromLimb(A, half, limb.a, limb.b).length() * 0.94),
      }));
      return {
        bone, rest: bone.quaternion.clone(), kind: l.kind, local, depth, flip: /_r/.test(l.name) ? -1 : 1, seed: [...l.name].reduce((a, c) => a + c.charCodeAt(0), 0) * 1.7 - depth * 0.8,
        tip: new THREE.Vector3(), speed: new THREE.Vector3(), goal: new THREE.Vector3(), aim: new THREE.Vector3(), off: new THREE.Vector3(), root: bone.parent!, home: bone.quaternion.clone(), near: [], hits,
      };
    }).sort((a, b) => a.depth - b.depth);
    for (const n of this.nodes) {
      const up = this.nodes.find((x) => x.bone === n.bone.parent);
      if (up) { n.root = up.root; n.home.premultiply(up.home); }
    }
    for (const n of this.nodes) if (n.kind === 'mantello' || n.kind === 'falda') n.near = this.nodes.filter((x) => x !== n && x.kind === n.kind && x.depth === n.depth);
    const mobile = new Set<THREE.Object3D>(this.nodes.map((n) => n.bone));
    const wanted = new Set<THREE.Object3D>();
    for (const b of [...this.nodes.map((n) => n.bone.parent!), ...this.limbs.flatMap((l) => [l.from, l.to])]) for (let o: THREE.Object3D | null = b; o && o !== group; o = o.parent) if (!mobile.has(o)) wanted.add(o);
    rig.root.traverse((o) => { if (wanted.has(o)) this.lead.push(o); });
  }

  get liveliness() { return this.level; }
  set liveliness(level: Liveliness) {
    if (level === this.level) return;
    if (!level || !this.level) this.reset();
    this.level = level;
  }

  reset() {
    this.fresh = true;
    for (const n of this.nodes) n.bone.quaternion.copy(n.rest);
  }

  update(dt: number, speed: number, air: number) {
    if (!this.nodes.length || !dt) return;
    this.clock += dt;
    const t = this.clock;
    let soft = false;
    for (const n of this.nodes) {
      const { bone, rest } = n;
      if (n.kind === 'ala') {
        const beat = air > 0.5 ? Math.sin(t * 7.5 - n.depth * 0.7) * 0.5 : Math.sin(t * 2.4 - n.depth * 0.7) * 0.07 + 0.05;
        bone.quaternion.copy(rest).multiply(Q.setFromEuler(E.set(0, (0.1 + beat) * n.flip, beat * 0.25 * n.flip)));
      } else if (n.kind === 'insetto') bone.quaternion.copy(rest).multiply(Q.setFromEuler(E.set(0, Math.sin(t * (air > 0.5 ? 44 : 16)) * 0.3 * n.flip, 0)));
      else if (n.kind === 'orbita') bone.quaternion.copy(rest).multiply(Q.setFromEuler(E.set(0, t * (n.bone.name.includes('~') ? -0.6 : 0.9), 0)));
      else soft = true;
    }
    if (!soft || !this.level) return;

    const { group } = this;
    group.updateWorldMatrix(true, false);
    for (const o of this.lead) { o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent!.matrixWorld, o.matrix); }
    const size = Math.hypot(group.matrixWorld.elements[0], group.matrixWorld.elements[1], group.matrixWorld.elements[2]);
    if (this.level > 1) for (const l of this.limbs) { l.a.setFromMatrixPosition(l.from.matrixWorld); l.b.setFromMatrixPosition(l.to.matrixWorld); }
    const step = Math.min(dt, 1 / 20);
    A.setFromMatrixPosition(group.matrixWorld);
    // Chi corre sul posto (nel Character Lab) sente l'aria come se andasse avanti.
    const still = this.fresh || A.distanceTo(this.was) < speed * dt * 0.3;
    const fall = this.fresh ? 0 : Math.min(0.6, Math.max(0, (this.was.y - A.y) / dt) * 0.07);
    this.was.copy(A);
    const floor = air < 0.5 ? A.y + 0.03 * size : -Infinity;
    const gust = AIR.gust * (0.55 + 0.45 * Math.sin(t * 1.3) + 0.3 * Math.sin(t * 3.1));
    const yaw = group.rotation.y, ahead = still ? speed : 0;

    for (const n of this.nodes) {
      const kind = KIND[n.kind];
      if (!kind) continue;
      const { bone, rest } = n;
      const up = bone.parent!.matrixWorld;
      Q.copy(rest);
      const live = ALIVE[n.kind];
      if (live) { const w = t * live[1] + n.seed; Q.multiply(R.setFromEuler(E.set(Math.sin(w) * live[0], 0, Math.cos(w * 0.8) * live[0]))); }
      M.multiplyMatrices(up, N.compose(bone.position, Q, ONE));
      A.setFromMatrixPosition(M);
      const goal = n.goal.copy(n.local).applyMatrix4(M);
      const long = goal.distanceTo(A) || 0.01;
      if (kind.hang && n.root !== bone.parent) {
        C.copy(n.local).normalize().applyQuaternion(S.copy(n.home).premultiply(spin(Q, n.root.matrixWorld)));
        goal.sub(A).divideScalar(long).lerp(C, kind.hang).setLength(long).add(A);
      }
      // Ciò che pende da una mano o da una cintura cerca sempre la verticale.
      if (n.kind === 'pendolo') goal.set(A.x, A.y - long, A.z);
      if (this.fresh || n.tip.distanceTo(goal) > 1.5 * size) { n.tip.copy(goal); n.aim.copy(goal); n.speed.set(0, 0, 0); n.off.set(0, 0, 0); }
      // Molla, freno interno, peso e aria. Il passo è implicito: non scappa nemmeno a pochi fotogrammi al secondo.
      const flutter = Math.sin(t * 5.2 + n.seed) * 0.5;
      W.set((AIR.x + flutter * AIR.z) * kind.wind * gust - Math.sin(yaw) * ahead, 0, (AIR.z - flutter * AIR.x) * kind.wind * gust - Math.cos(yaw) * ahead);
      // Più l'aria corre, meno ne basta in più: la stoffa si apre e la lascia passare.
      const drag = kind.drag / (1 + W.distanceTo(n.speed) / 9);
      D.subVectors(goal, n.tip).multiplyScalar(kind.stiff).addScaledVector(W, drag).addScaledVector(B.subVectors(goal, n.aim), kind.damp / dt);
      D.y -= kind.weight * (1 - air * 0.7);
      n.aim.copy(goal);
      if (n.near.length) { B.set(0, 0, 0); for (const x of n.near) B.add(x.off); D.addScaledVector(B.multiplyScalar(1 / n.near.length).sub(n.off), kind.stiff * 0.5); }
      n.speed.addScaledVector(D, step).multiplyScalar(1 / (1 + step * (drag + kind.damp) + step * step * kind.stiff));
      P.copy(n.tip);
      n.tip.addScaledVector(n.speed, step);
      F.copy(n.tip);
      if (this.level > 1) for (const h of n.hits) {
        // Fuori dal corpo: prima la punta, poi il mezzo dell'osso.
        let d = fromLimb(C, n.tip, h.limb.a, h.limb.b), l = d.length() || 1e-4, r = h.tip * size;
        if (l < r) { n.tip.addScaledVector(d, (r - l) / l); stop(n.speed, d); }
        B.addVectors(A, n.tip).multiplyScalar(0.5);
        d = fromLimb(C, B, h.limb.a, h.limb.b); l = d.length() || 1e-4; r = h.half * size;
        if (l < r) { n.tip.addScaledVector(d, ((r - l) / l) * 1.4); stop(n.speed, d); }
      }
      F.sub(n.tip);
      if (n.tip.y < floor) n.tip.y = Math.max(n.tip.y, Math.min(floor, goal.y));
      // La lunghezza non cambia, e non si piega oltre il ragionevole.
      C.subVectors(n.tip, A).setLength(long);
      D.subVectors(goal, A).normalize();
      if (C.angleTo(D) > kind.most) { B.crossVectors(D, C).normalize(); C.copy(D).applyAxisAngle(B, kind.most).setLength(long); }
      // La stoffa non sta ritta sopra la testa, a meno di cadere.
      const top = (RISE[n.kind] ?? 1) + fall;
      if (C.y > long * top) { const flat = Math.hypot(C.x, C.z) || 1e-4, k = (long * Math.sqrt(1 - top * top)) / flat; C.set(C.x * k, long * top, C.z * k).setLength(long); }
      n.tip.copy(A).add(C);
      // Il corpo ferma la stoffa, non la lancia via: la spinta non diventa velocità.
      if (!this.fresh && F.lengthSq() < 1e-10) n.speed.subVectors(n.tip, P).divideScalar(step);
      n.off.subVectors(n.tip, goal);
      // Dal mondo al padre: di quanto deve girare l'osso.
      const parent = spin(Q, up);
      R.copy(parent).multiply(rest);
      D.copy(n.local).normalize().applyQuaternion(R);
      bone.quaternion.copy(parent.invert()).multiply(S.setFromUnitVectors(D, C.normalize())).multiply(R);
      bone.updateMatrix();
      bone.matrixWorld.multiplyMatrices(up, bone.matrix);
    }
    this.fresh = false;
  }
}
