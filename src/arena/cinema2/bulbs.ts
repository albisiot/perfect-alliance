/**
 * Lampadine (D-108): file, cornici e ghirlande che si rincorrono, si alternano o respirano. Migliaia di luci costano un
 * disegno solo: quando e quanto si accende ognuna lo calcola la scheda grafica.
 */
import * as THREE from 'three';
import { AIR, MAX_COVERS, UNIFORMS, type Triple } from './light';
import type { P3 } from './shapes';
import type { Workshop } from './workshop';

/** 0 ferme con un tremolio, 1 si rincorrono, 2 si alternano, 3 un'onda le attraversa. */
export type Play = 0 | 1 | 2 | 3;

export class Bulbs {
  private readonly data = { position: [] as number[], aLook: [] as number[], aTint: [] as number[] };
  private readonly c = new THREE.Color();

  constructor(private readonly w: Workshop) {}

  /** `phase`: il posto nella fila, da cui dipende quando si accende. */
  add(at: P3 | Triple, color: number, { size = 0.09, play = 0 as Play, phase = 0, power = 1 } = {}) {
    const { position, aLook, aTint } = this.data;
    position.push(...this.w.spot(at[0], at[1], at[2]));
    aLook.push(size, play, phase, this.w.slot);
    this.c.set(color).multiplyScalar(power);
    aTint.push(this.c.r, this.c.g, this.c.b);
    return this;
  }

  /** Fila lungo una linea qualsiasi: `line(t)` con t da 0 a 1. */
  row(n: number, line: (t: number, i: number) => P3, colors: number[], look: { size?: number; play?: Play; power?: number; step?: number } = {}) {
    const { step = 1 / 3, ...rest } = look;
    for (let i = 0; i < n; i++) this.add(line(i / Math.max(1, n - 1), i), colors[i % colors.length], { ...rest, phase: i * step });
    return this;
  }

  finish(): THREE.Points | null {
    if (!this.data.position.length) return null;
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['aLook', 4], ['aTint', 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(this.data[name], size));
    const points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...this.w.shared },
      vertexShader: /* glsl */ `
        ${UNIFORMS}
        uniform float uTall, uShown[${MAX_COVERS}];
        attribute vec4 aLook;
        attribute vec3 aTint;
        varying vec3 vLight;
        varying vec3 vWorld;
        void main() {
          vec4 at = modelMatrix * vec4(position, 1.);
          vWorld = at.xyz;
          vec4 view = viewMatrix * at;
          gl_Position = projectionMatrix * view;
          int play = int(aLook.y + .5);
          float k = .88 + .12 * sin(uTime * 2.3 + aLook.z * 21.);
          if (play == 1) k = .16 + .95 * smoothstep(.55, .7, fract(aLook.z - uTime * .9));
          if (play == 2) k = .12 + .95 * smoothstep(.4, .6, abs(fract(aLook.z * .5 + uTime * .45) * 2. - 1.));
          if (play == 3) k = .14 + pow(.5 + .5 * sin(6.2831853 * (aLook.z - uTime * .38)), 3.) * 1.1;
          float px = aLook.x * projectionMatrix[1][1] * uTall * .5 / max(.1, -view.z);
          gl_PointSize = clamp(px * 3.4, 2.2, 120.);
          // Lontanissime non spariscono: si fanno fioche. Vicinissime lasciano vedere.
          k *= min(1., px * 1.1) * smoothstep(1.6, 4.5, -view.z) * (aLook.w < 1. ? 1. : uShown[int(aLook.w - .5)]);
          vLight = aTint * k;
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS}
        ${AIR}
        varying vec3 vLight;
        varying vec3 vWorld;
        void main() {
          float d = length(gl_PointCoord * 2. - 1.);
          if (d > 1.) discard;
          float core = smoothstep(.34, .2, d);
          vec3 haze;
          float clean = 1. - airOf(vWorld, haze) * .7;
          gl_FragColor = vec4((vLight * (core * 2.6 + pow(1. - d, 3.) * .5) + dot(vLight, vec3(.4)) * core) * clean, 1.);
        }`,
    }));
    points.frustumCulled = false;
    points.renderOrder = 12;
    points.userData.own = true;
    this.w.root.add(points);
    return points;
  }
}
