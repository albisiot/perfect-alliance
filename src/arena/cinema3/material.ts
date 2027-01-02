/**
 * Materiale dei personaggi di Cinema 3.0 (D-110): uno solo per tutto il personaggio. Ruvidità, metallo, trama e luce
 * stanno nei punti della superficie (vestiti, capelli, accessori) o nelle immagini dipinte sul corpo (`paint.ts`).
 */
import * as THREE from 'three';
import type { BodyPatch } from '../figures';
import { MATTER3, WEAVES, type Matter } from './matter';
import type { BodyMaps } from './paint';

const perWeave = (pick: (m: Matter) => number, none: number) => WEAVES.map((w) => {
  const all = (Object.values(MATTER3) as Matter[]).filter((m) => m.weave === w);
  return all.length ? all.reduce((s, m) => s + pick(m), 0) / all.length : none;
});
const glslList = (x: number[]) => `float[${x.length}](${x.map((v) => v.toFixed(3)).join(', ')})`;
const FORCE = glslList(perWeave((m) => m.bump, 0.4));
const TILE = glslList(perWeave((m) => m.tile, 6));

export type BodyUniforms = {
  uHit: { value: THREE.Color };
  uHitAmount: { value: number };
  uRim: { value: THREE.Color };
  /** Quanto pulsa la luce propria: 1 è ferma. */
  uPower: { value: number };
};

const VERTEX_HEAD = /* glsl */ `
  #include <common>
  attribute vec2 aUv;
  attribute vec4 aTint, aSurf;
  varying vec2 vAt;
  varying vec4 vTint, vSurf;`;
const FRAGMENT_HEAD = /* glsl */ `
  #include <common>
  varying vec2 vAt;
  varying vec4 vTint, vSurf;
  uniform sampler2D uMapA, uMapB, uMapC;
  uniform mediump sampler2DArray uWeave;
  uniform vec3 uHit, uRim;
  uniform float uHitAmount, uPower;
  float skinK, clothK, hairK, aoK, glowK;
  bool back3;
  const float FORCE[${WEAVES.length}] = ${FORCE};
  const float TILE[${WEAVES.length}] = ${TILE};`;

/** Lettura di colore, ruvidità e trama, una volta sola per punto dello schermo. */
const READ = /* glsl */ `
  vec2 gx = dFdx(vAt), gy = dFdy(vAt);
  bool mapped = vSurf.z > 250.;
  vec3 paint = vTint.rgb * vTint.rgb; glowK = vTint.a * 4.;
  float roughK = vSurf.x / 255., metalK = vSurf.y / 255., weave = vSurf.z;
  aoK = vSurf.w / 255.;
  vec2 relief = vec2(0.), tileAt = vAt; float tileK = 1.; vec2 tileS = vec2(1.);
  if (mapped) {
    vec4 a = textureGrad(uMapA, vAt, gx, gy), b = textureGrad(uMapB, vAt, gx, gy);
    weave = floor(textureLod(uMapC, vAt, 0.).r * 255. + .5);
    paint = a.rgb * a.rgb * paint; glowK = a.a * 4.; roughK = b.z; metalK = b.w; relief = b.xy * 2. - 1.;
    tileS = vec2(2., 1.) * (vAt.x > .5 ? .62 : 2.) * TILE[int(weave)]; tileAt = vAt * tileS;
  }
  vec3 w = textureGrad(uWeave, vec3(tileAt, weave), gx * tileS, gy * tileS).rgb;
  vec2 fine = (w.xy * 2. - 1.) * FORCE[int(weave)];
  skinK = abs(weave - 1.) < .5 ? 1. : 0.; hairK = abs(weave - 12.) < .5 ? 1. : 0.;
  clothK = weave > 1.5 && weave < 3.5 || weave > 4.5 && weave < 5.5 || weave > 17.5 && weave < 18.5 ? 1. : 0.;
  // Il rovescio di gonne e mantelli è la fodera: più scura. Da lontano qualche triangolo semplificato risulta girato:
  // è rovescio solo se lo dice anche la direzione salvata nei punti.
  back3 = !gl_FrontFacing && dot(vNormal, vViewPosition) < 0.;
  if (back3) { paint *= .5; aoK *= .75; glowK *= .5; }
  // Nei capelli i fili si vedono anche nel colore.
  paint *= mix(1., .5 + .8 * w.z, hairK * .85);
  // Da lontano la trama si impasta: quello che perde in rilievo diventa ruvidità.
  float blur = clamp(length(gx * tileS) * 3., 0., 1.); roughK = min(1., roughK + blur * .06 * FORCE[int(weave)]);
  aoK *= mix(1., w.z, min(1., FORCE[int(weave)]));
  diffuseColor.rgb = paint * mix(1., aoK, skinK > .5 ? .8 : .62); roughK = mix(1., roughK, smoothstep(.05, .45, aoK));`;

const NORMAL = /* glsl */ `
  #include <normal_fragment_maps>
  {
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
    vec3 p1 = cross(q1, normal), p0 = cross(normal, q0);
    vec3 T = p1 * gx.x + p0 * gy.x, B = p1 * gx.y + p0 * gy.y;
    float lt = dot(T, T), lb = dot(B, B);
    if (lt > 0. && lb > 0.) {
      T *= inversesqrt(lt) * faceDirection; B *= inversesqrt(lb) * faceDirection;
      vec2 s = relief + fine; normal = normalize(normal * sqrt(max(.1, 1. - dot(s, s) * .5)) + T * s.x + B * s.y);
    }
    // Sul profilo la direzione interpolata può guardare altrove: senza questo i bordi si accendono di puntini bianchi.
    float facing = dot(normal, normalize(vViewPosition)); if (facing < .06) normal = normalize(normal + normalize(vViewPosition) * (.06 - facing));
  }`;

/** La luce entra nella pelle e ne esce poco più in là: l'ombra sfuma verso il rosso. */
const LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  /float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/,
  `float rawNL = dot( geometryNormal, directLight.direction );
	float dotNL = saturate( rawNL );
	vec3 soak = skinK * vec3( .34, .13, .07 ) + hairK * .18 + clothK * .06;
	vec3 irradiance = saturate( ( rawNL + soak ) / ( ( 1. + soak ) * ( 1. + soak ) ) ) * directLight.color;`,
);

export type Maps = { body: BodyMaps | null; weave: THREE.DataArrayTexture };
let blank: THREE.DataTexture | undefined;
const empty = () => (blank ??= Object.assign(new THREE.DataTexture(new Uint8Array([200, 200, 200, 0]), 1, 1), { needsUpdate: true }));

/** `glass`: la parte trasparente del personaggio (vetri, veli, ologrammi). */
export function bodyMaterial3(uniforms: BodyUniforms, maps: Maps, sheen: THREE.Texture | null, patch?: BodyPatch, glass = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMap: sheen, envMapIntensity: 0.8, transparent: glass, depthWrite: !glass, forceSinglePass: !glass });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      uMapA: { value: maps.body?.color ?? empty() }, uMapB: { value: maps.body?.surf ?? empty() }, uMapC: { value: maps.body?.weave ?? empty() }, uWeave: { value: maps.weave },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERTEX_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = aUv; vTint = aTint; vSurf = aSurf;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_HEAD)
      .replace('#include <map_fragment>', READ)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughK;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalK;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ?', '!back3 ?'))
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <lights_physical_pars_fragment>', LIGHTS)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float side3 = 1. - saturate(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += paint * glowK * uPower + uRim * (side3 * side3 * side3) * mix(.26, .05, hairK) * aoK;`)
      // Il cielo dà solo riflessi: la luce diffusa la fanno già le lampade della scena.
      .replace('#include <lights_fragment_maps>', 'radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * aoK;')
      .replace('#include <opaque_fragment>', /* glsl */ `
        // Peluria della stoffa controluce, e riflesso lungo le ciocche.
        outgoingLight += paint * (clothK * .22 * side3 * side3 + hairK * .12 * side3);
        ${glass ? `diffuseColor.a = mix(vSurf.w / 255., 1., side3 * side3 * .8);
        // Velo iridescente: il colore gira con l'angolo, come una bolla di sapone.
        float film = step(.3, metalK) * step(metalK, .4); outgoingLight += film * (.5 + .5 * cos(6.283 * (side3 * 1.3 + normal.y * .35 + vec3(.0, .33, .62)))) * (.10 + .55 * side3) * paint * 1.6;` : ''}
        #include <opaque_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHit, uHitAmount);`);
    patch?.(shader);
  };
  m.customProgramCacheKey = () => `cinema3${patch ? '-luogo' : ''}${glass ? '-vetro' : ''}`;
  return m;
}
