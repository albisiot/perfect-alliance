/**
 * Insegne, schermi, ologrammi, facciate illuminate e superfici di energia (D-108). Le scritte stanno tutte in una sola immagine
 * per luogo; le finestre dei palazzi sono calcolate, e dietro ognuna c'è una stanza finta che si vede in prospettiva.
 */
import * as THREE from 'three';
import { chance, type G } from '../scene-kit';
import { AIR, LIGHT, MAX_COVERS, SHADOW_PARS, SHADOW_VERTEX, SHADOW_VERTEX_PARS, UNIFORMS, withLights, type Shared, type Triple } from './light';
import type { Workshop } from './workshop';

// --- Insegne ---------------------------------------------------------------------------------------------------------

/** `flicker`: 0 fissa, 1 al neon che ogni tanto cede, 2 schermo con righe, 3 ologramma, 4 scorre di lato, 5 lampadine che si rincorrono. */
export type Sign = { at: Triple; turn?: number; tilt?: Triple; w: number; h: number; power?: number; flicker?: 0 | 1 | 2 | 3 | 4 | 5; tint?: number };
/** Immagine divisa in caselle: ognuna si disegna una volta e si può appendere quante volte si vuole. */
export class Signs {
  private readonly canvas = document.createElement('canvas');
  private readonly g: G;
  private readonly cells = new Map<string, [number, number, number, number]>();
  private shelf = { x: 0, y: 0, h: 0 };
  private readonly data = { pos: [] as number[], uv: [] as number[], look: [] as number[], tint: [] as number[], box: [] as number[], idx: [] as number[] };
  private map?: THREE.CanvasTexture;

  constructor(private readonly w: Workshop, side = 1024) {
    this.canvas.width = this.canvas.height = side;
    this.g = this.canvas.getContext('2d')!;
    this.g.fillStyle = '#000';
    this.g.fillRect(0, 0, side, side);
  }

  /** Prepara la casella `name`, larga e alta tanti pixel. Si disegna in chiaro su nero: il nero non si accende. */
  draw(name: string, w: number, h: number, paint: (g: G, w: number, h: number) => void) {
    if (this.shelf.x + w > this.canvas.width) this.shelf = { x: 0, y: this.shelf.y + this.shelf.h + 4, h: 0 };
    const { x, y } = this.shelf;
    if (y + h > this.canvas.height) throw new Error(`Insegne: non c'è più posto per ${name}`);
    this.g.save();
    this.g.translate(x, y);
    this.g.beginPath();
    this.g.rect(0, 0, w, h);
    this.g.clip();
    paint(this.g, w, h);
    this.g.restore();
    const n = this.canvas.width;
    this.cells.set(name, [x / n, 1 - (y + h) / n, w / n, h / n]);
    this.shelf.x += w + 4;
    this.shelf.h = Math.max(this.shelf.h, h);
    return this;
  }

  /** Scritta al neon: bordo sfumato e anima chiara. */
  neon(name: string, text: string, color: string, { w = 256, h = 64, font = '900 44px sans-serif', frame = false } = {}) {
    return this.draw(name, w, h, (g) => {
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      const size = Math.min(1, (w - 22) / g.measureText(text).width);
      g.translate(w / 2, h / 2 + 2);
      g.shadowColor = color;
      for (const [blur, width, style] of [[16, 5, color], [6, 3, color], [0, 1.4, '#fff']] as const) {
        g.shadowBlur = blur;
        g.strokeStyle = style;
        g.lineWidth = width;
        g.save();
        g.scale(size, size);
        g.strokeText(text, 0, 0);
        g.restore();
        if (frame) g.strokeRect(-w / 2 + 8, -h / 2 + 6, w - 16, h - 16);
      }
    });
  }

  put(name: string, { at, turn = 0, tilt, w, h, power = 2.4, flicker = 0, tint = 0xffffff }: Sign) {
    const cell = this.cells.get(name);
    if (!cell) throw new Error(`Insegna mai disegnata: ${name}`);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(tilt ? new THREE.Euler(...tilt) : new THREE.Euler(0, turn, 0)), new THREE.Vector3(w, h, 1)).premultiply(this.w.frame);
    const c = new THREE.Color(tint);
    const { pos, uv, look, tint: tints, box, idx } = this.data;
    const from = pos.length / 3;
    const seed = chance(from, 3);
    for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      pos.push(...new THREE.Vector3(x, y, 0).applyMatrix4(m).toArray());
      uv.push(x + 0.5, y + 0.5);
      look.push(power, flicker, seed, this.w.slot);
      tints.push(c.r, c.g, c.b);
      box.push(...cell);
    }
    idx.push(from, from + 1, from + 2, from, from + 2, from + 3);
    return this;
  }

  finish(double = true) {
    const { pos, uv, look, tint, box, idx } = this.data;
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 4));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute('aBox', new THREE.Float32BufferAttribute(box, 4));
    g.setIndex(idx);
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: double ? THREE.DoubleSide : THREE.FrontSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...this.w.shared, uMap: { value: this.map } },
      vertexShader: /* glsl */ `
        uniform float uShown[${MAX_COVERS}];
        attribute vec4 aLook, aBox;
        attribute vec3 aTint;
        varying vec2 vUv;
        varying vec3 vWorld, vTint;
        flat varying vec4 vLook, vBox;
        flat varying float vShown;
        void main() {
          vUv = uv; vLook = aLook; vBox = aBox; vTint = aTint;
          vShown = aLook.w < 1. ? 1. : uShown[int(aLook.w - .5)];
          vec4 w = modelMatrix * vec4(position, 1.);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS}
        ${AIR}
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying vec3 vWorld, vTint;
        flat varying vec4 vLook, vBox;
        flat varying float vShown;
        void main() {
          vec2 p = gl_FrontFacing ? vUv : vec2(1. - vUv.x, vUv.y);
          int kind = int(vLook.y + .5);
          float k = 1., veil = 0.;
          float beat = fract(sin(floor(uTime * 11.) * 12.9898 + vLook.z * 91.7) * 43758.5453);
          if (kind == 4) p.x = fract(p.x + uTime * .06);
          if (kind == 3) p.x += (beat > .93 ? .03 : 0.) * sin(p.y * 60.);
          vec3 c = texture2D(uMap, vBox.xy + clamp(p, .004, .996) * vBox.zw).rgb;
          // Al neon: qualche secondo ogni tanto la luce cede.
          if (kind == 1) k = mix(1., .25 + .75 * step(.45, beat), step(.9, fract(uTime * .07 + vLook.z)));
          if (kind == 2) { k = .82 + .18 * sin(vUv.y * 220.); veil = .85; }
          if (kind == 3) k = (.7 + .3 * sin(vUv.y * 120. - uTime * 9.)) * (.8 + .2 * beat) * (.75 + .5 * smoothstep(.06, 0., abs(fract(uTime * .22 + vLook.z) - vUv.y)));
          if (kind == 5) k = .35 + .9 * step(.5, fract((p.x + p.y) * 6. - uTime * 1.1));
          float show = max(max(c.r, c.g), c.b);
          float a = max(veil, kind == 3 ? 0. : show * .9) * vShown;
          vec3 haze;
          float air = airOf(vWorld, haze);
          vec3 light = c * vTint * vLook.x * k * vShown * (1. - air * .75) + haze * air * a;
          gl_FragColor = vec4(light, a);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 11;
    mesh.userData.own = true;
    mesh.userData.textures = [this.map];
    this.w.root.add(mesh);
  }
}

// --- Facciate --------------------------------------------------------------------------------------------------------

/**
 * Palazzi: ogni lato è una griglia di finestre, ognuna con la sua stanza. `grid`: larghezza e altezza di un modulo in metri;
 * `lit`: quante sono accese; `style`: 0 finestre separate, 1 fasce orizzontali, 2 costoloni verticali, 3 vetro continuo.
 */
export type Facade = { at: Triple; w: number; h: number; d: number; turn?: number; grid?: [number, number]; lit?: number; style?: 0 | 1 | 2 | 3; wall?: number; warm?: number };
export class Facades {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  private readonly look: number[] = [];
  private readonly grid: number[] = [];
  private readonly wall: number[] = [];
  private count = 0;

  constructor(private readonly w: Workshop) {}

  add({ at: [x, y, z], w, h, d, turn = 0, grid = [1.6, 1.5], lit = 0.4, style = 0, wall = 0x2a2d38, warm = 0.55 }: Facade) {
    const c = new THREE.Color(wall);
    const seed = chance(this.count++, 77) * 97;
    const [co, si] = [Math.cos(turn), Math.sin(turn)];
    const faces: [Triple, Triple, number, number][] = [
      // Angolo in basso a sinistra visto da fuori, verso della larghezza, larghezza, numero del lato.
      [[-w / 2, 0, d / 2], [1, 0, 0], w, 0], [[w / 2, 0, d / 2], [0, 0, -1], d, 1], [[w / 2, 0, -d / 2], [-1, 0, 0], w, 2], [[-w / 2, 0, -d / 2], [0, 0, 1], d, 3],
    ];
    const turned = ([a, b, e]: Triple): Triple => [a * co + e * si, b, -a * si + e * co];
    for (const [o, along, long, side] of faces) {
      const [p, a] = [turned(o), turned(along)];
      const n: Triple = [-a[2], 0, a[0]];
      const cols = Math.max(1, Math.round(long / grid[0]));
      const rows = Math.max(1, Math.round(h / grid[1]));
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        this.pos.push(x + p[0] + a[0] * long * u, y + h * v, z + p[2] + a[2] * long * u);
        this.nor.push(...n);
        this.uv.push(u * cols, v * rows);
        this.look.push(seed + side * 13, lit, style, warm);
        this.grid.push(long / cols, h / rows);
        this.wall.push(c.r, c.g, c.b);
      }
    }
    return this;
  }

  finish(power = 2.2) {
    if (!this.count) return;
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['aLook', this.look, 4], ['aGrid', this.grid, 2], ['aWall', this.wall, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      lights: true,
      uniforms: withLights(this.w.shared, { uPower: { value: power } }),
      vertexShader: /* glsl */ `
        ${SHADOW_VERTEX_PARS}
        attribute vec4 aLook;
        attribute vec2 aGrid;
        attribute vec3 aWall;
        varying vec3 vWorld, vNormal, vWall;
        varying vec2 vUv;
        flat varying vec4 vLook;
        flat varying vec2 vGrid;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.);
          vec3 objectNormal = normal;
          vWorld = worldPosition.xyz; vNormal = normal; vUv = uv; vLook = aLook; vGrid = aGrid; vWall = aWall;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
          ${SHADOW_VERTEX}
        }`,
      fragmentShader: /* glsl */ `
        ${SHADOW_PARS}
        ${UNIFORMS}
        ${AIR}
        ${LIGHT}
        uniform float uPower;
        varying vec3 vWorld, vNormal, vWall;
        varying vec2 vUv;
        flat varying vec4 vLook;
        flat varying vec2 vGrid;
        vec4 dice(vec2 p) { return fract(sin(vec4(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)), dot(p, vec2(74.7, 246.1)))) * 43758.5453); }
        void main() {
          vec2 cell = floor(vUv), f = vUv - cell, px = fwidth(vUv);
          float fine = smoothstep(.55, .2, max(px.x, px.y));
          vec4 r = dice(cell + vLook.x);
          float floorLit = dice(vec2(cell.y, vLook.x * 3.1)).x;
          int style = int(vLook.z + .5);
          // Bordo del muro intorno al vetro, secondo lo stile.
          vec2 rim = style == 0 ? vec2(.17, .2) : style == 1 ? vec2(.02, .26) : style == 2 ? vec2(.2, .03) : vec2(.035, .045);
          vec2 inside = smoothstep(rim - px, rim + px, f) * smoothstep(rim - px, rim + px, 1. - f);
          float glass = mix((1. - rim.x * 2.) * (1. - rim.y * 2.), inside.x * inside.y, fine);
          float on = step(1. - vLook.y * (.5 + floorLit), r.x);
          vec3 V = normalize(cameraPosition - vWorld);
          vec3 n = normalize(vNormal);
          // La stanza dietro il vetro: si cerca dove lo sguardo tocca pareti, soffitto e fondo.
          vec3 along = vec3(n.z, 0., -n.x);
          vec3 into = vec3(dot(-V, along) / vGrid.x, -V.y / vGrid.y, max(.02, dot(-V, -n)) / (vGrid.x * 1.4));
          vec3 at = vec3(f, 0.);
          vec3 t = (step(0., into) - at) / (into + sign(into) * 1e-4 + 1e-5);
          t.z = 1. / into.z;
          float hit = min(t.x, min(t.y, t.z));
          vec3 q = at + into * hit;
          float back = step(t.z, min(t.x, t.y) + 1e-4);
          float lampAt = exp(-length((q - vec3(.5, 1., .5)) * vec3(1., 1., .8)) * 1.7);
          vec3 warm = mix(vec3(1., .62, .3), vec3(.55, .78, 1.), step(vLook.w, r.y));
          warm = mix(warm, vec3(1., .35, .75), step(.94, r.z));
          float stuff = mix(1., .45 + .55 * step(.5, dice(floor(q.xy * vec2(4., 3.)) + cell * 7.).x), back * step(q.y, .62));
          float curtain = mix(1., .35, step(.72, r.w) * step(fract(r.w * 9.), f.y));
          vec3 room = warm * (.16 + lampAt * 1.9) * stuff * curtain * (1. - q.z * .35);
          room = mix(warm * .62, room, fine);
          vec3 light = room * on * uPower;
          Surf s;
          float grime = texture2D(uNoise, vec2(vWorld.x + vWorld.z, vWorld.y * .5) * .06).r;
          s.albedo = mix(vWall * (.6 + grime * .8), vec3(.02, .025, .035), glass);
          // I vetri non sono mai allineati alla perfezione: ognuno riflette un pezzo di cielo diverso.
          vec3 m = normalize(n + along * (r.z - .5) * .05 * glass + vec3(0., (r.w - .5) * .05 * glass, 0.));
          s.n = m; s.rough = mix(.8, .1, glass); s.metal = mix(.15, 0., glass); s.ao = .8; s.shine = 1. + glass * .6;
          vec3 c = shade(s, vWorld, V, sunlight(), reflected(vWorld, reflect(-V, m), s.rough));
          c += light * glass;
          gl_FragColor = vec4(throughAir(c, vWorld), 1.);
        }`,
    }));
    mesh.receiveShadow = true;
    mesh.userData.own = true;
    mesh.frustumCulled = false;
    this.w.root.add(mesh);
  }
}

// --- Energia ---------------------------------------------------------------------------------------------------------

/** Ricette di superfici che fanno luce: `portale` (disco, uv 0–1), `campo` (esagoni), `fascio` (luce che svanisce salendo), `nucleo` (plasma). */
const ENERGY = {
  portale: /* glsl */ `
    vec2 p = vUv * 2. - 1.;
    float d = length(p), a = atan(p.y, p.x) / 6.2831853;
    float swirl = a + d * .55 - uTime * .07;
    float n = texture2D(uNoise, vec2(swirl * 2., log(d + .05) * .35 - uTime * .09)).r, m = texture2D(uNoise, vec2(swirl * 4. + n * .3, log(d + .05) * .6 - uTime * .17)).g;
    float body = smoothstep(.3, .8, n * .6 + m * .55);
    float rim = smoothstep(.72, .95, d + (m - .5) * .16) * smoothstep(1., .94, d);
    light = uA * body * (.5 + d * 1.3) + uB * (rim * 3.2 + pow(body, 4.) * 1.6) + uB * exp(-d * 5.) * 1.1;
    alpha = smoothstep(1., .96, d) * (.72 + .28 * body);`,
  campo: /* glsl */ `
    vec2 p = vUv * uGrid;
    vec2 q = vec2(p.x * 1.1547, p.y + mod(floor(p.x * 1.1547), 2.) * .5);
    vec2 h = abs(fract(q) - .5);
    float edge = max(h.x * .9 + h.y * .5, h.y);
    float wave = texture2D(uNoise, floor(q) * .037 + uTime * .03).r;
    float scan = smoothstep(.12, 0., abs(fract(uTime * .16) - vUv.y));
    float facing = pow(1. - abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld))), 2.);
    light = uA * (smoothstep(.4, .5, edge) * (.35 + wave) + scan * .8 + .07) + uB * facing * 1.1;
    light *= smoothstep(0., .03, vUv.y) * (.9 + .1 * sin(uTime * 23.));
    alpha = .05;`,
  fascio: /* glsl */ `
    float side = pow(max(0., abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld)))), 2.2);
    float n = texture2D(uNoise, vec2(vUv.x * 2., vUv.y * .5 - uTime * .05)).g;
    light = mix(uA, uB, vUv.y) * side * (1. - vUv.y) * (1. - vUv.y) * (.55 + n * .9);
    alpha = 0.;`,
  nucleo: /* glsl */ `
    float n = texture2D(uNoise, vUv * uGrid * .3 + vec2(uTime * .03, -uTime * .11)).r, m = texture2D(uNoise, vUv * uGrid * .9 - vec2(uTime * .05, uTime * .2) + n * .3).g;
    float v = smoothstep(.35, .85, n * .55 + m * .6);
    float facing = max(0., dot(normalize(vNormal), normalize(cameraPosition - vWorld)));
    light = mix(uA, uB, v) * (.45 + v * 2.2 + pow(1. - facing, 3.) * 1.4) * (.88 + .12 * sin(uTime * 5.));
    alpha = 1.;`,
} as const;
export function energy(shared: Shared, geometry: THREE.BufferGeometry, kind: keyof typeof ENERGY, { a = 0x2ee6ff, b = 0xffffff, power = 1, grid = [8, 8] as [number, number] } = {}): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const solid = kind === 'nucleo';
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: !solid, depthWrite: solid, side: solid ? THREE.FrontSide : THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...shared, uA: { value: new THREE.Color(a).multiplyScalar(power) }, uB: { value: new THREE.Color(b).multiplyScalar(power) }, uGrid: { value: new THREE.Vector2(...grid) }, uShow: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        vNormal = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      ${AIR}
      uniform vec3 uA, uB;
      uniform vec2 uGrid;
      uniform float uShow;
      varying vec3 vWorld, vNormal;
      varying vec2 vUv;
      void main() {
        vec3 light = vec3(0.);
        float alpha = 0.;
        ${ENERGY[kind]}
        vec3 haze;
        float air = airOf(vWorld, haze);
        gl_FragColor = vec4((light * (1. - air * .7) + haze * air * alpha) * uShow, alpha * uShow);
      }`,
  }));
  if (!solid) mesh.renderOrder = 12;
  mesh.userData.own = true;
  return mesh;
}
