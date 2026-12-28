/** Aspetto 3D degli eroi (D-092): ognuno ne ha uno, scritto bene, e chi non è umano ha un corpo non umano. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Costume, FRONT, HAND_COSTUMES } from '../src/arena/costume.ts';
import { LOOKS } from '../src/arena/looks.ts';
import { dress, lookError } from '../src/arena/parts.ts';
import { realData } from './helpers.ts';

const BONES = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'hair', 'cape', 'tail', 'wing_l', 'wing_r', 'orbit',
  ...['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot'].flatMap((b) => [`${b}_l`, `${b}_r`])];
const EYES = 1.705;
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

/** C'è un pezzo della testa davanti a un occhio, o alla pelle fra i due, guardando l'eroe di fronte? */
function hidden(g: THREE.BufferGeometry, line: string) {
  const at = g.getAttribute('position').array as Float32Array;
  const bone = g.getAttribute('skinIndex').array as Uint8Array;
  const index = g.getIndex()!.array;
  const skin = FRONT[line.startsWith('f') ? 'f' : 'm'];
  const head = BONES.indexOf('Head');
  // Le pupille sporgono un centimetro dalla pelle.
  return [[-0.036, 0.012], [0, 0.001], [0.036, 0.012]].some(([x, out]) => {
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      if (bone[(a / 3) * 4] !== head) continue;
      const area = (at[b] - at[a]) * (at[c + 1] - at[a + 1]) - (at[c] - at[a]) * (at[b + 1] - at[a + 1]);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((x - at[a]) * (at[c + 1] - at[a + 1]) - (at[c] - at[a]) * (EYES - at[a + 1])) / area;
      const v = ((at[b] - at[a]) * (EYES - at[a + 1]) - (x - at[a]) * (at[b + 1] - at[a + 1])) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      if (at[a + 2] + u * (at[b + 2] - at[a + 2]) + v * (at[c + 2] - at[a + 2]) > skin + out) return true;
    }
    return false;
  });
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

  it('ogni riga diventa una superficie valida, non troppo pesante e con il viso in vista', () => {
    const bodies = { m: fakeBody(), f: fakeBody() };
    const heavy: string[] = [];
    const covered: string[] = [];
    for (const [id, line] of Object.entries(LOOKS)) {
      const c = new Costume(BONES);
      dress(c, bodies, line);
      const g = c.geometry();
      // Basta un numero non valido a rendere non valida la somma.
      const sum = (name: string) => (g.getAttribute(name).array as Float32Array).reduce((a, b) => a + b, 0);
      expect(Number.isFinite(sum('position') + sum('normal')), id).toBe(true);
      if (g.getAttribute('position').count > 60000) heavy.push(`${id} ${g.getAttribute('position').count}`);
      // Capelli, cappucci e cappelli lasciano vedere il viso: coprirlo spetta solo a occhiali e simili.
      if (!/^x|(^| )(head|visor|glasses|lens|eyes?|patch):/.test(line) && hidden(g, line)) covered.push(id);
    }
    expect(heavy).toEqual([]);
    expect(covered).toEqual([]);
  }, 30_000);
});
