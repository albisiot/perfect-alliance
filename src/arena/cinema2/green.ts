/**
 * Verde di Cinema 2.0 (D-108): erba e fiori a ciuffi, chiome di foglie, edera. Ogni filo si piega al vento e sotto i piedi
 * dell'eroe; lo fa la scheda grafica, che disegna migliaia di ciuffi con una chiamata sola.
 */
import * as THREE from 'three';
import { canvasTexture, chance } from '../scene-kit';
import { AIR, LIGHT, MAX_COVERS, SHADOW_PARS, SHADOW_VERTEX, SHADOW_VERTEX_PARS, UNIFORMS, withLights, type Triple } from './light';
import type { Workshop } from './workshop';

const { PI, sin, cos } = Math;

const BLADE_FRAGMENT = /* glsl */ `
  ${SHADOW_PARS}
  ${UNIFORMS}
  ${AIR}
  ${LIGHT}
  varying vec3 vWorld, vNormal, vTint;
  varying vec2 vAlong;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    Surf s;
    s.albedo = vTint * (.28 + .9 * vAlong.y);
    s.n = n; s.rough = .62; s.metal = 0.; s.ao = .35 + .65 * vAlong.y; s.shine = .35;
    float lit = sunlight();
    vec3 c = shade(s, vWorld, V, lit, uSkyColor);
    // Controluce il filo si accende: la luce lo attraversa.
    c += s.albedo * uSunColor * (lit * pow(max(0., dot(-V, uSunDir)), 3.) * .55 * vAlong.y);
    gl_FragColor = vec4(throughAir(c, vWorld), 1.);
  }`;

/** Ciuffo di fili d'erba: ognuno è un nastro che si stringe, piegato in un verso suo. */
function tuft(blades: number, wide: number, seed: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const along: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = chance(b, seed) * PI * 2;
    const [ox, oz] = [(chance(b, seed + 1) - 0.5) * 0.34, (chance(b, seed + 2) - 0.5) * 0.34];
    const tall = 0.62 + chance(b, seed + 3) * 0.5;
    const bend = 0.12 + chance(b, seed + 4) * 0.34;
    const [dx, dz] = [sin(a), cos(a)];
    const at = pos.length / 3;
    for (const [k, w] of [[0, 1], [0.45, 0.85], [0.8, 0.5]]) {
      for (const side of [-1, 1]) {
        pos.push(ox + dx * bend * k * k + dz * side * w * wide, tall * k, oz + dz * bend * k * k - dx * side * w * wide);
        nor.push(dz * side * 0.35 + dx * 0.25, 1, -dx * side * 0.35 + dz * 0.25);
        along.push(side, k);
      }
    }
    pos.push(ox + dx * bend, tall, oz + dz * bend);
    nor.push(dx * 0.4, 1, dz * 0.4);
    along.push(0, 1);
    idx.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4, at + 3, at + 5, at + 4, at + 4, at + 5, at + 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 2));
  g.setIndex(idx);
  return g;
}

export type Tuft = { at: Triple; size: number; tint: number };
/** Semina i ciuffi. `blades`: fili per ciuffo; `wide`: mezza larghezza di un filo. */
export function grass(w: Workshop, list: Tuft[], { blades = 7, wide = 0.022, seed = 1 } = {}): THREE.InstancedMesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, lights: true, uniforms: withLights(w.shared),
    vertexShader: /* glsl */ `
      ${SHADOW_VERTEX_PARS}
      ${UNIFORMS}
      attribute vec2 aAlong;
      varying vec3 vWorld, vNormal, vTint;
      varying vec2 vAlong;
      void main() {
        vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.);
        vec3 root = instanceMatrix[3].xyz;
        float k = aAlong.y * aAlong.y;
        float wave = texture2D(uNoise, root.xz * .035 - uWind.xy * uTime * .045).r;
        float lean = (wave * 1.25 - .3) * uWind.z + sin(uTime * 3.1 + root.x * 2.3 + root.z * 1.7) * .05;
        float tall = length(instanceMatrix[1].xyz);
        worldPosition.xz += uWind.xy * (lean * k * tall * .5);
        worldPosition.y -= lean * lean * k * tall * .12;
        // Sotto i piedi dell'eroe l'erba si apre.
        vec2 away = root.xz - uHero.xz;
        float near = smoothstep(uHero.w, 0., length(away) ) * step(uHero.y, .6);
        worldPosition.xz += normalize(away + .001) * (near * k * .3);
        worldPosition.y -= near * k * tall * .55;
        vec3 objectNormal = normalize(mat3(instanceMatrix) * normal);
        vWorld = worldPosition.xyz;
        vNormal = objectNormal;
        vTint = instanceColor * (.8 + wave * .4);
        vAlong = aAlong;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
        ${SHADOW_VERTEX}
      }`,
    fragmentShader: BLADE_FRAGMENT,
  });
  return place(w, tuft(blades, wide, seed), material, list, true);
}

/** Fiori: petali piatti in cima a uno stelo, rivolti in su. */
export function flowers(w: Workshop, list: Tuft[], petals = 6): THREE.InstancedMesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, lights: true, uniforms: withLights(w.shared),
    vertexShader: /* glsl */ `
      ${SHADOW_VERTEX_PARS}
      ${UNIFORMS}
      attribute vec2 aAlong;
      varying vec3 vWorld, vNormal, vTint;
      varying vec2 vAlong;
      void main() {
        vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.);
        vec3 root = instanceMatrix[3].xyz;
        worldPosition.xz += uWind.xy * (sin(uTime * 2. + root.x * 3. + root.z * 2.) * .06 + .05) * uWind.z * position.y;
        vec2 away = root.xz - uHero.xz;
        float near = smoothstep(uHero.w, 0., length(away)) * step(uHero.y, .6);
        worldPosition.xz += normalize(away + .001) * near * position.y * .3;
        worldPosition.y -= near * position.y * .15;
        vec3 objectNormal = normalize(mat3(instanceMatrix) * normal);
        vWorld = worldPosition.xyz;
        vNormal = objectNormal;
        vTint = aAlong.x > .5 ? instanceColor : aAlong.x > -.5 ? vec3(.9, .62, .08) : vec3(.1, .26, .05);
        vAlong = vec2(0., aAlong.x < -.5 ? .6 : .85);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
        ${SHADOW_VERTEX}
      }`,
    fragmentShader: BLADE_FRAGMENT,
  });
  const pos: number[] = [];
  const nor: number[] = [];
  const kind: number[] = [];
  const tri = (a: Triple, b: Triple, c: Triple, k: number) => {
    pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) {
      nor.push(0, 1, 0);
      kind.push(k, 0);
    }
  };
  tri([-0.012, 0, 0], [0.012, 0, 0], [0, 0.95, 0], -1);
  tri([0, 0, -0.012], [0, 0, 0.012], [0, 0.95, 0], -1);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * PI * 2;
    const p = (r: number, t: number, y: number): Triple => [sin(a + t) * r, 0.95 + y, cos(a + t) * r];
    tri(p(0.03, 0, 0), p(0.2, -0.38, 0.07), p(0.27, 0, 0.05), 1);
    tri(p(0.03, 0, 0), p(0.27, 0, 0.05), p(0.2, 0.38, 0.07), 1);
    tri([0, 0.985, 0], p(0.06, -0.55, 0.02), p(0.06, 0.55, 0.02), 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(kind, 2));
  return place(w, g, material, list, true);
}

function place(w: Workshop, g: THREE.BufferGeometry, material: THREE.ShaderMaterial, list: Tuft[], green: boolean): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(g, material, list.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  list.forEach((t, i) => {
    const s = t.size;
    m.compose(new THREE.Vector3(...t.at), q.setFromAxisAngle(up, chance(i, 9) * PI * 2), new THREE.Vector3(s * (0.8 + chance(i, 3) * 0.5), s, s * (0.8 + chance(i, 4) * 0.5)));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(t.tint).multiplyScalar(0.82 + chance(i, 7) * 0.36));
  });
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  mesh.userData.own = true;
  if (green) w.green.push({ mesh, full: list.length });
  w.root.add(mesh);
  return mesh;
}

// --- Foglie ----------------------------------------------------------------------------------------------------------

/** Ramoscello disegnato: foglie una sull'altra. Nel rosso la luce, nel verde lo spessore, nell'alfa la sagoma. */
function sprig(kind: 'foglia' | 'ago' | 'palma'): THREE.CanvasTexture {
  const t = canvasTexture(256, (g, n) => {
    g.clearRect(0, 0, n, n);
    const leaf = (x: number, y: number, a: number, l: number, w: number, tone: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      const s = g.createLinearGradient(0, -w, 0, w);
      s.addColorStop(0, `rgb(${tone * 1.15},${tone},0)`);
      s.addColorStop(0.48, `rgb(${tone},${tone},0)`);
      s.addColorStop(0.52, `rgb(${tone * 0.66},${tone},0)`);
      s.addColorStop(1, `rgb(${tone * 0.8},${tone},0)`);
      g.fillStyle = s;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(l * 0.45, -w, l, 0);
      g.quadraticCurveTo(l * 0.45, w, 0, 0);
      g.fill();
      g.restore();
    };
    if (kind === 'palma') {
      for (let i = 0; i < 30; i++) for (const s of [-1, 1]) leaf(n * (0.06 + i * 0.03), n / 2, s * (1.15 - i * 0.022), n * (0.44 - Math.abs(i - 10) * 0.011), n * 0.018, 150 + chance(i, s) * 90);
      return;
    }
    const many = kind === 'ago' ? 260 : 74;
    for (let i = 0; i < many; i++) {
      // Da fuori verso il centro: le ultime, in cima, sono le più chiare.
      const r = (1 - i / many) * n * 0.36;
      const a = i * 2.39996;
      const [x, y] = [n / 2 + cos(a) * r, n / 2 + sin(a) * r];
      const turn = a + (chance(i, 2) - 0.5) * 1.5;
      if (kind === 'ago') leaf(x, y, turn, n * (0.1 + chance(i, 4) * 0.05), n * 0.008, 90 + (i / many) * 120 + chance(i, 3) * 45);
      else leaf(x, y, turn, n * (0.11 + chance(i, 4) * 0.06), n * (0.03 + chance(i, 5) * 0.014), 95 + (i / many) * 105 + chance(i, 3) * 55);
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export type Leaf = { at: Triple; size: number; /** Dal centro della chioma: da che parte prende luce. */ out: Triple; tint: number };
/**
 * Chiome: tanti ramoscelli disegnati su quadrati che guardano un po' dappertutto, illuminati come se fossero una massa sola.
 * `cover`: posto dell'oggetto che può svanire (0: nessuno).
 */
export function leaves(w: Workshop, list: (Leaf & { cover?: number })[], { kind = 'foglia' as 'foglia' | 'ago' | 'palma', sway = 1, shadow = true } = {}): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  // Due quadrati incrociati, leggermente a tetto.
  const pos = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, 0, -1, -1, 0, -1, 1, 0, 1, 1, 0, 1, -1];
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const c = new THREE.Color();
  const box = new THREE.Box3();
  list.forEach((l) => box.expandByPoint(new THREE.Vector3(...l.at)));
  g.boundingSphere = box.expandByScalar(1.2).getBoundingSphere(new THREE.Sphere());
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => [...l.at, l.size])), 4));
  g.setAttribute('aOut', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((l, i) => [...new THREE.Vector3(...l.out).normalize().toArray(), chance(i, 21)])), 4));
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((l, i) => [...c.set(l.tint).multiplyScalar(0.75 + chance(i, 8) * 0.5).toArray(), l.cover ?? 0])), 4));
  const map = sprig(kind);
  const vertex = (depth: boolean) => /* glsl */ `
    ${depth ? '' : SHADOW_VERTEX_PARS}
    ${UNIFORMS}
    uniform float uShown[${MAX_COVERS}];
    attribute vec4 aAt, aOut, aTint;
    varying vec3 vWorld, vNormal, vTint;
    varying vec2 vUv;
    flat varying float vShown;
    void main() {
      // Ogni ramoscello è girato a modo suo.
      float a = aOut.w * 6.28, b = (aOut.w * 7.3 - floor(aOut.w * 7.3)) * 6.28;
      vec3 p = position;
      p.yz = mat2(cos(b), -sin(b), sin(b), cos(b)) * p.yz;
      p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
      float gust = textureLod(uNoise, aAt.xz * .03 - uWind.xy * uTime * .05, 0.).r - .35;
      float flutter = sin(uTime * 4.7 + aOut.w * 40. + position.x * 2.) * .05;
      vec4 worldPosition = modelMatrix * vec4(aAt.xyz + p * aAt.w, 1.);
      worldPosition.xz += uWind.xy * ((gust * .32 + flutter) * uWind.z * ${sway.toFixed(2)});
      worldPosition.y += flutter * .5 * ${sway.toFixed(2)};
      vWorld = worldPosition.xyz;
      // Normali a palla: la chioma prende luce tutta insieme invece che foglio per foglio.
      vec3 objectNormal = normalize(aOut.xyz + normalize(p) * .45);
      vNormal = objectNormal;
      vTint = aTint.rgb;
      vUv = uv;
      vShown = aTint.w < 1. ? 1. : uShown[int(aTint.w - .5)];
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
      ${depth ? '' : SHADOW_VERTEX}
    }`;
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, lights: true, alphaToCoverage: true,
    uniforms: withLights(w.shared, { uLeaf: { value: map } }),
    vertexShader: vertex(false),
    fragmentShader: /* glsl */ `
      ${SHADOW_PARS}
      ${UNIFORMS}
      ${AIR}
      ${LIGHT}
      uniform sampler2D uLeaf;
      varying vec3 vWorld, vNormal, vTint;
      varying vec2 vUv;
      flat varying float vShown;
      void main() {
        vec4 t = texture2D(uLeaf, vUv);
        // Da lontano la sagoma si media con il vuoto: si riprende il colore vero e si tiene piena la chioma.
        t.r /= max(t.a, .06);
        vec2 px = fwidth(vUv) * 256.;
        t.a *= 1. + .22 * max(0., log2(max(px.x, px.y)));
        float a = clamp((t.a - .42) / max(fwidth(t.a), .0001) + .5, 0., 1.);
        if (a < .05 || dither() > vShown) discard;
        vec3 n = normalize(vNormal + (t.r - .5) * .5);
        vec3 V = normalize(cameraPosition - vWorld);
        Surf s;
        s.albedo = vTint * (t.r * 1.5 + .12);
        s.n = n; s.rough = .58; s.metal = 0.; s.ao = .4 + .6 * smoothstep(-.7, .6, n.y); s.shine = .4;
        float lit = sunlight();
        vec3 c = shade(s, vWorld, V, lit, uSkyColor);
        // La luce attraversa le foglie: controluce si accendono di verde caldo.
        float through = pow(max(0., dot(-V, uSunDir) * .5 + .5), 4.) * (.35 + .65 * lit);
        c += s.albedo * vec3(1.15, 1.1, .5) * uSunColor * (through * .32);
        gl_FragColor = vec4(throughAir(c, vWorld), a);
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = shadow;
  if (shadow) {
    mesh.customDepthMaterial = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...w.shared, uLeaf: { value: map } }, vertexShader: vertex(true),
      fragmentShader: /* glsl */ `
        uniform sampler2D uLeaf;
        varying vec2 vUv;
        void main() { if (texture2D(uLeaf, vUv).a < .5) discard; gl_FragColor = vec4(1.); }`,
    });
  }
  mesh.receiveShadow = true;
  mesh.userData.own = true;
  mesh.userData.textures = [map];
  w.root.add(mesh);
  return mesh;
}

/** Punti sparsi dentro una palla schiacciata, per una chioma: più fitti in superficie. */
export function crown(centre: Triple, [rx, ry, rz]: Triple, count: number, size: number, tints: number[], seed: number, cover = 0): (Leaf & { cover: number })[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const a = i * 2.39996 + seed;
    const r = Math.sqrt(1 - y * y);
    const k = 0.72 + chance(i, seed) * 0.32;
    const out: Triple = [cos(a) * r, y * 0.9 + 0.25, sin(a) * r];
    return { at: [centre[0] + cos(a) * r * rx * k, centre[1] + y * ry * k, centre[2] + sin(a) * r * rz * k], out, size: size * (0.75 + chance(i, seed + 2) * 0.55), tint: tints[i % tints.length], cover };
  });
}
