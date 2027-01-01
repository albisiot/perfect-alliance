/**
 * Ciò che si muove nell'aria (D-108): neve, cenere, scintille, polline, foglie, coriandoli, e poi fumo, vapore e nuvole. Il
 * movimento lo calcola tutto la scheda grafica: qui si prepara una volta sola e poi cambia soltanto l'ora.
 */
import * as THREE from 'three';
import { chance } from '../scene-kit';
import { AIR, UNIFORMS, type Shared, type Triple } from './light';

/** `box`: la scatola intorno alla telecamera in cui stanno i granelli. `fall`: metri al secondo (x, y, z), vento a parte. */
export type Grains = {
  count: number;
  box: Triple;
  fall: Triple;
  /** Quanto oscillano, quanto sono grandi (metri, da…a), di che colore, quanto brillano. */
  sway: number;
  size: [number, number];
  colors: [number, number];
  glow?: number;
  shape: 'soft' | 'flake' | 'streak' | 'card' | 'leaf';
  opacity?: number;
  wind?: number;
  /** Quota sotto cui non scendono. */
  above?: number;
};
const SHAPES = ['soft', 'flake', 'streak', 'card', 'leaf'];

export function grains(shared: Shared, g: Grains): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: g.count * 3 }, (_, i) => chance(i, 91)), 3));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(Float32Array.from({ length: g.count * 2 }, (_, i) => chance(i, 47)), 2));
  const glow = g.glow ?? 0;
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    defines: { [`SHAPE_${g.shape.toUpperCase()}`]: '' },
    uniforms: {
      ...shared,
      uBox: { value: new THREE.Vector3(...g.box) }, uFall: { value: new THREE.Vector3(...g.fall) }, uSizes: { value: new THREE.Vector4(g.size[0], g.size[1], g.sway, g.wind ?? 1) },
      uA: { value: new THREE.Color(g.colors[0]).multiplyScalar(glow || 1) }, uB: { value: new THREE.Color(g.colors[1]).multiplyScalar(glow || 1) },
      uOpacity: { value: g.opacity ?? 0.8 }, uAbove: { value: g.above ?? -60 },
    },
    vertexShader: /* glsl */ `
      ${UNIFORMS}
      uniform vec3 uBox, uFall, uA, uB;
      uniform vec4 uSizes;
      uniform float uOpacity, uAbove, uTall;
      attribute vec2 aRand;
      varying vec4 vColor;
      varying vec2 vTurn;
      varying vec3 vWorld;
      void main() {
        vec3 speed = uFall * (.65 + aRand.x * .7) + vec3(uWind.x, 0., uWind.y) * (uWind.z * uSizes.w * (.7 + aRand.y * .6));
        vec3 p = position * uBox + speed * uTime;
        float w = aRand.y * 6.28;
        p += uSizes.z * vec3(sin(uTime * (.7 + aRand.x) + w), sin(uTime * (.5 + aRand.y) + w * 2.) * .5, cos(uTime * (.8 + aRand.y * .5) + w));
        // La scatola segue lo sguardo: chi esce da un lato rientra dall'altro.
        vec3 centre = cameraPosition + vec3(0., uBox.y * .2, -uBox.z * .36);
        p = mod(p - centre + uBox * .5, uBox) + centre - uBox * .5;
        vWorld = p;
        vec4 view = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        float size = mix(uSizes.x, uSizes.y, aRand.x * aRand.x);
        float px = size * projectionMatrix[1][1] * uTall * .5 / max(.1, -view.z);
        gl_PointSize = clamp(px, 1.2, 90.);
        vec3 edge = abs(p - centre) / (uBox * .5);
        float fade = smoothstep(1., .78, max(edge.x, max(edge.y, edge.z))) * smoothstep(.5, 1.6, -view.z) * smoothstep(uAbove - .05, uAbove + .5, p.y);
        float twinkle = ${glow ? '.55 + .45 * sin(uTime * (2. + aRand.x * 6.) + w * 3.)' : '1.'};
        vColor = vec4(mix(uA, uB, aRand.y), uOpacity * fade * min(1., px * .8) * twinkle);
        vTurn = vec2(uTime * (aRand.x - .5) * 5. + w, sin(uTime * (1.5 + aRand.y * 3.) + w));
        if (vColor.a < .01) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      ${AIR}
      varying vec4 vColor;
      varying vec2 vTurn;
      varying vec3 vWorld;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float c = cos(vTurn.x), s = sin(vTurn.x), a = 1.;
        vec3 color = vColor.rgb;
        #if defined(SHAPE_SOFT)
          a = smoothstep(1., 0., length(p)); a *= a;
        #elif defined(SHAPE_FLAKE)
          a = smoothstep(1., .35, length(p)) * .9;
        #elif defined(SHAPE_STREAK)
          p = vec2(p.x + p.y * uWind.x * .22, p.y);
          a = smoothstep(.1, 0., abs(p.x)) * (1. - p.y * p.y);
        #else
          p = mat2(c, -s, s, c) * p;
          // Gira su sé stesso: a tratti si vede di taglio, e di taglio è più scuro.
          p.y /= max(.12, abs(vTurn.y));
          #if defined(SHAPE_CARD)
            a = step(max(abs(p.x) * 1.5, abs(p.y)), .8);
          #else
            a = step(abs(p.y), .55 * (1. - p.x * p.x));
          #endif
          color *= .5 + .7 * abs(vTurn.y);
          #ifndef GLOWING
            color *= uSkyColor * .5 + uSunColor * .16;
          #endif
        #endif
        vec3 haze;
        float air = airOf(vWorld, haze);
        a *= vColor.a * (1. - air * .8);
        if (a < .01) discard;
        gl_FragColor = vec4(color, a);
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 14;
  points.userData.own = true;
  points.userData.shape = SHAPES.indexOf(g.shape);
  return points;
}

/** Uno sbuffo: dove nasce, quanto è grande, quanto sale prima di svanire, in quanti secondi, da che punto del ciclo parte. */
export type Puff = { at: Triple; size: number; rise?: number; time?: number; phase?: number; tint?: number; wide?: number };
export type Smoke = {
  puffs: Puff[];
  /** Colore in luce e in ombra, quanto è fitto, quanto è sfilacciato, luce propria (il fumo sopra la lava). */
  lit: number;
  shade: number;
  opacity: number;
  torn?: number;
  glow?: number;
  /** Nuvole: non salgono e non svaniscono, scorrono lungo x e ricompaiono dall'altra parte dopo tanti metri. */
  drift?: { speed: number; span: number };
  /** Metri in cui svanisce avvicinandosi alla telecamera. */
  near?: number;
  /** Quota del suolo: lì svanisce, così non si vede il taglio. */
  low?: number;
};

export function smoke(shared: Shared, s: Smoke): THREE.Mesh {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const c = new THREE.Color();
  const put = (name: string, size: number, of: (p: Puff, i: number) => number[]) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(s.puffs.flatMap(of)), size));
  put('aAt', 4, (p) => [...p.at, p.size]);
  put('aLife', 4, (p, i) => [p.rise ?? 0, 1 / (p.time ?? 8), p.phase ?? chance(i, 5), p.wide ?? 1]);
  put('aTint', 3, (p) => c.set(p.tint ?? 0xffffff).toArray());
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    defines: s.drift ? { DRIFT: '' } : {},
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      ...shared,
      uLit: { value: new THREE.Color(s.lit) }, uShade: { value: new THREE.Color(s.shade) },
      uLook: { value: new THREE.Vector4(s.opacity, s.torn ?? 0.6, s.glow ?? 0, s.near ?? 5) },
      uDrift: { value: new THREE.Vector2(s.drift?.speed ?? 0, s.drift?.span ?? 1) }, uLow: { value: s.low ?? -99 },
    },
    vertexShader: /* glsl */ `
      ${UNIFORMS}
      uniform vec4 uLook;
      uniform vec2 uDrift;
      attribute vec4 aAt, aLife;
      attribute vec3 aTint;
      varying vec2 vAt, vNoise;
      varying vec3 vWorld, vTint;
      varying float vShow;
      void main() {
        vec3 p = aAt.xyz;
        float size = aAt.w, show = 1., turn = aLife.z * 6.28;
        #ifdef DRIFT
          p.x = mod(p.x + uTime * uDrift.x * (.7 + aLife.z * .6) + uDrift.y * .5, uDrift.y) - uDrift.y * .5;
          show = smoothstep(.5, .4, abs(p.x / uDrift.y));
          p.y += sin(uTime * .1 + turn) * size * .04;
          turn = 0.;
        #else
          float k = fract(aLife.z + uTime * aLife.y);
          p.y += aLife.x * (1. - (1. - k) * (1. - k));
          p.xz += uWind.xy * (uWind.z * aLife.x * .5 * k * k);
          size *= .35 + k * .9;
          show = smoothstep(0., .14, k) * (1. - k) * (1. - k) * 1.9;
          turn += uTime * .12 * (aLife.z - .5);
        #endif
        vec3 world = (modelMatrix * vec4(p, 1.)).xyz;
        vec4 view = viewMatrix * vec4(world, 1.);
        float c = cos(turn), s = sin(turn);
        vAt = position.xy;
        vNoise = mat2(c, -s, s, c) * position.xy * .17 + aLife.z * 7.;
        view.xy += position.xy * vec2(aLife.w, 1.) * size;
        vWorld = world + vec3(0., position.y * size, 0.);
        vTint = aTint;
        vShow = show * smoothstep(uLook.w * .25, uLook.w, -view.z - size * .3);
        gl_Position = projectionMatrix * view;
        if (vShow < .01) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      ${AIR}
      uniform vec3 uLit, uShade;
      uniform vec4 uLook;
      uniform float uLow;
      varying vec2 vAt, vNoise;
      varying vec3 vWorld, vTint;
      varying float vShow;
      void main() {
        float d = length(vAt);
        if (d > 1.) discard;
        float n = texture2D(uNoise, vNoise + uTime * .004).r * .62 + texture2D(uNoise, vNoise * 2.6 - uTime * .007).g * .38;
        float body = 1. - d * d;
        float a = smoothstep(uLook.y * .75, uLook.y * .75 + .5, body * .78 + (n - .5) * uLook.y * 1.5 + .12) * body * uLook.x * vShow * smoothstep(uLow, uLow + .7, vWorld.y);
        if (a < .006) discard;
        // In luce dalla parte del sole, in ombra dall'altra.
        float side = dot(vAt, normalize((viewMatrix * vec4(uSunDir, 0.)).xy + vec2(0., .35))) * .5 + .5;
        vec3 c = mix(uShade, uLit, clamp(side * .75 + (n - .5) * 1.1, 0., 1.)) * vTint;
        vec2 toCamera = normalize(cameraPosition.xz - vWorld.xz);
        c += uHazeSun * pow(max(0., -dot(toCamera, normalize(uSunView.xz))), 6.) * (1. - a) * .25;
        c += uLook.z * uLit * smoothstep(.2, -.9, vAt.y) * n;
        vec3 haze;
        float air = airOf(vWorld, haze);
        gl_FragColor = vec4(mix(c, haze, air) * a, a);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  mesh.userData.own = true;
  return mesh;
}

/** Fumo che esce di continuo da un punto: `n` sbuffi uno dietro l'altro. */
export const plume = (at: Triple, { n = 7, size = 1, rise = 5, time = 6, tint = 0xffffff, spread = 0.25, seed = 1 } = {}): Puff[] =>
  Array.from({ length: n }, (_, i) => ({ at: [at[0] + (chance(i, seed) - 0.5) * spread, at[1], at[2] + (chance(i, seed + 3) - 0.5) * spread] as Triple, size: size * (0.75 + chance(i, seed + 5) * 0.5), rise, time, phase: i / n + chance(i, seed + 7) * 0.05, tint }));

/**
 * Zampillo senza fine: lapilli, scintille, schizzi, fontane. Ogni granello parte da `at`, vola e ricade; il conto lo fa la
 * scheda grafica. `speed`: metri al secondo in su; `spread`: di lato; `beat`: secondi fra una raffica e l'altra (0: continuo).
 */
export type Jet = { at: Triple; count: number; speed: [number, number]; spread: number; gravity?: number; life: number; size: [number, number]; colors: [number, number]; glow?: number; opacity?: number; beat?: number; wide?: number };
export function jet(shared: Shared, jets: Jet[]): THREE.Points {
  const list = { position: [] as number[], aGo: [] as number[], aLife: [] as number[], aA: [] as number[], aB: [] as number[] };
  let n = 0;
  for (const j of jets) {
    const [a, b] = j.colors.map((c) => new THREE.Color(c).multiplyScalar(j.glow ?? 1));
    for (let i = 0; i < j.count; i++, n++) {
      const turn = chance(n, 1) * Math.PI * 2;
      const out = Math.sqrt(chance(n, 2));
      const wide = (j.wide ?? 0) * Math.sqrt(chance(n, 6));
      list.position.push(j.at[0] + Math.sin(turn) * wide, j.at[1], j.at[2] + Math.cos(turn) * wide);
      list.aGo.push(Math.sin(turn) * out * j.spread, j.speed[0] + (j.speed[1] - j.speed[0]) * chance(n, 3), Math.cos(turn) * out * j.spread, j.gravity ?? 9.8);
      // In raffica partono quasi insieme, altrimenti uno dopo l'altro.
      list.aLife.push(j.life * (0.7 + chance(n, 4) * 0.3), j.beat ? chance(n, 5) * 0.16 : chance(n, 5), j.beat ?? 0, j.size[0] + (j.size[1] - j.size[0]) * chance(n, 7) ** 2);
      list.aA.push(a.r, a.g, a.b, j.opacity ?? 1);
      list.aB.push(b.r, b.g, b.b, chance(j.at[0] * 7 + j.at[2], 8));
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['aGo', 4], ['aLife', 4], ['aA', 4], ['aB', 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list[name], size));
  const bright = jets.some((j) => (j.glow ?? 1) > 1);
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: bright ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      ${UNIFORMS}
      uniform float uTall;
      attribute vec4 aGo, aLife, aA, aB;
      varying vec4 vColor;
      varying vec3 vWorld;
      void main() {
        float round = max(aLife.x, aLife.z);
        float t = aLife.z > 0. ? mod(uTime + aB.w * round * 5. - aLife.y * aLife.x, round) : fract(uTime / aLife.x + aLife.y) * aLife.x;
        float k = t / aLife.x;
        vec3 p = position + aGo.xyz * t + vec3(uWind.x, 0., uWind.y) * (uWind.z * t * t * .12) - vec3(0., aGo.w * .5 * t * t, 0.);
        vWorld = p;
        vec4 view = viewMatrix * vec4(p, 1.);
        gl_Position = k > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * view;
        float px = aLife.w * projectionMatrix[1][1] * uTall * .5 / max(.1, -view.z);
        gl_PointSize = clamp(px, 1.3, 80.);
        vColor = vec4(mix(aA.rgb, aB.rgb, k), aA.a * smoothstep(1., .7, k) * min(1., px) * smoothstep(.6, 1.6, -view.z));
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      ${AIR}
      varying vec4 vColor;
      varying vec3 vWorld;
      void main() {
        float a = smoothstep(1., .1, length(gl_PointCoord * 2. - 1.)) * vColor.a;
        vec3 haze;
        a *= 1. - airOf(vWorld, haze) * .7;
        if (a < .01) discard;
        gl_FragColor = vec4(vColor.rgb${bright ? '' : ' * (uSkyColor + uSunColor * .3)'}, a);
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 13;
  points.userData.own = true;
  return points;
}

/** Fuochi d'artificio: ognuno scoppia ogni `every` secondi, mai due volte nello stesso punto, si apre e cade piano. */
export type Burst = { at: Triple; reach: number; colors: [number, number]; every: number; wait: number; count?: number };
export function fireworks(shared: Shared, bursts: Burst[], { size = 0.55, power = 2 } = {}): THREE.Points {
  const list = { position: [] as number[], aGo: [] as number[], aTime: [] as number[], aTint: [] as number[] };
  bursts.forEach((b, k) => {
    const [from, to] = b.colors.map((c) => new THREE.Color(c).multiplyScalar(power));
    const n = b.count ?? 130;
    for (let i = 0; i < n; i++) {
      // Punti sparsi in modo regolare su una sfera: la corolla viene piena.
      const y = 1 - (2 * (i + 0.5)) / n;
      const a = i * 2.39996 + k;
      const flat = Math.sqrt(1 - y * y);
      const far = b.reach * (0.84 + chance(i, k + 3) * 0.2) * (i % 5 ? 1 : 0.5);
      list.position.push(...b.at);
      list.aGo.push(Math.cos(a) * flat * far, y * far, Math.sin(a) * flat * far, chance(i, k + 5));
      list.aTime.push(b.every, b.wait, k);
      const c = i % 5 ? from : to;
      list.aTint.push(c.r, c.g, c.b);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['aGo', 4], ['aTime', 3], ['aTint', 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list[name], n));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      ${UNIFORMS}
      uniform float uTall;
      attribute vec4 aGo;
      attribute vec3 aTime, aTint;
      varying vec3 vLight;
      void main() {
        float clock = uTime + aTime.y, turn = floor(clock / aTime.x), t = clock - turn * aTime.x;
        vec3 off = fract(sin(vec3(turn * 12.98 + aTime.z * 7.1, turn * 78.2 + aTime.z * 3.7, turn * 37.7 + aTime.z)) * 43758.5453) - .5;
        vec3 p = position + off * vec3(30., 6., 10.) + aGo.xyz * (1. - exp(-t * 2.4)) - vec3(0., .55 * t * t, 0.);
        vec4 view = viewMatrix * vec4(p, 1.);
        float life = 2.1 + aGo.w * .9;
        gl_Position = t > life ? vec4(2., 2., 2., 1.) : projectionMatrix * view;
        float px = ${size.toFixed(2)} * projectionMatrix[1][1] * uTall * .5 / max(.1, -view.z);
        gl_PointSize = clamp(px, 1.5, 40.);
        vLight = mix(vec3(dot(aTint, vec3(.5))), aTint, smoothstep(0., .25, t)) * smoothstep(life, life * .35, t) * (t > life * .55 ? .5 + .5 * sin(uTime * 34. + aGo.w * 90.) : 1.) * min(1., px);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLight;
      void main() { gl_FragColor = vec4(vLight * smoothstep(1., .1, length(gl_PointCoord * 2. - 1.)), 1.); }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 2;
  points.userData.own = true;
  return points;
}

/** Sbuffi a richiesta: neve, polvere e schizzi sollevati da chi corre. Una riserva fissa che gira: niente crescita. */
const KICKS = 96;
export class Kicks {
  readonly mesh: THREE.Points;
  private next = 0;
  private readonly at: THREE.BufferAttribute;
  private readonly go: THREE.BufferAttribute;

  constructor(private readonly shared: Shared, color: number, private readonly glow = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', (this.at = new THREE.BufferAttribute(new Float32Array(KICKS * 3), 3)));
    g.setAttribute('aGo', (this.go = new THREE.BufferAttribute(new Float32Array(KICKS * 4).fill(-99), 4)));
    this.at.setUsage(THREE.DynamicDrawUsage);
    this.go.setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { ...shared, uColor: { value: new THREE.Color(color).multiplyScalar(glow || 1) } },
      vertexShader: /* glsl */ `
        ${UNIFORMS}
        uniform float uTall;
        attribute vec4 aGo;
        varying float vA;
        void main() {
          float k = (uTime - aGo.w) / ${glow ? '.4' : '.75'};
          float t = k * .75;
          vec3 p = position + aGo.xyz * t + vec3(0., ${glow ? '-4.5' : '-.5'} * t * t, 0.);
          p.y = max(p.y, .03);
          vec4 view = viewMatrix * vec4(p, 1.);
          gl_Position = k > 1. || k < 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * view;
          gl_PointSize = clamp(${glow ? '.05' : '(.16 + k * .5)'} * projectionMatrix[1][1] * uTall * .5 / max(.1, -view.z), 1.5, 90.);
          vA = (1. - k) * ${glow ? '1.' : '.34'};
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vA;
        void main() {
          float a = smoothstep(1., 0., length(gl_PointCoord * 2. - 1.));
          gl_FragColor = vec4(uColor, a * a * vA);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.userData.own = true;
  }

  add(x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    const i = this.next;
    this.next = (i + 1) % KICKS;
    this.at.setXYZ(i, x, y, z);
    this.go.setXYZW(i, vx, vy, vz, this.shared.uTime.value);
    for (const a of [this.at, this.go]) {
      a.addUpdateRange(i * a.itemSize, a.itemSize);
      a.needsUpdate = true;
    }
  }

  get bright() {
    return this.glow > 0;
  }
}
