/**
 * Cielo di Cinema 2.0 (D-108): sfumatura, sole o luna, banchi di nuvole che si muovono, stelle, nebulose e aurore, tutto
 * calcolato. La telecamera guarda verso l'orizzonte, quindi è lì che sta il disegno più ricco.
 */
import * as THREE from 'three';
import { UNIFORMS, type Shared, type Triple } from './light';

export type SkyLook = {
  /** Colori dall'alto in basso; `low` è sotto l'orizzonte. */
  zenith: number;
  mid: number;
  horizon: number;
  low: number;
  /** Il disco: quanto è grande (gradi), quanto è acceso e quanto sborda la luce. `phase`: falce di luna, da 0 a 1. */
  sun?: { size: number; color: number; disc: number; glow: number; eclipse?: true };
  /** Nuvole: colore in luce e in ombra, quante (0–1), fra quali altezze (0 orizzonte, 1 zenit), quanto sono strappate, quanto corrono. */
  clouds?: { lit: number; shade: number; cover: number; from: number; to: number; torn: number; speed: number; size?: number };
  stars?: number;
  nebula?: { a: number; b: number; much: number };
  aurora?: { a: number; b: number; much: number };
  /** Lampi dentro le nuvole. */
  storm?: number;
};

export class Sky {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(shared: Shared, readonly look: SkyLook) {
    const { sun, clouds, nebula, aurora } = look;
    const color = (c?: number, k = 1) => ({ value: new THREE.Color(c ?? 0).multiplyScalar(k) });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      defines: { ...(sun ? { SUN: '' } : {}), ...(sun?.eclipse ? { ECLIPSE: '' } : {}), ...(clouds ? { CLOUDS: '' } : {}), ...(look.stars ? { STARS: '' } : {}), ...(nebula ? { NEBULA: '' } : {}), ...(aurora ? { AURORA: '' } : {}), ...(look.storm ? { STORM: '' } : {}) },
      uniforms: {
        ...shared,
        uZenith: color(look.zenith), uMid: color(look.mid), uHorizon: color(look.horizon), uLow: color(look.low),
        uDisc: color(sun?.color, sun?.disc), uGlow: color(sun?.color, sun?.glow), uSize: { value: Math.cos(((sun?.size ?? 1) * Math.PI) / 180) },
        uLit: color(clouds?.lit), uShade: color(clouds?.shade),
        uCloud: { value: new THREE.Vector4(clouds?.cover, clouds?.from, clouds?.to, clouds?.torn) },
        uCloudMove: { value: new THREE.Vector2(clouds?.speed, clouds?.size ?? 1) },
        uStars: { value: look.stars ?? 0 },
        uNebulaA: color(nebula?.a, nebula?.much), uNebulaB: color(nebula?.b, nebula?.much),
        uAuroraA: color(aurora?.a, aurora?.much), uAuroraB: color(aurora?.b, aurora?.much),
        uStorm: { value: look.storm ?? 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vRay;
        void main() {
          vRay = position;
          gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
        }`,
      fragmentShader: /* glsl */ `
        ${UNIFORMS}
        varying vec3 vRay;
        uniform vec3 uZenith, uMid, uHorizon, uLow, uDisc, uGlow, uLit, uShade, uNebulaA, uNebulaB, uAuroraA, uAuroraB;
        uniform vec4 uCloud;
        uniform vec2 uCloudMove;
        uniform float uSize, uStars, uStorm;
        float cloudAt(vec2 p) {
          float a = texture2D(uNoise, p).r, b = texture2D(uNoise, p * 2.7 + .31).g, c = texture2D(uNoise, p * 7.1 - .17).g;
          return a * .58 + b * .29 + c * .13;
        }
        void main() {
          vec3 d = normalize(vRay);
          float h = d.y;
          vec3 c = h > 0. ? mix(mix(uHorizon, uMid, smoothstep(0., .22, h)), uZenith, smoothstep(.16, .85, h)) : mix(uHorizon, uLow, smoothstep(0., -.3, h));
          float around = atan(d.x, -d.z) / 6.2831853;
          #ifdef NEBULA
            {
              vec2 p = vec2(around * 2., h * .75 + .2);
              float warp = texture2D(uNoise, p * .9).r;
              float n = texture2D(uNoise, p + warp * .32).r, m = texture2D(uNoise, p * 2.1 - warp * .22).g, dust = texture2D(uNoise, p * 1.4 + warp * .5 + .4).r;
              float band = smoothstep(.75, 0., abs(h - .16 - around * .5 + (warp - .5) * .5));
              c += (uNebulaA * pow(n, 3.) * 2.6 + uNebulaB * pow(m, 4.) * 2.) * band * smoothstep(.75, .3, dust);
            }
          #endif
          #ifdef STARS
            {
              // Tre strati di stelle, dalle più fitte alle più grandi.
              for (int i = 0; i < 3; i++) {
                float k = 46. + float(i) * 29.;
                vec2 p = vec2(around * 6.2831853 * max(.25, sqrt(1. - h * h)), asin(h)) * k;
                vec2 cell = floor(p), f = fract(p) - .5;
                vec4 r = fract(sin(vec4(dot(cell, vec2(12.99, 78.23)), dot(cell, vec2(39.35, 11.13)), dot(cell, vec2(73.16, 52.24)), dot(cell, vec2(9.15, 27.17)))) * 43758.5453);
                float s = smoothstep(.72 - float(i) * .05, 1., r.x);
                float twinkle = .7 + .3 * sin(uTime * (1. + r.y * 3.) + r.z * 40.);
                float gap = length(f - (r.zw - .5) * .7);
                c += mix(vec3(.6, .78, 1.), vec3(1., .84, .66), r.y) * s * s * twinkle * uStars * (smoothstep(.16, 0., gap) * 1.6 + .02 / (gap * gap * 40. + .2)) * smoothstep(-.05, .1, h);
              }
            }
          #endif
          float facing = max(0., dot(d, uSunView));
          #ifdef SUN
            float disc = smoothstep(uSize, uSize + (1. - uSize) * .12, dot(d, uSunView));
            #ifdef ECLIPSE
              // Un disco nero con la corona di raggi intorno.
              float far = acos(clamp(dot(d, uSunView), -1., 1.)) / acos(uSize);
              vec3 side = normalize(cross(uSunView, vec3(0., 1., 0.)));
              float turn = atan(dot(d, side), dot(d, cross(side, uSunView)));
              float ray = texture2D(uNoise, vec2(turn * .1592 * 3., uTime * .004)).g;
              c += uDisc * smoothstep(.98, 1.03, far) * (.9 * exp(-(far - 1.) * 9.) + .25 * ray * exp(-(far - 1.) * 2.2));
            #else
              c += uDisc * disc;
            #endif
            c += uGlow * (pow(facing, 7.) * .22 + pow(facing, 60.) * .5 + pow(facing, 600.) * 1.1);
            #ifdef ECLIPSE
              c = mix(c, uZenith * .35, disc * .96);
            #endif
          #endif
          #ifdef AURORA
            {
              float w = texture2D(uNoise, vec2(around * 2., uTime * .006)).r * .5 + texture2D(uNoise, vec2(around * 5., uTime * .011)).r * .22;
              float up = h * 2.4 - w - .05;
              float rays = .55 + .45 * texture2D(uNoise, vec2(around * 17. + w, uTime * .02)).g;
              c += mix(uAuroraA, uAuroraB, clamp(up * 1.6, 0., 1.)) * smoothstep(0., .07, up) * exp(-max(0., up) * 4.) * rays;
            }
          #endif
          #ifdef CLOUDS
            {
              float v = clamp((h - uCloud.y) / (uCloud.z - uCloud.y), 0., 1.);
              // Vicino all'orizzonte i banchi sono bassi e larghi, più su si aprono.
              vec2 p = vec2(around * 3. * uCloudMove.y, h * (2.1 - h) * uCloudMove.y) + vec2(uTime * uCloudMove.x * .0016, 0.);
              float n = cloudAt(p);
              float edge = 1. - uCloud.x + v * v * .22 + smoothstep(.12, 0., v) * .1;
              float soft = mix(.3, .1, uCloud.w);
              float a = smoothstep(edge - soft * .35, edge + soft, n) * smoothstep(0., .03, h - uCloud.y) * smoothstep(1., .55, v);
              vec2 toSun = vec2(dot(normalize(vec2(d.x, -d.z)), normalize(vec2(-uSunView.z, -uSunView.x))) * -.035, .03);
              float thick = clamp((cloudAt(p + toSun) - edge) / soft * .75 + .18, 0., 1.);
              vec3 tone = mix(uLit, uShade, thick);
              #ifdef SUN
                // Controluce i bordi si accendono.
                tone += uGlow * pow(facing, 5.) * (1. - a) * 1.3;
              #endif
              #ifdef STORM
                float bolt = step(.985, fract(sin(floor(uTime * 7.) * 12.9898) * 43758.5)) * step(.6, fract(uTime * .13));
                tone += uLit * bolt * uStorm * smoothstep(.35, 0., abs(around - (fract(sin(floor(uTime * .6) * 7.7) * 91.) - .5) * .5)) * n;
              #endif
              #ifdef ECLIPSE
                // Davanti al disco nero passano solo veli sottili.
                a *= 1. - disc * .8;
              #endif
              c = mix(c, tone, a * .96);
            }
          #endif
          // All'orizzonte il cielo entra nella foschia in cui svanisce il resto.
          vec3 haze = mix(uHaze, uHazeSun, facing * facing * facing * .85);
          c = mix(c, haze, smoothstep(.055, -.035, h) * .92);
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  /** Colori cambiati a mano (Graphics Lab). */
  tint(k: { zenith?: THREE.Color; mid?: THREE.Color; horizon?: THREE.Color }) {
    const u = this.mesh.material.uniforms;
    if (k.zenith) u.uZenith.value.copy(k.zenith);
    if (k.mid) u.uMid.value.copy(k.mid);
    if (k.horizon) u.uHorizon.value.copy(k.horizon);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Pianeta o luna grande, con terminatore, atmosfera, fasce o crateri e, se serve, un anello. Sta fermo in cielo. */
export function planet(shared: Shared, { at, r, a, b, rim, light, bands = 0, ring }: { at: Triple; r: number; a: number; b: number; rim: number; light: Triple; bands?: number; ring?: number }): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...shared, uAt: { value: new THREE.Vector3(...at) }, uR: { value: r }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uRim: { value: new THREE.Color(rim) }, uLight: { value: new THREE.Vector3(...light).normalize() }, uBands: { value: bands }, uRing: { value: new THREE.Color(ring ?? 0) } },
    defines: ring === undefined ? {} : { RING: '' },
    vertexShader: /* glsl */ `
      uniform vec3 uAt;
      uniform float uR;
      varying vec2 vAt;
      void main() {
        vAt = position.xy * 2.6;
        vec4 p = viewMatrix * vec4(cameraPosition + uAt, 1.);
        p.xy += vAt * uR;
        gl_Position = (projectionMatrix * p).xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      varying vec2 vAt;
      uniform vec3 uA, uB, uRim, uLight, uRing;
      uniform float uBands;
      void main() {
        float d = length(vAt);
        vec4 c = vec4(0.);
        if (d < 1.) {
          vec3 n = vec3(vAt, sqrt(1. - d * d));
          vec2 p = vec2(atan(n.x, n.z) / 6.2831853 + uTime * .0006, n.y * .5);
          float warp = texture2D(uNoise, p * vec2(2., 3.)).r;
          // A fasce se è di gas; se no mari, terre e vortici di nuvole.
          float soil = texture2D(uNoise, p * 2.3 + .3).r * .7 + texture2D(uNoise, p * 7.).g * .3;
          vec2 swirl = vec2(texture2D(uNoise, p * 3.1).r, texture2D(uNoise, p * 3.1 + .47).r) - .5;
          float cloud = smoothstep(.5, .86, texture2D(uNoise, p * vec2(2.2, 3.4) + swirl * .34).r * .66 + texture2D(uNoise, p * vec2(7., 10.) + swirl * .6).g * .44);
          float k = uBands > 0. ? texture2D(uNoise, vec2(p.x * .6 + warp * .05, p.y * uBands + warp * .12)).r : smoothstep(.5, .66, soil) * .3 + cloud * .9;
          float lit = smoothstep(-.12, .75, dot(n, uLight));
          float edge = pow(1. - n.z, 2.6);
          c = vec4(mix(uA, uB, k) * (lit * 1.15 + .025) + uRim * edge * (lit * 1.4 + .1), 1.);
          // Di notte, sulle terre, si accendono le città.
          if (uBands == 0.) c.rgb += vec3(1., .66, .3) * smoothstep(.55, .7, soil) * (1. - cloud) * smoothstep(.1, 0., lit) * smoothstep(.62, .9, texture2D(uNoise, p * 31.).g) * 1.3;
        } else {
          float halo = exp(-(d - 1.) * 11.) * smoothstep(-.5, .7, dot(vAt / d, uLight.xy));
          c = vec4(uRim * halo * .8, 0.);
        }
        #ifdef RING
          vec2 q = vec2(vAt.x * .94 + vAt.y * .34, (vAt.y * .94 - vAt.x * .34) * 4.2);
          float far = length(q);
          float band = smoothstep(1.35, 1.42, far) * smoothstep(2.35, 2.2, far) * (.45 + .55 * texture2D(uNoise, vec2(far * .8, .5)).g);
          bool front = q.y < 0. || d > 1.;
          if (front) c = mix(c, vec4(uRing, 1.), band * .75 * (d < 1. ? .9 : 1.));
        #endif
        gl_FragColor = vec4(c.rgb, c.a);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  mesh.userData.own = true;
  return mesh;
}
