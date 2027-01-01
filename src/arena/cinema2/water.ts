/** Lava, acqua e cascate di Cinema 2.0 (D-108): superfici calcolate che scorrono davvero, senza immagini. */
import * as THREE from 'three';
import type { ArenaMap } from '../maps';
import { merge } from '../scene-kit';
import { AIR, LIGHT, SHADOW_PARS, SHADOW_VERTEX, SHADOW_VERTEX_PARS, UNIFORMS, withLights, type Shared } from './light';

const own = <T extends THREE.Object3D>(o: T): T => {
  o.userData.own = true;
  return o;
};

/** Dalla temperatura (0–1) al colore: nero, rosso cupo, arancione, giallo, quasi bianco. */
export const HEAT = /* glsl */ `
  vec3 heat(float t) {
    vec3 c = mix(vec3(.02, .004, .002), vec3(.5, .03, .004), smoothstep(.0, .3, t));
    c = mix(c, vec3(2.1, .3, .02), smoothstep(.25, .55, t));
    c = mix(c, vec3(4.2, 1.35, .14), smoothstep(.5, .8, t));
    return mix(c, vec3(6.4, 4., 1.5), smoothstep(.8, 1., t));
  }`;
/** Corrente: crosta fredda che si spacca in placche, trascinata, e sotto il magma. Dà temperatura, crosta e rilievo. */
const MAGMA = /* glsl */ `
  ${HEAT}
  vec3 magma(vec2 p, vec2 flow, float t) {
    // Due copie sfasate che si danno il cambio: la corrente scorre senza stirarsi.
    float a = fract(t * .11), b = fract(t * .11 + .5), k = abs(a * 2. - 1.);
    vec2 warp = (vec2(texture2D(uNoise, p * .021 + t * .0021).r, texture2D(uNoise, p * .021 + .5 - t * .0017).r) - .5) * 2.6;
    vec2 pa = p * .052 + warp * .2 - flow * a * .5, pb = p * .052 + warp * .2 - flow * b * .5 + .37;
    float plates = mix(texture2D(uNoise, pa).b, texture2D(uNoise, pb).b, k);
    float small = mix(texture2D(uNoise, pa * 2.9).b, texture2D(uNoise, pb * 2.9).b, k);
    float slow = texture2D(uNoise, p * .011 - flow * t * .006).r;
    float deep = texture2D(uNoise, p * .034 + warp * .1 + t * .004).g;
    float cold = smoothstep(.05, .34, plates) * (.55 + .45 * smoothstep(.02, .3, small));
    cold = clamp(cold * (.35 + .65 * smoothstep(.84, .5, slow)) * 1.3, 0., 1.);
    float temp = mix(.5 + deep * .44, .02 + deep * .18, cold) - small * .06;
    return vec3(clamp(temp, 0., 1.), cold, plates + small * .4);
  }`;

const FLAT_VERTEX = /* glsl */ `
  ${SHADOW_VERTEX_PARS}
  ${UNIFORMS}
  varying vec3 vWorld;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.);
    vec3 objectNormal = vec3(0., 1., 0.);
    vWorld = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
    ${SHADOW_VERTEX}
  }`;

/** Mare di lava. `flow`: verso e forza della corrente; `power`: quanto brilla. */
export function lavaMaterial(shared: Shared, { flow = [0.5, 0.25] as [number, number], power = 1, limits }: { flow?: [number, number]; power?: number; limits?: { value: THREE.Vector4 } } = {}) {
  return new THREE.ShaderMaterial({
    lights: true,
    defines: limits ? { LIMITS: '' } : {},
    uniforms: withLights(shared, { uFlow: { value: new THREE.Vector2(...flow) }, uPower: { value: power }, uLimits: limits ?? { value: new THREE.Vector4() } }),
    vertexShader: FLAT_VERTEX,
    fragmentShader: /* glsl */ `
      ${SHADOW_PARS}
      ${UNIFORMS}
      ${AIR}
      ${LIGHT}
      ${MAGMA}
      uniform vec2 uFlow;
      uniform vec4 uLimits;
      uniform float uPower;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        vec3 m = magma(p, uFlow, uTime);
        vec2 e = vec2(.22, 0.);
        float dx = magma(p + e.xy, uFlow, uTime).z - m.z, dz = magma(p + e.yx, uFlow, uTime).z - m.z;
        Surf s;
        s.n = normalize(vec3(-dx * 2.2 * m.y, 1., -dz * 2.2 * m.y));
        s.albedo = vec3(.035, .03, .03); s.rough = .55; s.metal = 0.; s.ao = 1.; s.shine = 1.;
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 c = shade(s, vWorld, V, 1., reflected(vWorld, reflect(-V, s.n), s.rough)) * m.y;
        float pulse = .88 + .12 * sin(uTime * 1.3 + p.x * .15 + p.y * .1);
        c += heat(m.x) * uPower * pulse;
        gl_FragColor = vec4(throughAir(c, vWorld), 1.);
      }`,
  });
}

/** Colata o cascata di magma: scende lungo `uv.y`, più calda in mezzo, con la crosta ai lati. */
export function lavaFall(shared: Shared, geometry: THREE.BufferGeometry, { speed = 0.25, power = 1, long = 3 } = {}) {
  return own(new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, uGo: { value: new THREE.Vector3(speed, power, long) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      ${AIR}
      ${HEAT}
      uniform vec3 uGo;
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vec2 p = vec2(vUv.x * .5, vUv.y * uGo.z * .25 + uTime * uGo.x * .1);
        float w = texture2D(uNoise, p * vec2(1.4, .5)).r;
        // Fili tirati dalla corrente: la crosta si strappa per il lungo.
        float a = texture2D(uNoise, p * vec2(3.4, .42) + w * .1).g, b = texture2D(uNoise, p * vec2(7., .9) + w * .2).g, c = texture2D(uNoise, p * vec2(2.2, .5) + w * .25 + .3).b;
        float mid = 1. - pow(abs(vUv.x * 2. - 1.), 2.);
        float t = mid * .62 + b * .34 - smoothstep(.5, .78, a) * .5 - smoothstep(.2, .5, c) * .14;
        if (mid < .12 + b * .2) discard;
        gl_FragColor = vec4(throughAir(heat(clamp(t, 0., 1.)) * uGo.y, vWorld), 1.);
      }`,
  })));
}

/** Acqua: onde corte, riflesso del luogo, riverbero del sole. `deep` e `shallow` sono i colori visti dall'alto e di taglio. */
export function waterMaterial(shared: Shared, { deep = 0x04222e, shallow = 0x1d5a63, waves = 1, speed = 1, foam = 0, flow = [1, 0.3] as [number, number] } = {}) {
  return new THREE.ShaderMaterial({
    lights: true,
    uniforms: withLights(shared, { uDeep: { value: new THREE.Color(deep) }, uShallow: { value: new THREE.Color(shallow) }, uSea: { value: new THREE.Vector4(waves, speed, foam, 0) }, uFlow: { value: new THREE.Vector2(...flow) } }),
    vertexShader: FLAT_VERTEX,
    fragmentShader: /* glsl */ `
      ${SHADOW_PARS}
      ${UNIFORMS}
      ${AIR}
      ${LIGHT}
      uniform vec3 uDeep, uShallow;
      uniform vec4 uSea;
      uniform vec2 uFlow;
      varying vec3 vWorld;
      float wave(vec2 p) {
        float t = uTime * uSea.y;
        return texture2D(uNoise, p * .031 + uFlow * t * .006).r * 1.3 + texture2D(uNoise, p * .083 - uFlow.yx * t * .011).g * .55 + texture2D(uNoise, p * .21 + uFlow * t * .021).g * .2;
      }
      void main() {
        vec2 p = vWorld.xz;
        float far = length(cameraPosition - vWorld);
        float e = .35 + far * .012;
        float h = wave(p);
        vec3 n = normalize(vec3((h - wave(p + vec2(e, 0.))) * uSea.x / e, 1., (h - wave(p + vec2(0., e))) * uSea.x / e));
        vec3 V = normalize(cameraPosition - vWorld);
        float nv = max(dot(n, V), .02);
        float fresnel = .02 + .98 * pow(1. - nv, 5.);
        vec3 r = reflect(-V, n);
        r.y = abs(r.y);
        vec3 body = mix(uDeep, uShallow, smoothstep(.75, 1.5, h) * .7) * (uSkyColor * .35 + uSunColor * .05) + bounceAt(vWorld, n) * .03;
        vec3 c = mix(body, reflected(vWorld, r, .12), fresnel);
        float glint = pow(max(0., dot(r, uSunView)), 220.) * 5. + pow(max(0., dot(r, uSunView)), 26.) * .22;
        c += uSunColor * glint * .32;
        float f = smoothstep(.62, .95, texture2D(uNoise, p * .11 + uFlow * uTime * .008).b * .6 + h * .33) * uSea.z;
        c = mix(c, (uSkyColor + uSunColor * .2) * .6, f);
        gl_FragColor = vec4(throughAir(c, vWorld), 1.);
      }`,
  });
}

export const sheet = (material: THREE.Material, size: number, y: number, x = 0, z = 0) => {
  const mesh = own(new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material));
  mesh.position.set(x, y, z);
  return mesh;
};

/** Nastro che segue una curva, largo `wide(t)`: per cascate e colate. `uv.y` va da 0 in cima a 1 in fondo. */
export function ribbon(points: [number, number, number][], wide: (t: number) => number, across: [number, number, number] = [1, 0, 0], steps = 24): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const side = new THREE.Vector3(...across).normalize();
  const g = new THREE.PlaneGeometry(1, 1, 6, steps);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const [u, t] = [uv.getX(i), 1 - uv.getY(i)];
    curve.getPoint(t, q).addScaledVector(side, (u - 0.5) * wide(t));
    p.setXYZ(i, q.x, q.y, q.z);
    uv.setXY(i, u, t);
  }
  g.computeVertexNormals();
  return g;
}

/** Cascata: fili d'acqua che accelerano e si sfilacciano in nebbia scendendo. */
export function waterfall(shared: Shared, geometry: THREE.BufferGeometry, { color = 0xd8f2ff, long = 8, speed = 1 } = {}) {
  const mesh = own(new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { ...shared, uColor: { value: new THREE.Color(color) }, uGo: { value: new THREE.Vector2(speed, long) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        vWorld = w.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${UNIFORMS}
      ${AIR}
      uniform vec3 uColor;
      uniform vec2 uGo;
      varying vec3 vWorld;
      varying vec2 vUv;
      void main() {
        float fall = sqrt(vUv.y + .02);
        float t = uTime * uGo.x;
        float a = texture2D(uNoise, vec2(vUv.x * 1.1, fall * uGo.y * .07 - t * .21)).g;
        float b = texture2D(uNoise, vec2(vUv.x * 2.7 + .3, fall * uGo.y * .045 - t * .29)).g;
        float c = texture2D(uNoise, vec2(vUv.x * .6, fall * uGo.y * .03 - t * .12)).r;
        float body = a * .5 + b * .35 + c * .3;
        float edge = smoothstep(0., .16, vUv.x) * smoothstep(1., .84, vUv.x);
        float show = smoothstep(.32 + vUv.y * .2, .78, body + .22 * (1. - vUv.y)) * edge * smoothstep(0., .03, vUv.y) * smoothstep(1., .55, vUv.y);
        vec3 light = uSkyColor * .75 + uSunColor * .3;
        vec3 col = uColor * light * (.5 + body * .8);
        col += uHazeSun * pow(max(0., dot(normalize(vWorld - cameraPosition), uSunView)), 8.) * .8;
        gl_FragColor = vec4(throughAir(col, vWorld), show * .92);
      }`,
  })));
  mesh.renderOrder = 11;
  return mesh;
}

/** La lava che insegue la squadra nella fuga: stesa su tutti i pavimenti, si vede solo fin dove è arrivata (`front`, in metri di strada). */
export function lavaFlood(shared: Shared, map: ArenaMap, road: (p: { x: number; z: number }) => number) {
  const front = { value: -99 };
  const uniforms = withLights(shared, { uFront: front, uFlow: { value: new THREE.Vector2(0.9, 0.5) } });
  const material = new THREE.ShaderMaterial({
    lights: true, transparent: true, depthWrite: false, uniforms,
    vertexShader: /* glsl */ `
      ${SHADOW_VERTEX_PARS}
      uniform float uFront;
      attribute float road;
      varying vec3 vWorld;
      varying float vRoad;
      void main() {
        vRoad = road;
        // Il fronte è un dito di magma che avanza, non una pellicola.
        vec4 worldPosition = modelMatrix * vec4(position + vec3(0., .07 * smoothstep(0., 1.6, uFront - road), 0.), 1.);
        vec3 objectNormal = vec3(0., 1., 0.);
        vWorld = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
        ${SHADOW_VERTEX}
      }`,
    fragmentShader: /* glsl */ `
      ${SHADOW_PARS}
      ${UNIFORMS}
      ${AIR}
      ${LIGHT}
      ${MAGMA}
      uniform float uFront;
      uniform vec2 uFlow;
      varying vec3 vWorld;
      varying float vRoad;
      void main() {
        vec2 p = vWorld.xz;
        float edge = texture2D(uNoise, p * .11 + uTime * .006).g * 1.5 + texture2D(uNoise, p * .5).g * .4 - .7;
        float inside = uFront + edge - vRoad;
        if (inside < 0.) discard;
        vec3 m = magma(p * 1.6, uFlow, uTime * 1.5);
        vec2 e = vec2(.14, 0.);
        float dx = magma((p + e.xy) * 1.6, uFlow, uTime * 1.5).z - m.z, dz = magma((p + e.yx) * 1.6, uFlow, uTime * 1.5).z - m.z;
        Surf s;
        s.n = normalize(vec3(-dx * 2.2 * m.y, 1., -dz * 2.2 * m.y));
        s.albedo = vec3(.04, .03, .03); s.rough = .5; s.metal = 0.; s.ao = 1.; s.shine = 1.;
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 c = shade(s, vWorld, V, sunlight(), reflected(vWorld, reflect(-V, s.n), s.rough)) * m.y;
        // Sul fronte la crosta non si è ancora formata: è il punto più caldo, e si vede bene dove arriva.
        float hot = smoothstep(1.1, .1, inside);
        c += heat(max(m.x, hot * .92));
        gl_FragColor = vec4(throughAir(c, vWorld), smoothstep(0., .12, inside));
      }`,
  });
  const sheets = map.floors.map((f) => {
    const shape = 'r' in f ? new THREE.RingGeometry(0.01, f.r + 0.1, 44, 9) : new THREE.PlaneGeometry(f.w, f.d, 5, Math.ceil(f.d));
    shape.rotateX(-Math.PI / 2).rotateY('r' in f ? 0 : (f.turn ?? 0)).translate(f.x, 0, f.z);
    const at = shape.getAttribute('position');
    shape.setAttribute('road', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => road({ x: at.getX(i), z: at.getZ(i) })), 1));
    return shape;
  });
  const mesh = own(new THREE.Mesh(merge(sheets, ['position', 'road']), material));
  mesh.position.y = 0.03;
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return { sheet: mesh, front };
}
