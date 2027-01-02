import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Springs } from '../src/arena/cinema3/springs';
import type { Rig } from '../src/arena/cinema3/skeleton';
import type { Link } from '../src/arena/cinema3/build';

/** Scheletro ridotto: busto, testa e una fila di tre ossa di mantello dietro la schiena. */
function puppet(kind = 'mantello') {
  const at: Record<string, [number, number, number]> = { pelvis: [0, 0.96, 0], spine_03: [0, 1.19, 0], neck_01: [0, 1.53, 0], Head: [0, 1.643, 0] };
  const links: Link[] = [0, 1, 2].map((i) => ({ name: `m_c${i + 1}`, parent: i ? `m_c${i}` : 'spine_03', at: new THREE.Vector3(0, 1.4 - i * 0.3, -0.17), kind }));
  const bones = new Map<string, THREE.Bone>();
  const bind = new Map<string, THREE.Matrix4>();
  const root = new THREE.Group();
  const add = (name: string, p: THREE.Vector3, parent?: string) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.copy(p).sub(parent ? new THREE.Vector3().setFromMatrixPosition(bind.get(parent)!) : new THREE.Vector3());
    (parent ? bones.get(parent)! : root).add(b);
    bones.set(name, b);
    bind.set(name, new THREE.Matrix4().setPosition(p));
  };
  const order = ['pelvis', 'spine_03', 'neck_01', 'Head'];
  order.forEach((n, i) => add(n, new THREE.Vector3(...at[n]), order[i - 1]));
  for (const l of links) add(l.name, l.at, l.parent);
  const group = new THREE.Group();
  group.add(root);
  const skeleton = new THREE.Skeleton([...bones.values()]);
  const springs = new Springs({ root, skeleton, bind } as unknown as Rig, links, group);
  const where = (n: string) => bones.get(n)!.getWorldPosition(new THREE.Vector3());
  return { springs, group, bones, where };
}

describe('Parti mobili di Cinema 3.0', () => {
  it('ferme restano al loro posto e non cambiano lunghezza', () => {
    const { springs, where } = puppet();
    for (let i = 0; i < 240; i++) springs.update(1 / 60, 0, 0);
    expect(where('m_c3').distanceTo(new THREE.Vector3(0, 0.8, -0.17))).toBeLessThan(0.15);
    expect(where('m_c3').distanceTo(where('m_c2'))).toBeCloseTo(0.3, 3);
  });

  it('restano indietro quando si corre e tornano quando ci si ferma', () => {
    const { springs, group, where } = puppet();
    const back = () => where('m_c3').z - group.position.z;
    for (let i = 0; i < 90; i++) { group.position.z += 8 / 60; springs.update(1 / 60, 8, 0); }
    expect(back()).toBeLessThan(-0.35);
    for (let i = 0; i < 240; i++) springs.update(1 / 60, 0, 0);
    expect(Math.abs(back() + 0.17)).toBeLessThan(0.15);
  });

  it('reggono scatti, giri e pochi fotogrammi al secondo senza entrare nel corpo', () => {
    const { springs, group, where } = puppet();
    let yaw = 0;
    for (let i = 0; i < 400; i++) {
      const dt = i % 7 ? 1 / 12 : 1 / 60;
      yaw += Math.sin(i) * 2;
      group.rotation.y = yaw;
      group.position.x += Math.sin(i * 0.7) * 14 * dt;
      group.position.y = Math.max(0, Math.sin(i * 0.3));
      springs.update(dt, 14, i % 50 > 25 ? 1 : 0);
      const tip = where('m_c2'), from = where('pelvis'), to = where('spine_03');
      expect(Number.isFinite(tip.x + tip.y + tip.z)).toBe(true);
      expect(new THREE.Line3(from, to).closestPointToPoint(tip, true, new THREE.Vector3()).distanceTo(tip)).toBeGreaterThan(0.05);
      expect(tip.distanceTo(where('m_c1'))).toBeCloseTo(0.3, 3);
    }
  });

  it('spente tornano alla posa di partenza e non costano nulla', () => {
    const { springs, group, bones } = puppet();
    for (let i = 0; i < 30; i++) { group.position.z += 0.2; springs.update(1 / 60, 8, 0); }
    expect(bones.get('m_c1')!.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.05);
    springs.liveliness = 0;
    springs.update(1 / 60, 8, 0);
    for (const n of ['m_c1', 'm_c2', 'm_c3']) expect(bones.get(n)!.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0, 5);
  });
});
