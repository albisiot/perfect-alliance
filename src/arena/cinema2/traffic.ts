/**
 * Traffico di sfondo (D-108): macchine volanti, strade illuminate, navi lontane. Ogni corsia è un segmento che i mezzi
 * percorrono senza fine; dove sono adesso lo calcola la scheda grafica, quindi cento mezzi costano quanto uno.
 */
import * as THREE from 'three';
import { chance, merge } from '../scene-kit';
import { AIR, UNIFORMS, type Shared, type Triple } from './light';
import { cyl, slab, type P3 } from './shapes';

/** Un pezzo di carrozzeria: forma, dove sta, colore e luce propria. Colore `null`: quello del mezzo. */
export type Piece = [shape: THREE.BufferGeometry, at: P3, color: number | null, glow?: number, tilt?: P3];
/** Unisce i pezzi di un mezzo che guarda verso +z. */
export function vehicle(pieces: Piece[]): THREE.BufferGeometry {
  return merge(pieces.map(([shape, at, color, glow = 0, tilt]) => {
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    if (tilt) g.rotateX(tilt[0]).rotateY(tilt[1]).rotateZ(tilt[2]);
    g.translate(...at);
    const c = new THREE.Color(color ?? 0xffffff);
    const tint = new Float32Array(g.getAttribute('position').count * 4);
    for (let i = 0; i < tint.length; i += 4) tint.set([c.r, c.g, c.b, color === null ? -1 : glow], i);
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4));
    return g;
  }), ['position', 'normal', 'aTint']);
}

const DARK = 0x0b0d14;
/** Macchina volante: abitacolo a goccia, due gondole con i reattori, fari davanti e luci dietro. Lunga 4 metri. */
export const skycar = () => vehicle([
  [slab(1.5, 0.42, 3.9, 0.16), [0, 0, 0], null],
  [slab(1.16, 0.46, 1.9, 0.2), [0, 0.36, 0.1], DARK],
  [slab(0.42, 0.34, 1.5, 0.14), [-0.98, -0.06, -0.9], null],
  [slab(0.42, 0.34, 1.5, 0.14), [0.98, -0.06, -0.9], null],
  [slab(0.06, 0.5, 0.7, 0.02), [-0.6, 0.42, -1.6], null],
  [slab(0.06, 0.5, 0.7, 0.02), [0.6, 0.42, -1.6], null],
  [slab(1.1, 0.1, 0.06, 0.01), [0, 0.02, 1.95], 0xfff0d0, 9],
  [slab(1.2, 0.09, 0.06, 0.01), [0, 0.06, -1.95], 0xff2a3c, 7],
  [cyl(0.13, 0.15, 0.12, 10), [-0.98, -0.06, -1.68], 0x58d8ff, 8, [Math.PI / 2, 0, 0]],
  [cyl(0.13, 0.15, 0.12, 10), [0.98, -0.06, -1.68], 0x58d8ff, 8, [Math.PI / 2, 0, 0]],
  [slab(0.9, 0.05, 2.2, 0.01), [0, -0.23, 0], 0x58d8ff, 2.2],
]);
/** Automobile vista da molto in alto: bastano la sagoma e i fari. */
export const roadcar = () => vehicle([
  [slab(1.8, 0.7, 4.3, 0.2), [0, 0.5, 0], null],
  [slab(1.5, 0.55, 2, 0.2), [0, 1, -0.2], DARK],
  [slab(1.6, 0.2, 0.08, 0.02), [0, 0.55, 2.16], 0xfff0d0, 10],
  [slab(1.6, 0.18, 0.08, 0.02), [0, 0.6, -2.16], 0xff2a3c, 8],
  [slab(1.7, 0.02, 5, 0), [0, 0.03, 5], 0xffe2b0, 0.5],
]);

/** `from` → `to`: la corsia. `speed` in metri al secondo; `spread`: di quanto i mezzi escono di riga. */
export type Lane = { from: Triple; to: Triple; count: number; speed: number; size?: number; spread?: number; colors?: number[] };
export function traffic(shared: Shared, shape: THREE.BufferGeometry, lanes: Lane[], { power = 1, seed = 1 } = {}): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  for (const name of ['position', 'normal', 'aTint']) g.setAttribute(name, shape.getAttribute(name));
  const [from, to, body] = [[] as number[], [] as number[], [] as number[]];
  let n = 0;
  for (const l of lanes) {
    const long = Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1], l.to[2] - l.from[2]);
    for (let i = 0; i < l.count; i++, n++) {
      const off = [0, 1, 2].map((k) => (chance(n, seed + k) - 0.5) * (l.spread ?? 1) * (k === 1 ? 0.6 : 1));
      const c = new THREE.Color((l.colors ?? [0x2a3350, 0x5a2a4a, 0x8a8fa0, 0x1c4a58])[Math.floor(chance(n, seed + 5) * (l.colors?.length ?? 4))]);
      from.push(l.from[0] + off[0], l.from[1] + off[1], l.from[2] + off[2], (i + chance(n, seed + 6) * 0.7) / l.count);
      to.push(l.to[0] + off[0], l.to[1] + off[1], l.to[2] + off[2], l.speed / long);
      body.push(c.r, c.g, c.b, (l.size ?? 1) * (0.85 + chance(n, seed + 7) * 0.4));
    }
  }
  for (const [name, list] of [['aFrom', from], ['aTo', to], ['aBody', body]] as const) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), 4));
  g.instanceCount = n;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uPower: { value: power } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aTint, aFrom, aTo, aBody;
      varying vec3 vWorld, vNormal;
      varying vec4 vTint;
      void main() {
        float t = fract(aFrom.w + uTime * aTo.w);
        vec3 way = normalize(aTo.xyz - aFrom.xyz), side = normalize(cross(vec3(0., 1., 0.), way)), up = cross(way, side);
        float s = aBody.w * smoothstep(0., .02, t) * smoothstep(1., .98, t);
        float sway = sin(uTime * .9 + aFrom.w * 40.);
        vec3 p = mix(aFrom.xyz, aTo.xyz, t) + (side * position.x + up * position.y + way * position.z) * s + up * sway * .12 * step(-40., aFrom.y);
        vWorld = p;
        vNormal = side * normal.x + up * normal.y + way * normal.z;
        vTint = aTint.w < 0. ? vec4(aBody.rgb, 0.) : aTint;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      ${AIR}
      uniform float uPower;
      varying vec3 vWorld, vNormal;
      varying vec4 vTint;
      void main() {
        vec3 n = normalize(vNormal), V = normalize(cameraPosition - vWorld);
        vec3 c = vTint.rgb * (mix(uGroundColor, uSkyColor, n.y * .5 + .5) + uSunColor * max(0., dot(n, uSunDir)) * .32);
        c += uSkyColor * (.06 + pow(1. - max(0., dot(n, V)), 4.) * .5);
        gl_FragColor = vec4(throughAir(mix(c, vTint.rgb * vTint.a * uPower, step(.01, vTint.a)), vWorld), 1.);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.userData.own = true;
  return mesh;
}
