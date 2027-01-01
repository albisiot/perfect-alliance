/**
 * Luce, aria e rumore comuni a tutti i materiali di Cinema 2.0 (D-108). Un solo gruppo di valori (`Shared`) per tutta la
 * scena: si aggiorna una volta a fotogramma e vale per pavimenti, oggetti, piante, lava e particelle, che così stanno
 * insieme. Le formule sono quelle fisiche (GGX), ma con una lampada sola e il resto già calcolato: è ciò che un telefono regge.
 */
import * as THREE from 'three';

export type Triple = readonly [number, number, number];
/** L'identità luminosa di un luogo. I colori sono esadecimali, le forze moltiplicano. */
export type Mood = {
  /** Da dove arriva il sole (o la luna) e dove si vede in cielo (`seen`): in scena può stare più in alto che nel disegno del cielo. */
  sun: { from: Triple; seen?: Triple; color: number; power: number };
  /** Luce opposta al sole, senza ombre. */
  fill: { from: Triple; color: number; power: number };
  /** Luce diffusa dall'alto e dal basso. */
  sky: number;
  ground: number;
  ambient: number;
  /** Foschia: colore, colore verso il sole, metri a cui si dimezza il contrasto, quota sotto cui s'infittisce e di quanto. */
  haze: number;
  hazeSun: number;
  clear: number;
  floor: number;
  thick: number;
  exposure: number;
  /** Luce che sale da ciò che sta sotto il campo (magma, acqua illuminata): colore, forza, quota e metri in cui svanisce. */
  under?: { color: number; power: number; y: number; tall: number };
  grade: Grade;
};
/** Correzione del colore: tinta di ombre e luci, saturazione, contrasto. */
export type Grade = { shadow: Triple; light: Triple; saturation: number; contrast: number };

export const MAX_COVERS = 48;

export type Shared = ReturnType<typeof createShared>;
export function createShared() {
  return {
    uTime: { value: 0 },
    /** Direzione del vento (x, z), forza, raffica di adesso. */
    uWind: { value: new THREE.Vector4(0.8, 0.3, 1, 0) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunView: { value: new THREE.Vector3(0, 0, -1) },
    uSunColor: { value: new THREE.Color() },
    uFillDir: { value: new THREE.Vector3(0, 1, 0) },
    uFillColor: { value: new THREE.Color() },
    uSkyColor: { value: new THREE.Color() },
    uGroundColor: { value: new THREE.Color() },
    uUnder: { value: new THREE.Color(0, 0, 0) },
    uUnderAt: { value: new THREE.Vector2(0, 1) },
    uHaze: { value: new THREE.Color() },
    uHazeSun: { value: new THREE.Color() },
    /** 1 / metri, quota, 1 / spessore, quanto può coprire. */
    uAir: { value: new THREE.Vector4(0.02, 0, 0.1, 0.96) },
    /** Dov'è l'eroe (le erbe si piegano) e quanto è largo. */
    uHero: { value: new THREE.Vector4(0, 0, 0, 1) },
    /** Lampo di un colpo: dove, quanto lontano arriva; e il suo colore. */
    uFlash: { value: new THREE.Vector4(0, 1, 0, 1) },
    uFlashColor: { value: new THREE.Color(0, 0, 0) },
    uNoise: { value: null as THREE.Texture | null },
    /** Righe di pixel su cui si disegna: dà la misura dei granelli. */
    uTall: { value: 720 },
    /** Il fotogramma di prima, a metà misura, con la distanza nel quarto canale: serve ai riflessi dei pavimenti. */
    uLast: { value: null as THREE.Texture | null },
    uLastView: { value: new THREE.Matrix4() },
    uLastOn: { value: 0 },
    /** Luce delle insegne, delle lampade e della lava già calcolata sulla pianta; x e z dell'angolo, 1 / lato, tremolio. */
    uBounce: { value: null as THREE.Texture | null },
    uBounceArea: { value: new THREE.Vector4(0, 0, 0.01, 1) },
    /** Ciò che si riflette: il luogo visto dal centro. Quanto conta, e da dove è stato ripreso. */
    uEnv: { value: null as THREE.Texture | null },
    uEnvInfo: { value: new THREE.Vector4(0, 1.5, 0, 1) },
    /** Quanto si vede ogni oggetto che può coprire qualcuno. */
    uShown: { value: new Float32Array(MAX_COVERS).fill(1) },
  };
}

/** Rumore che si ripete senza giunte: nuvola morbida, nuvola fitta, celle, grana. Uno solo per tutti. */
export function noiseTexture(): THREE.DataTexture {
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let s = 7;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = (cells: number) => Float32Array.from({ length: cells * cells }, next);
  const at = (g: Float32Array, c: number, x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [u, v] = [x - i, y - j];
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const [i1, j1] = [(i + 1) % c, (j + 1) % c];
    return (g[j * c + i] * (1 - u) + g[j * c + i1] * u) * (1 - v) + (g[j1 * c + i] * (1 - u) + g[j1 * c + i1] * u) * v;
  };
  const cloud = (first: number, steps: number) => {
    const grids = Array.from({ length: steps }, (_, k) => [first << k, layer(first << k)] as const);
    const out = new Float32Array(n * n);
    let [low, high] = [9, -9];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        let [v, w] = [0, 1];
        for (const [c, g] of grids) {
          v += at(g, c, (x / n) * c, (y / n) * c) * w;
          w *= 0.5;
        }
        out[y * n + x] = v;
        low = Math.min(low, v);
        high = Math.max(high, v);
      }
    }
    return out.map((v) => (v - low) / (high - low));
  };
  const [soft, dense] = [cloud(4, 5), cloud(16, 4)];
  // Celle: distanza dal punto più vicino, per croste, squame e schiuma.
  const c = 10;
  const points = layer(c * 2).slice(0, c * c * 2);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [px, py] = [(x / n) * c, (y / n) * c];
      const [i, j] = [Math.floor(px), Math.floor(py)];
      let [a, b] = [9, 9];
      for (let dj = -1; dj < 2; dj++) {
        for (let di = -1; di < 2; di++) {
          const k = (((j + dj + c) % c) * c + ((i + di + c) % c)) * 2;
          const d = Math.hypot(i + di + points[k] - px, j + dj + points[k + 1] - py);
          if (d < a) [a, b] = [d, a];
          else if (d < b) b = d;
        }
      }
      const o = (y * n + x) * 4;
      data[o] = soft[y * n + x] * 255;
      data[o + 1] = dense[y * n + x] * 255;
      data[o + 2] = Math.min(1, (b - a) * 1.25) * 255;
      data[o + 3] = next() * 255;
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Lampade, insegne e lava: dove sono, di che colore, quanto illuminano e fin dove. */
export type Lamp = { x: number; z: number; y?: number; color: number; power: number; reach: number; /** Lunga, non un punto: metà lunghezza lungo x e z. */ span?: [number, number] };

/** Calcola una volta sola la luce delle lampade sulla pianta: costa una lettura per pixel, quante che siano. */
export function bounceTexture(lamps: Lamp[], area: { x: number; z: number; size: number }): THREE.DataTexture {
  const n = 128;
  const sum = new Float32Array(n * n * 3);
  const c = new THREE.Color();
  for (const l of lamps) {
    c.set(l.color).multiplyScalar(l.power);
    const [lx, lz] = [(l.x - area.x) / area.size, (l.z - area.z) / area.size];
    const r = l.reach / area.size;
    const [sx, sz] = l.span ?? [0, 0];
    const [hx, hz] = [(Math.abs(sx) + l.reach) / area.size, (Math.abs(sz) + l.reach) / area.size];
    const y = (l.y ?? 1.5) / area.size;
    for (let j = Math.max(0, Math.floor((lz - hz) * n)); j < Math.min(n, (lz + hz) * n); j++) {
      for (let i = Math.max(0, Math.floor((lx - hx) * n)); i < Math.min(n, (lx + hx) * n); i++) {
        let [dx, dz] = [(i + 0.5) / n - lx, (j + 0.5) / n - lz];
        if (l.span) {
          const long = (sx * sx + sz * sz) / area.size ** 2;
          const k = Math.max(-1, Math.min(1, ((dx * sx + dz * sz) / area.size) / long));
          dx -= (sx / area.size) * k;
          dz -= (sz / area.size) * k;
        }
        const d = Math.hypot(dx, dz);
        if (d >= r) continue;
        const k = (1 - (d / r) ** 2) ** 2 / (1 + ((d / r) * 3) ** 2) * (y > 0 ? y / Math.hypot(d, y) * 0.5 + 0.5 : 1);
        const o = (j * n + i) * 3;
        sum[o] += c.r * k;
        sum[o + 1] += c.g * k;
        sum[o + 2] += c.b * k;
      }
    }
  }
  const data = new Uint16Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = THREE.DataUtils.toHalfFloat(Math.min(60, sum[i * 3 + k]));
    data[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// --- Parti degli shader ----------------------------------------------------------------------------------------------

export const UNIFORMS = /* glsl */ `
  uniform float uTime;
  uniform vec4 uWind, uAir, uHero, uFlash, uBounceArea, uEnvInfo;
  uniform vec3 uSunDir, uSunView, uSunColor, uFillDir, uFillColor, uSkyColor, uGroundColor, uHaze, uHazeSun, uFlashColor, uUnder;
  uniform vec2 uUnderAt;
  uniform sampler2D uNoise, uBounce;
  uniform samplerCube uEnv;`;

/** Foschia: aumenta con la distanza e sotto una certa quota, e prende il colore del sole guardando verso di lui. */
export const AIR = /* glsl */ `
  float airOf(vec3 P, out vec3 haze) {
    vec3 d = P - cameraPosition;
    float l = length(d);
    float sun = max(0., dot(d / l, uSunView));
    haze = mix(uHaze, uHazeSun, sun * sun * sun * .85);
    float far = l * uAir.x;
    float low = clamp((uAir.y - P.y) * uAir.z, 0., 1.);
    return min(uAir.w, 1. - exp(-far * far * .7) * (1. - low * low * (3. - 2. * low)));
  }
  vec3 throughAir(vec3 c, vec3 P) {
    vec3 haze;
    float k = airOf(P, haze);
    return mix(c, haze, k);
  }`;

/** Luce su una superficie: sole con ombra, riempimento, cielo e terra, lampade, lampo dei colpi, riflesso del luogo. */
export const LIGHT = /* glsl */ `
  struct Surf { vec3 albedo; vec3 n; float rough; float metal; float ao; float shine; };
  vec3 bounceAt(vec3 P, vec3 n) {
    vec3 b = texture2D(uBounce, (P.xz - uBounceArea.xy) * uBounceArea.z).rgb;
    return b * (exp(-max(P.y, 0.) * .32) * uBounceArea.w * (.75 + .25 * n.y));
  }
  vec3 reflected(vec3 P, vec3 r, float rough) {
    // Il luogo è stato ripreso da un punto solo: si corregge come se fosse una sfera di trenta metri.
    vec3 d = normalize(P - uEnvInfo.xyz + r * 30.);
    return textureLod(uEnv, d, sqrt(rough) * 5.5).rgb * uEnvInfo.w;
  }
  // Quanto può accecare il riflesso del sole: sull'acqua di una pozzanghera l'orlo diventerebbe bianco.
  float glint = 24.;
  // mirror: ciò che si riflette, già letto da chi chiama.
  vec3 shade(Surf s, vec3 P, vec3 V, float lit, vec3 mirror) {
    float nv = max(dot(s.n, V), .001);
    vec3 diffuse = s.albedo * (1. - s.metal);
    vec3 f0 = mix(vec3(.04), s.albedo, s.metal);
    vec3 h = normalize(uSunDir + V);
    float nl = max(dot(s.n, uSunDir), 0.), nh = max(dot(s.n, h), 0.), vh = max(dot(V, h), 0.);
    float a2 = max(s.rough * s.rough, .004); a2 *= a2;
    float q = nh * nh * (a2 - 1.) + 1.;
    vec3 f = f0 + (1. - f0) * exp2((-5.55473 * vh - 6.98316) * vh);
    float k = s.rough * s.rough * .5;
    float spec = a2 / (q * q) * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
    vec3 c = uSunColor * (lit * nl) * (diffuse * .31831 + f * (min(spec * .31831, glint) * min(s.shine, 1.)));
    c += uFillColor * max(dot(s.n, uFillDir) * .7 + .3, 0.) * diffuse * s.ao;
    vec3 around = mix(uGroundColor, uSkyColor, s.n.y * .5 + .5) + bounceAt(P, s.n);
    around += uUnder * (exp(min(0., (uUnderAt.x - P.y) * uUnderAt.y)) * (.62 - .38 * s.n.y));
    vec3 toFlash = uFlash.xyz - P;
    float gap = length(toFlash);
    float near = max(0., 1. - gap / uFlash.w);
    around += uFlashColor * near * near * (max(0., dot(s.n, toFlash / max(gap, .01))) * .7 + .3);
    c += around * diffuse * s.ao;
    // Riflesso del luogo, con l'approssimazione di Karis.
    vec4 r = s.rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
    float e = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
    c += mirror * (f0 * (r.z - 1.04 * e) + 1.04 * e + r.w) * s.shine * s.ao;
    return c;
  }`;

/** Ombra del sole intorno all'eroe, che svanisce ai bordi della zona in cui si calcola. */
export const SHADOW_PARS = /* glsl */ `
  #include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  float sunlight() {
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec3 p = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
      vec2 edge = smoothstep(.5, .42, abs(p.xy - .5));
      DirectionalLightShadow s = directionalLightShadows[0];
      return mix(1., getShadow(directionalShadowMap[0], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[0]), edge.x * edge.y);
    #else
      return 1.;
    #endif
  }
  float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }`;

/** Nel vertice: serve `vec3 objectNormal` e `vec4 worldPosition` già pronti. */
export const SHADOW_VERTEX_PARS = /* glsl */ `
  #include <common>
  #include <shadowmap_pars_vertex>`;
export const SHADOW_VERTEX = /* glsl */ `
  {
    vec3 transformedNormal = normalMatrix * objectNormal;
    vec4 mvPosition = viewMatrix * worldPosition;
    #include <shadowmap_vertex>
  }`;

/** I valori condivisi più quelli che three.js vuole per le ombre. I primi restano gli stessi oggetti, così si aggiornano una volta sola. */
export const withLights = (shared: Shared, own: Record<string, THREE.IUniform> = {}) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...shared, ...own });
