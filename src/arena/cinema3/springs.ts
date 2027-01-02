/**
 * Parti mobili dei personaggi di Cinema 3.0 (D-110): mantelli, capelli lunghi, code, falde, ali. Ogni catena è una fila
 * di ossa; la punta di ogni osso è un peso con una molla, che resta indietro quando il personaggio si muove.
 */
import * as THREE from 'three';
import type { Link } from './build';
import type { Rig } from './skeleton';

type Node = { bone: THREE.Bone; rest: THREE.Quaternion; kind: string; length: number; tip: THREE.Vector3; before: THREE.Vector3; local: THREE.Vector3; depth: number; flip: number; seed: number };
const UP = new THREE.Vector3(0, 1, 0);
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
const Q = new THREE.Quaternion(), R = new THREE.Quaternion(), M = new THREE.Matrix4();
const E = new THREE.Euler();
/** Rigidezza (quanto torna al suo posto), freno, peso verso il basso, quanto lo muove il vento. */
const KIND: Record<string, [stiff: number, drag: number, weight: number, wind: number]> = {
  mantello: [26, 3.2, 5.5, 1], capelli: [60, 5, 2.5, 0.6], coda: [48, 4, 1.5, 0.5], falda: [40, 4.5, 4, 0.5], sciarpa: [18, 2.6, 4, 1.3], molla: [55, 5, 2, 0.5],
  collo: [70, 6, 0.3, 0.4], addome: [60, 6, 0.6, 0.2], nervo: [26, 3, 1.2, 1.1],
};
/** Parti vive, che si muovono piano anche da ferme: ampiezza e ritmo. */
const ALIVE: Record<string, [much: number, pace: number]> = { collo: [0.07, 1.3], addome: [0.04, 1.1], nervo: [0.09, 1.7] };

export class Springs {
  active = true;
  private readonly nodes: Node[];
  private clock = Math.random() * 9;
  private fresh = true;

  constructor(rig: Rig, links: Link[], private readonly group: THREE.Object3D) {
    this.nodes = links.map((l) => {
      const bone = rig.skeleton.getBoneByName(l.name) as THREE.Bone;
      const child = links.find((c) => c.parent === l.name);
      const inv = rig.bind.get(l.name)!.clone().invert();
      // Senza un figlio la punta segue la direzione dell'osso.
      const local = child ? child.at.clone().applyMatrix4(inv) : l.along ? new THREE.Vector3(0, 0.18, 0) : new THREE.Vector3(0, -0.18, 0);
      let depth = 0;
      for (let p: Link | undefined = l; (p = links.find((x) => x.name === p!.parent)); ) depth++;
      return { bone, rest: bone.quaternion.clone(), kind: l.kind, length: local.length(), tip: new THREE.Vector3(), before: new THREE.Vector3(), local, depth, flip: /_r/.test(l.name) ? -1 : 1, seed: [...l.name].reduce((a, c) => a + c.charCodeAt(0), 0) * 1.7 - depth * 0.9 };
    }).sort((a, b) => a.depth - b.depth);
  }

  reset() {
    this.fresh = true;
    for (const n of this.nodes) n.bone.quaternion.copy(n.rest);
  }

  update(dt: number, speed: number, air: number) {
    if (!this.nodes.length || !dt) return;
    this.clock += dt;
    const t = this.clock;
    const step = Math.min(dt, 1 / 24);
    this.group.updateWorldMatrix(true, false);
    for (const n of this.nodes) {
      const { bone, rest } = n;
      if (n.kind === 'ala') {
        const beat = air > 0.5 ? Math.sin(t * 7.5) * 0.5 : Math.sin(t * 2.4) * 0.07 + 0.05;
        bone.quaternion.copy(rest).multiply(Q.setFromEuler(E.set(0, (0.1 + beat) * n.flip, beat * 0.25 * n.flip)));
        continue;
      }
      if (n.kind === 'insetto') { bone.quaternion.copy(rest).multiply(Q.setFromEuler(E.set(0, Math.sin(t * (air > 0.5 ? 44 : 16)) * 0.3 * n.flip, 0))); continue; }
      if (n.kind === 'orbita') { bone.quaternion.copy(rest).multiply(Q.setFromEuler(E.set(0, t * 0.9, 0))); continue; }
      const parent = bone.parent!;
      bone.quaternion.copy(rest);
      const live = ALIVE[n.kind];
      if (live) { const [much, pace] = live, w = t * pace + n.seed; bone.quaternion.multiply(Q.setFromEuler(E.set(Math.sin(w) * much, 0, Math.cos(w * 0.8) * much))); }
      if (!this.active && !this.fresh) continue;
      parent.updateWorldMatrix(true, false);
      M.multiplyMatrices(parent.matrixWorld, D.set(1, 1, 1) && new THREE.Matrix4().compose(bone.position, bone.quaternion, D));
      A.setFromMatrixPosition(M);
      const goal = B.copy(n.local).applyMatrix4(M);
      const long = goal.distanceTo(A) || 0.01;
      if (this.fresh || n.tip.distanceTo(goal) > 1.5) { n.tip.copy(goal); n.before.copy(goal); continue; }
      const [stiff, drag, weight, wind] = KIND[n.kind] ?? KIND.molla;
      // Velocità dedotta dal passo precedente, poi molla, peso e vento.
      C.subVectors(n.tip, n.before).multiplyScalar(Math.max(0, 1 - drag * step));
      n.before.copy(n.tip);
      n.tip.add(C).addScaledVector(D.subVectors(goal, n.tip), Math.min(1, stiff * step * step * 6));
      n.tip.y -= weight * step * step * (1 - air * 0.7);
      const gust = wind * step * step * (1.2 + Math.sin(t * 1.3) + speed * 0.5);
      const yaw = this.group.rotation.y;
      n.tip.x += (Math.sin(t * 2.3 + n.depth) * 0.9 - Math.sin(yaw) * speed * 0.55) * gust;
      n.tip.z += (Math.cos(t * 1.9 + n.depth) * 0.6 - Math.cos(yaw) * speed * 0.55) * gust;
      // La lunghezza non cambia, e non si piega oltre il ragionevole.
      C.subVectors(n.tip, A).setLength(long);
      const most = n.kind === 'mantello' ? 1.25 : 0.95;
      D.subVectors(goal, A).normalize();
      const angle = C.angleTo(D);
      if (angle > most) { B.crossVectors(D, C).normalize(); C.copy(D).applyAxisAngle(B, most).setLength(long); }
      n.tip.copy(A).add(C);
      // Dal mondo al padre: di quanto deve girare l'osso.
      parent.getWorldQuaternion(R).multiply(rest);
      const from = D.copy(n.local).normalize().applyQuaternion(R);
      Q.setFromUnitVectors(from, C.normalize());
      R.premultiply(Q);
      bone.quaternion.copy(parent.getWorldQuaternion(Q).invert().multiply(R));
    }
    this.fresh = false;
    void UP;
  }
}
