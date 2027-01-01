/**
 * Insegne, schermi, ologrammi, facciate illuminate e superfici di energia (D-108). Le scritte stanno tutte in una sola immagine
 * per luogo; le finestre dei palazzi sono calcolate, e dietro ognuna c'è una stanza finta che si vede in prospettiva.
 */
import * as THREE from 'three';
import { chance, type G } from '../scene-kit';
import { AIR, LIGHT, MAX_COVERS, SHADOW_PARS, SHADOW_VERTEX, SHADOW_VERTEX_PARS, UNIFORMS, withLights, type Shared, type Triple } from './light';
import { BACKDROP, type Workshop } from './workshop';

// --- Insegne ---------------------------------------------------------------------------------------------------------

/** `flicker`: 0 fissa, 1 al neon che ogni tanto cede, 2 schermo con righe, 3 ologramma, 4 scorre di lato, 5 lampadine che si rincorrono, 6 lampeggia piano come le luci degli aerei, 7 e 8 lampeggianti che si alternano, 9 alone fisso. Da 6 in su la luce si somma e non copre ciò che c'è dietro. */
export type Sign = { at: Triple; turn?: number; tilt?: Triple; w: number; h: number; power?: number; flicker?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9; tint?: number };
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
          if (kind == 6) k = .12 + pow(max(0., sin(uTime * 2.1 + vLook.z * 50.)), 9.) * 1.6;
          // Lampeggianti a coppie: due colpi da una parte, due dall'altra.
          if (kind == 7 || kind == 8) { float q = fract(uTime * 1.15 + (kind == 8 ? .5 : 0.)); k = q < .5 ? step(.45, fract(q * 5.)) : .04; }
          float show = max(max(c.r, c.g), c.b);
          float a = max(veil, kind == 3 || kind > 5 ? 0. : show * .9) * vShown;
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
  private readonly away: number[] = [];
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
      this.away.push(this.w.gap(x + p[0] + (a[0] * long) / 2, z + p[2] + (a[2] * long) / 2));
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

  /** `street`: il chiarore che sale dalle strade, alla quota `ground`. */
  finish(power = 1.6, { street = 0x000000, glow = 1, ground = 0 } = {}) {
    if (!this.count) return;
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['aLook', this.look, 4], ['aGrid', this.grid, 2], ['aWall', this.wall, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    // Prima i lati più vicini: con tanti palazzi uno dietro l'altro, di quelli nascosti non si calcola niente.
    g.setIndex(this.away.map((_, i) => i).sort((i, j) => this.away[i] - this.away[j]).flatMap((i) => [0, 1, 2, 3, 4, 5].map((k) => i * 6 + k)));
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      lights: true,
      uniforms: withLights(this.w.shared, { uPower: { value: power }, uStreet: { value: new THREE.Color(street).multiplyScalar(glow) }, uStreetY: { value: ground } }),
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
        uniform float uPower, uStreetY;
        uniform vec3 uStreet;
        varying vec3 vWorld, vNormal, vWall;
        varying vec2 vUv;
        flat varying vec4 vLook;
        flat varying vec2 vGrid;
        vec4 dice(vec2 p) { return fract(sin(vec4(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)), dot(p, vec2(74.7, 246.1)))) * 43758.5453); }
        void main() {
          vec2 cell = floor(vUv), f = vUv - cell, px = fwidth(vUv);
          float fine = smoothstep(.5, .16, max(px.x, px.y));
          vec4 r = dice(cell + vLook.x), q4 = dice(cell.yx * 1.7 + vLook.x * 2.3 + 5.);
          vec4 level = dice(vec2(cell.y, vLook.x * 3.1));
          int style = int(vLook.z + .5);
          // Bordo del muro intorno al vetro, secondo lo stile, e quanto il vetro sta in dentro.
          vec4 rim = style == 0 ? vec4(.2, .2, .26, .16) : style == 1 ? vec4(.0, .0, .34, .12) : style == 2 ? vec4(.24, .24, .06, .02) : vec4(.03, .03, .05, .03);
          float deep = style == 3 ? .03 : .16;
          vec3 V = normalize(cameraPosition - vWorld);
          vec3 n = normalize(vNormal), along = vec3(n.z, 0., -n.x);
          vec3 into = vec3(dot(-V, along) / vGrid.x, -V.y / vGrid.y, max(.03, dot(-V, -n)));
          vec2 slide = into.xy / into.z;
          // Fuori dalla cornice c'è muro; dentro si guarda il vetro incassato, e fra i due si vede lo spessore del muro.
          vec2 lo = rim.xz, hi = 1. - rim.yw;
          vec2 open = smoothstep(lo - px, lo + px, f) * smoothstep(-hi - px, -hi + px, -f);
          vec2 g = f + slide * deep * fine;
          vec2 held = smoothstep(lo - px, lo + px, g) * smoothstep(-hi - px, -hi + px, -g);
          float hole = open.x * open.y, glass = hole * held.x * held.y, reveal = hole - glass;
          vec2 pane = (g - lo) / (hi - lo);
          float bars = style == 2 ? 1. : 2.;
          float mull = max(smoothstep(.045, .02, abs(fract(pane.x * bars + .5) - .5) / bars * (hi.x - lo.x) * vGrid.x), style == 1 ? 0. : smoothstep(.04, .018, abs(pane.y - .3) * (hi.y - lo.y) * vGrid.y));
          glass *= 1. - mull * fine;
          float area = (hi.x - lo.x) * (hi.y - lo.y) * .86;
          float window = mix(area, glass, fine);
          // Interi piani di uffici accesi, appartamenti qua e là.
          float office = step(.8, level.y), on = step(1. - vLook.y * (.45 + level.x * .9) - office * .5, r.x);
          vec3 tone = mix(vec3(1., .56, .24), vec3(.5, .74, 1.), max(step(vLook.w, r.y), office * .8));
          tone = mix(tone, vec3(1., .26, .66), step(.95, r.z));
          vec3 room = tone * .42;
          // Da lontano o a luce spenta della stanza non si vede niente: non la si calcola.
          if (on * window * fine > .01) {
            // La stanza dietro il vetro: si cerca dove lo sguardo tocca pareti, soffitto e fondo.
            vec3 ray = vec3(slide, 1. / (vGrid.x * 1.5)), at = vec3(g, 0.);
            vec3 t = (step(0., ray) - at) / (ray + sign(ray) * 1e-4 + 1e-5);
            float hit = min(t.x, min(t.y, t.z));
            vec3 q = at + ray * hit;
            float back = step(t.z, min(t.x, t.y) + 1e-4), top = step(t.y, min(t.x, t.z)) * step(0., ray.y);
            float near = exp(-length((q - vec3(.5, .95, .45)) * vec3(1.1, 1., .9)) * 2.3);
            float bulbs = top * smoothstep(.16, .1, abs(q.x - .5)) * step(.5, fract(q.z * 2.5)) * (.4 + office);
            // Mobili e persone: sagome scure contro la parete di fondo.
            vec4 thing = dice(floor(vec2(q.x * 4., 0.)) + cell * 7.);
            float stuff = back * step(q.y, .18 + thing.x * .34) * step(.35, thing.y);
            float head = back * step(.8, q4.x) * smoothstep(.01, 0., min(length((q.xy - vec2(.3 + q4.y * .4, .5)) * vec2(1.5, 1.)) - .07, max(abs(q.x - .3 - q4.y * .4) - .1, q.y - .42)));
            vec3 wallpaper = mix(vec3(.9), vec3(.55 + q4.z * .4, .6, .7), back);
            room = tone * wallpaper * (.09 + near * 2.1) * (1. - .78 * max(stuff, head)) + tone * bulbs * 3.;
            // Tende chiare che filtrano la luce, oppure veneziane.
            float cloth = step(.66, r.w) * step(1. - fract(r.w * 17.) * 1.2, pane.y);
            room = mix(room, tone * (.34 + .16 * sin(g.x * 90.)), cloth * (1. - step(.9, r.w)));
            room *= 1. - .7 * step(.9, r.w) * step(.45, fract(pane.y * 11.));
            room = mix(tone * .42, room, fine);
          }
          float level2 = (.28 + .9 * q4.w) * (1. + .5 * step(.93, r.z) * sin(uTime * 7. + r.w * 40.) * step(.5, q4.x));
          vec3 light = room * on * uPower * level2;
          Surf s;
          // Muro: pannelli con le fughe, colature sotto i davanzali, spigoli che prendono luce.
          vec2 flat2 = vec2(dot(vWorld, along), vWorld.y);
          float grime = texture2D(uNoise, flat2 * .045).r, rain = texture2D(uNoise, vec2(flat2.x * .9, flat2.y * .04)).g, grain = texture2D(uNoise, flat2 * .9).g;
          float joint = max(smoothstep(.02, .006, min(f.x, 1. - f.x)), smoothstep(.02, .006, min(f.y, 1. - f.y))) * fine;
          vec3 wall = vWall * (.55 + grime * .55) * (.72 + rain * .5) * (.86 + grain * .28) * (1. - joint * .45);
          vec2 edge = vec2(smoothstep(.06, 0., lo.x - f.x) * step(f.x, lo.x) - smoothstep(.06, 0., f.x - hi.x) * step(hi.x, f.x), smoothstep(.07, 0., lo.y - f.y) * step(f.y, lo.y) - smoothstep(.06, 0., f.y - hi.y) * step(hi.y, f.y)) * fine;
          s.albedo = mix(wall, vWall * .5, reveal);
          s.albedo = mix(s.albedo, vec3(.018, .022, .032), window);
          s.albedo = mix(s.albedo, vWall * .35, hole * held.x * held.y * mull * fine);
          // I vetri non sono mai allineati alla perfezione: ognuno riflette un pezzo di cielo diverso.
          vec3 m = normalize(n + (along * edge.x + vec3(0., edge.y, 0.)) * .8 * (1. - hole) + (along * (r.z - .5) + vec3(0., r.w - .5, 0.)) * .06 * window);
          s.n = m; s.rough = mix(.72, .08, window); s.metal = 0.; s.ao = mix(1., .55, reveal); s.shine = mix(.6, 1.5, window);
          vec3 c = shade(s, vWorld, V, sunlight(), reflected(vWorld, reflect(-V, m), s.rough));
          // La luce della stanza schiarisce lo spessore del muro e sborda sul davanzale.
          c += light * window + tone * on * uPower * level2 * .13 * vWall * (reveal * 3. + smoothstep(.2, 0., abs(f.y - lo.y)) * open.x * (1. - hole) * 1.5) * fine;
          // In basso la città si illumina da sola: il chiarore delle strade sale lungo i palazzi.
          c += vWall * uStreet * exp(-max(0., vWorld.y - uStreetY) * .055);
          gl_FragColor = vec4(throughAir(c, vWorld), 1.);
        }`,
    }));
    mesh.receiveShadow = true;
    mesh.userData.own = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = BACKDROP - 1;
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
