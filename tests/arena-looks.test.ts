/** Aspetto 3D degli eroi (D-092): ognuno ne ha uno, scritto bene, e chi non è umano ha un corpo non umano. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Costume, HAND_COSTUMES } from '../src/arena/costume.ts';
import { LOOKS } from '../src/arena/looks.ts';
import { dress, lookError } from '../src/arena/parts.ts';
import { realData } from './helpers.ts';

const BONES = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'hair', 'cape', 'tail', 'wing_l', 'wing_r', 'orbit',
  ...['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot'].flatMap((b) => [`${b}_l`, `${b}_r`])];
const SHARED = ['voltaria-base', 'ingegno-armor', 'nox-redenta'];

/** Corpo finto con un solo triangolo per parte: basta a far girare il costume senza caricare il modello. */
function fakeBody() {
  const g = new THREE.BufferGeometry();
  const n = 30;
  const fill = (size: number, v = 0) => new Float32Array(n * size).fill(v);
  g.setAttribute('position', new THREE.BufferAttribute(fill(3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(fill(3, 1), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(fill(4, 0.25), 4));
  g.setAttribute('_part', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => Math.floor(i / 3)), 1));
  g.setIndex([...Array(n).keys()]);
  return g;
}

describe('aspetto 3D degli eroi', () => {
  it('ogni eroe del catalogo ha il suo, senza righe avanzate', () => {
    const ids = realData().heroes.map((h) => h.id);
    expect(ids.filter((id) => !(id in LOOKS) && !(id in HAND_COSTUMES) && !SHARED.includes(id))).toEqual([]);
    expect(Object.keys(LOOKS).filter((id) => !ids.includes(id))).toEqual([]);
  });

  it('le righe usano solo parole e colori conosciuti', () => {
    expect(Object.entries(LOOKS).flatMap(([id, line]) => (lookError(line) ? [`${id}: ${lookError(line)}`] : []))).toEqual([]);
  });

  it('ogni riga diventa una superficie valida e non troppo pesante', () => {
    const bodies = { m: fakeBody(), f: fakeBody() };
    const heavy: string[] = [];
    for (const [id, line] of Object.entries(LOOKS)) {
      const c = new Costume(BONES);
      dress(c, bodies, line);
      const g = c.geometry();
      // Basta un numero non valido a rendere non valida la somma.
      const sum = (name: string) => (g.getAttribute(name).array as Float32Array).reduce((a, b) => a + b, 0);
      expect(Number.isFinite(sum('position') + sum('normal')), id).toBe(true);
      if (g.getAttribute('position').count > 60000) heavy.push(`${id} ${g.getAttribute('position').count}`);
    }
    expect(heavy).toEqual([]);
  }, 30_000);
});
