/**
 * Pittura del corpo di Cinema 3.0 (D-110). Pelle, viso e tute aderenti non sono geometria: si dipingono una volta sola
 * per personaggio, dalla scheda grafica, sulla mappa del corpo (a sinistra il corpo, a destra la testa). Le forme sono
 * descritte sul corpo neutro, in metri, così una cucitura o un sopracciglio cadono al posto giusto su ogni corporatura.
 *
 * Il risultato sono tre immagini: colore e luce propria; rilievo, ruvidità e metallo; trama e tipo di superficie.
 */
import * as THREE from 'three';
import type { BodyLibrary } from './body';
import { MATTER3, weaveAt, type Matter, type MatterName } from './matter';

/** Forme che ritagliano uno strato, oltre ai limiti di altezza e braccio. */
export const SHAPES = ['tutto', 'fianchi', 'centro', 'scollo', 'fascia', 'esterno', 'disco', 'zigzag', 'anelli', 'meta', 'spalle', 'domino', 'bavaglio', 'calotta', 'interno', 'punta', 'guancia', 'quadri', 'rombo', 'muscoli'] as const;
export type Shape = (typeof SHAPES)[number];
/** Disegni che riempiono uno strato. */
export const PATTERNS = ['pieno', 'piastre', 'squame', 'crepe', 'circuiti', 'rune', 'macchie', 'stelle', 'puntini', 'fiamme', 'tigre', 'saetta', 'tatuaggio', 'piume', 'sfuma', 'esagoni', 'vene', 'mimetica', 'rombi', 'gocce', 'righe', 'scanalature', 'ramo'] as const;
export type Pattern = (typeof PATTERNS)[number];

/** Uno strato di pittura: dove, che disegno, che materiale. Le misure sono in metri sul corpo neutro. */
export type Layer = {
  /** Altezze da terra (il corpo neutro è alto 1,80) e tratto di braccio (0 spalla, 0,28 gomito, 0,52 polso, 0,7 dita). */
  y?: [number, number];
  arm?: [number, number];
  shape?: Shape;
  s?: [number, number?, number?, number?];
  /** 1 solo davanti, −1 solo dietro; `side` 1 solo a sinistra del personaggio, −1 solo a destra. */
  front?: number;
  side?: number;
  pattern?: Pattern;
  /** Fittezza, grossezza, seme, forza del disegno. */
  q?: [number, number?, number?, number?];
  color: number;
  matter?: MatterName;
  glow?: number;
  /** Rilievo in millimetri (negativo: incavo). */
  relief?: number;
  /** Bordino lungo il contorno: larghezza in metri, colore, luce. */
  edge?: [width: number, color: number, glow?: number];
};
export type FacePaint = {
  skin: number;
  /** Materiale della pelle: chi non è umano ha roccia, squame, pelo… */
  matter?: MatterName;
  /** Forza dei toni naturali (guance, labbra, palpebre): 0 per chi non è umano. */
  human: number;
  lips?: number;
  lipstick?: number;
  blush: number;
  age: number;
  freckles: number;
  freckleColor?: number;
  freckleGlow?: number;
  /** Sopracciglia: colore, spessore (0 nessuna), altezza, inclinazione (+ arrabbiata), lunghezza. */
  brow: number;
  browThick: number;
  browLift: number;
  browTilt: number;
  /** Ombra di barba e di capelli rasati, 0…1. */
  stubble: number;
  stubbleColor: number;
  scalp: number;
  scalpColor: number;
  /** Ombretto e riga intorno agli occhi. */
  shadow: number;
  shadowColor: number;
  liner: number;
  /** Bagliore diffuso della pelle. */
  glow: number;
};
export type EyePaint = { iris: number; ring?: number; white: number; pupil: number; pupilSize: number; /** 0 tonda, 1 verticale, 2 orizzontale, 3 senza iride (occhio pieno), 4 obiettivo, 5 stella */ kind: number; glow: number; size: number };
export type Paint = { face: FacePaint; eyes: [EyePaint, EyePaint]; layers: Layer[]; seed: number };

/** Dove stanno le iridi nella mappa: il centro (sinistro, destro) e il raggio, in coordinate della mappa. */
export const IRIS = { at: [[0.415, 0.35], [0.415, 0.6]] as const, r: [0.05, 0.1] as const };

const NOISE = /* glsl */ `
  float h1(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  // Otto angoli del cubo, quattro per volta: lo stesso conto di h1, ma la scheda grafica lo prepara in metà tempo.
  vec4 h4(vec4 x, vec4 y, float z) { vec4 d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32); return fract((x + y + d * 2.) * (z + d)); }
  float vn(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    vec4 x = fract((i.x + vec4(0., 1., 0., 1.)) * .1031), y = fract((i.y + vec4(0., 0., 1., 1.)) * .1031);
    vec4 m = mix(h4(x, y, fract(i.z * .1031)), h4(x, y, fract((i.z + 1.) * .1031)), f.z);
    vec2 l = mix(m.xy, m.zw, f.y); return mix(l.x, l.y, f.x);
  }
  float fbm(vec3 p) { return vn(p) * .5 + vn(p * 2.03 + 7.) * .25 + vn(p * 4.1 + 3.) * .125 + vn(p * 8.2 + 11.) * .0625 + .03; }
  // Celle: distanza dal centro, distanza dal bordo, numero della cella.
  vec3 cells(vec3 p) {
    vec3 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
    for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
      vec3 o = vec3(x, y, z), r = o + h3(i + o) - f; float d = dot(r, r);
      if (d < a) { b = a; a = d; id = h1(i + o + 5.); } else if (d < b) b = d;
    }
    return vec3(sqrt(a), sqrt(b) - sqrt(a), id);
  }
  float band(float x, float w, float s) { return 1. - smoothstep(w - s, w + s, abs(x)); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
`;

const VERTEX = /* glsl */ `
  attribute vec3 aCampi;
  varying vec3 vP, vN, vC;
  varying vec2 vU;
  void main() { vP = position; vN = normal; vC = aCampi; vU = uv; gl_Position = vec4(uv.x * 2. - 1., uv.y * 2. - 1., 0., 1.); }
`;

/**
 * Ogni passaggio scrive colore, superficie, rilievo e trama; il quarto numero dice quanto copre ciò che c'era. Con `OUT` ne
 * scrive una sola: vedi `split` in `Painter`.
 */
const HEAD = /* glsl */ `
  precision highp float;
  precision highp int;
  #ifdef OUT
    layout(location = 0) out vec4 oOnly;
    vec4 oColor, oSurf, oHeight, oWeave;
    #if OUT == 0
      #define DONE oOnly = oColor;
    #elif OUT == 1
      #define DONE oOnly = oSurf;
    #elif OUT == 2
      #define DONE oOnly = oHeight;
    #else
      #define DONE oOnly = oWeave;
    #endif
  #else
    layout(location = 0) out vec4 oColor;
    layout(location = 1) out vec4 oSurf;
    layout(location = 2) out vec4 oHeight;
    layout(location = 3) out vec4 oWeave;
    #define DONE
  #endif
  varying vec3 vP, vN, vC;
  varying vec2 vU;
  uniform float uSeed;
  ${NOISE}
  const vec3 EYE = vec3(.031, 1.685, .128);

  // Attaccatura dei capelli: positivo dentro il cuoio capelluto.
  float hairline(vec3 p) {
    float a = abs(atan(p.x, p.z - .045)) * 57.2958;
    float y = mix(1.756, 1.742, smoothstep(0., 42., a));
    y = mix(y, 1.706, smoothstep(44., 66., a));
    y = mix(y, 1.668, smoothstep(66., 84., a));
    y = mix(y, 1.625, smoothstep(112., 128., a));
    y = mix(y, 1.598, smoothstep(128., 176., a));
    float ear = length((p.zy - vec2(.032, 1.662)) * vec2(1., .72)) - .03;
    return min(p.y - y, max(ear, smoothstep(118., 100., a) * -9. + 8.9) );
  }
`;

/** La pelle e il viso. */
const SKIN = /* glsl */ `
  ${HEAD}
  uniform vec3 uSkin, uLips, uBrow, uFreckle, uStubble, uScalp, uShadow;
  uniform vec4 uSkinSurf, uFaceA, uFaceB, uFaceC, uFaceD;
  vec3 faceSkin(vec3 p, vec3 n, inout float h, inout float glow, inout float rough, float human) {
    vec3 c = uSkin; float ax = abs(p.x), head = smoothstep(1.52, 1.57, p.y);
    vec2 e = vec2(ax, p.y) - EYE.xy;
    float front = smoothstep(.02, .07, p.z) * head;
    // Chiazze leggere, sangue sotto la pelle, parti più esposte.
    c *= .93 + .14 * fbm(p * 38. + uSeed); c *= mix(vec3(1.), vec3(1.05, .97, .95), vn(p * 14. + 3.) * .6 * human);
    float cheek = exp(-dot(vec2(ax - .046, p.y - 1.648) / vec2(.021, .017), vec2(ax - .046, p.y - 1.648) / vec2(.021, .017))) * front;
    float nose = exp(-dot(vec2(ax, p.y - 1.646) / vec2(.017, .012), vec2(ax, p.y - 1.646) / vec2(.017, .012))) * smoothstep(.13, .15, p.z);
    float ear = smoothstep(.074, .082, ax) * smoothstep(1.6, 1.63, p.y) * smoothstep(1.72, 1.7, p.y) * step(1.55, p.y);
    float joint = exp(-pow((vC.x - .28) / .03, 2.)) * step(.5, vC.z) * smoothstep(.2, -.6, n.z) + exp(-pow((p.y - .52) / .04, 2.)) * smoothstep(0., .8, n.z) * (1. - step(.5, vC.z)) + smoothstep(.56, .62, vC.x) * .8 * step(.5, vC.z);
    float warm = (cheek * .55 + nose * .5 + ear * .7 + joint * .35) * uFaceA.x * human;
    c = mix(c, c * vec3(1.12, .66, .6), clamp(warm, 0., 1.));
    c = mix(c, c * vec3(.9, .8, .86), exp(-dot((e + vec2(-.002, .017)) / vec2(.017, .007), (e + vec2(-.002, .017)) / vec2(.017, .007))) * front * (.25 + uFaceA.y * .5) * human);
    // Labbra.
    float lx = ax / .0275, up = 1.6133 + .0125 * pow(max(0., 1. - lx * lx), .7) * (1. - .16 * exp(-pow(ax / .0045, 2.))) + .0012, lo = 1.6122 - .0125 * pow(max(0., 1. - lx * lx * 1.15), .62);
    float lip = smoothstep(-.0012, .0012, min(up - p.y, p.y - lo)) * step(ax, .0275) * smoothstep(.1, .125, p.z) * human;
    vec3 lc = mix(c * vec3(.94, .58, .56), uLips, uFaceD.x); lc *= .88 + .2 * vn(vec3(p.x * 900., p.y * 90., 1.)); lc *= 1. - .72 * smoothstep(.0026, 0., abs(p.y - 1.6128 + ax * ax * 1.5));
    c = mix(c, lc, lip); rough = mix(rough, .34 - .1 * uFaceD.x, lip);
    c *= 1. - .55 * smoothstep(.006, .0, length(vec2(ax - .0265, p.y - 1.6125))) * step(.1, p.z) * human;
    // Efelidi: fitte su naso e guance, rade altrove.
    if (uFaceA.z > 0.) { float where = clamp(max(exp(-pow((p.y - 1.656) / .022, 2.)) * front, .28), 0., 1.); vec3 k = cells(p * 260. + fbm(p * 400.) * .9); float f = smoothstep(.16 + .3 * k.z, .05, k.x) * step(1. - uFaceA.z * where, fract(k.z * 7.3)); f *= (.35 + .65 * k.z) * (1. - lip); c = mix(c, uFreckle, f * (.5 + .5 * min(1., uFaceD.w))); glow += f * uFaceD.w; }
    // Rughe.
    if (uFaceA.y > 0.) {
      float w = 0.;
      w += smoothstep(.0016, .0, abs(fract((p.y - 1.722 + .004 * sin(p.x * 60.) + .002 * vn(p * 90.)) / .0115) - .5) * .0115) * smoothstep(1.722, 1.73, p.y) * smoothstep(1.765, 1.755, p.y) * smoothstep(.055, .02, ax) * .7;
      w += smoothstep(.0022, .0, abs(ax - (.021 + (1.648 - p.y) * .42))) * smoothstep(1.608, 1.62, p.y) * smoothstep(1.652, 1.64, p.y);
      w += smoothstep(.0014, .0, abs(fract(atan(e.y, e.x - .012) * 5.) - .5) * .012) * smoothstep(.018, .024, e.x) * smoothstep(.042, .03, e.x) * smoothstep(.014, .004, abs(e.y)) * .8;
      w += smoothstep(.0016, .0, abs(length(e * vec2(1., 1.5) + vec2(0., .004)) - .0262)) * step(e.y, -.006) * .8;
      w += smoothstep(.0015, 0., abs(ax - .007)) * smoothstep(1.698, 1.703, p.y) * smoothstep(1.718, 1.712, p.y) * .8;
      w *= smoothstep(.12, .9, uFaceA.y) * front * human; h -= w * 1.1; c *= 1. - w * .32;
    }
    // Occhi: ombretto, riga, attaccatura delle ciglia.
    float lid = length(e * vec2(1., 1.35)) - .0165;
    float eyeZone = front * step(.07, p.z);
    c = mix(c, uShadow, smoothstep(.016, .001, lid) * smoothstep(-.006, .004, e.y) * uFaceC.z * eyeZone);
    float line = smoothstep(.0035, .0005, abs(lid + .0035)) * eyeZone * (e.y > -.002 ? 1. : .45); c = mix(c, vec3(.02, .014, .014), clamp(line * (uFaceC.w * .9 + .25 * human), 0., 1.));
    // Sopracciglia: peli sottili inclinati verso l'esterno.
    if (uFaceB.x > 0.) {
      float bt = clamp((ax - .0095) / .0425, 0., 1.), by = 1.7075 + uFaceB.y + .0052 * sin(bt * 2.5) + uFaceB.z * (bt - .45) * .016 - .006 * bt * bt;
      float w = uFaceB.x * .0046 * (1. - .7 * bt * bt) * smoothstep(-.1, .2, bt + .05), d = abs(p.y - by) - w;
      float lean = mix(1.5, .25, bt), hair = vn(vec3((ax - (p.y - by) * lean) * 1500., (p.y - by) * 170. + ax * 60., 2.)), root = smoothstep(.0, .18, bt);
      float m = smoothstep(.0021, -.0021, d + (hair - .5) * .0042) * smoothstep(.054, .046, ax) * smoothstep(.0065, .0125, ax + hair * .002) * front;
      m *= .45 + .55 * hair * (1.15 + .2 * root); c = mix(c, uBrow * (.7 + .5 * hair), clamp(m * 1.12, 0., 1.)); h += m * (.12 + .2 * hair); rough = mix(rough, .6, m);
    }
    // Barba rasata e capelli rasati.
    float beard = smoothstep(1.666, 1.622, p.y - .024 * smoothstep(.03, .068, ax)) * smoothstep(1.545, 1.566, p.y) * smoothstep(-.005, .03, p.z) * (1. - lip) * (1. - exp(-pow(length(vec2(ax, (p.y - 1.5985) * 1.6)) / .009, 2.)) * .8);
    beard = max(beard * smoothstep(1.652, 1.636, p.y - .026 * smoothstep(.028, .056, ax)), smoothstep(.0055, .002, abs(p.y - 1.632 + ax * .18)) * smoothstep(.03, .022, ax) * front);
    float grain = smoothstep(.62, .2, cells(p * 820.).x) * (.5 + .5 * vn(p * 300.));
    c = mix(c, uStubble, clamp(beard * (min(uFaceB.w, 1.) * (.42 + .5 * grain) * (.75 + .5 * vn(p * 60.)) + max(uFaceB.w - 1., 0.) * 2.4), 0., .96));
    float crown = smoothstep(-.002, .01, hairline(p)) * head; c = mix(c, uScalp, crown * min(1., uFaceC.x * (.86 + .28 * grain))); h += crown * uFaceC.x * grain * .25; rough = mix(rough, .7, crown * uFaceC.x * .7);
    return c;
  }

  void main() {
    vec3 p = vP, n = normalize(vN);
    float h = 0., glow = uFaceC.y, rough = uSkinSurf.x, human = uFaceA.w, weave = uSkinSurf.z, metal = uSkinSurf.y;
    vec3 c = faceSkin(p, n, h, glow, rough, human);
    // La fronte e il naso sono un po' più lucidi, le guance meno.
    if (human > .5) rough -= .09 * smoothstep(.03, 0., abs(p.x)) * smoothstep(1.64, 1.66, p.y) * step(.1, p.z);
    // Dentro la bocca.
    if (vU.x > .375 && vU.x < .47 && vU.y > .855) { c = mix(vec3(.2, .03, .03), vec3(.3, .06, .06), human * .5) * .3; glow = 0.; rough = .5; }
    vec3 px = dFdx(p), py = dFdy(p); vec2 ux = dFdx(vU), uy = dFdy(vU);
    oColor = vec4(c, 1.); oSurf = vec4(rough, metal, glow, 1.); oWeave = vec4(weave, 0., 0., 1.);
    oHeight = vec4(h, length(px) / max(length(ux), 1e-6), length(py) / max(length(uy), 1e-6), 1.);
    DONE
  }
`;

/** Uno strato sopra a ciò che c'è già. */
const LAYER = /* glsl */ `
  ${HEAD}
  uniform vec4 uLayer[7];
  // Coordinate stese di una parte del corpo: braccia lungo l'arto, il resto davanti e di lato.
  vec2 flat2(vec3 p, vec3 n, vec3 c) {
    if (c.z > .5) return vec2(atan(n.z, n.y * .7 + abs(n.x) * .7 * sign(n.y + .001)) * .045, c.x);
    return abs(n.z) > abs(n.x) * .9 ? p.xy : vec2(p.z * sign(p.x) + .4, p.y);
  }

  float runes(vec2 u, float thick) {
    vec2 i = floor(u), f = fract(u) - .5; float d = 9.;
    for (int k = 0; k < 3; k++) {
      vec3 r = h3(vec3(i, float(k) + uSeed)), q = h3(vec3(i, float(k) + 9. + uSeed));
      vec2 a = vec2(floor(r.x * 3.) - 1., floor(r.y * 3.) - 1.) * vec2(.22, .34), b = vec2(floor(q.x * 3.) - 1., floor(q.y * 3.) - 1.) * vec2(.22, .34);
      if (distance(a, b) < .1) b = a + vec2(.22, .3);
      d = min(d, seg(f, a, b));
    }
    return 1. - smoothstep(thick, thick + .05, d);
  }
  float circuits(vec2 u, float thick, float seed) {
    float m = 0.;
    vec2 i = floor(u), f = fract(u) - .5; float r = h1(vec3(i, seed)), d = 9.;
    vec2 g = r < .5 ? f : vec2(-f.x, f.y);
    d = r < .28 ? abs(f.x) : r < .5 ? min(seg(f, vec2(0., -.5), vec2(0., 0.)), seg(f, vec2(0.), vec2(.5, .5))) : r < .72 ? min(seg(g, vec2(0., -.5), vec2(0.)), seg(g, vec2(0.), vec2(.5, .5))) : r < .86 ? seg(f, vec2(0., -.5), vec2(0.)) : 9.;
    m = 1. - smoothstep(thick, thick + .07, d);
    if (r > .72 && r < .86) m = max(m, 1. - smoothstep(.13, .19, length(f)) - (1. - smoothstep(.04, .09, length(f))));
    return m;
  }

  // Quanto un punto è dentro la forma dello strato, in metri.
  float zone(int kind, vec3 p, vec3 n, vec3 c, vec4 box, vec4 s) {
    float d = min(min(p.y - box.x, box.y - p.y), min(c.x - box.z, box.w - c.x));
    float ax = abs(p.x);
    if (kind == 1) d = min(d, ax - s.x - s.y * cos((p.y - s.z) * 9.));
    else if (kind == 2) d = min(d, s.x + s.y * (p.y - s.z) - ax);
    else if (kind == 3) d = min(d, (p.y - s.x - ax * s.y) * .7);
    else if (kind == 4) d = min(d, s.y - abs(p.y - s.z - p.x * s.x) / sqrt(1. + s.x * s.x));
    else if (kind == 5) d = min(d, (n.x * sign(p.x) - s.x) * .05);
    else if (kind == 6) d = min(d, s.z - length(vec2(s.w > .5 ? ax : p.x, p.y) - s.xy));
    else if (kind == 7) { float t = (p.y - s.z) * s.y; d = min(d, s.w - abs((s.x > 0. ? ax : p.x) - abs(s.x) - (abs(fract(t) - .5) * 2. - .5) * .05) * .75); }
    else if (kind == 8) { float t = c.z > .5 ? c.x : p.y; d = min(d, s.y - abs(fract(t / s.x + s.z) - .5) * s.x); }
    else if (kind == 9) d = min(d, (p.x + s.x) * (s.y < 0. ? -1. : 1.));
    else if (kind == 10) d = min(d, (p.y - s.x + ax * s.y) * .8);
    else if (kind == 11) { vec2 q = vec2(ax, p.y) - EYE.xy; float e = length(q * vec2(.85, 1.25)) - s.x; e = min(e, max(abs(q.y - .004) - .013, ax - .03)); d = min(d, max(-e, 0.) - max(e, 0.)); d = min(d, p.z - .07); }
    else if (kind == 12) d = min(d, min((s.x - p.y + ax * s.y), p.z - .0));
    else if (kind == 13) d = min(d, hairline(p) + s.x);
    else if (kind == 14) d = min(d, (s.x - n.x * sign(p.x)) * .05);
    else if (kind == 15) d = min(d, (s.y - p.y + s.x - ax * s.z) * .6);
    else if (kind == 16) d = min(d, s.z - length(vec3(p.x - s.x, p.y - s.y, 0.)));
    else if (kind == 17) { vec2 u = flat2(p, n, c) / s.x; vec2 f = fract(u) - .5; d = min(d, f.x * f.y * s.x); }
    else if (kind == 18) d = min(d, s.z - abs(p.x) * s.w - abs(p.y - s.y));
    else if (kind == 19) d = min(d, (c.y * .05 - s.x) * 4.);
    return d;
  }

  // Disegno dello strato: quanto copre (x), rilievo (y), sfumatura del colore (z), luce (w).
  // Il motivo è deciso quando si prepara il programma: tutti insieme ci mettevano secondi, uno per volta un attimo.
  const int motif = MOTIF;
  vec4 design(vec3 p, vec3 n, vec3 c, vec4 q) {
    vec2 u = flat2(p, n, c);
    float f = q.x, t = q.y, sd = q.z + uSeed;
    vec3 fa = motif == 3 ? p * f * 1.7 + sd : motif == 6 ? p * f : motif == 9 ? vec3(p.x * 9., p.y * 5. - 3., p.z * 9.) + sd : motif == 10 ? p * 11. + sd : motif == 12 || motif == 17 ? p * f + sd : vec3(p.x * f, 1., p.z * f) + sd;
    if (motif == 11 || motif == 16) fa = p * f + (vn(p * f * 3. + sd) - .5) * (motif == 11 ? .9 : .35) + sd;
    float F = fbm(fa);
    vec3 k = vec3(0.);
    if (motif == 1 || motif == 3 || motif == 6 || motif == 7 || motif == 8) k = cells(p * f + sd + (motif == 3 ? (F - .5) * 1.4 : motif == 6 ? (F - .5) * .8 : 0.));
    if (motif == 1) return vec4(1., smoothstep(0., .1, k.y), .86 + k.z * .28, 1.);
    if (motif == 3) { float m = (1. - smoothstep(t * .5, t, k.y)) * smoothstep(.25, .5, vn(p * f * .45 + sd + 4.) + q.w); return vec4(m, -m, 1., m); }
    if (motif == 6) { float m = smoothstep(t + .05, t - .05, k.x); return vec4(m, m * .4, .85 + k.z * .3, m); }
    if (motif == 7) { float a = k.x, star = smoothstep(.1 * (1. + k.z * t), .03, a) + .25 * smoothstep(.3, .05, a) * k.z; return vec4(clamp(star, 0., 1.), 0., 1., 1.); }
    if (motif == 8) { float m = smoothstep(t * (.5 + k.z * .8), t * (.3 + k.z * .5), k.x) * step(.25, k.z); return vec4(m * .9, 0., 1., m); }
    if (motif == 2 || motif == 13) {
      // Scaglie e piume: file sfalsate, ognuna sopra quella più in basso.
      bool feather = motif == 13; vec2 w = u * vec2(f, feather ? f * .55 : f); float row = floor(w.y), sh = 0., tone = .8;
      for (int r = 0; r < 3; r++) {
        float y = row + float(r); vec2 g = vec2(fract(w.x + mod(y, 2.) * .5) - .5, w.y - y); float d = length(g * (feather ? vec2(1.35, .68) : vec2(1.1, .72)));
        if (d < .7 && sh == 0.) { sh = 1. - d; tone = .75 + sh * .45; if (feather) { sh += .12 * sin((g.y * 7. - abs(g.x) * 9.) * 6.28) + .4 * exp(-pow(g.x / .04, 2.)); tone = .8 + .35 * h1(vec3(floor(w.x + mod(y, 2.) * .5), y, sd)) + (1. - d) * .1; } }
      }
      return vec4(1., sh * 1.3, tone, 1.);
    }
    if (motif == 4) { float m = max(circuits(u * f, t, sd), circuits(u * f * .5 + 7.3, t * .6, sd + 3.)); return vec4(m, -m, 1., m); }
    if (motif == 5) { float m = runes(u * vec2(f, f * .7) + vec2(.5, 0.), t); return vec4(m, -m, 1., m); }
    if (motif == 9) { float h = (p.y - t) * f, w = F * 1.7 - .55; float m = smoothstep(-.05, .05, w - h); return vec4(m, m * .5, mix(1.25, .7, smoothstep(0., .7, w - h)), m); }
    if (motif == 10) { float w = sin((u.y * f + (F - .5) * 5.) * 6.28) + sin(u.x * 30. + sd) * .25; float m = smoothstep(1. - t - .12, 1. - t + .12, w); return vec4(m, 0., 1., m); }
    if (motif == 11 || motif == 16) {
      // Saette e vene: linee dove il rumore cambia segno, che si diramano.
      float a = abs(F - .48), b = abs(fbm(fa * 2.3 + 9.) - .48);
      float m = max(smoothstep(t, t * .25, a), .8 * smoothstep(t * .7, t * .1, b) * smoothstep(t * 7., t * 1.5, a)); float halo = smoothstep(t * 6., 0., a) * .22;
      return vec4(max(m, halo), m * .6, 1. + m * .5, m + halo * .5);
    }
    if (motif == 12) { float a = sin(fa.x * 2. + 2.5 * sin(fa.y * 1.3 + F * 3.)) * cos(fa.y * 2.2 + 2. * cos(fa.x * 1.1 + fa.z)); float m = smoothstep(t + .05, t - .05, abs(a - .25)); return vec4(m, 0., 1., m); }
    if (motif == 14) { float m = smoothstep(t, t + 1. / max(f, .01), p.y); if (q.w < 0.) m = 1. - m; return vec4(m, 0., 1., m); }
    if (motif == 15) { vec2 w = u * f; vec2 r = vec2(1., 1.732), h = r * .5, a = mod(w, r) - h, b = mod(w - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 id = w - g; g = abs(g); float e = .5 - max(g.x, dot(g, normalize(r))); float on = h1(vec3(floor(id * 3.), sd)); float m = smoothstep(t * .4, t, e); return vec4(q.w > .5 ? (1. - m) : m, m, .75 + on * .45, q.w > .5 ? 1. - m : on); }
    if (motif == 17) { float m = smoothstep(t - .02, t + .02, F); return vec4(m, 0., 1., m); }
    if (motif == 18) { vec2 w = vec2(u.x + u.y * .5, u.x - u.y * .5) * f; vec2 g0 = floor(w); float m = mod(g0.x + g0.y, 2.); vec2 g = abs(fract(w) - .5); return vec4(m, min(.5 - g.x, .5 - g.y) * 2., 1., m); }
    if (motif == 19) { float m = smoothstep(-.004, .004, p.y - q.w + F * t); return vec4(m, m, 1., m); }
    if (motif == 22) {
      // Fulmine che si dirama: un tronco spezzato che scende dal centro (q.x altezza, q.w centro di lato) e rami ai lati.
      vec2 w = vec2(p.x - q.w, (f - p.y)) / .05; float m = 0., halo = 0., along = w.y; float z0 = (vn(vec3(floor(along * 5.), sd, 1.)) - .5), z1 = (vn(vec3(floor(along * 5.) + 1., sd, 1.)) - .5); float x0 = mix(z0, z1, fract(along * 5.)) * .55;
      float d0 = abs(w.x - x0), on = smoothstep(-1.15, -.95, along) * smoothstep(1.15, .9, along); m = smoothstep(t * (1.25 - .5 * abs(along)), 0., d0) * on; halo = smoothstep(.55, 0., d0) * on;
      for (int i = 0; i < 6; i++) {
        float h = -.8 + float(i) * .32, si = mod(float(i), 2.) * 2. - 1., a = fract(h * 5.), xs = mix(vn(vec3(floor(h * 5.), sd, 1.)) - .5, vn(vec3(floor(h * 5.) + 1., sd, 1.)) - .5, a) * .55; vec2 r = vec2((w.x - xs) * si, along - h);
        float bend = r.x * .75 + (vn(vec3(r.x * 9., float(i), sd)) - .5) * .28, len = .45 + .3 * vn(vec3(float(i), sd, 7.)); float db = abs(r.y - bend), in_ = step(0., r.x) * smoothstep(len, len * .6, r.x); m = max(m, smoothstep(t * .8 * (1. - r.x / len * .6), 0., db) * in_); halo = max(halo, .7 * smoothstep(.35, 0., db) * in_);
      }
      return vec4(max(m, halo * .32), m * .7, 1. + m * .3, m + halo * .12);
    }
    if (motif == 20) { float w = (t > 1.5 ? (u.x + u.y) : t > .5 ? u.x : u.y) * f; float m = smoothstep(.02, -.02, abs(fract(w) - .5) - .25); return vec4(m, 0., 1., m); }
    if (motif == 21) { float w = (t > .5 ? u.x : u.y) * f; float g = abs(fract(w) - .5) * 2.; return vec4(1., smoothstep(0., .5, g), .8 + .2 * smoothstep(0., .4, g), 1.); }
    return vec4(1., 0., 1., 1.);
  }

  void main() {
    vec3 p = vP, n = normalize(vN);
    vec4 a = uLayer[0], q = uLayer[3], col = uLayer[4], su = uLayer[5], ed = uLayer[6];
    float fs = mod(floor(a.z), 10.) - 1., side = floor(a.z / 10.) - 1.;
    // Sulle gambe la distanza dal braccio non conta: lì vicino a zero lascerebbe macchie.
    vec3 field = p.y < .93 && vC.z < .5 ? vec3(min(vC.x, -.1), vC.yz) : vC;
    float d = zone(int(a.x), p, n, field, uLayer[1], uLayer[2]);
    if (fs != 0.) d = min(d, n.z * fs * .05);
    if (side != 0.) d = min(d, p.x * side);
    // Distanza vera lungo la superficie: sulle spalle, quasi piatte, un bordo in quota si allargherebbe.
    vec2 g = vec2(dFdx(d) / max(length(dFdx(p)), 1e-6), dFdy(d) / max(length(dFdy(p)), 1e-6));
    d /= clamp(length(g), .2, 3.);
    if (d < -.012) discard;
    float m = smoothstep(-.0008, .0008, d);
    vec4 w = design(p, n, vC, q);
    float cover = m * w.x, glow = col.a * w.w, rough = su.x, h = a.w * (a.y > .5 ? w.y * m : smoothstep(-.001, .003, d));
    vec3 c = col.rgb * w.z;
    if (ed.w >= 0. && su.w > 0.) {
      float e = smoothstep(su.w + .0012, su.w - .0012, abs(d)); c = mix(c, ed.rgb, e); glow = mix(glow, ed.w, e); rough = mix(rough, .45, e); cover = max(cover, e);
      h += e * .9 * sqrt(max(0., 1. - pow(d / su.w, 2.)));
    } else if (a.y < .5 && a.w > 0.) { float e = smoothstep(.0013, .0004, abs(d - .006)); h -= e * .35; c *= 1. - e * .22; }
    oColor = vec4(c, 1.) * cover; oSurf = vec4(rough, su.y, glow, 1.) * cover; oHeight = vec4(h, 0., 0., 0.); oWeave = vec4(su.z, 0., 0., 1.) * step(.5, cover);
    DONE
  }
`;

/** Le due iridi, ognuna nel suo riquadro. */
const EYES = /* glsl */ `
  ${HEAD}
  uniform vec3 uIris[2], uRing[2], uWhite[2], uPupil[2];
  uniform vec4 uEye[2], uTone;
  void iris(int e) {
    vec2 q = (vU - vec2(${IRIS.at[0][0]}, e == 0 ? ${IRIS.at[0][1]} : ${IRIS.at[1][1]})) / vec2(${IRIS.r[0]}, ${IRIS.r[1].toFixed(2)});
    vec4 k = uEye[e]; float r = length(q), a = atan(q.y, q.x), kind = k.x, R = k.w;
    // Bianco dell'occhio, rosato verso gli angoli.
    vec3 c = uWhite[e] * (1. - .28 * smoothstep(R, 1., r)); c = mix(c, c * vec3(1., .78, .74), smoothstep(.55, 1., r) * uTone.x * .8);
    float vein = smoothstep(.03, .0, abs(vn(vec3(q * 5., 3.)) - .5)) * smoothstep(.55, .9, r) * uTone.x; c = mix(c, vec3(.5, .12, .1), vein * .3);
    float glow = 0., x = r / R;
    float fibre = .5 + .5 * sin(a * 46. + vn(vec3(a * 6., x * 3., 1.)) * 7.); fibre = mix(fibre, vn(vec3(cos(a), sin(a), x * .2) * 24.), .5);
    vec3 i = uIris[e] * (.55 + .75 * fibre * smoothstep(.2, .6, x)); i = mix(uRing[e] * (1. + .3 * fibre), i, smoothstep(.38, .72, x + fibre * .12));
    i *= 1.15 - .75 * smoothstep(.72, 1., x); i *= 1. + .55 * smoothstep(.2, -.9, q.y / R);
    float pupil = kind == 1. ? length(q * vec2(3.2, .8)) : kind == 2. ? length(q * vec2(.8, 3.)) : kind == 5. ? r * (1. + .45 * cos(a * 5. - 1.57)) : r;
    float pm = smoothstep(k.y * R + .03, k.y * R - .02, pupil);
    if (kind == 4.) { float rings = smoothstep(.06, .02, abs(x - .75)) + smoothstep(.05, .01, abs(x - .45)); i = mix(uIris[e] * .15, uIris[e] * 1.3, rings); pm = smoothstep(.2, .14, x) * .0; i += uIris[e] * smoothstep(.25, .05, x); }
    i = mix(i, uPupil[e], pm);
    float in_ = smoothstep(1.03, .95, x);
    c = mix(c, i, in_); c *= 1. - .45 * smoothstep(.09, 0., abs(x - 1.)) * (kind == 3. ? 0. : 1.);
    glow = k.z * in_ * (1. - pm * .7);
    if (kind == 3.) { c = uIris[e] * (1. + .35 * smoothstep(1., 0., r)); glow = k.z * (.75 + .25 * smoothstep(1., 0., r)); }
    // Ombra della palpebra superiore e puntino di luce.
    c *= 1. - .42 * smoothstep(.05, .62, q.y);
    float spot = smoothstep(.13, .07, length(q - vec2(-.13, .15))) + .5 * smoothstep(.07, .03, length(q - vec2(.14, -.12))); if (kind != 3.) { c = mix(c, vec3(1.), spot * .85); glow = max(glow, spot * .55); }
    oColor = vec4(c, 1.); oSurf = vec4(uTone.y, 0., glow, 1.); oHeight = vec4(0., 1., 1., 1.); oWeave = vec4(0., 0., 0., 1.);
    DONE
  }
  void main() { iris(vC.z > 15. ? 1 : 0); }
`;

/** Secondo passaggio: dal rilievo alla pendenza, e i dati si impacchettano in byte. */
const PACK = /* glsl */ `
  precision highp float;
  layout(location = 0) out vec4 oA;
  layout(location = 1) out vec4 oB;
  layout(location = 2) out vec4 oC;
  uniform sampler2D tColor, tSurf, tHeight, tWeave;
  varying vec2 vU;
  void main() {
    vec2 s = 1. / vec2(textureSize(tHeight, 0));
    vec4 c = texture(tColor, vU), f = texture(tSurf, vU), h = texture(tHeight, vU);
    float l = texture(tHeight, vU - vec2(s.x, 0.)).x, r = texture(tHeight, vU + vec2(s.x, 0.)).x, d = texture(tHeight, vU - vec2(0., s.y)).x, u = texture(tHeight, vU + vec2(0., s.y)).x;
    vec2 g = vec2(r - l, u - d) * .0005 / max(vec2(h.y, h.z) * s, 1e-6);
    g = clamp(g, -2.5, 2.5); vec3 n = normalize(vec3(-g, 1.));
    oA = vec4(sqrt(clamp(c.rgb, 0., 1.)), clamp(f.z * .25, 0., 1.));
    oB = vec4(n.xy * .5 + .5, f.x, f.y);
    oC = vec4(floor(texture(tWeave, vU).x + .5) / 255., 0., 0., 1.);
  }
`;

export type BodyMaps = { color: THREE.Texture; surf: THREE.Texture; weave: THREE.Texture; target: THREE.WebGLRenderTarget; size: number; bytes: number; dispose(): void };

type Pass = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
const value = <T,>(v: T) => ({ value: v });

export class Painter {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly passes: Record<'skin' | 'eyes' | 'pack', Pass[]>;
  /** Un programma per motivo, solo per quelli che servono. */
  private readonly motifs = new Map<number, Pass[]>();
  /** I valori sono comuni a tutti i programmi dello stesso passaggio. */
  private readonly skinU: Record<string, THREE.IUniform>;
  private readonly eyesU: Record<string, THREE.IUniform>;
  private readonly layer = { uSeed: value(0), uLayer: value(Array.from({ length: 7 }, () => new THREE.Vector4())) };
  private readonly newMotif: (motif: number) => Pass[];
  /**
   * Su Windows i browser preparano in anticipo solo i programmi che scrivono un'immagine: quelli che ne scrivono quattro li
   * rifanno al primo disegno, fermando tutto per secondi. Lì se ne scrive una per volta; altrove tutte insieme.
   */
  private readonly split: boolean;
  private work: THREE.WebGLRenderTarget[] = [];

  constructor(private readonly renderer: THREE.WebGLRenderer, body: BodyLibrary) {
    const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    this.split = /direct3d|d3d1/i.test(String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) ?? ''));
    const color = () => value(new THREE.Color());
    const vec = () => value(new THREE.Vector4());
    const pair = () => value([new THREE.Color(), new THREE.Color()]);
    const seed = this.layer.uSeed;
    const { doll, irises } = paperDoll(body);
    const pass = (geometry: THREE.BufferGeometry, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters = {}): Pass[] => (this.split && fragmentShader !== PACK ? [{ OUT: 0 }, { OUT: 1 }, { OUT: 2 }, { OUT: 3 }] : [{}]).map((out) => {
      const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VERTEX, fragmentShader, uniforms, ...more, defines: { ...more.defines, ...out } }));
      m.frustumCulled = false;
      return m;
    });
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    // Colori già moltiplicati per quanto coprono: il rilievo ha copertura zero, quindi si somma.
    this.newMotif = (motif) => pass(doll, LAYER, this.layer, {
      defines: { MOTIF: motif }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.skinU = { uSeed: seed, uSkin: color(), uLips: color(), uBrow: color(), uFreckle: color(), uStubble: color(), uScalp: color(), uShadow: color(), uSkinSurf: vec(), uFaceA: vec(), uFaceB: vec(), uFaceC: vec(), uFaceD: vec() };
    this.eyesU = { uSeed: seed, uTone: vec(), uIris: pair(), uRing: pair(), uWhite: pair(), uPupil: pair(), uEye: value([new THREE.Vector4(), new THREE.Vector4()]) };
    this.passes = {
      skin: pass(doll, SKIN, this.skinU),
      eyes: pass(irises, EYES, this.eyesU),
      pack: pass(triangle, PACK, { tColor: value(null), tSurf: value(null), tHeight: value(null), tWeave: value(null) }, { vertexShader: 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }' }),
    };
  }

  private motif(l: Layer): Pass[] {
    const n = PATTERNS.indexOf(l.pattern ?? 'pieno');
    let p = this.motifs.get(n);
    if (!p) this.motifs.set(n, (p = this.newMotif(n)));
    return p;
  }

  /** Chiede alla scheda grafica di preparare i programmi che servono a questi personaggi, senza aspettare. */
  start(paints: Iterable<Paint>) {
    const s = new THREE.Scene();
    for (const p of paints) for (const l of p.layers) this.motif(l);
    for (const { geometry, material } of [...Object.values(this.passes), ...this.motifs.values()].flat()) s.add(new THREE.Mesh(geometry, material));
    // Un programma vale solo per il tipo di immagine su cui si disegna: va scelta prima.
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.targets(256)[0]);
    this.renderer.compile(s, this.camera);
    this.renderer.setRenderTarget(before);
  }

  /** I fogli di lavoro: uno con quattro immagini, o quattro con una. */
  private targets(size: number): THREE.WebGLRenderTarget[] {
    if (this.work[0]?.height !== size) {
      for (const t of this.work) t.dispose();
      this.work = Array.from({ length: this.split ? 4 : 1 }, () => new THREE.WebGLRenderTarget(size * 2, size, { count: this.split ? 1 : 4, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    }
    return this.work;
  }

  /** `size`: lato di ogni pagina, in punti. */
  paint(p: Paint, size: number): BodyMaps {
    const maps = this.reserve(size);
    this.fill(maps, p);
    return maps;
  }

  /** Immagini ancora vuote: si possono già dare a un materiale, e dipingere dopo. */
  reserve(size: number): BodyMaps {
    const { renderer } = this;
    const target = new THREE.WebGLRenderTarget(size * 2, size, { count: 3, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
    const [color, surf, weave] = target.textures;
    for (const t of [color, surf]) t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    weave.generateMipmaps = false;
    weave.minFilter = weave.magFilter = THREE.NearestFilter;
    return { color, surf, weave, target, size, bytes: size * size * 2 * 4 * 3.66, dispose: () => target.dispose() };
  }

  fill({ target, size }: BodyMaps, p: Paint) {
    const { renderer, passes } = this;
    const work = this.targets(size);
    const before = { target: renderer.getRenderTarget(), auto: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), shade: renderer.shadowMap.autoUpdate, need: renderer.shadowMap.needsUpdate };
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.autoClear = false;
    const draw = (list: Pass[], on: THREE.WebGLRenderTarget[]) => list.forEach((m, i) => { renderer.setRenderTarget(on[i]); this.scene.add(m); renderer.render(this.scene, this.camera); this.scene.remove(m); });
    renderer.setClearColor(new THREE.Color(p.face.skin), 1);
    for (const t of work) { renderer.setRenderTarget(t); renderer.clear(); }
    this.fillSkin(p);
    draw(passes.skin, work);
    for (const l of p.layers) { this.fillLayer(l); draw(this.motif(l), work); }
    draw(passes.eyes, work);
    const u = passes.pack[0].material.uniforms;
    [u.tColor.value, u.tSurf.value, u.tHeight.value, u.tWeave.value] = work.flatMap((t) => t.textures);
    draw(passes.pack, [target]);
    renderer.setRenderTarget(before.target);
    renderer.autoClear = before.auto;
    renderer.shadowMap.autoUpdate = before.shade;
    renderer.shadowMap.needsUpdate = before.need;
    renderer.setClearColor(before.color, before.alpha);
  }

  private fillSkin({ face: f, eyes, seed }: Paint) {
    const u = this.skinU;
    u.uSeed.value = (seed % 97) * 1.37;
    u.uSkin.value.set(f.skin);
    u.uLips.value.set(f.lips ?? f.skin);
    u.uBrow.value.set(f.brow);
    u.uFreckle.value.set(f.freckleColor ?? 0x8a4a2a);
    u.uStubble.value.set(f.stubbleColor);
    u.uScalp.value.set(f.scalpColor);
    u.uShadow.value.set(f.shadowColor);
    const m = MATTER3[f.matter ?? 'pelle'];
    u.uSkinSurf.value.set(m.rough, m.metal, weaveAt(m), 0);
    u.uFaceA.value.set(f.blush, f.age, f.freckles, f.human);
    u.uFaceB.value.set(f.browThick, f.browLift, f.browTilt, f.stubble);
    u.uFaceC.value.set(f.scalp, f.glow, f.shadow, f.liner);
    u.uFaceD.value.set(f.lips === undefined ? 0 : (f.lipstick ?? 0.7), 0, 0, f.freckleGlow ?? 0);
    const e3 = this.eyesU;
    e3.uTone.value.set(f.human, MATTER3.occhio.rough, 0, 0);
    eyes.forEach((e, i) => {
      e3.uIris.value[i].set(e.iris);
      e3.uRing.value[i].set(e.ring ?? e.iris);
      e3.uWhite.value[i].set(e.white);
      e3.uPupil.value[i].set(e.pupil);
      e3.uEye.value[i].set(e.kind, e.pupilSize, e.glow, e.size);
    });
  }

  private fillLayer(l: Layer) {
    const L = this.layer.uLayer.value;
    const mat: Matter = MATTER3[l.matter ?? 'elastico'];
    const [y0, y1] = l.y ?? [-1, 3];
    const [a0, a1] = l.arm ?? [-9, 9];
    const c = new THREE.Color(l.color);
    L[0].set(SHAPES.indexOf(l.shape ?? 'tutto'), PATTERNS.indexOf(l.pattern ?? 'pieno'), (l.front ?? 0) + 1 + ((l.side ?? 0) + 1) * 10, l.relief ?? 0.5);
    L[1].set(y0, y1, a0, a1);
    L[2].set(l.s?.[0] ?? 0, l.s?.[1] ?? 0, l.s?.[2] ?? 0, l.s?.[3] ?? 0);
    L[3].set(l.q?.[0] ?? 20, l.q?.[1] ?? 0.1, l.q?.[2] ?? 0, l.q?.[3] ?? 0);
    L[4].set(c.r, c.g, c.b, (l.glow ?? 0) + (mat.glow ?? 0));
    L[5].set(mat.rough, mat.metal, weaveAt(mat), l.edge?.[0] ?? 0);
    c.set(l.edge?.[1] ?? 0);
    L[6].set(c.r, c.g, c.b, l.edge ? (l.edge[2] ?? 0) : -1);
  }

  dispose() {
    for (const t of this.work) t.dispose();
    for (const m of [...Object.values(this.passes), ...this.motifs.values()].flat()) { m.geometry.dispose(); m.material.dispose(); }
  }
}

/** Il corpo steso sulla mappa, con un orlo in più perché i bordi non lascino righe, e i due riquadri delle iridi. */
function paperDoll(b: BodyLibrary): { doll: THREE.BufferGeometry; irises: THREE.BufferGeometry } {
  const n = b.base.length;
  const tri = b.lods[0];
  const normal = b.normals(b.neutral);
  const P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = [];
  const index: number[] = [];
  const put = (v: number, du = 0, dv = 0) => {
    const a = b.base[v] * 3;
    P.push(b.neutral[a], b.neutral[a + 1], b.neutral[a + 2]);
    N.push(normal[a], normal[a + 1], normal[a + 2]);
    C.push(...b.fields.subarray(b.base[v] * 4, b.base[v] * 4 + 3));
    U.push(b.uv[v * 2] + du, b.uv[v * 2 + 1] + dv);
    return P.length / 3 - 1;
  };
  for (let v = 0; v < n; v++) put(v);
  const edges = new Map<number, [number, number]>();
  for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) {
    const [x, y] = [tri[t + k], tri[t + ((k + 1) % 3)]];
    const back = y * n + x;
    if (edges.has(back)) edges.delete(back);
    else edges.set(x * n + y, [x, y]);
  }
  // Verso l'esterno di ogni bordo.
  const out = new Map<number, [number, number]>();
  let turn = 0;
  for (let t = 0; t < 300; t += 3) { const [a, c, d] = [tri[t] * 2, tri[t + 1] * 2, tri[t + 2] * 2]; turn += Math.sign((b.uv[c] - b.uv[a]) * (b.uv[d + 1] - b.uv[a + 1]) - (b.uv[d] - b.uv[a]) * (b.uv[c + 1] - b.uv[a + 1])); }
  const sign = turn > 0 ? 1 : -1;
  for (const [x, y] of edges.values()) {
    const dx = (b.uv[y * 2] - b.uv[x * 2]) * 2, dy = b.uv[y * 2 + 1] - b.uv[x * 2 + 1];
    const l = Math.hypot(dx, dy) || 1;
    for (const v of [x, y]) { const o = out.get(v) ?? [0, 0]; o[0] += (dy / l) * sign; o[1] -= (dx / l) * sign; out.set(v, o); }
  }
  const rim = new Map<number, number>();
  for (const [v, [x, y]] of out) { const l = Math.hypot(x, y) || 1; rim.set(v, put(v, (x / l) * 0.0025, (y / l) * 0.005)); }
  for (const [x, y] of edges.values()) index.push(x, rim.get(y)!, y, x, rim.get(x)!, rim.get(y)!);
  for (const i of tri) index.push(i);
  const squares: number[] = [];
  IRIS.at.forEach(([cu, cv], e) => {
    const at = P.length / 3;
    for (const [x, y] of [[-1.12, -1.12], [1.12, -1.12], [1.12, 1.12], [-1.12, 1.12]]) { P.push(0, 0, 0); N.push(0, 0, 1); C.push(0, 0, e ? 20 : 10); U.push(cu + x * IRIS.r[0], cv + y * IRIS.r[1]); }
    squares.push(at, at + 1, at + 2, at, at + 2, at + 3);
  });
  const [doll, irises] = [new THREE.BufferGeometry(), new THREE.BufferGeometry()];
  for (const [name, list, size] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aCampi', C, 3]] as const) {
    const a = new THREE.Float32BufferAttribute(list as number[], size);
    doll.setAttribute(name, a);
    irises.setAttribute(name, a);
  }
  doll.setIndex(index);
  irises.setIndex(squares);
  return { doll, irises };
}
