/**
 * Gli oggetti degli obiettivi rifatti per Cinema 2.0 (D-108): portale, cristalli, quadri, frane, bandiere, macchine aliene e
 * scuolabus. Dove stanno e quando si muovono lo decidono sempre `goals.ts` e `goal-views.ts`; qui c'è solo come sono fatti.
 */
import * as THREE from 'three';
import type { ArenaMap } from '../maps';
import { MACHINE, RIDE, SLIDE } from '../objectives';
import { chance, write, type Cover } from '../scene-kit';
import type { Vec } from '../world';
import { energy, Signs } from './glow';
import { AIR, LIGHT, SHADOW_PARS, SHADOW_VERTEX, SHADOW_VERTEX_PARS, UNIFORMS, withLights } from './light';
import { boulder, cable, cyl, dome, lathe, pipe, plate, ring, rod, slab, taper, type P3 } from './shapes';
import { lavaFlood } from './water';
import type { Workshop } from './workshop';
import type { TexName } from './textures';

const { PI, sin, cos } = Math;

/** Materiali in più che servono agli obiettivi, oltre a quelli del luogo. */
export const GOAL_TEXTURES: Record<string, readonly TexName[]> = {
  deliver: ['intonaco', 'lastre', 'acciaio'], protect: ['acciaio', 'pannelli', 'griglia'], escape: ['basalto', 'roccia', 'assi', 'telo'], capture: ['acciaio', 'ferro'],
  sabotage: ['pannelli', 'acciaio', 'ferro'], escort: ['acciaio', 'ferro', 'mandorlata', 'ruggine'],
};

type Lit = { material: { color: THREE.Color } };
export class Props {
  constructor(readonly w: Workshop) {}

  get covers(): Cover[] {
    return this.w.covers;
  }

  /** Telo che sventola, di un colore che può cambiare. */
  flag(wide: number, tall: number, color: number): THREE.Mesh & Lit {
    const g = new THREE.PlaneGeometry(wide, tall, 14, 6).translate(wide / 2, 0, 0);
    const tint = new THREE.Color(color);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, lights: true, uniforms: withLights(this.w.shared, { uColor: { value: tint } }),
      vertexShader: /* glsl */ `
        ${SHADOW_VERTEX_PARS}
        ${UNIFORMS}
        varying vec3 vWorld, vNormal;
        varying vec2 vUv;
        void main() {
          vec3 p = position;
          float k = uv.x, t = uTime * 5.2 + modelMatrix[3].x;
          p.z += sin(k * 7. - t + uv.y * .8) * .13 * k + sin(k * 3.1 - t * .6) * .08 * k;
          p.y -= k * k * .07;
          vec3 objectNormal = normalize(mat3(modelMatrix) * vec3(-(cos(k * 7. - t + uv.y * .8) * .9 + .2) * k, 0., 1.));
          vec4 worldPosition = modelMatrix * vec4(p, 1.);
          vWorld = worldPosition.xyz; vNormal = objectNormal; vUv = uv;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
          ${SHADOW_VERTEX}
        }`,
      fragmentShader: /* glsl */ `
        ${SHADOW_PARS}
        ${UNIFORMS}
        ${AIR}
        ${LIGHT}
        uniform vec3 uColor;
        varying vec3 vWorld, vNormal;
        varying vec2 vUv;
        void main() {
          vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.);
          vec3 V = normalize(cameraPosition - vWorld);
          float hem = step(.045, min(vUv.y, 1. - vUv.y)) * step(.03, 1. - vUv.x);
          float weave = .92 + .08 * sin(vUv.x * 400.) * sin(vUv.y * 260.);
          Surf s;
          s.albedo = uColor * mix(.45, .85, hem) * weave;
          s.n = n; s.rough = .8; s.metal = 0.; s.ao = 1.; s.shine = .4;
          float lit = sunlight();
          vec3 c = shade(s, vWorld, V, lit, uSkyColor);
          // Il telo lascia passare la luce, e un po' ne fa: si deve riconoscere da lontano.
          c += uColor * (uSunColor * max(0., dot(-n, uSunDir)) * lit * .12 + .22);
          gl_FragColor = vec4(throughAir(c, vWorld), 1.);
        }`,
    }));
    mesh.receiveShadow = true;
    mesh.userData.own = true;
    return Object.assign(mesh, { material: Object.assign(mesh.material, { color: tint }) });
  }

  /** Arco di conci attorno al vortice, sui suoi gradini. Restituisce il vortice. */
  gate(at: Vec): THREE.Object3D {
    const { w } = this;
    w.prop({ x: at.x, z: at.z - 1.2 }, 2.4, 4.8, () => {
      w.add(cyl(2.75, 3, 0.1, 36), 'lastre', { at: [0, 0.05, 0] });
      w.add(cyl(2.45, 2.6, 0.12, 36), 'pietra', { at: [0, 0.15, 0], tint: 0xb9b6a4 });
      const blocks = 19;
      for (let i = 0; i < blocks; i++) {
        // Aperto in basso, dove poggia sui gradini.
        const a = -2.62 + (i / (blocks - 1)) * 5.24;
        const big = i % 3 === 0;
        const [r, wide, deep] = [2.28 + (big ? 0.07 : 0), 0.62 + chance(i, 3) * 0.05, 0.62 + (big ? 0.14 : 0) + chance(i, 4) * 0.08];
        w.within({ at: [sin(a) * r, 2.1 + cos(a) * r, 0], tilt: [0, 0, -a] }, () => {
          w.add(slab(wide, 0.56 + (big ? 0.12 : 0), deep, 0.05), 'pietra', { tint: [0xc8c4b0, 0xaba893, 0xd6d0ba][i % 3], tilt: [0, 0, (chance(i, 5) - 0.5) * 0.05] });
          if (big) return;
          // Una runa incisa e accesa sui due lati.
          for (const s of [-1, 1]) {
            const z = s * (deep / 2 + 0.004);
            const shape = i % 4;
            w.box('energia', [0.05, 0.3, 0.02], [0, 0, z], { tint: 0x59f0dc, glow: 3.4, bevel: 0 });
            w.box('energia', [0.2, 0.045, 0.02], [0, shape === 1 ? 0.12 : shape === 2 ? -0.1 : 0.02, z], { tint: 0x59f0dc, glow: 3.4, bevel: 0 });
            if (shape > 1) w.box('energia', [0.14, 0.045, 0.02], [0.05, 0.13, z], { tint: 0x59f0dc, glow: 3.4, bevel: 0, tilt: [0, 0, 0.7] });
          }
        });
      }
      w.add(ring(1.97, 0.05, 64, 8), 'acciaio', { at: [0, 2.1, 0.06], tint: 0xe0ac55, rough: 0.5 });
      w.add(ring(1.97, 0.05, 64, 8), 'acciaio', { at: [0, 2.1, -0.06], tint: 0xe0ac55, rough: 0.5 });
      // La chiave di volta, con la gemma.
      w.within({ at: [0, 4.62, 0] }, () => {
        w.add(slab(0.8, 0.62, 1, 0.07), 'pietra', { tint: 0xd6d0ba });
        w.add(new THREE.OctahedronGeometry(0.2, 0), 'energia', { at: [0, 0.02, 0.52], size: [1, 1.3, 0.5], tint: 0x8ffff0, glow: 4 });
      });
      for (const s of [-1, 1]) {
        w.within({ at: [s * 2.15, 0.2, 0.1], turn: s * 0.15 }, () => {
          w.add(slab(0.95, 0.5, 1.15, 0.06), 'pietra', { at: [0, 0.25, 0], tint: 0xaba893 });
          w.add(slab(0.8, 0.34, 1, 0.06), 'pietra', { at: [0.03, 0.66, 0], tint: 0xc8c4b0 });
        });
        w.add(boulder(40 + s, { detail: 4 }), 'roccia', { at: [s * 2.95, 0.08, 0.5], size: [0.42, 0.34, 0.4] });
      }
    });
    const swirl = energy(w.shared, new THREE.CircleGeometry(1.95, 56), 'portale', { a: 0x0f8c96, b: 0x7feee0, power: 0.85 });
    swirl.position.set(at.x, 2.1, at.z - 1.2);
    w.lamp({ x: at.x, z: at.z - 0.6, y: 1.6, color: 0x4ff0dc, power: 2.6, reach: 7 });
    return swirl;
  }

  /** Cristallo con le sue schegge. */
  crystal(): THREE.Group {
    return this.w.part((w) => {
      const gem = (r: number, h: number) => lathe([[0.001, -h * 0.5], [r * 0.82, -h * 0.28], [r, h * 0.12], [0.001, h * 0.5]], 6).toNonIndexed();
      const shape = gem(0.34, 1.35);
      shape.computeVertexNormals();
      w.add(shape, 'energia', { tint: 0x4fe6d4, glow: 1.7 });
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.5;
        const s = gem(0.12, 0.5 + chance(i, 2) * 0.25);
        s.computeVertexNormals();
        w.add(s, 'energia', { at: [sin(a) * 0.33, -0.22 + chance(i, 5) * 0.2, cos(a) * 0.33], tilt: [cos(a) * 0.5, a, -sin(a) * 0.5], tint: i % 2 ? 0x9ffcf0 : 0x35c9c4, glow: 2 });
      }
    });
  }

  /** Quadro di comando: basamento, schermo inclinato, cavi. Restituisce lo schermo, di cui cambia il colore. */
  post(at: Vec): Lit {
    const { w } = this;
    w.prop(at, 0.7, 1.95, () => {
      w.add(lathe([[0.72, 0], [0.72, 0.08], [0.58, 0.14], [0.44, 0.3], [0.4, 0.95], [0.5, 1.08], [0.001, 1.1]], 10), 'acciaio', { tint: 0x8c98a8 });
      w.add(ring(0.47, 0.03, 30, 6), 'energia', { at: [0, 0.34, 0], tilt: [PI / 2, 0, 0], tint: 0x59c8ff, glow: 3 });
      for (let i = 0; i < 5; i++) { const a = i * 1.256; w.box('verniciato', [0.16, 0.5, 0.06], [sin(a) * 0.43, 0.66, cos(a) * 0.43], { turn: a, tint: i % 2 ? 0x39424f : 0xd0902c }); }
      w.within({ at: [0, 1.46, 0], tilt: [-0.45, 0, 0] }, () => {
        w.box('verniciato', [1.36, 0.92, 0.14], [0, 0, 0], { bevel: 0.05, tint: 0x2c3440 });
        w.box('acciaio', [1.22, 0.06, 0.2], [0, -0.5, 0.06], { tint: 0xaab4c0 });
        for (const s of [-1, 1]) {
          w.box('verniciato', [0.07, 0.98, 0.2], [s * 0.7, 0, 0.02], { tint: 0xd0902c });
          w.add(cyl(0.035, 0.035, 0.04, 10), 'energia', { at: [s * 0.7, 0.52, 0.02], tint: 0xff5a3a, glow: 4 });
        }
        for (let i = 0; i < 9; i++) w.box('energia', [0.06, 0.035, 0.02], [-0.44 + i * 0.11, -0.47, 0.17], { bevel: 0, tint: [0x59c8ff, 0xffb040, 0x6dff9e][i % 3], glow: 2.4 });
      });
      for (let i = 0; i < 3; i++) w.add(pipe([[0.2 - i * 0.2, 0.9, -0.3], [0.3 - i * 0.3, 0.3, -0.62], [0.5 - i * 0.5, 0.05, -0.9], [0.6 - i * 0.6, 0.02, -1.5]], 0.035, 6), 'gomma', { tint: [0x8a2a22, 0x1c1d20, 0x2a4a72][i] });
    });
    const color = new THREE.Color(0xffffff);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.74), new THREE.ShaderMaterial({
      uniforms: { ...w.shared, uColor: { value: color } },
      vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        ${UNIFORMS}
        ${AIR}
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vWorld;
        float bar(float x, float w) { return step(abs(x), w); }
        void main() {
          vec2 p = vUv;
          float row = floor(p.y * 9.), t = floor(uTime * 3.);
          float text = step(.35, fract(sin(floor(p.x * 34.) * 12.99 + row * 78.2 + floor(t * .25) * 3.1) * 43758.5)) * bar(fract(p.y * 9.) - .5, .22) * step(p.x, .55) * step(.06, p.x) * step(row, 6.);
          float wave = smoothstep(.03, .0, abs(p.y - .5 - sin(p.x * 26. - uTime * 5.) * .17 * sin(p.x * 7. + uTime))) * step(.6, p.x) * step(p.x, .96);
          float frame = 1. - step(.018, min(min(p.x, 1. - p.x), min(p.y, 1. - p.y) * .63));
          float head = step(.84, p.y) * step(p.y, .94) * step(.06, p.x) * step(p.x, .96);
          float scan = .85 + .15 * sin(p.y * 260.);
          vec3 c = uColor * (.16 + text * .9 + wave * 1.6 + frame * 1.2 + head * 1.1) * scan * 2.1;
          gl_FragColor = vec4(throughAir(c, vWorld), 1.);
        }`,
    }));
    screen.userData.own = true;
    screen.position.set(at.x, 1.5, at.z + 0.1);
    screen.rotation.x = -0.45;
    w.root.add(screen);
    w.lamp({ x: at.x, z: at.z + 0.6, y: 1.4, color: 0x59c8ff, power: 1.1, reach: 4 });
    return { material: { color } };
  }

  /** Frana: un mucchio di blocchi spaccati, con la polvere fra l'uno e l'altro. */
  slide(at: Vec, k: number): THREE.Object3D {
    const { w } = this;
    let pile!: THREE.Object3D;
    w.hide(at, SLIDE.radius * 0.8, 1.9, () => {
      pile = w.part((p) => {
        const rocks = [0, 1, 2, 3].map((i) => boulder(60 + i + k * 4, { detail: 5, rough: 0.36, layers: 0.07 }));
        for (let i = 0; i < 24; i++) {
          const a = i * 2.4 + k;
          const far = Math.sqrt(i / 24) * SLIDE.radius * 0.98;
          const s = 0.92 - (far / SLIDE.radius) * 0.5 + chance(i, k) * 0.2;
          p.add(rocks[i % 4], i % 3 ? 'basalto' : 'roccia', { at: [sin(a) * far, 0.25 + (1 - far / SLIDE.radius) * 1.15, cos(a) * far], size: [s, s * 0.8, s * 0.95], tilt: [i, i * 1.7, i * 0.3], tint: i % 3 ? 0xffffff : 0xb89a86 });
        }
      });
    });
    pile.parent!.position.set(at.x, 0, at.z);
    return pile.parent!;
  }

  /** Bandierina verde di un rifugio, su un cumulo di pietre, con la lanterna. */
  shelter(at: Vec): { flag: THREE.Object3D } {
    const { w } = this;
    w.prop({ x: at.x, z: at.z - 1.2 }, 0.8, 2.7, () => {
      for (let i = 0; i < 9; i++) { const a = i * 2.4; w.add(boulder(70 + (i % 3), { detail: 4 }), 'roccia', { at: [sin(a) * 0.32 * (i % 3) * 0.7, 0.1 + (i > 5 ? 0.2 : 0), cos(a) * 0.3 * (i % 3) * 0.7], size: [0.3, 0.17, 0.27], turn: a, tint: 0xd8c2ae }); }
      w.add(cyl(0.045, 0.06, 2.7, 8), 'legno', { at: [0, 1.35, 0], tint: 0xd9b98e });
      w.add(new THREE.SphereGeometry(0.075, 10, 8), 'acciaio', { at: [0, 2.72, 0], tint: 0xffcf70 });
      w.add(rod([0, 1.75, 0], [0, 1.75, 0.34], 0.018), 'metallo');
      w.add(cyl(0.07, 0.09, 0.2, 8), 'energia', { at: [0, 1.58, 0.33], tint: 0x8affb4, glow: 5 });
      w.add(new THREE.ConeGeometry(0.11, 0.09, 8), 'metallo', { at: [0, 1.72, 0.33] });
    });
    w.lamp({ x: at.x, z: at.z - 0.9, y: 1.6, color: 0x6dffa0, power: 1.4, reach: 5 });
    const flag = this.flag(1.05, 0.6, 0x24c26c);
    flag.position.set(at.x + 0.05, 2.34, at.z - 1.2);
    w.root.add(flag);
    return { flag };
  }

  /** Pennone di una zona da conquistare, con la bandiera che sale. */
  pole(at: Vec): { group: THREE.Group; flag: THREE.Mesh & Lit } {
    const { w } = this;
    const group = new THREE.Group();
    w.hide(at, 0.9, 3.5, () => {
      group.add(w.part((p) => {
        p.add(lathe([[0.42, 0], [0.42, 0.07], [0.3, 0.12], [0.12, 0.2], [0.07, 0.34], [0.001, 0.35]], 18), 'metallo', { tint: 0xc8b48c });
        p.add(cyl(0.035, 0.05, 3.4, 10), 'acciaio', { at: [0, 1.75, 0] });
        p.add(lathe([[0.001, -0.1], [0.08, -0.06], [0.1, 0], [0.08, 0.06], [0.001, 0.14]], 12), 'acciaio', { at: [0, 3.52, 0], tint: 0xffcf70, rough: 0.4 });
        p.add(cable([0.06, 0.5, 0], [0.06, 3.36, 0], 0, 0.008, 2, 4), 'gomma', { tint: 0xe6ddc8 });
        for (let i = 0; i < 6; i++) { const a = i * 1.047; p.add(cyl(0.025, 0.025, 0.03, 6), 'acciaio', { at: [sin(a) * 0.35, 0.09, cos(a) * 0.35] }); }
      }).parent!);
    });
    const flag = this.flag(1.2, 0.72, 0xffd24a);
    flag.position.x = 0.06;
    group.add(flag);
    w.root.add(group);
    return { group, flag };
  }

  /** Macchina aliena: basamento, quattro artigli, nucleo di plasma e anello che gira. */
  machine(at: Vec) {
    const { w } = this;
    const group = new THREE.Group();
    const color = new THREE.Color();
    const tintable = <T extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>(m: T) => {
      const { uA, uB } = m.material.uniforms;
      // Il colore si cambia da fuori: la superficie lo legge a ogni fotogramma.
      m.onBeforeRender = () => {
        (uA.value as THREE.Color).copy(color).multiplyScalar(0.8);
        (uB.value as THREE.Color).copy(color).lerp(new THREE.Color(1, 1, 1), 0.35).multiplyScalar(1.5);
        m.material.uniformsNeedUpdate = true;
      };
      return m;
    };
    let base!: THREE.Object3D;
    let claws!: THREE.Object3D;
    w.hide(at, 0.85, 2.2, () => {
      base = w.part((p) => {
        const r = MACHINE.radius;
        p.add(lathe([[r, 0], [r * 1.02, 0.1], [r * 0.88, 0.2], [r * 0.8, 0.38], [r * 0.55, 0.5], [0.001, 0.52]], 18), 'tecnologica', { tint: 0x54497e });
        for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; p.box('energia', [0.1, 0.05, 0.03], [sin(a) * r * 0.9, 0.16, cos(a) * r * 0.9], { turn: a, tint: 0x7dff5a, glow: 3 }); }
        for (let i = 0; i < 5; i++) { const a = i * 1.256 + 0.4; p.add(pipe([[sin(a) * 0.6, 0.34, cos(a) * 0.6], [sin(a) * 1.05, 0.22, cos(a) * 1.05], [sin(a + 0.3) * 1.35, 0.03, cos(a + 0.3) * 1.35]], 0.045, 7), 'gomma', { tint: 0x2b2440 }); }
      });
      claws = w.part((p) => {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * PI * 2 + PI / 4;
          const P = (r: number, y: number): P3 => [sin(a) * r, y, cos(a) * r];
          const curve = [P(0.55, 0.36), P(0.86, 0.75), P(0.94, 1.3), P(0.74, 1.85), P(0.34, 2.14)];
          // L'artiglio si assottiglia verso la punta.
          const thick = (t: number) => 0.15 * (1 - t) ** 0.7 + 0.016;
          const path = new THREE.CatmullRomCurve3(curve.map((c) => new THREE.Vector3(...c)), false, 'catmullrom', 0.5);
          const q = new THREE.Vector3();
          const g = taper(curve, thick, 9, 26);
          p.add(g, 'metallo', { tint: 0x6a5b96, rough: 0.7 });
          for (const t of [0.25, 0.45, 0.65]) { path.getPointAt(t, q); p.add(ring(thick(t) + 0.014, 0.014, 18, 5), 'energia', { at: [q.x, q.y, q.z], tilt: [PI / 2 - cos(a) * 0.3, 0, sin(a) * 0.3], tint: 0x7dff5a, glow: 2.6 }); }
        }
      });
    });
    const whole = new THREE.Group();
    const heart = tintable(energy(w.shared, new THREE.IcosahedronGeometry(0.44, 5), 'nucleo', { grid: [3, 3] }));
    heart.position.y = 1.35;
    const halo = tintable(energy(w.shared, new THREE.TorusGeometry(0.7, 0.035, 8, 48), 'nucleo', { grid: [12, 1] }));
    halo.position.y = 1.35;
    whole.add(claws.parent!, heart, halo);
    group.add(base.parent!, whole);
    w.root.add(group);
    return { group, whole, heart, halo, core: { color }, base: base.parent! };
  }

  /** Lo scuolabus, col muso verso +z: 5,3 metri di lamiera gialla con tutto ciò che ha uno vero. */
  bus(): { group: THREE.Group; cover: Cover } {
    const { w } = this;
    const at = { x: 0, z: 0 };
    const group = new THREE.Group();
    const long = RIDE.half * 2 + RIDE.side * 2 - 0.1;
    const wide = RIDE.side * 2 - 0.3;
    const [yellow, dark] = [0xffae12, 0x1b1d22];
    const nose = long / 2 - 1.1;
    const tail = -long / 2;
    w.hide(at, RIDE.side, 2.7, () => {
      const body = w.part((p) => {
        /** Sagoma di traverso, tirata per il lungo: larghezza, quota di sotto e di sopra, raggio degli angoli alti. */
        const hull = (wd: number, y0: number, y1: number, r: number, z0: number, z1: number, name: 'verniciato' | 'vetro' | 'gomma', tint: number, grow = 0) => {
          const h = wd / 2 + grow;
          const pts: [number, number][] = [[-h, y0], [h, y0]];
          for (let i = 0; i <= 6; i++) { const a = (i / 6) * (PI / 2); pts.push([h - r + cos(a) * r, y1 + grow - r + sin(a) * r]); }
          for (let i = 0; i <= 6; i++) { const a = PI / 2 + (i / 6) * (PI / 2); pts.push([-h + r + cos(a) * r, y1 + grow - r + sin(a) * r]); }
          p.add(plate(pts, z1 - z0, 0.03), name, { at: [0, 0, (z0 + z1) / 2], tint });
        };
        // Fiancate, fascia dei finestrini, tetto bombato.
        hull(wide, 0.62, 1.64, 0.02, tail, nose, 'verniciato', yellow);
        hull(wide - 0.07, 1.6, 2.28, 0.1, tail + 0.04, nose - 0.05, 'vetro', 0x1c2a36);
        hull(wide, 2.18, 2.6, 0.34, tail, nose, 'verniciato', yellow);
        hull(wide - 0.5, 2.3, 2.63, 0.2, tail + 0.25, nose - 0.35, 'verniciato', 0xf2f4f2);
        // Montanti fra i finestrini, e la riga a metà vetro.
        for (const s of [-1, 1]) {
          for (let i = 0; i < 6; i++) p.box('verniciato', [0.05, 0.62, 0.09], [s * (wide / 2 - 0.02), 1.93, tail + 0.1 + i * ((nose - tail - 0.2) / 5)], { tint: yellow });
          p.box('gomma', [0.03, 0.025, nose - tail - 0.2], [s * (wide / 2 - 0.015), 1.95, (nose + tail) / 2], { bevel: 0 });
          for (const y of [0.98, 1.28, 1.5]) p.box('gomma', [0.05, 0.06, nose - tail - 0.1], [s * (wide / 2 + 0.01), y, (nose + tail) / 2], { tint: dark });
          // Passaruota, ruote con cerchio e bulloni.
          for (const z of [long / 2 - 0.75, tail + 0.95]) {
            p.add(plate([...Array.from({ length: 13 }, (_, i): [number, number] => [cos((i / 12) * PI) * 0.54, sin((i / 12) * PI) * 0.54]), ...Array.from({ length: 13 }, (_, i): [number, number] => [cos(PI - (i / 12) * PI) * 0.47, sin(PI - (i / 12) * PI) * 0.47])], 0.1, 0.01), 'gomma', { at: [s * (wide / 2 + 0.01), 0.44, z], turn: PI / 2, tint: dark });
            p.within({ at: [s * (wide / 2 - 0.1), 0.43, z], turn: s * (PI / 2) }, () => {
              p.add(lathe([[0.22, -0.13], [0.38, -0.14], [0.43, -0.1], [0.43, 0.1], [0.38, 0.14], [0.27, 0.13]], 28).rotateX(PI / 2), 'gomma');
              for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2; p.add(slab(0.05, 0.02, 0.27, 0.005), 'gomma', { at: [cos(a) * 0.43, sin(a) * 0.43, 0], tilt: [0, 0, a + PI / 2] }); }
              p.add(lathe([[0.001, 0.02], [0.12, 0.03], [0.2, 0.08], [0.27, 0.14], [0.28, 0.06]], 22).rotateX(PI / 2), 'acciaio', { tint: 0xd8dce0 });
              for (let i = 0; i < 6; i++) { const a = i * 1.047; p.add(cyl(0.02, 0.02, 0.04, 6).rotateX(PI / 2), 'metallo', { at: [cos(a) * 0.11, sin(a) * 0.11, 0.05] }); }
            });
          }
          // Specchi a braccio, luci d'ingombro, frecce.
          p.add(pipe([[s * 0.95, 1.55, nose + 0.1], [s * 1.25, 1.75, nose + 0.28], [s * 1.24, 2.1, nose + 0.3]], 0.018, 6), 'gomma');
          p.box('gomma', [0.05, 0.34, 0.2], [s * 1.25, 2.0, nose + 0.3], { bevel: 0.03 });
          p.box('acciaio', [0.01, 0.28, 0.15], [s * 1.25, 2.0, nose + 0.195], { turn: PI / 2, rough: 0.2 });
          for (const z of [tail + 0.02, nose - 0.02]) p.add(cyl(0.085, 0.085, 0.04, 14).rotateX(PI / 2), 'energia', { at: [s * 0.78, 2.4, z], tint: z < 0 ? 0xff3a24 : 0xffa02c, glow: 3 });
          p.box('energia', [0.2, 0.1, 0.03], [s * 0.86, 1.1, tail - 0.01], { tint: 0xff2a1c, glow: 4 });
          p.box('energia', [0.14, 0.08, 0.03], [s * 0.86, 0.95, tail - 0.01], { tint: 0xffb040, glow: 2 });
        }
        // Cofano, griglia, fari, parabrezza in due pezzi.
        hull(wide - 0.5, 0.66, 1.38, 0.24, nose - 0.02, long / 2 - 0.04, 'verniciato', yellow);
        p.box('verniciato', [0.5, 0.05, 0.9], [0, 1.4, nose + 0.5], { bevel: 0.02, tint: yellow });
        for (const s of [-1, 1]) {
          p.add(plate([[0, 0], [0.34, 0], [0.34, 0.2], [0.2, 0.42], [0, 0.5]], 0.98, 0.04), 'verniciato', { at: [s * 0.78 - 0.17, 0.62, nose + 0.53], tint: yellow });
          p.add(lathe([[0.001, 0], [0.13, 0.01], [0.15, 0.05], [0.13, 0.06]], 20).rotateX(PI / 2), 'acciaio', { at: [s * 0.7, 0.98, long / 2 - 0.05] });
          p.add(cyl(0.12, 0.12, 0.02, 20).rotateX(PI / 2), 'energia', { at: [s * 0.7, 0.98, long / 2 - 0.02], tint: 0xfff0cc, glow: 9 });
          p.box('vetro', [0.92, 0.66, 0.03], [s * 0.49, 1.97, nose - 0.01], { tint: 0x2a3d4d, tilt: [-0.05, s * 0.05, 0] });
          p.add(rod([s * 0.2, 1.64, nose + 0.05], [s * 0.66, 1.98, nose + 0.03], 0.012, 0.008, 5), 'gomma');
        }
        p.box('gomma', [1.02, 0.44, 0.04], [0, 0.98, long / 2 - 0.05], { tint: 0x101114 });
        for (let i = 0; i < 6; i++) p.box('acciaio', [0.96, 0.025, 0.03], [0, 0.82 + i * 0.066, long / 2 - 0.02]);
        p.box('acciaio', [wide - 0.1, 0.17, 0.13], [0, 0.56, long / 2 - 0.01], { bevel: 0.03, tint: 0x9aa0a6 });
        p.box('acciaio', [wide - 0.05, 0.17, 0.13], [0, 0.56, tail - 0.04], { bevel: 0.03, tint: 0x9aa0a6 });
        // Porta di servizio dietro, portello sul tetto, sottoscocca, scarico.
        p.box('verniciato', [0.78, 1.5, 0.04], [0, 1.45, tail - 0.01], { tint: 0xf0a010 });
        p.box('vetro', [0.6, 0.5, 0.02], [0, 1.9, tail - 0.04], { bevel: 0 });
        p.box('acciaio', [0.05, 0.22, 0.05], [0.28, 1.35, tail - 0.05]);
        for (const z of [-1.5, 0.35]) p.box('verniciato', [0.62, 0.07, 0.62], [0, 2.64, z], { tint: 0xd8dad6 });
        p.box('gomma', [wide - 0.25, 0.3, long - 0.9], [0, 0.55, -0.1], { bevel: 0.03, tint: 0x111214 });
        p.add(rod([0.6, 0.34, tail + 0.9], [0.6, 0.32, tail - 0.12], 0.04), 'arrugginito');
        // Il segnale di stop che si apre di fianco.
        p.within({ at: [wide / 2 + 0.05, 1.52, 0.9], turn: 0.4 }, () => {
          p.add(cyl(0.2, 0.2, 0.02, 8).rotateX(PI / 2).rotateZ(PI / 8), 'verniciato', { at: [0.24, 0, 0], tint: 0xc4161c });
          p.box('verniciato', [0.26, 0.05, 0.03], [0.24, 0, 0], { bevel: 0, tint: 0xffffff });
        });
        const signs = new Signs(p, 512);
        signs.draw('scuola', 480, 120, (g, a, b) => { g.fillStyle = '#ffb81e'; g.fillRect(0, 0, a, b); g.translate(a / 2, b / 2); write(g, 'SCUOLA', 0, 4, 96, '#16181c'); });
        signs.draw('bus', 480, 84, (g, a, b) => { g.fillStyle = '#16181c'; g.fillRect(0, 0, a, b); g.translate(a / 2, b / 2); write(g, 'SCUOLABUS', 0, 4, 62, '#ffc840'); });
        signs.put('scuola', { at: [0, 2.45, nose + 0.035], w: 1.1, h: 0.25, power: 0.75, flicker: 2, tint: 0xffffff });
        signs.put('scuola', { at: [0, 2.47, tail - 0.035], turn: PI, w: 1.1, h: 0.25, power: 0.6, flicker: 2 });
        // Sul tetto, girata perché si legga dalla telecamera.
        signs.put('scuola', { at: [0, 2.652, -0.58], tilt: [-PI / 2, 0, -PI / 2], w: 1.35, h: 0.52, power: 0.5, flicker: 2 });
        for (const s of [-1, 1]) signs.put('bus', { at: [s * (wide / 2 + 0.032), 1.39, -0.5], turn: s * (PI / 2), w: 2.2, h: 0.17, power: 0.7, flicker: 2 });
        signs.finish(false);
      });
      group.add(body.parent!);
    });
    w.root.add(group);
    // La scatola che svanisce segue il mezzo.
    return { group, cover: w.covers.at(-1)! };
  }

  /** La lava che sale lungo il sentiero. */
  flood(map: ArenaMap, road: (p: Vec) => number) {
    return lavaFlood(this.w.shared, map, road);
  }

  /** Cupoletta di luce sopra un oggetto da raccogliere. */
  halo(color: number) {
    return energy(this.w.shared, dome(0.9), 'campo', { a: color, b: color, power: 0.6, grid: [10, 4] });
  }
}
