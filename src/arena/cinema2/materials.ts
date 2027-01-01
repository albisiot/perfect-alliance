/**
 * Libreria dei materiali di Cinema 2.0 (D-108): ogni nome dice quale texture usare, quanti metri copre, quanto è metallico e
 * ruvido e di che colore è. Oggetti di materiali diversi stanno nella stessa superficie: il materiale è scritto nei punti.
 */
import * as THREE from 'three';
import { AIR, LIGHT, MAX_COVERS, SHADOW_PARS, SHADOW_VERTEX, SHADOW_VERTEX_PARS, UNIFORMS, withLights, type Shared } from './light';
import type { Layers, TexName } from './textures';

/** `size`: metri coperti da una ripetizione. `grain`: le venature seguono il lato lungo. `coat`: neve, muschio o cenere ci si posano. */
export type Matter = { tex: TexName; size: number; metal?: number; rough?: number; tint?: number; grain?: true; coat?: false; glow?: number; /** Quanto luccica al sole: erba e muschio si fanno ombra da soli. */ shine?: number; /** Forme naturali: nessuno sa come erano di preciso, e si semplificano di più. */ wild?: true };
const matters = <T extends Record<string, Matter>>(list: T): Record<keyof T, Matter> => list;
export const MATTER = matters({
  cemento: { tex: 'cemento', size: 3 },
  intonaco: { tex: 'intonaco', size: 3 },
  asfalto: { tex: 'asfalto', size: 4 },
  rattoppi: { tex: 'rattoppi', size: 5 },
  acciaio: { tex: 'acciaio', size: 2, metal: 1, rough: 0.8 },
  metallo: { tex: 'ferro', size: 2, metal: 0.9, rough: 1.1 },
  verniciato: { tex: 'vernice', size: 1.6, rough: 0.8 },
  arrugginito: { tex: 'ruggine', size: 2, metal: 0.85, rough: 1 },
  lamiera: { tex: 'lamiera', size: 2.4, metal: 0.6, rough: 1 },
  ondulata: { tex: 'ondulata', size: 2, metal: 0.55, rough: 1 },
  mandorlata: { tex: 'mandorlata', size: 1.4, metal: 0.75, rough: 0.9 },
  griglia: { tex: 'griglia', size: 1.3, metal: 0.8, rough: 0.9 },
  vetro: { tex: 'vernice', size: 3, rough: 0.12, metal: 0.25, tint: 0x1a2230, coat: false },
  legno: { tex: 'assi', size: 2, grain: true },
  tavolato: { tex: 'tavolato', size: 2.6, grain: true },
  corteccia: { tex: 'corteccia', size: 1.4 },
  roccia: { tex: 'roccia', size: 4.5, wild: true },
  basalto: { tex: 'basalto', size: 3.4, wild: true },
  pietra: { tex: 'intonaco', size: 2.2, tint: 0xd8d2c0 },
  lastre: { tex: 'lastre', size: 3.4 },
  terreno: { tex: 'terra', size: 3.6, wild: true },
  erba: { tex: 'erba', size: 2.6, rough: 1.7, shine: 0.22 },
  muschio: { tex: 'muschio', size: 3.2, rough: 1.4, shine: 0.3, wild: true },
  sabbia: { tex: 'terra', size: 2.4, tint: 0xf3dcae, rough: 1.1, wild: true },
  neve: { tex: 'neve', size: 3, wild: true },
  ghiaccio: { tex: 'ghiaccio', size: 3.4, rough: 0.7, coat: false, wild: true },
  crosta: { tex: 'lava-fredda', size: 3.6, wild: true },
  plastica: { tex: 'vernice', size: 1.2, rough: 0.62 },
  gomma: { tex: 'vernice', size: 0.8, rough: 1.5, tint: 0x17181b },
  tecnologica: { tex: 'pannelli', size: 4, metal: 0.55, rough: 1 },
  telo: { tex: 'telo', size: 1.8 },
  /** Superficie energetica: luce propria, che il bagliore fa sbordare. */
  energia: { tex: 'vernice', size: 2, glow: 3, coat: false },
});
export type MatterName = keyof typeof MATTER;

const VERTEX = /* glsl */ `
  ${SHADOW_VERTEX_PARS}
  uniform float uTime, uShown[${MAX_COVERS}];
  uniform vec4 uWind;
  attribute vec4 aTint, aMat;
  #ifdef SWAY
    attribute float aSway;
  #endif
  varying vec3 vWorld, vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  flat varying vec4 vMat;
  #ifdef GHOST
    flat varying float vShown;
  #endif
  void main() {
    vec3 objectNormal = normal;
    vec4 at = vec4(position, 1.);
    vTint = aTint;
    vMat = aMat;
    #ifdef USE_INSTANCING
      at = instanceMatrix * at;
      objectNormal = mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2])));
    #endif
    #ifdef USE_INSTANCING_COLOR
      vTint.rgb *= instanceColor;
    #endif
    vec4 worldPosition = modelMatrix * at;
    #ifdef SWAY
      float gust = sin(uTime * 1.7 + worldPosition.x * .35 + worldPosition.z * .25) * .6 + sin(uTime * 4.3 + worldPosition.x * 1.3 + worldPosition.y * 1.7) * .4;
      worldPosition.xz += uWind.xy * (gust * aSway * uWind.z);
      worldPosition.y += gust * aSway * .25;
    #endif
    objectNormal = normalize(mat3(modelMatrix) * objectNormal);
    vWorld = worldPosition.xyz;
    vNormal = objectNormal;
    vUv = uv;
    #ifdef USE_INSTANCING
      // Ogni copia prende un altro pezzo della stessa texture.
      vUv += fract(instanceMatrix[3].xz * vec2(.731, .419) + instanceMatrix[3].yx * .217);
    #endif
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
    float shown = aMat.w < 1. ? 1. : uShown[int(aMat.w - .5)];
    #ifdef GHOST
      vShown = shown;
      if (shown >= 1.) gl_Position = vec4(2., 2., 2., 1.);
    #else
      if (shown < 1.) gl_Position = vec4(2., 2., 2., 1.);
    #endif
    ${SHADOW_VERTEX}
  }`;

/** Lettura dei due strati e normale disturbata, senza tangenti nei punti. */
export const SAMPLE = /* glsl */ `
  precision highp sampler2DArray;
  uniform sampler2DArray uColor, uSurface;
  vec3 bend(vec3 n, vec3 P, vec2 uv, vec2 m, float strong) {
    vec3 p1 = dFdx(P), p2 = dFdy(P);
    vec2 t1 = dFdx(uv), t2 = dFdy(uv);
    vec3 a = cross(p2, n), b = cross(n, p1);
    vec3 T = a * t1.x + b * t2.x, B = a * t1.y + b * t2.y;
    float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
    // Nelle immagini il verde sale verso l'alto, mentre v scende.
    m = (m * 2. - 1.) * vec2(strong, -strong);
    return normalize(n + (T * m.x + B * m.y) * k);
  }`;

const FRAGMENT = /* glsl */ `
  ${SHADOW_PARS}
  ${UNIFORMS}
  ${SAMPLE}
  ${AIR}
  ${LIGHT}
  uniform vec4 uCoat;
  uniform vec3 uCoatColor;
  uniform float uBlink;
  varying vec3 vWorld, vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  flat varying vec4 vMat;
  #ifdef GHOST
    flat varying float vShown;
  #endif
  void main() {
    #ifdef GHOST
      if (dither() > vShown) discard;
    #endif
    float layer = mod(vMat.x, 32.);
    vec4 tex = texture(uColor, vec3(vUv, layer));
    vec3 map = texture(uSurface, vec3(vUv, layer)).xyz;
    vec3 n = normalize(vNormal);
    #ifdef DOUBLE
      if (!gl_FrontFacing) n = -n;
    #endif
    vec3 flatN = n;
    n = bend(n, vWorld, vUv, map.xy, 1.);
    // Chiazze larghe: la stessa texture non si riconosce da una ripetizione all'altra.
    float patchy = texture2D(uNoise, (vWorld.xz + vWorld.y * .7) * .045).r;
    Surf s;
    s.metal = vMat.y / 255.;
    // Dove il metallo è arancione c'è ruggine: non riflette più.
    s.metal *= 1. - smoothstep(.06, .22, tex.r - tex.b) * step(.5, s.metal);
    s.rough = clamp(map.z * vMat.z / 128., .05, 1.);
    s.albedo = tex.rgb * vTint.rgb * 2. * (.78 + patchy * .44);
    s.shine = 1.;
    #ifdef COAT
      float lay = smoothstep(uCoat.x, uCoat.y, n.y * .55 + flatN.y * .45 + (texture2D(uNoise, vWorld.xz * .31).g - .5) * uCoat.z) * step(vMat.x, 31.) * uCoat.w;
      s.albedo = mix(s.albedo, uCoatColor * (.82 + .36 * patchy), lay);
      s.rough = mix(s.rough, .85, lay);
      s.metal *= 1. - lay;
      n = normalize(mix(n, flatN, lay * .7));
    #endif
    s.n = n;
    // Vicino al pavimento arriva meno luce: gli oggetti ci stanno appoggiati sopra.
    s.ao = vWorld.y < -.02 ? 1. : .5 + .5 * smoothstep(0., .7, vWorld.y + flatN.y * .6);
    vec3 V = normalize(cameraPosition - vWorld);
    // Le facce di ciò che brilla non hanno tutte la stessa luce: la forma si deve leggere.
    vec3 glow = s.albedo * vTint.a * (6.5 + 5. * abs(dot(flatN, vec3(.36, .8, .48))));
    vec3 c = vTint.a > .02 ? glow : shade(s, vWorld, V, sunlight(), reflected(vWorld, reflect(-V, s.n), s.rough));
    gl_FragColor = vec4(throughAir(c, vWorld), 1.);
  }`;

/** Ciò che si posa sulle facce rivolte in su: neve, muschio, cenere. Da dove a dove comincia, quanto è irregolare, quanto copre. */
export type Coat = { color: number; from: number; to: number; rough: number; much: number };

/** Le quattro varianti: normale, in dissolvenza, mossa dal vento, mossa e in dissolvenza. */
type Variants = Record<'solid' | 'ghost' | 'sway' | 'swayGhost', THREE.ShaderMaterial>;

/** Il materiale di quasi tutto: una sola ricetta, in quattro varianti. */
export class Paint {
  readonly one: Variants;
  /** Le stesse, per gli oggetti in tante copie: con le stesse di prima three.js le riprepara a ogni passaggio dagli uni agli altri. */
  readonly many: Variants;

  constructor(shared: Shared, layers: Layers, coat?: Coat) {
    const own = {
      uColor: { value: layers.color },
      uSurface: { value: layers.surface },
      uCoat: { value: coat ? new THREE.Vector4(coat.from, coat.to, coat.rough, coat.much) : new THREE.Vector4(2, 3, 0, 0) },
      uCoatColor: { value: new THREE.Color(coat?.color ?? 0) },
      uBlink: { value: 1 },
    };
    const make = (defines: Record<string, ''>, side: THREE.Side = THREE.FrontSide) =>
      new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: withLights(shared, own), lights: true, side, defines: { ...defines, ...(coat ? { COAT: '' } : {}) } });
    const all = (): Variants => ({ solid: make({}), ghost: make({ GHOST: '' }), sway: make({ SWAY: '', DOUBLE: '' }, THREE.DoubleSide), swayGhost: make({ SWAY: '', DOUBLE: '', GHOST: '' }, THREE.DoubleSide) });
    this.one = all();
    this.many = all();
  }

  dispose() {
    for (const m of [...Object.values(this.one), ...Object.values(this.many)]) m.dispose();
  }
}

// --- Pavimenti -------------------------------------------------------------------------------------------------------

const FLOOR_VERTEX = /* glsl */ `
  ${SHADOW_VERTEX_PARS}
  varying vec3 vWorld;
  void main() {
    vec3 objectNormal = vec3(0., 1., 0.);
    vec4 worldPosition = modelMatrix * vec4(position, 1.);
    vWorld = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
    ${SHADOW_VERTEX}
  }`;

const FLOOR_FRAGMENT = /* glsl */ `
  ${SHADOW_PARS}
  ${UNIFORMS}
  ${SAMPLE}
  ${AIR}
  ${LIGHT}
  uniform sampler2D uPaint, uMask, uGlow;
  uniform vec4 uArea;
  /** Strato, ripetizioni al metro, metallo, ruvidità: la superficie di base e quella che affiora. */
  uniform vec4 uBase, uOver;
  uniform vec3 uBaseTint, uOverTint, uWetTint;
  uniform vec4 uWet;
  uniform float uGlowPower;
  uniform vec2 uShine;
  varying vec3 vWorld;
  uniform sampler2D uLast;
  uniform mat4 uLastView;
  uniform float uLastOn;
  vec4 onScreen(vec3 P, vec3 r, float rough) {
    float t = .2 * (.75 + .5 * dither()), last = 0.;
    for (int i = 0; i < 16; i++) {
      vec4 q = uLastView * vec4(P + r * t, 1.);
      if (q.w < .2) break;
      vec2 uv = q.xy / q.w * .5 + .5;
      if (uv.x < 0. || uv.x > 1. || uv.y > 1. || uv.y < 0.) break;
      float gap = q.w - textureLod(uLast, uv, 0.).a;
      if (gap > 0.) {
        // Passato dietro qualcosa: si torna indietro fino al punto esatto.
        float a = last, b = t;
        for (int j = 0; j < 4; j++) {
          float mid = (a + b) * .5;
          q = uLastView * vec4(P + r * mid, 1.);
          uv = q.xy / q.w * .5 + .5;
          gap = q.w - textureLod(uLast, uv, 0.).a;
          if (gap > 0.) b = mid; else a = mid;
        }
        if (gap < .2 + b * .1) {
          vec2 edge = smoothstep(.0, .12, uv) * smoothstep(1., .88, uv);
          return vec4(min(textureLod(uLast, uv, 0.).rgb, vec3(12.)), edge.x * edge.y * smoothstep(.42, .25, rough));
        }
      }
      last = t;
      t *= 1.34;
    }
    return vec4(0.);
  }
  void main() {
    vec2 at = (vWorld.xz - uArea.xy) * uArea.zw;
    at.y = 1. - at.y;
    vec4 mask = texture2D(uMask, at);
    vec4 paint = texture2D(uPaint, at);
    float patchy = texture2D(uNoise, vWorld.xz * .04).r;
    float fine = texture2D(uNoise, vWorld.xz * .37).g;
    vec2 uvA = vWorld.xz * uBase.y, uvB = vWorld.zx * uOver.y + .37;
    vec3 a = texture(uColor, vec3(uvA, uBase.x)).rgb, b = texture(uColor, vec3(uvB, uOver.x)).rgb;
    vec3 sa = texture(uSurface, vec3(uvA, uBase.x)).xyz, sb = texture(uSurface, vec3(uvB, uOver.x)).xyz;
    // Il confine fra le due superfici segue i loro rilievi: niente sfumature da acquerello.
    float la = dot(a, vec3(.33)), lb = dot(b, vec3(.33));
    float k = smoothstep(-.12, .12, mask.r * 1.6 - .8 + (lb - la) * .5 + (fine - .5) * .55);
    k *= smoothstep(.02, .1, mask.r);
    vec3 n = vec3(0., 1., 0.);
    // Su un piano la base delle texture è fissa: u lungo x e v lungo z (nell'altra superficie, scambiate).
    vec2 ma = (sa.xy * 2. - 1.), mb = -(sb.xy * 2. - 1.).yx;
    vec2 m = mix(ma, mb, k);
    Surf s;
    s.albedo = mix(a * uBaseTint, b * uOverTint, k) * (.72 + patchy * .56);
    s.rough = clamp(mix(sa.z * uBase.w, sb.z * uOver.w, k), .05, 1.);
    s.metal = mix(uBase.z, uOver.z, k);
    float dry = 1. - paint.a;
    s.albedo = mix(s.albedo, paint.rgb * (.55 + .9 * mix(la, lb, k)), paint.a);
    s.metal *= dry;
    s.ao = mask.g;
    // Bagnato o ghiacciato: più scuro, liscio come uno specchio, con un tremolio.
    float wet = smoothstep(.12, .6, mask.b * (.55 + fine * .9)) * uWet.x;
    s.albedo = mix(s.albedo, s.albedo * uWetTint, wet);
    s.rough = mix(s.rough, uWet.y, wet);
    s.metal *= 1. - wet;
    m *= 1. - wet * uWet.z;
    #ifdef RIPPLE
      vec2 w = vec2(texture2D(uNoise, vWorld.xz * .35 + uTime * .05).g, texture2D(uNoise, vWorld.zx * .35 - uTime * .04).g) - .5;
      // Lontano le increspature sono più piccole di un pixel: svaniscono invece di sfarfallare.
      m += w * wet * .05 * smoothstep(.16, .02, fwidth(vWorld.z));
    #endif
    n = normalize(vec3(m.x, 1., -m.y));
    s.n = n;
    s.shine = mix(mix(uShine.x, uShine.y, k), uWet.w, wet);
    glint = mix(24., .6, smoothstep(0., .3, wet));
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 r = reflect(-V, s.n);
    vec3 mirror = reflected(vWorld, r, s.rough);
    // Sulle superfici lisce si riflette ciò che si vede davvero, cercandolo nel fotogramma di prima.
    if (uLastOn > .5 && s.rough < .42) {
      vec4 found = onScreen(vWorld, r, s.rough);
      mirror = mix(mirror, found.rgb, found.a);
    }
    vec3 c = shade(s, vWorld, V, sunlight(), mirror);
    #ifdef GLOW
      vec3 g = texture2D(uGlow, at).rgb;
      c += g * g * uGlowPower * uBounceArea.w;
    #endif
    gl_FragColor = vec4(throughAir(c, vWorld), 1.);
  }`;

/** Un pavimento: due materiali che si mescolano secondo la maschera, più segni dipinti, bagnato e righe di luce. */
export type FloorLook = {
  base: MatterName;
  over: MatterName;
  baseTint?: number;
  overTint?: number;
  /** Quanto schiarire le due texture, prima della tinta: pietre laviche e asfalti sono quasi neri. */
  gain?: [base: number, over: number];
  /** Bagnato o ghiaccio: quanto è ruvido, quanto scurisce (tinta), quanto toglie il rilievo, quanto riflette; `ripple`: si muove. */
  wet?: { rough: number; tint: number; flat?: number; shine?: number; ripple?: true };
  glow?: number;
};

export function floorMaterial(shared: Shared, layers: Layers, look: FloorLook, area: { x: number; z: number; w: number; d: number }, maps: { paint: THREE.Texture; mask: THREE.Texture; glow: THREE.Texture | null }) {
  const spec = (name: MatterName) => {
    const m = MATTER[name];
    return new THREE.Vector4(layers.of(m.tex), 1 / m.size, m.metal ?? 0, m.rough ?? 1);
  };
  const tint = (name: MatterName, own?: number, gain = 1) => new THREE.Color(own ?? MATTER[name].tint ?? 0xffffff).multiplyScalar(gain);
  const { wet } = look;
  return new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERTEX,
    fragmentShader: FLOOR_FRAGMENT,
    lights: true,
    defines: { ...(maps.glow ? { GLOW: '' } : {}), ...(wet?.ripple ? { RIPPLE: '' } : {}) },
    uniforms: withLights(shared, {
      uColor: { value: layers.color },
      uSurface: { value: layers.surface },
      uPaint: { value: maps.paint },
      uMask: { value: maps.mask },
      uGlow: { value: maps.glow },
      uArea: { value: new THREE.Vector4(area.x, area.z, 1 / area.w, 1 / area.d) },
      uBase: { value: spec(look.base) },
      uOver: { value: spec(look.over) },
      uBaseTint: { value: tint(look.base, look.baseTint, look.gain?.[0]) },
      uOverTint: { value: tint(look.over, look.overTint, look.gain?.[1]) },
      uWet: { value: new THREE.Vector4(wet ? 1 : 0, wet?.rough ?? 0.1, wet?.flat ?? 0.9, wet?.shine ?? 1) },
      uWetTint: { value: new THREE.Color(wet?.tint ?? 0xffffff) },
      uShine: { value: new THREE.Vector2(MATTER[look.base].shine ?? 1, MATTER[look.over].shine ?? 1) },
      uGlowPower: { value: look.glow ?? 0 },
    }),
  });
}
